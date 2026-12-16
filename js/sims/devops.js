/* Delivery and operations: SLO burn-rate alerts, autoscaling. */
(function (S) {
  var K = S.core, C = K.C, $ = K.qs;

  // ---- SLOs: a 99.9% objective, a 30-day error budget, static threshold vs burn-rate paging ----
  var SLO = 0.999, BUDGET = 1 - SLO, MONTH_MIN = 720 * 60, BUDGET_MIN = (BUDGET * MONTH_MIN).toFixed(1);
  var INC = { blip: { label: "Short blip", rate: 0.1, mins: 4 }, outage: { label: "Outage", rate: 1, mins: 20 }, leak: { label: "Slow leak", rate: 0.008, mins: 720 }, bad: { label: "Bad release", rate: 0.04, mins: 180 } };
  var RULES = { static: [{ win: 5, above: 0.01 }], burn: [{ long: 60, short: 5, burn: 14.4 }, { long: 360, short: 30, burn: 6 }] };
  function makeSlo(mode, base) {
    var e = { mode: mode, base: base, now: 0, acc: 0, err: [], incidents: [], pages: [], paging: false, spent: 0, hist: [] };
    for (var i = 0; i < 720; i++) { e.err.push(base); e.hist.push({ t: i - 719, err: base, b1: base / BUDGET, b6: base / BUDGET, page: false }); }
    var avg = function (n) { var s = e.err.slice(-n); return s.length ? s.reduce(function (a, b) { return a + b; }, 0) / s.length : 0; };
    e.burn = function (n) { return avg(n) / BUDGET; };
    e.active = function () { return e.incidents.filter(function (n) { return e.now >= n.start && e.now < n.end; }); };
    e.start = function (kind) { var d = INC[kind], n = { kind: kind, start: e.now, end: e.now + d.mins, rate: d.rate, spent: 0, pagedAt: null }; e.incidents.push(n); return n; };
    e.rate = function () { return Math.min(1, e.base * (0.5 + Math.random()) + e.active().reduce(function (s, n) { return s + n.rate; }, 0)); };
    e.budgetLeft = function () { return Math.max(0, 1 - e.spent); };
    e.firing = function () {
      return e.mode === "static" ? RULES.static.some(function (r) { return avg(r.win) > r.above; })
        : RULES.burn.some(function (r) { return e.burn(r.long) > r.burn && e.burn(r.short) > r.burn; });
    };
    e.minute = function () {
      var act = e.active(), r = e.rate(); e.now++; e.err.push(r); if (e.err.length > 2000) e.err.shift();
      var spend = r / (BUDGET * MONTH_MIN); e.spent += spend; act.forEach(function (n) { n.spent += spend; });
      var f = e.firing();
      if (f && !e.paging) { var inc = act.slice(-1)[0] || e.incidents.slice(-1)[0] || null; e.pages.push({ t: e.now, cause: inc ? inc.kind : null }); if (inc && inc.pagedAt == null) inc.pagedAt = e.now; }
      e.paging = f; e.hist.push({ t: e.now, err: r, b1: e.burn(60), b6: e.burn(360), page: f }); if (e.hist.length > 720) e.hist.shift();
    };
    e.tick = function (dt) { e.acc += dt; while (e.acc >= 1) { e.acc -= 1; e.minute(); } };
    e.noisePages = function () { return e.pages.filter(function (p) { var i = e.incidents.find(function (u) { return u.kind === p.cause && u.start <= p.t; }); return !i || (e.now >= i.end && i.spent < 0.02); }).length; };
    return e;
  }

  S.sims.slo = function () {
    var canvas = K.canvas($("#sloCanvas")), events = K.events("slo-events", "Nothing yet. Start an incident.");
    var l = { mode: "static", speed: 5, accum: 0, seen: 0, ended: {} };
    var rule = function () { return l.mode === "static" ? "Page when the error rate averaged over " + RULES.static[0].win + " min is above " + RULES.static[0].above * 100 + "%." : "Burn rate = error rate ÷ " + BUDGET * 100 + "%. Page when it is above " + RULES.burn[0].burn + "× over both 1 h and 5 min (2% of the budget in an hour), or above " + RULES.burn[1].burn + "× over both 6 h and 30 min (5% in 6 hours)."; };
    var dur = function (t) { return t >= 60 ? Math.floor(t / 60) + " h " + String(Math.round(t % 60)).padStart(2, "0") + " min" : Math.round(t) + " min"; };
    var clock = function (m) { return "day " + (Math.floor(m / 1440) + 1) + ", " + String(Math.floor(m % 1440 / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); };
    function reset() { l.M = makeSlo(l.mode, 3e-4); l.seen = 0; l.ended = {}; events.clear(); $("#slo-rule").textContent = rule(); show(); }
    function tick(dt) {
      var a = l.M, before = a.pages.length; a.tick(dt * l.speed);
      a.pages.slice(before).forEach(function (p) { var inc = a.incidents.find(function (i) { return i.kind === p.cause && i.pagedAt === p.t; }); events.add(p.t, "Paged the on-call engineer: " + (p.cause ? INC[p.cause].label : "Background errors") + (inc ? " after " + dur(p.t - inc.start) : "") + "."); });
      a.incidents.forEach(function (i, n) { if (a.now >= i.end && !l.ended[n]) { l.ended[n] = 1; events.add(i.end, INC[i.kind].label + " over: used " + (i.spent * 100).toFixed(1) + "% of the monthly budget" + (i.pagedAt == null ? ", and nobody was paged" : "") + "."); } });
    }
    function show() {
      var t = l.M, left = t.budgetLeft(), last = t.incidents.filter(function (i) { return i.pagedAt != null; }).slice(-1)[0];
      K.stat("slo-left", (left * 100).toFixed(1) + "%", left < 0.5 ? "bad" : left < 0.8 ? "warn" : "good"); K.stat("slo-pages", String(t.pages.length), "");
      K.stat("slo-noise", String(t.noisePages()), t.noisePages() ? "bad" : "good"); K.stat("slo-detect", last ? dur(last.pagedAt - last.start) : "–", "");
    }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h;
      if (!w) return;
      K.background(canvas);
      var s = l.M, pad = 14, H = s.hist, SPAN = 720;
      function panel(top, bot, title, series, refs, refLabel, ymax) {
        ctx.font = "500 10px " + K.FONT; ctx.textAlign = "left"; ctx.textBaseline = "bottom"; ctx.fillStyle = C.muted; ctx.fillText(title, pad, top - 3);
        var X = function (t) { return w - pad - (w - 2 * pad) * (s.now - t) / SPAN; }, Y = function (v) { return bot - (bot - top) * Math.min(v, ymax) / ymax; };
        ctx.strokeStyle = C.line; ctx.beginPath(); ctx.moveTo(pad, bot + 0.5); ctx.lineTo(w - pad, bot + 0.5); ctx.stroke();
        s.incidents.forEach(function (i) { var a = Math.max(X(i.start), pad), b = Math.min(X(Math.min(i.end, s.now)), w - pad); if (b > a) { ctx.fillStyle = C.signal; ctx.globalAlpha = 0.1; ctx.fillRect(a, top, b - a, bot - top); ctx.globalAlpha = 1; } });
        H.forEach(function (p) { if (p.page) { ctx.fillStyle = C.bad; ctx.globalAlpha = 0.18; ctx.fillRect(X(p.t) - 1, top, 2, bot - top); ctx.globalAlpha = 1; } });
        [].concat(refs).forEach(function (r) { var y = Y(r); ctx.strokeStyle = C.muted; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(pad, y); ctx.lineTo(w - pad, y); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = C.muted; ctx.textAlign = "right"; ctx.fillText(typeof refLabel === "function" ? refLabel(r) : refLabel, w - pad, y - 2); ctx.textAlign = "left"; });
        series.forEach(function (sr) { if (H.length < 2) return; ctx.strokeStyle = sr[1]; ctx.lineWidth = 1.8; ctx.beginPath(); H.forEach(function (p, i) { var x = X(p.t), y = Y(p[sr[0]]); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); ctx.stroke(); ctx.lineWidth = 1; });
      }
      var top1 = 24, bot1 = Math.round(h * 0.42), bot2 = Math.round(h * 0.78);
      panel(top1, bot1 - 18, "error rate · last 12 h", [["err", C.bad]], l.mode === "static" ? RULES.static[0].above : [], "1% alert line", 0.05);
      panel(bot1 + 4, bot2 - 16, "burn rate over 1 h and 6 h · 1× spends the budget in exactly 30 days", [["b1", C.wire], ["b6", C["c-job"] || C.accent]], l.mode === "burn" ? [RULES.burn[0].burn, RULES.burn[1].burn] : [1], function (v) { return v + "×"; }, 20);
      var fy = bot2 + 8, fw = w - 2 * pad, left = s.budgetLeft();
      ctx.font = "500 10px " + K.FONT; ctx.textBaseline = "bottom"; ctx.fillStyle = C.muted; ctx.textAlign = "left"; ctx.fillText("monthly error budget: " + (left * 100).toFixed(1) + "% left of " + BUDGET_MIN + " min of full outage", pad, fy + 2);
      K.rrect(ctx, pad, fy + 6, fw, 14, 7); ctx.fillStyle = C.surface; ctx.fill(); ctx.strokeStyle = C.line; ctx.stroke();
      K.rrect(ctx, pad, fy + 6, Math.max(0, fw * left), 14, 7); ctx.fillStyle = left < 0.5 ? C.bad : left < 0.8 ? C.signal : C.ok; ctx.globalAlpha = 0.6; ctx.fill(); ctx.globalAlpha = 1;
      ctx.fillStyle = C.ink; ctx.textAlign = "right"; ctx.fillText(clock(s.now), w - pad, top1 - 3);
    }
    [].forEach.call(document.querySelectorAll("[data-inc]"), function (b) { b.addEventListener("click", function () { var i = l.M.start(b.dataset.inc); events.add(i.start, INC[i.kind].label + " started: " + i.rate * 100 + "% of requests fail."); }); });
    $("#slo-reset").addEventListener("click", reset);
    K.seg("slo-mode", function (v) { l.mode = v; reset(); });
    K.seg("slo-speed", function (v) { l.speed = +v; });
    reset();
    return function (dt) { K.step(l, tick, dt); show(); draw(); };
  };

  // ---- Autoscaling: CPU-target scaling with boot delay, cooldown and three traffic patterns ----
  var SERVER_CAP = 50, WINDOW = 3, PATTERN = {
    steady: function () { return 300; },
    wave: function (t) { return 300 + 220 * Math.sin(t / 60 * Math.PI * 2 / 2); },
    spike: function (t) { return t >= 20 && t < 80 ? 900 : 250; }
  };
  function makeScaler(o) {
    var e = { pattern: o.pattern, auto: o.auto, target: o.target, boot: o.boot, cooldown: o.cooldown, min: 2, max: 30, noise: 0.08, now: 0, acc: 0, servers: [], load: 0, util: 0, served: 0, dropped: 0, cost: 0, events: 0, lastScale: -1e9, samples: [], hist: [], sec: { t: 0, load: 0, cap: 0, drop: 0, n: 0, k: 0 }, lat: 0, latSum: 0, latN: 0, log: [] };
    for (var i = 0; i < 6; i++) e.servers.push({ ready: 0 });
    e.up = function () { return e.servers.filter(function (s) { return s.ready <= e.now; }).length; };
    e.count = function () { return e.servers.length; }; e.booting = function () { return e.servers.length - e.up(); };
    e.avgLat = function () { return e.latN ? e.latSum / e.latN : 0; };
    function scaleTo(n, why) {
      var cur = e.count(); n = Math.max(e.min, Math.min(e.max, n)); if (n === cur) return;
      if (n > cur) for (var i = cur; i < n; i++) e.servers.push({ ready: e.now + e.boot });
      else { e.servers.sort(function (a, b) { return b.ready - a.ready; }); e.servers.splice(0, cur - n); }   // remove the newest (still booting) first
      e.events++; e.lastScale = e.now; e.log.push({ t: e.now, from: cur, to: n, why: why });
    }
    function decide() {
      var s = e.samples.filter(function (r) { return r.t > e.now - WINDOW; }); if (!s.length) return;
      var u = s.reduce(function (a, r) { return a + r.u; }, 0) / s.length, up = Math.max(1, e.up()), want = Math.ceil(up * u / e.target - 1e-9);
      if (want > e.count()) scaleTo(want, "up"); else if (want < e.count() && e.now >= e.lastScale + e.cooldown) scaleTo(want, "down");
    }
    e.tick = function (dt) {
      e.now += dt; e.load = PATTERN[e.pattern](e.now) * (1 + e.noise * (Math.random() * 2 - 1));
      var cap = e.up() * SERVER_CAP, served = Math.min(e.load, cap), drop = e.load - served;
      e.util = cap ? e.load / cap : 9; e.served += served * dt; e.dropped += drop * dt; e.cost += e.count() * dt;
      e.lat = Math.round(40 / (1 - Math.min(e.util, 0.95))); e.latSum += e.lat * dt; e.latN += dt;
      e.samples.push({ t: e.now, u: Math.min(e.util, 2) }); e.samples = e.samples.filter(function (r) { return r.t > e.now - WINDOW; });
      e.acc += dt; if (e.auto && e.acc >= 1) { e.acc -= 1; decide(); }
      var r = e.sec; r.load += e.load; r.cap += cap; r.drop += drop; r.n += e.count(); r.k++;
      if (e.now - r.t >= 1) { e.hist.push({ t: r.t, load: r.load / r.k, cap: r.cap / r.k, drop: r.drop / r.k, n: r.n / r.k }); if (e.hist.length > 120) e.hist.shift(); e.sec = { t: e.now, load: 0, cap: 0, drop: 0, n: 0, k: 0 }; }
    };
    e.dropShare = function () { var t = e.served + e.dropped; return t ? e.dropped / t : 0; };
    return e;
  }

  S.sims.asc = function () {
    var canvas = K.canvas($("#asCanvas")), events = K.events("as-events", "Nothing yet. Watch the traffic.");
    var s = { pattern: "spike", auto: true, target: 0.6, boot: 10, cooldown: 20, accum: 0, seen: 0 };
    function reset() { s.S = makeScaler(s); s.seen = 0; s.dropWarn = false; events.clear(); show(); }
    function tick(dt) {
      var e = s.S; e.tick(dt);
      while (s.seen < e.log.length) { var a = e.log[s.seen++]; events.add(a.t, a.why === "up" ? "CPU above " + Math.round(e.target * 100) + "%: scaling out " + a.from + " → " + a.to + " servers (ready in " + e.boot + " s)." : "Traffic fell: scaling in " + a.from + " → " + a.to + " servers."); }
      var over = e.load > e.up() * SERVER_CAP; if (over && !s.dropWarn) events.add(e.now, "Traffic " + Math.round(e.load) + "/s is above capacity " + e.up() * SERVER_CAP + "/s: requests dropped."); s.dropWarn = over;
      if (e.now > 240) reset();
    }
    function show() {
      var t = s.S;
      K.stat("as-drop", (t.dropShare() * 100).toFixed(1) + "%", t.dropShare() > 0.01 ? "bad" : "good");
      K.stat("as-lat", Math.round(t.avgLat()) + " ms", t.avgLat() > 200 ? "bad" : t.avgLat() > 100 ? "warn" : "good");
      K.stat("as-n", t.count() + (t.booting() ? " (" + t.booting() + " booting)" : ""), ""); K.stat("as-cost", (t.cost / 60).toFixed(1), "");
    }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h;
      if (!w) return;
      K.background(canvas);
      var a = s.S, hist = a.hist, pad = 14, top = 26, split = h * 0.62, ymax = Math.max.apply(null, [1100].concat(hist.map(function (d) { return Math.max(d.load, d.cap); }))) * 1.05;
      var X = function (i) { return w - pad - (w - 2 * pad) * (hist.length - 1 - i) / 119; }, Y = function (v) { return split - (split - top) * v / ymax; };
      ctx.font = "500 10px " + K.FONT; ctx.textBaseline = "bottom"; ctx.textAlign = "left"; ctx.fillStyle = C.muted; ctx.fillText("requests per second · last 2 min", pad, top - 6);
      ctx.fillStyle = C.bad; ctx.globalAlpha = 0.25; hist.forEach(function (d, i) { if (d.load > d.cap) { var x = X(i); ctx.fillRect(x - 1.5, Y(d.load), 3, Y(d.cap) - Y(d.load)); } }); ctx.globalAlpha = 1;
      [["cap", C.ok, "capacity"], ["load", C.wire, "traffic"]].forEach(function (p) {
        if (hist.length < 2) return;
        ctx.strokeStyle = p[1]; ctx.lineWidth = 2; ctx.beginPath(); hist.forEach(function (d, i) { if (i) ctx.lineTo(X(i), Y(d[p[0]])); else ctx.moveTo(X(i), Y(d[p[0]])); }); ctx.stroke();
        var last = hist[hist.length - 1]; ctx.fillStyle = p[1]; ctx.textAlign = "right"; ctx.textBaseline = "middle"; ctx.fillText(p[2], w - pad, Y(last[p[0]]) + (p[0] === "cap" ? -9 : 9));
      });
      ctx.strokeStyle = C.line; ctx.beginPath(); ctx.moveTo(pad, split + 0.5); ctx.lineTo(w - pad, split + 0.5); ctx.stroke();
      var n = a.servers.length, cols = Math.min(30, Math.max(10, n)), gap = 3, cw = (w - 2 * pad - gap * (cols - 1)) / cols, ch = Math.min(46, (h - split - 48) / Math.ceil(n / cols) - gap), y0 = split + 22;
      ctx.textAlign = "left"; ctx.textBaseline = "bottom"; ctx.fillStyle = C.muted; ctx.fillText("servers · CPU " + Math.round(Math.min(a.util, 9.99) * 100) + "% (target " + Math.round(a.target * 100) + "%, measured over " + WINDOW + " s)", pad, y0 - 4);
      var u = Math.min(1, a.util);
      a.servers.forEach(function (sv, i) {
        var x = pad + (i % cols) * (cw + gap), y = y0 + Math.floor(i / cols) * (ch + gap), ready = sv.ready <= a.now;
        K.rrect(ctx, x, y, cw, ch, 3); ctx.strokeStyle = ready ? (C["c-tcp"] || C.wire) : C.muted; ctx.lineWidth = 1; if (!ready) ctx.setLineDash([2, 2]); ctx.stroke(); ctx.setLineDash([]);
        if (ready) { ctx.fillStyle = u > 0.9 ? C.bad : u > a.target ? C.signal : (C["c-tcp"] || C.wire); ctx.globalAlpha = 0.55; ctx.fillRect(x + 1, y + ch - 1 - (ch - 2) * u, cw - 2, (ch - 2) * u); ctx.globalAlpha = 1; }
        ctx.strokeStyle = C.signal; ctx.globalAlpha = 0.6; ctx.setLineDash([2, 2]); ctx.beginPath(); ctx.moveTo(x, y + ch - (ch - 2) * a.target); ctx.lineTo(x + cw, y + ch - (ch - 2) * a.target); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
        if (cw >= 30 && ch >= 26) { ctx.font = "600 9px " + K.FONT; ctx.fillStyle = ready ? C.ink : C.muted; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(ready ? Math.round(u * 100) + "%" : Math.ceil(sv.ready - a.now) + " s", x + cw / 2, y + ch / 2); ctx.textAlign = "left"; ctx.textBaseline = "bottom"; }
      });
    }
    $("#as-reset").addEventListener("click", reset);
    K.seg("as-pattern", function (v) { s.pattern = v; reset(); });
    $("#as-auto").addEventListener("change", function (e) { s.auto = e.target.checked; s.S.auto = s.auto; });
    K.range("as-target", function (v) { return v + "%"; }, function (v) { s.target = v / 100; if (s.S) s.S.target = s.target; });
    K.range("as-boot", function (v) { return v + " s"; }, function (v) { s.boot = v; if (s.S) s.S.boot = v; });
    K.range("as-cool", function (v) { return v + " s"; }, function (v) { s.cooldown = v; if (s.S) s.S.cooldown = v; });
    reset();
    return function (dt) { K.step(s, tick, dt * (K.reduced ? 0.6 : 1)); show(); draw(); };
  };
  // ---- Deployments: rolling, blue-green and canary on a 10-server fleet that needs 7 to carry traffic ----
  var FLEET = 10, NEEDED = 7, STEPS = [0.1, 0.5, 1], GATE = { window: 5, min: 15, max: 0.05 }, DNAME = { rolling: "Rolling", bluegreen: "Blue-green", canary: "Canary" };
  function makeDeploy(o) {
    var e = { strategy: o.strategy, bug: o.bug, batch: o.batch, boot: 4, bake: 8, gate: o.gate, rate: 40, now: 0, acc: 0, phase: "idle", servers: [], weight: 0, target: 0, stepIdx: 0, stepAt: 0, tStart: null, tEnd: null, tSwitch: null, tRollback: null, tV2: null, peak: FLEET, minUp: FLEET, ok: 0, bugFail: 0, overload: 0, v2win: [], hist: [], sec: { ok: 0, bug: 0, over: 0, t: 0 } };
    var i; for (i = 0; i < FLEET; i++) e.servers.push({ ver: 1, ready: 0 });
    var up = function (v) { return e.servers.filter(function (n) { return n.ver === v && n.ready <= e.now; }).length; };
    var count = function (v) { return e.servers.filter(function (n) { return n.ver === v; }).length; };
    var booting = function (v) { return e.servers.some(function (n) { return n.ver === v && n.ready > e.now; }); };
    var addS = function (v, n) { for (var k = 0; k < n; k++) e.servers.push({ ver: v, ready: e.now + e.boot }); };
    var delS = function (v, n) { var gone = e.servers.filter(function (x) { return x.ver === v; }).sort(function (a, b) { return b.ready - a.ready; }).slice(0, n); e.servers = e.servers.filter(function (x) { return gone.indexOf(x) < 0; }); };
    e.up = up; e.count = count; e.running = function () { return e.phase === "deploying" || e.phase === "rollback"; };
    e.duration = function () { return e.tStart == null ? 0 : (e.tEnd == null ? e.now : e.tEnd) - e.tStart; };
    e.share = function () { var a = up(1), n = up(2); return e.strategy === "rolling" ? (a + n ? n / (a + n) : 0) : n ? (a ? e.weight : 1) : 0; };
    e.gateIn = function () { return e.tV2 == null ? null : Math.max(0, e.tV2 + GATE.window - e.now); };
    e.v2Errors = function () { var n = e.v2win.length; return n ? e.v2win.filter(function (x) { return x.fail; }).length / n : 0; };
    function rollStep(from, to) {   // swap one batch, wait for it to boot; true when nothing is left to swap
      if (booting(to)) return false; var h = count(from); if (!h) return true;
      var g = Math.min(e.batch, h); delS(from, g); addS(to, g); return false;
    }
    function canaryTo(f) { e.target = f; var n = Math.ceil(FLEET * f) - count(2); if (n > 0) addS(2, n); }
    function finish(ph) { e.phase = ph; e.tEnd = e.now; }
    e.start = function () {
      if (e.phase === "deploying" || e.phase === "rollback" || count(2) === FLEET) return;
      e.phase = "deploying"; e.tStart = e.now; e.tEnd = e.tSwitch = e.tRollback = e.tV2 = null; e.v2win = []; e.weight = 0; e.stepIdx = 0;
      if (e.strategy === "rolling") rollStep(1, 2); else if (e.strategy === "bluegreen") addS(2, FLEET); else canaryTo(STEPS[0]);
    };
    e.rollback = function () {
      if (e.phase !== "deploying" && e.phase !== "done") return;
      e.phase = "rollback"; e.tRollback = e.now; e.tEnd = null;
      if (e.strategy === "rolling") { rollStep(2, 1); return; }
      e.weight = 0; e.target = 0; delS(2, count(2)); var n = FLEET - count(1); if (n > 0) addS(1, n);
    };
    function advance() {
      if (e.phase === "deploying") {
        if (e.strategy === "rolling") { if (rollStep(1, 2) && !booting(2)) finish("done"); }
        else if (e.strategy === "bluegreen") {
          if (e.tSwitch == null && up(2) === FLEET) { e.weight = 1; e.tSwitch = e.now; }
          else if (e.tSwitch != null && e.now >= e.tSwitch + e.bake) { delS(1, count(1)); finish("done"); }
        } else {
          if (!booting(2) && e.weight !== e.target) { e.weight = e.target; delS(1, Math.max(0, count(1) - (FLEET - count(2)))); e.stepAt = e.now; if (e.target >= 1) { finish("done"); return; } }
          if (e.weight === e.target && e.now >= e.stepAt + e.bake && e.stepIdx < STEPS.length - 1) { e.stepIdx++; canaryTo(STEPS[e.stepIdx]); }
        }
      } else if (e.phase === "rollback") {
        if (e.strategy === "rolling") { if (rollStep(2, 1) && !booting(1)) finish("rolledback"); } else if (!booting(1)) finish("rolledback");
      }
    }
    function request() {
      var a = up(1), n = up(2), ver = e.strategy === "rolling" ? (Math.random() * (a + n) < n ? 2 : 1) : (n && (!a || Math.random() < e.weight) ? 2 : 1);
      var g = ver === 2 ? e.share() : 1 - e.share(), cap = up(ver) / NEEDED, over = g > 0 ? Math.max(0, 1 - cap / g) : 0, why = null;
      if (!up(ver) || Math.random() < over) why = "over"; else if (ver === 2 && Math.random() < e.bug) why = "bug";
      if (why === "over") { e.overload++; e.sec.over++; } else if (why === "bug") { e.bugFail++; e.sec.bug++; } else { e.ok++; e.sec.ok++; }
      if (ver === 2 && why !== "over") e.v2win.push({ t: e.now, fail: why === "bug" });
      return { v: ver, why: why };
    }
    e.tick = function (dt) {
      e.now += dt; advance(); e.acc += e.rate * dt; var out = [];
      while (e.acc >= 1) { e.acc -= 1; out.push(request()); }
      e.v2win = e.v2win.filter(function (h) { return h.t > e.now - GATE.window; });
      if (e.phase === "deploying" && e.tV2 == null && e.share() > 0) e.tV2 = e.now;
      if (e.gate && e.phase === "deploying" && e.tV2 != null && e.now >= e.tV2 + GATE.window && e.v2win.length >= GATE.min && e.v2Errors() > GATE.max) e.rollback();
      e.peak = Math.max(e.peak, e.servers.length); if (e.running()) e.minUp = Math.min(e.minUp, up(1) + up(2));
      if (e.now - e.sec.t >= 1) { e.hist.push({ ok: e.sec.ok, bug: e.sec.bug, over: e.sec.over }); if (e.hist.length > 120) e.hist.shift(); e.sec = { ok: 0, bug: 0, over: 0, t: e.now }; }
      return out;
    };
    return e;
  }

  S.sims.dep = function () {
    var canvas = K.canvas($("#dpCanvas")), events = K.events("dp-events", "Nothing yet. Press Deploy v2.");
    var o = { strategy: "rolling", bug: 0, batch: 2, gate: true, accum: 0 }, prev = {};
    function reset() { o.accum = 0; o.D = makeDeploy(o); o.dots = []; prev = {}; events.clear(); show(); }
    function note() {
      var t = o.D, l = { phase: t.phase, step: t.stepIdx, w: t.weight, v2: t.count(2) };
      if (l.phase !== prev.phase) {
        if (l.phase === "deploying") events.add(t.now, DNAME[t.strategy] + " deploy of v2 started.");
        if (l.phase === "rollback") events.add(t.now, t.gate && t.v2Errors() > GATE.max ? "Health gate: v2 failed " + Math.round(t.v2Errors() * 100) + "% of requests. Rolling back." : "Rolling back to v1.");
        if (l.phase === "done") events.add(t.now, "Done: every user is on v2 after " + t.duration().toFixed(0) + " s.");
        if (l.phase === "rolledback") events.add(t.now, "Back on v1. " + t.bugFail + " requests hit the bug.");
      } else if (t.strategy === "bluegreen" && t.tSwitch != null && prev.w === 0 && l.w === 1) events.add(t.now, "Green fleet ready: router switched 100% of users to v2. Blue kept for " + t.bake + " s.");
      else if (t.strategy === "canary" && l.w !== prev.w && l.w > 0 && l.phase === "deploying") events.add(t.now, "Canary: " + Math.round(l.w * 100) + "% of users now on v2.");
      prev = l;
    }
    function tick(dt) {
      o.D.tick(dt).forEach(function (d) { if (Math.random() < 0.3) o.dots.push({ v: d.v, why: d.why, t: 0, x: 0.12 + Math.random() * 0.76, slot: Math.random() }); });
      o.dots.forEach(function (d) { d.t += dt * 1.5; }); o.dots = o.dots.filter(function (d) { return d.t < 1.4; });
      note(); show();
    }
    function show() {
      var t = o.D; if (!t) return;
      K.stat("dp-bug", String(t.bugFail), t.bugFail ? "bad" : "good"); K.stat("dp-over", String(t.overload), t.overload ? "bad" : "good"); K.stat("dp-peak", String(t.peak), t.peak > FLEET ? "warn" : "good");
      K.stat("dp-time", t.tStart == null ? "–" : t.duration().toFixed(0) + " s" + (t.running() ? "…" : ""), "");
      $("#dp-go").disabled = t.running() || t.count(2) === FLEET; $("#dp-back").disabled = !(t.phase === "deploying" || t.phase === "done"); $("#dp-batch-wrap").hidden = o.strategy !== "rolling";
    }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h, r = o.D;
      if (!w) return;
      K.background(canvas);
      var small = w < 520, gap = small ? 4 : 6, sw = (w - 28 - gap * (FLEET - 1)) / FLEET, sh = small ? 30 : 36, y1 = h * 0.36, y2 = y1 + sh + 10, X = function (i) { return 14 + i * (sw + gap); };
      var c1 = C["c-tcp"] || C.wire, c2 = C["c-tls"] || C.accent, uy = 20, ry = h * 0.17, rw = Math.min(260, w * 0.5), rx = (w - rw) / 2, rh = 24;
      ctx.font = "500 10px " + K.FONT; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = C.muted; ctx.fillText("users", w / 2, uy - 10);
      for (var s = 0; s < 14; s++) K.dot(ctx, { x: w * (0.15 + 0.7 * s / 13), y: uy + 3 }, 3, C.muted, 0.7);
      var sh2 = r.share(); K.rrect(ctx, rx, ry, rw, rh, 6); ctx.fillStyle = C.surface; ctx.fill(); ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.stroke();
      ctx.save(); K.rrect(ctx, rx + 3, ry + 3, rw - 6, rh - 6, 4); ctx.clip(); ctx.fillStyle = c1; ctx.globalAlpha = 0.35; ctx.fillRect(rx + 3, ry + 3, (rw - 6) * (1 - sh2), rh - 6); ctx.fillStyle = c2; ctx.fillRect(rx + 3 + (rw - 6) * (1 - sh2), ry + 3, (rw - 6) * sh2, rh - 6); ctx.restore(); ctx.globalAlpha = 1;
      ctx.fillStyle = C.ink; ctx.font = "600 10px " + K.FONT; ctx.fillText("router · v1 " + Math.round((1 - sh2) * 100) + "% · v2 " + Math.round(sh2 * 100) + "%", w / 2, ry + rh / 2);
      var v1 = r.servers.filter(function (q) { return q.ver === 1; }), v2 = r.servers.filter(function (q) { return q.ver === 2; }), two = r.servers.length > FLEET || r.strategy !== "rolling";
      var cells = two ? v1.map(function (q, i) { return { s: q, x: X(i), y: y1 }; }).concat(v2.map(function (q, i) { return { s: q, x: X(i), y: y2 }; })) : v2.concat(v1).map(function (q, i) { return { s: q, x: X(i), y: y1 }; });
      o.dots.forEach(function (d) {
        var pool = cells.filter(function (q) { return q.s.ver === d.v && q.s.ready <= r.now; }), tg = pool.length ? pool[Math.floor(d.slot * pool.length)] : null;
        var a = { x: w * d.x, y: uy + 6 }, b = { x: w / 2 + (d.x - 0.5) * rw * 0.6, y: ry + rh / 2 }, c = tg ? { x: tg.x + sw / 2, y: tg.y + sh / 2 } : { x: b.x, y: ry + rh + 20 }, f = Math.min(1, d.t);
        var pos = f < 0.4 ? { x: a.x + (b.x - a.x) * f / 0.4, y: a.y + (b.y - a.y) * f / 0.4 } : { x: b.x + (c.x - b.x) * (f - 0.4) / 0.6, y: b.y + (c.y - b.y) * (f - 0.4) / 0.6 };
        var col = d.why === "bug" ? C.bad : d.why === "over" ? C.signal : C.ok;
        if (d.t < 1) K.dot(ctx, pos, 2.3, d.v === 2 && !d.why ? c2 : col, 0.9); else if (d.why) K.xmark(ctx, c, (d.t - 1) / 0.4, col);
      });
      cells.forEach(function (q) {
        var sv = q.s, ready = sv.ready <= r.now, col = sv.ver === 1 ? c1 : c2;
        K.rrect(ctx, q.x, q.y, sw, sh, 5); ctx.fillStyle = col; ctx.globalAlpha = ready ? 0.28 : 0.08; ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = col; ctx.lineWidth = ready ? 1.6 : 1; if (!ready) ctx.setLineDash([3, 3]); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = ready ? C.ink : C.muted; ctx.font = "700 " + (small ? 9 : 10) + "px " + K.FONT; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("v" + sv.ver, q.x + sw / 2, q.y + sh * (ready ? 0.5 : 0.38));
        if (!ready) { ctx.font = "500 8px " + K.FONT; ctx.fillText(Math.ceil(sv.ready - r.now) + "s", q.x + sw / 2, q.y + sh * 0.72); }
      });
      if (two) { ctx.font = "500 9px " + K.FONT; ctx.fillStyle = C.muted; ctx.textAlign = "left"; ctx.textBaseline = "bottom"; ctx.fillText(r.strategy === "bluegreen" ? "blue (v1)" : "v1 servers", 14, y1 - 3); ctx.fillText(r.strategy === "bluegreen" ? "green (v2)" : "v2 servers", 14, y2 - 3); }
      var serving = r.up(1) + r.up(2), ty = (two ? y2 : y1) + sh + 20;
      ctx.font = "500 10px " + K.FONT; ctx.textAlign = "left"; ctx.textBaseline = "top"; ctx.fillStyle = serving < NEEDED ? C.bad : C.muted; ctx.fillText(serving + " of " + FLEET + " servers serving · " + NEEDED + " needed" + (serving < NEEDED ? " · overloaded!" : ""), 14, ty);
      var msg = r.phase === "idle" ? "Everyone is on v1. Pick a strategy and press Deploy v2." : r.phase === "done" ? "Everyone is on v2." : r.phase === "rolledback" ? "Rolled back: everyone is on v1 again." : "";
      if (r.running()) {
        var g = r.gateIn();
        msg = r.phase === "rollback" ? "Rolling back…" : r.strategy === "rolling" ? "Replacing " + r.batch + " at a time: " + r.count(2) + " of " + FLEET + " on v2" : r.strategy === "bluegreen" ? (r.tSwitch == null ? "Booting the green fleet (" + r.up(2) + " of " + FLEET + " ready)…" : "All traffic on green; blue kept " + Math.max(0, r.tSwitch + r.bake - r.now).toFixed(0) + " s more for rollback") : "Canary step " + (r.stepIdx + 1) + " of " + STEPS.length + ": " + Math.round(r.target * 100) + "% of users";
        if (r.phase === "deploying" && r.gate && g != null) msg += g > 0 ? " · gate judges v2 in " + g.toFixed(0) + " s" : " · gate: v2 errors " + Math.round(r.v2Errors() * 100) + "%";
      }
      ctx.fillStyle = C.ink; ctx.fillText(msg, 14, ty + 15);
      var hy = ty + 46, hb = h - 8, hs = r.hist.slice(-60), bw = (w - 28) / 60, mx = Math.max(1, r.rate * 1.1);
      if (hb - hy < 24) return;
      ctx.fillStyle = C.muted; ctx.font = "500 9px " + K.FONT; ctx.textAlign = "right"; ctx.fillText("requests per second: ok / bug / dropped", w - 14, hy - 12);
      hs.forEach(function (q, i) { var x = 14 + i * bw, sc = (hb - hy) / mx, y = hb; [[q.ok, C.ok], [q.bug, C.bad], [q.over, C.signal]].forEach(function (p) { var hh = p[0] * sc; ctx.fillStyle = p[1]; ctx.globalAlpha = 0.7; ctx.fillRect(x, y - hh, bw - 1, hh); y -= hh; }); ctx.globalAlpha = 1; });
    }
    $("#dp-go").addEventListener("click", function () { var t = o.D; if (t.phase === "done" || t.phase === "rolledback") reset(); o.D.start(); show(); });
    $("#dp-back").addEventListener("click", function () { o.D.rollback(); show(); });
    $("#dp-reset").addEventListener("click", reset);
    K.seg("dp-strat", function (v) { o.strategy = v; reset(); });
    K.seg("dp-bugrate", function (v) { o.bug = +v; if (o.D) o.D.bug = +v; });
    K.range("dp-batch", function (v) { return v + (v > 1 ? " servers" : " server"); }, function (v) { o.batch = v; if (o.D) o.D.batch = v; });
    $("#dp-gate").addEventListener("change", function (e) { o.gate = e.target.checked; if (o.D) o.D.gate = o.gate; });
    reset();
    return function (dt) { K.step(o, tick, dt * (K.reduced ? 0.6 : 1)); draw(); };
  };

  // ---- CI/CD pipeline: stages, runners, parallelism, caching and which tests catch which bugs ----
  var STAGES = [{ id: "lint", label: "Lint", mins: 1, early: true }, { id: "unit", label: "Unit tests", mins: 4, early: true }, { id: "build", label: "Build image", mins: 6, cached: 2, early: true }, { id: "integ", label: "Integration", mins: 8 }, { id: "stage", label: "Staging deploy", mins: 2 }, { id: "e2e", label: "End-to-end", mins: 10, optional: true }, { id: "prod", label: "Prod deploy", mins: 3 }];
  var CATCH = [["unit", 0.5], ["integ", 0.25], ["e2e", 0.15], [null, 0.1]];   // where a buggy commit would be caught; null = never
  function makePipeline(o) {
    var n = { runners: o.runners, parallel: o.parallel, cache: o.cache, e2e: o.e2e, rate: o.rate, bugRate: 0.2, now: 0, acc: 0, seq: 0, queue: [], running: [], done: [], shipped: 0, caught: { unit: 0, integ: 0, e2e: 0 }, escaped: 0, leadSum: 0, waitSum: 0 };
    var dur = function (s) { return s.id === "build" && n.cache ? s.cached : s.mins; };
    n.plan = function () {
      var st = STAGES.filter(function (s) { return n.e2e || !s.optional; }), t = 0, out = [];
      if (n.parallel) { var early = st.filter(function (g) { return g.early; }); early.forEach(function (g) { out.push(Object.assign({}, g, { from: 0, to: dur(g) })); }); t = Math.max.apply(null, early.map(dur)); }
      st.forEach(function (d) { if (n.parallel && d.early) return; out.push(Object.assign({}, d, { from: t, to: t + dur(d) })); t += dur(d); });
      return out;
    };
    n.runTime = function () { return Math.max.apply(null, n.plan().map(function (s) { return s.to; })); };
    n.push = function (bug) {
      if (bug == null) bug = Math.random() < n.bugRate;
      var at = null; if (bug) { var d = Math.random(); for (var i = 0; i < CATCH.length; i++) { if (d < CATCH[i][1]) { at = CATCH[i][0]; break; } d -= CATCH[i][1]; } }
      var c = { id: ++n.seq, at: n.now, bug: bug, catchAt: at }; n.queue.push(c); return c;
    };
    function dispatch() {
      while (n.queue.length && n.running.length < n.runners) {
        var c = n.queue.shift(), plan = n.plan(), hit = c.catchAt && plan.find(function (g) { return g.id === c.catchAt; }), end = hit ? hit.to : Math.max.apply(null, plan.map(function (g) { return g.to; }));
        n.running.push({ c: c, start: n.now, plan: plan, end: end, fail: hit ? hit.id : null, parallel: n.parallel });
      }
    }
    function finish() {
      n.running.filter(function (r) { return n.now >= r.start + r.end; }).forEach(function (r) {
        n.running.splice(n.running.indexOf(r), 1); var c = r.c; n.waitSum += r.start - c.at;
        if (r.fail) { n.caught[r.fail]++; n.done.push({ id: c.id, at: c.at, bug: c.bug, result: "caught", stage: r.fail, t: n.now }); }
        else { n.shipped++; n.leadSum += n.now - c.at; if (c.bug) n.escaped++; n.done.push({ id: c.id, at: c.at, bug: c.bug, result: c.bug ? "escaped" : "shipped", t: n.now }); }
        if (n.done.length > 40) n.done.shift();
      });
    }
    n.leadTime = function () { return n.shipped ? n.leadSum / n.shipped : 0; };
    n.tick = function (dt) { n.now += dt; n.acc += dt * n.rate / 60; while (n.acc >= 1) { n.acc -= 1; n.push(); } finish(); dispatch(); };
    return n;
  }

  S.sims.cicd = function () {
    var canvas = K.canvas($("#ciCanvas")), events = K.events("ci-events", "Nothing yet. Commits are on their way.");
    var a = { rate: 4, runners: 2, parallel: false, cache: false, e2e: true, accum: 0, speed: 2, lastQ: 0, lastT: -1 };
    var label = function (id) { return STAGES.find(function (s) { return s.id === id; }).label; };
    function reset() { a.P = makePipeline(a); a.lastQ = 0; a.lastT = -1; events.clear(); show(); }
    function sync() { var e = a.P; e.rate = a.rate; e.runners = a.runners; e.parallel = a.parallel; e.cache = a.cache; e.e2e = a.e2e; $("#ci-time").textContent = "One run now takes " + e.runTime() + " min, so " + a.runners + " runner" + (a.runners > 1 ? "s" : "") + " can finish about " + (a.runners * 60 / e.runTime()).toFixed(1) + " commits an hour."; }
    function tick(dt) {
      var l = a.P; l.tick(dt * a.speed);
      l.done.filter(function (t) { return t.t > a.lastT; }).forEach(function (t) {
        if (t.result === "caught") events.add(t.t, "Commit #" + t.id + ": bug caught by " + label(t.stage) + ", sent back to its developer.");
        else if (t.result === "escaped") events.add(t.t, "Commit #" + t.id + " shipped with a bug the pipeline did not test for. Users hit it.");
        else if (t.id % 3 === 0) events.add(t.t, "Commit #" + t.id + " is live, " + Math.round(t.t - t.at) + " min after it was pushed.");
      });
      a.lastT = l.now;
      if (l.queue.length >= 8 && a.lastQ < 8) events.add(l.now, l.queue.length + " commits are waiting for a runner. Pushes come in faster than the pipeline finishes them.");
      a.lastQ = l.queue.length;
    }
    function show() {
      var e = a.P, lead = e.leadTime(), caught = e.caught.unit + e.caught.integ + e.caught.e2e;
      K.stat("ci-lead", e.shipped ? Math.round(lead) + " min" : "–", lead > 90 ? "bad" : lead > 45 ? "warn" : "good"); K.stat("ci-queue", String(e.queue.length), e.queue.length > 5 ? "bad" : e.queue.length ? "warn" : "good");
      K.stat("ci-caught", String(caught), ""); K.stat("ci-esc", String(e.escaped), e.escaped ? "bad" : "good");
    }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h;
      if (!w) return;
      K.background(canvas);
      var t = a.P, pad = 14, lane0 = pad + 70 + 10, lane1 = w - pad, plan = t.plan(), total = t.runTime(), X = function (m) { return lane0 + (lane1 - lane0) * m / Math.max(total, 34); };
      var rows = Math.max(t.runners, t.running.length, 1), rh = Math.min(40, (h * 0.62 - 40) / rows - 6), top = 40;
      ctx.font = "500 10px " + K.FONT; ctx.textAlign = "left"; ctx.textBaseline = "bottom"; ctx.fillStyle = C.muted; ctx.fillText("queue", pad, top - 6); ctx.fillText("runners · one run = " + total + " min", lane0, top - 6);
      t.queue.slice(0, 24).forEach(function (c, i) { K.dot(ctx, { x: pad + 8 + (i % 4) * 16, y: top + 8 + Math.floor(i / 4) * 16 }, 5, C.wire, 0.85); });
      if (t.queue.length > 24) { ctx.fillStyle = C.bad; ctx.textBaseline = "top"; ctx.fillText("+" + (t.queue.length - 24), pad, top + 100); }
      for (var m = 0; m < rows; m++) {
        var y = top + m * (rh + 6), run = t.running[m], earlyIds = STAGES.filter(function (q) { return q.early; });
        (run ? run.plan : plan).forEach(function (g) {
          var par = (run ? run.parallel : t.parallel) && g.early, idx = par ? earlyIds.findIndex(function (q) { return q.id === g.id; }) : 0, ch = par ? (rh - 4) / 3 : rh, yy = y + (par ? idx * (ch + 2) : 0);
          K.rrect(ctx, X(g.from) + 1, yy, X(g.to) - X(g.from) - 2, ch, 4);
          var fill = C.surface, al = 1;
          if (run) { var el = t.now - run.start; if (run.fail === g.id && el >= g.to - 1e-6) { fill = C.bad; al = 0.45; } else if (el >= g.to) { fill = C.ok; al = 0.35; } else if (el > g.from) { fill = C.signal; al = 0.35; } }
          ctx.fillStyle = fill; ctx.globalAlpha = al; ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = C.line; ctx.stroke();
          if (X(g.to) - X(g.from) > 22 && ch >= 12) { ctx.fillStyle = C.ink; ctx.font = "500 9px " + K.FONT; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(clipLabel(ctx, g.label, X(g.to) - X(g.from) - 6), (X(g.from) + X(g.to)) / 2, yy + ch / 2); }
        });
        if (run) {
          var pos = Math.min(t.now - run.start, run.end); ctx.strokeStyle = run.c.bug ? C.bad : C.ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(X(pos), y - 2); ctx.lineTo(X(pos), y + rh + 2); ctx.stroke(); ctx.lineWidth = 1;
          ctx.fillStyle = C.muted; ctx.font = "500 9px " + K.FONT; ctx.textAlign = "right"; ctx.textBaseline = "middle"; ctx.fillText("#" + run.c.id, lane0 - 4, y + rh / 2);
        }
      }
      var ry = top + rows * (rh + 6) + 22;
      ctx.font = "500 10px " + K.FONT; ctx.textAlign = "left"; ctx.textBaseline = "bottom"; ctx.fillStyle = C.muted; ctx.fillText(clipLabel(ctx, "latest results: green shipped · amber caught by a test · red bug reached users", w - 2 * pad), pad, ry);
      t.done.slice(-30).forEach(function (d, i) { var c = d.result === "shipped" ? C.ok : d.result === "caught" ? C.signal : C.bad, bw = (w - 2 * pad) / 30; K.rrect(ctx, pad + i * bw, ry + 6, bw - 3, 16, 3); ctx.fillStyle = c; ctx.globalAlpha = 0.6; ctx.fill(); ctx.globalAlpha = 1; });
      ctx.fillStyle = C.ink; ctx.textAlign = "right"; ctx.fillText(String(Math.floor(t.now / 60)).padStart(2, "0") + ":" + String(Math.floor(t.now % 60)).padStart(2, "0") + " into the workday", w - pad, top - 6);
    }
    function clipLabel(ctx, s, wd) { if (ctx.measureText(s).width <= wd) return s; while (s.length > 1 && ctx.measureText(s + "…").width > wd) s = s.slice(0, -1); return s + "…"; }
    $("#ci-push").addEventListener("click", function () { var c = a.P.push(true); events.add(a.P.now, "Commit #" + c.id + " pushed with a bug" + (c.catchAt ? " that " + label(c.catchAt) + " will catch" : " no test covers") + "."); });
    $("#ci-reset").addEventListener("click", function () { reset(); sync(); });
    K.range("ci-rate", function (v) { return v + " / h"; }, function (v) { a.rate = v; if (a.P) sync(); });
    K.range("ci-run", String, function (v) { a.runners = v; if (a.P) sync(); });
    [["ci-par", "parallel"], ["ci-cache", "cache"], ["ci-e2e", "e2e"]].forEach(function (p) { $("#" + p[0]).addEventListener("change", function (e) { a[p[1]] = e.target.checked; sync(); }); });
    reset(); sync();
    return function (dt) { K.step(a, tick, dt); show(); draw(); };
  };

  // ---- Docker images: layered build cache, Dockerfile order, base image size, multi-stage builds ----
  var BASE = { full: { label: "node:22 (full)", mb: 400 }, slim: { label: "node:22-slim", mb: 80 }, alpine: { label: "node:22-alpine", mb: 45 } };
  var LINE = {
    from: function (b) { return { cmd: "FROM " + BASE[b].label.split(" ")[0], secs: 0, mb: BASE[b].mb, input: "base" }; },
    wd: function () { return { cmd: "WORKDIR /app", secs: 0, mb: 0, input: null }; },
    pkg: function () { return { cmd: "COPY package*.json ./", secs: 1, mb: 0.1, input: "deps" }; },
    ci: function () { return { cmd: "RUN npm ci", secs: 45, mb: 220, input: null }; },
    src: function () { return { cmd: "COPY . .", secs: 2, mb: 6, input: "code" }; },
    build: function () { return { cmd: "RUN npm run build", secs: 25, mb: 12, input: null }; },
    rt: function (b) { return { cmd: "FROM " + BASE[b].label.split(" ")[0] + " AS runtime", secs: 0, mb: BASE[b].mb, input: "base", stage: 2 }; },
    prod: function () { return { cmd: "RUN npm ci --omit=dev", secs: 20, mb: 60, input: "deps", stage: 2 }; },
    dist: function () { return { cmd: "COPY --from=build /app/dist ./dist", secs: 1, mb: 8, input: "code", stage: 2 }; }
  };
  function dockerfile(o) {
    var names = o.order === "good" ? ["from", "wd", "pkg", "ci", "src", "build"] : ["from", "wd", "src", "ci", "build"];
    var lines = names.map(function (k) { var l = LINE[k](o.base); l.k = k; return l; });
    if (o.order === "bad") lines.find(function (l) { return l.k === "src"; }).input = "code+deps";   // COPY . . brings in package.json too
    if (o.multi) { var rt = LINE.rt(o.base === "full" ? "slim" : o.base); rt.k = "rt"; var pr = LINE.prod(); pr.k = "prod"; var di = LINE.dist(); di.k = "dist"; lines.push(rt, pr, di); }
    return lines;
  }
  function makeDocker(o) {
    var t = { opts: Object.assign({ order: "good", base: "full", multi: false }, o), ver: { code: 1, deps: 1 }, cache: new Set(), registry: new Set(), node: new Set(), builds: 0, last: null, history: [] };
    var inKey = function (l) { return l.input ? (l.input === "base" ? "b:" + l.cmd : l.input.split("+").map(function (n) { return n + t.ver[n]; }).join("+")) : ""; };
    t.editCode = function () { t.ver.code++; }; t.addDep = function () { t.ver.deps++; }; t.set = function (v) { Object.assign(t.opts, v); };
    t.build = function () {
      var prev = { 1: "", 2: "" }, total = 0, out = [];
      dockerfile(t.opts).forEach(function (l) {
        var st = l.stage || 1, key = prev[st] + "|" + l.cmd + "#" + inKey(l); prev[st] = key;
        var cached = t.cache.has(key); t.cache.add(key);
        var tm = cached ? 0 : l.secs + (l.input === "base" ? l.mb / 100 : 0); total += tm;
        out.push(Object.assign({}, l, { key: key, cached: cached, t: tm }));
      });
      var fin = out.filter(function (r) { return (r.stage || 1) === (t.opts.multi ? 2 : 1); }), size = fin.reduce(function (a, r) { return a + r.mb; }, 0);
      var push = fin.filter(function (r) { return !t.registry.has(r.key); }).reduce(function (a, r) { return a + r.mb; }, 0);
      fin.forEach(function (r) { t.registry.add(r.key); }); t.builds++;
      t.last = { layers: out, final: fin, secs: total, size: size, push: push }; return t.last;
    };
    t.pull = function () { if (!t.last) return 0; var n = t.last.final.filter(function (r) { return !t.node.has(r.key); }).reduce(function (a, r) { return a + r.mb; }, 0); t.last.final.forEach(function (r) { t.node.add(r.key); }); return n; };
    t.freshServer = function () { t.node = new Set(); };
    return t;
  }

  S.sims.dock = function () {
    var canvas = K.canvas($("#dkCanvas")), events = K.events("dk-events", "Nothing yet. Edit the code and build.");
    var d = makeDocker({ order: "bad" }); d.build(); d.pull();
    var anim = null, clock = 0, lastPull = 0;
    var mb = function (v) { return v >= 100 ? Math.round(v) + " MB" : v >= 1 ? v.toFixed(0) + " MB" : v > 0 ? "<1 MB" : "0 MB"; };
    function build(why) {
      var r = d.build(), pulled = d.pull(); anim = { t: 0 }; var rb = r.layers.filter(function (l) { return !l.cached; });
      events.add(clock, why + ": " + rb.length + " of " + r.layers.length + " layers rebuilt in " + Math.round(r.secs) + " s" + (rb.some(function (l) { return l.k === "ci"; }) ? " (npm ci ran again)" : "") + ". Pushed " + mb(r.push) + ", server pulled " + mb(pulled) + ".");
      lastPull = pulled; show();
    }
    function show() {
      var l = d.last;
      K.stat("dk-time", Math.round(l.secs) + " s", l.secs > 60 ? "bad" : l.secs > 20 ? "warn" : "good"); K.stat("dk-size", mb(l.size), l.size > 500 ? "bad" : l.size > 200 ? "warn" : "good");
      K.stat("dk-push", mb(l.push), ""); K.stat("dk-pull", mb(lastPull), "");
    }
    function draw(dt) {
      clock += dt; if (anim) anim.t += dt;
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h;
      if (!w) return;
      K.background(canvas);
      var l = d.last, layers = l.layers, pad = 14, top = 30, lh = Math.min(30, (h - top - 30) / layers.length - 4), multi = d.opts.multi, reveal = anim ? anim.t / 0.25 : layers.length;
      ctx.font = "500 10px " + K.FONT; ctx.textAlign = "left"; ctx.textBaseline = "bottom"; ctx.fillStyle = C.muted; ctx.fillText("Dockerfile · build #" + d.builds + " · grey = reused from cache, coloured = rebuilt", pad, top - 8);
      var bw = Math.min(300, w * 0.52), gx = pad + bw + 8, gw = w - pad - gx;
      layers.forEach(function (ly, i) {
        var y = top + i * (lh + 4), shipped = (ly.stage || 1) === (multi ? 2 : 1), shown = i < reveal, rebuilt = !ly.cached && shown;
        if (multi && i > 0 && (ly.stage || 1) !== (layers[i - 1].stage || 1)) { ctx.strokeStyle = C.line; ctx.setLineDash([4, 3]); ctx.beginPath(); ctx.moveTo(pad, y - 2); ctx.lineTo(w - pad, y - 2); ctx.stroke(); ctx.setLineDash([]); }
        K.rrect(ctx, pad, y, bw, lh, 5); ctx.fillStyle = rebuilt ? C.signal : C.surface; ctx.globalAlpha = rebuilt ? 0.3 : 1; ctx.fill(); ctx.globalAlpha = 1;
        ctx.strokeStyle = shipped ? (C["c-tls"] || C.accent) : C.line; ctx.lineWidth = shipped ? 1.5 : 1; ctx.stroke(); ctx.lineWidth = 1;
        ctx.fillStyle = shown ? C.ink : C.muted; ctx.font = "500 " + (w < 520 ? 9 : 10) + "px ui-monospace, monospace"; ctx.textBaseline = "middle"; ctx.fillText(ly.cmd.length > 40 ? ly.cmd.slice(0, 39) + "…" : ly.cmd, pad + 8, y + lh / 2);
        if (shown) {
          var tk = Math.min(1, ly.t / 45), sk = Math.min(1, ly.mb / 400), hb = (lh - 6) / 2;
          ctx.fillStyle = C.signal; ctx.globalAlpha = 0.7; ctx.fillRect(gx, y + 2, gw * 0.5 * tk, hb); ctx.fillStyle = C["c-tls"] || C.accent; ctx.globalAlpha = shipped ? 0.7 : 0.25; ctx.fillRect(gx, y + 4 + hb, gw * 0.5 * sk, hb); ctx.globalAlpha = 1;
          ctx.fillStyle = C.muted; ctx.font = "500 9px " + K.FONT; ctx.textAlign = "left"; ctx.fillText((ly.cached ? "cached" : Math.round(ly.t) + " s") + " · " + mb(ly.mb) + (shipped ? "" : " (build stage only)"), gx + gw * 0.52, y + lh / 2);
        }
      });
      var fy = top + layers.length * (lh + 4) + 14; ctx.font = "500 10px " + K.FONT; ctx.fillStyle = C.ink; ctx.textAlign = "left"; ctx.textBaseline = "middle";
      ctx.fillText("Shipped image = " + (multi ? "the runtime stage only" : "every layer above") + ": " + mb(l.size) + ".", pad, fy); ctx.fillStyle = C.muted; ctx.fillText("Amber bar = build time, purple bar = layer size.", pad, fy + 16);
    }
    $("#dk-code").addEventListener("click", function () { d.editCode(); build("Code edited"); });
    $("#dk-dep").addEventListener("click", function () { d.addDep(); build("Package added"); });
    $("#dk-fresh").addEventListener("click", function () { d.freshServer(); var n = d.pull(); lastPull = n; events.add(clock, "A new server pulled the whole image: " + mb(n) + ". Smaller images start faster on new nodes."); show(); });
    K.seg("dk-order", function (v) { d.set({ order: v }); build(v === "good" ? "Reordered: package.json first" : "Reordered: everything copied first"); });
    K.seg("dk-base", function (v) { d.set({ base: v }); build("Base changed to " + BASE[v].label); });
    $("#dk-multi").addEventListener("change", function (e) { d.set({ multi: e.target.checked }); build(e.target.checked ? "Multi-stage on" : "Multi-stage off"); });
    events.clear(); show();
    return function (dt) { draw(dt); };
  };

  // ---- Kubernetes: scheduler placement, crash restarts, node failure detection and eviction ----
  var NODE_CPU = 4;
  function makeCluster(o) {
    var t = { replicas: o.replicas, cpu: o.cpu, strategy: o.strategy, start: 3, grace: o.grace, now: 0, nodes: [], pods: [], seq: 0, nodeSeq: 0, restarts: 0, evicted: 0, downSecs: 0, hist: [], sec: { t: 0, up: 0, k: 0 }, log: [] };
    var newNode = function () { t.nodes.push({ id: ++t.nodeSeq, up: true, downAt: null, gone: false }); };
    for (var i = 0; i < 4; i++) newNode();
    var live = function () { return t.pods.filter(function (p) { return p.state !== "gone"; }); };
    t.used = function (n) { return t.pods.filter(function (p) { return p.node === n.id && p.state !== "gone" && p.state !== "pending"; }).reduce(function (a, p) { return a + p.cpu; }, 0); };
    t.free = function (n) { return NODE_CPU - t.used(n); };
    t.nodeOf = function (id) { return t.nodes.find(function (n) { return n.id === id; }); };
    t.serving = function () { return t.pods.filter(function (p) { return p.state === "running" && t.nodeOf(p.node).up; }).length; };
    t.pending = function () { return t.pods.filter(function (p) { return p.state === "pending"; }).length; };
    t.onNode = function (n) { return t.pods.filter(function (p) { return p.node === n.id && p.state !== "gone" && p.state !== "pending"; }); };
    t.readyNodes = function () { return t.nodes.filter(function (n) { return n.up && !n.gone; }); };
    t.addNode = function () { newNode(); t.log.push({ t: t.now, msg: "Node " + t.nodeSeq + " joined the cluster." }); };
    t.killBusiest = function () {
      var r = t.readyNodes(); if (!r.length) return null;
      var n = r.reduce(function (a, b) { return t.onNode(b).length > t.onNode(a).length ? b : a; });
      n.up = false; n.downAt = t.now; t.log.push({ t: t.now, msg: "Node " + n.id + " died with " + t.onNode(n).length + " pods on it." }); return n;
    };
    t.crashPod = function () { var p = t.pods.find(function (x) { return x.state === "running"; }); if (!p) return null; p.state = "starting"; p.readyAt = t.now + t.start; t.restarts++; t.log.push({ t: t.now, msg: "A pod crashed; kubelet restarts it on node " + p.node + "." }); return p; };
    function pickNode(pod) {   // spread: emptiest node that fits; bin-pack: fullest node that fits
      var c = t.readyNodes().filter(function (n) { return t.free(n) >= pod.cpu - 1e-9; });
      return c.length ? c.reduce(function (a, b) { var fa = t.free(a), fb = t.free(b); return t.strategy === "spread" ? (fb > fa ? b : a) : (fb < fa ? b : a); }) : null;
    }
    function reconcile() {
      t.nodes.forEach(function (n) {
        if (!n.up && !n.gone && t.now >= n.downAt + t.grace) { n.gone = true; var ps = t.onNode(n); ps.forEach(function (p) { p.state = "gone"; }); t.evicted += ps.length; t.log.push({ t: t.now, msg: "Control plane marked node " + n.id + " NotReady and evicted " + ps.length + " pods." }); }
      });
      var cur = live();
      while (cur.length < t.replicas) { t.pods.push({ id: ++t.seq, state: "pending", node: null, cpu: t.cpu, readyAt: null }); cur = live(); }
      if (cur.length > t.replicas) cur.sort(function (a, b) { return (b.state === "pending" ? 1 : 0) - (a.state === "pending" ? 1 : 0) || b.id - a.id; }).slice(0, cur.length - t.replicas).forEach(function (p) { p.state = "gone"; });
      t.pods.filter(function (p) { return p.state === "pending"; }).forEach(function (p) { var n = pickNode(p); if (n) { p.node = n.id; p.state = "starting"; p.readyAt = t.now + t.start; } });
      t.pods.forEach(function (p) { if (p.state === "starting" && t.now >= p.readyAt) p.state = "running"; });
      t.pods = t.pods.filter(function (p) { return p.state !== "gone"; });
    }
    t.setReplicas = function (n) { t.replicas = n; };
    t.tick = function (dt) {
      t.now += dt; reconcile(); var n = t.serving(); if (n < t.replicas) t.downSecs += dt * (t.replicas - n);
      var s = t.sec; s.up += n; s.k++; if (t.now - s.t >= 1) { t.hist.push({ up: s.up / s.k, want: t.replicas }); if (t.hist.length > 120) t.hist.shift(); t.sec = { t: t.now, up: 0, k: 0 }; }
    };
    reconcile(); t.pods.forEach(function (p) { if (p.state === "starting") p.state = "running"; });   // start with everything already running
    return t;
  }

  S.sims.k8s = function () {
    var canvas = K.canvas($("#k8Canvas")), events = K.events("k8-events", "Nothing yet. Try killing a node.");
    var a = { replicas: 6, cpu: 1, strategy: "spread", grace: 8, accum: 0, seen: 0, wasPending: 0 };
    function reset() { a.K = makeCluster(a); a.seen = 0; a.wasPending = 0; events.clear(); show(); }
    function tick(dt) {
      var c = a.K; c.tick(dt);
      while (a.seen < c.log.length) { var n = c.log[a.seen++]; events.add(n.t, n.msg); }
      var p = c.pending(); if (p && !a.wasPending) events.add(c.now, p + " pod" + (p > 1 ? "s" : "") + " Pending: no node has " + c.cpu + " CPU free."); a.wasPending = p;
    }
    function show() {
      var e = a.K, up = e.serving();
      K.stat("k8-up", up + " / " + e.replicas, up < e.replicas ? "bad" : "good"); K.stat("k8-pend", String(e.pending()), e.pending() ? "warn" : "good");
      K.stat("k8-down", e.downSecs.toFixed(0), e.downSecs ? "bad" : "good"); K.stat("k8-ev", String(e.evicted), ""); $("#k8-kill").disabled = !e.readyNodes().length;
    }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h;
      if (!w) return;
      K.background(canvas);
      var n = a.K, pad = 14, nodes = n.nodes.filter(function (x) { return !x.gone; }), cols = w < 560 ? 2 : Math.min(4, Math.max(3, nodes.length)), rows = Math.ceil(nodes.length / cols), gap = 10, nw = (w - 2 * pad - gap * (cols - 1)) / cols, top = 30, nh = Math.min(280, (h - top - 70) / rows - gap);
      ctx.font = "500 10px " + K.FONT; ctx.textAlign = "left"; ctx.textBaseline = "bottom"; ctx.fillStyle = C.muted;
      ctx.fillText(clipTxt(ctx, "control plane: want " + n.replicas + " pods × " + n.cpu + " CPU · scheduler: " + (n.strategy === "spread" ? "emptiest node first" : "fullest node that fits"), w - 2 * pad), pad, top - 8);
      nodes.forEach(function (nd, i) {
        var x = pad + (i % cols) * (nw + gap), y = top + Math.floor(i / cols) * (nh + gap), dead = !nd.up;
        K.rrect(ctx, x, y, nw, nh, 8); ctx.fillStyle = C.surface; ctx.globalAlpha = dead ? 0.4 : 1; ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = dead ? C.bad : C.line; ctx.lineWidth = dead ? 1.5 : 1; if (dead) ctx.setLineDash([4, 3]); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = dead ? C.bad : C.ink; ctx.font = "600 10px " + K.FONT; ctx.textBaseline = "top";
        ctx.fillText(clipTxt(ctx, "node " + nd.id + (dead ? (n.now < nd.downAt + n.grace ? " · down, noticed in " + Math.ceil(nd.downAt + n.grace - n.now) + " s" : "") : " · " + n.free(nd) + " of " + NODE_CPU + " CPU free"), nw - 16), x + 8, y + 7);
        var slots = NODE_CPU * 2, sg = 3, sx = x + 8, sy = y + 24, sw = (nw - 16 - sg * (slots - 1)) / slots, sH = nh - 32;
        for (var k = 0; k < slots; k++) { K.rrect(ctx, sx + k * (sw + sg), sy, sw, sH, 3); ctx.strokeStyle = C.grid; ctx.stroke(); }
        var used = 0;
        n.onNode(nd).forEach(function (p) {
          var sl = p.cpu * 2, px = sx + used * (sw + sg), pw = sl * sw + (sl - 1) * sg; used += sl;
          var col = dead ? C.bad : p.state === "running" ? (C["c-tls"] || C.accent) : C.signal;
          K.rrect(ctx, px, sy, pw, sH, 4); ctx.fillStyle = col; ctx.globalAlpha = dead ? 0.2 : p.state === "running" ? 0.45 : 0.2; ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = col; if (p.state !== "running") ctx.setLineDash([3, 3]); ctx.stroke(); ctx.setLineDash([]);
          ctx.fillStyle = C.ink; ctx.font = "600 9px " + K.FONT; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          var lab = dead ? "lost" : p.state === "running" ? (pw > 34 ? "pod " + p.id : String(p.id)) : "start"; if (ctx.measureText(lab).width < pw - 2) ctx.fillText(lab, px + pw / 2, sy + sH / 2); ctx.textAlign = "left";
        });
      });
      var qy = top + rows * (nh + gap) + 14, pend = n.pods.filter(function (p) { return p.state === "pending"; });
      ctx.font = "500 10px " + K.FONT; ctx.textBaseline = "middle"; ctx.fillStyle = pend.length ? C.signal : C.muted;
      ctx.fillText(clipTxt(ctx, pend.length ? "Pending (" + pend.length + "): waiting for a node with " + n.cpu + " CPU free" : "Pending: none", w - 2 * pad), pad, qy);
      pend.slice(0, Math.floor((w - 2 * pad) / 22)).forEach(function (p, i) { K.rrect(ctx, pad + i * 22, qy + 10, 18, 18, 4); ctx.strokeStyle = C.signal; ctx.setLineDash([3, 2]); ctx.stroke(); ctx.setLineDash([]); });
    }
    function clipTxt(ctx, s, wd) { if (ctx.measureText(s).width <= wd) return s; while (s.length > 1 && ctx.measureText(s + "…").width > wd) s = s.slice(0, -1); return s + "…"; }
    $("#k8-kill").addEventListener("click", function () { a.K.killBusiest(); show(); });
    $("#k8-crash").addEventListener("click", function () { a.K.crashPod(); show(); });
    $("#k8-add").addEventListener("click", function () { a.K.addNode(); show(); });
    $("#k8-reset").addEventListener("click", reset);
    K.range("k8-rep", function (v) { return v + (v > 1 ? " pods" : " pod"); }, function (v) { a.replicas = v; if (a.K) { a.K.setReplicas(v); if (v > a.K.pods.length) events.add(a.K.now, "Scaled to " + v + " replicas."); } });
    K.seg("k8-cpu", function (v) { a.cpu = +v; reset(); });
    K.seg("k8-strat", function (v) { a.strategy = v; reset(); });
    K.range("k8-grace", function (v) { return v + " s"; }, function (v) { a.grace = v; if (a.K) a.K.grace = v; });
    reset();
    return function (dt) { K.step(a, tick, dt * (K.reduced ? 0.6 : 1)); show(); draw(); };
  };

  // ---- Infrastructure as code: plan vs real cloud, drift, destructive replacement, state locking ----
  var APPLY_SECS = { create: 20, update: 8, replace: 40, destroy: 6 }, OPSYM = { create: "+", update: "~", replace: "-/+", destroy: "-" };
  function makeInfra() {
    var t = { code: { servers: 3, size: "small", port22: false, db: "pg15" }, cloud: [], seq: 0, now: 0, applies: [], lock: true, log: [], dataLost: 0, orphans: 0, drifts: 0 };
    var add = function (type, o) { var r = Object.assign({ id: ++t.seq, type: type }, o); t.cloud.push(r); return r; };
    for (var i = 0; i < t.code.servers; i++) add("server", { name: "web-" + (i + 1), size: t.code.size, managed: true });
    add("firewall", { name: "web-fw", port22: false, managed: true }); add("db", { name: "main-db", engine: t.code.db, managed: true, rows: 1000 });
    t.byName = function (n) { return t.cloud.find(function (x) { return x.name === n; }); };
    t.servers = function () { return t.cloud.filter(function (x) { return x.type === "server"; }); };
    t.set = function (v) { Object.assign(t.code, v); };
    t.drift = function (kind) {   // someone changes the cloud by hand
      t.drifts++;
      if (kind === "resize") { var n = t.byName("web-1"); if (n) n.size = n.size === "large" ? "small" : "large"; }
      else if (kind === "port") { var f = t.byName("web-fw"); if (f) f.port22 = true; }
      else if (kind === "delete") { var l = t.servers().filter(function (x) { return x.managed; }).slice(-1)[0]; if (l) t.cloud.splice(t.cloud.indexOf(l), 1); }
    };
    t.plan = function () {
      var out = [], c = t.code, i;
      for (i = 0; i < c.servers; i++) { var name = "web-" + (i + 1), o = t.byName(name); if (o) { if (o.size !== c.size) out.push({ op: "update", name: name, type: "server", why: "size " + o.size + " → " + c.size }); } else out.push({ op: "create", name: name, type: "server", why: "missing" }); }
      t.servers().forEach(function (s) { if (s.managed && +s.name.split("-")[1] > c.servers) out.push({ op: "destroy", name: s.name, type: "server", why: "not in code" }); });
      var fw = t.byName("web-fw"); if (fw && fw.port22 !== c.port22) out.push({ op: "update", name: "web-fw", type: "firewall", why: "port 22 " + (fw.port22 ? "open → closed" : "closed → open") });
      var db = t.byName("main-db"); if (db && db.engine !== c.db) out.push({ op: "replace", name: "main-db", type: "db", why: db.engine + " → " + c.db + " forces a new database" });
      return out;
    };
    t.apply = function () {
      if (t.lock && t.applies.some(function (x) { return !x.done; })) return null;
      var plan = t.plan(), a = { id: t.applies.length + 1, plan: plan, i: 0, next: t.now + (plan[0] ? APPLY_SECS[plan[0].op] : 0), done: !plan.length, started: t.now };
      t.applies.push(a); return a;
    };
    function run(ch) {
      var c = t.code;
      if (ch.op === "create") { if (t.byName(ch.name)) { add("server", { name: ch.name + "-dup" + t.seq, size: c.size, managed: false }); t.orphans++; } else add("server", { name: ch.name, size: c.size, managed: true }); }   // two applies both created it: one copy is unmanaged
      else if (ch.op === "update") { var l = t.byName(ch.name); if (l) { if (l.type === "server") l.size = c.size; else l.port22 = c.port22; } }
      else if (ch.op === "destroy") { var d = t.byName(ch.name); if (d) t.cloud.splice(t.cloud.indexOf(d), 1); }
      else if (ch.op === "replace") { var r = t.byName(ch.name); if (r) { t.dataLost += r.rows; r.engine = c.db; r.rows = 0; } }
      t.log.push({ t: t.now, msg: ch.op + " " + ch.name });
    }
    t.busy = function () { return t.applies.some(function (x) { return !x.done; }); };
    t.current = function () { return t.applies.filter(function (x) { return !x.done; }).map(function (a) { return { a: a, ch: a.plan[a.i], left: a.next - t.now }; }); };
    t.tick = function (dt) {
      t.now += dt;
      t.applies.forEach(function (a) {
        if (a.done) return;
        while (!a.done && t.now >= a.next) { run(a.plan[a.i]); a.i++; if (a.i >= a.plan.length) { a.done = true; a.ended = t.now; } else a.next = t.now + APPLY_SECS[a.plan[a.i].op]; }
      });
    };
    return t;
  }

  S.sims.iac = function () {
    var canvas = K.canvas($("#iaCanvas")), events = K.events("ia-events", "Nothing yet. Edit the code or the console.");
    var d = { accum: 0, seenLog: 0, doneSeen: {} };
    function reset() {
      d.X = makeInfra(); d.seenLog = 0; d.doneSeen = {}; events.clear();
      K.setRange("ia-n", 3); K.setSeg("ia-size", "small"); K.setSeg("ia-db", "pg15"); $("#ia-lock").checked = true; show();
    }
    function tick(dt) {
      var o = d.X; o.tick(dt);
      while (d.seenLog < o.log.length) { var c = o.log[d.seenLog++]; if (c.msg.indexOf("replace") === 0) events.add(c.t, "Replaced main-db: the old database was destroyed with its data, and an empty one created."); }
      o.applies.forEach(function (a) { if (a.done && !d.doneSeen[a.id]) { d.doneSeen[a.id] = 1; events.add(o.now, "Apply #" + a.id + " finished: " + a.plan.length + " change" + (a.plan.length === 1 ? "" : "s") + " made." + (o.orphans ? " " + o.orphans + " duplicate server" + (o.orphans > 1 ? "s" : "") + " the code does not know about." : "")); } });
    }
    function show() {
      var e = d.X, pl = e.plan();
      K.stat("ia-plan", String(pl.length), pl.length ? "warn" : "good"); K.stat("ia-drift", String(e.drifts), ""); K.stat("ia-dup", String(e.orphans), e.orphans ? "bad" : "good"); K.stat("ia-lost", String(e.dataLost), e.dataLost ? "bad" : "good");
      $("#ia-apply").disabled = (e.lock && e.busy()) || !pl.length; $("#ia-apply2").disabled = e.busy() || !pl.length;
    }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h;
      if (!w) return;
      K.background(canvas);
      var i = d.X, pad = 14, small = w < 560, cw = small ? (w - 3 * pad) / 2 : w * 0.27, plan = i.plan(), run = i.current();
      var tf = ['resource "server" "web" {', "  count = " + i.code.servers, '  size  = "' + i.code.size + '"', "}", 'resource "firewall" "web-fw" {', "  ssh_open = " + i.code.port22, "}", 'resource "database" "main-db" {', '  engine = "' + i.code.db + '"', "}"];
      ctx.font = "600 10px " + K.FONT; ctx.textBaseline = "bottom"; ctx.textAlign = "left"; ctx.fillStyle = C.muted; ctx.fillText("main.tf (in git)", pad, 24);
      K.rrect(ctx, pad, 30, cw, tf.length * 14 + 14, 6); ctx.fillStyle = C.surface; ctx.fill(); ctx.strokeStyle = C.line; ctx.stroke();
      ctx.font = "500 " + (small ? 9 : 10) + "px ui-monospace, monospace"; ctx.textBaseline = "top"; ctx.fillStyle = C.ink; tf.forEach(function (l, n) { ctx.fillText(l, pad + 8, 38 + n * 14); });
      var cx = small ? pad * 2 + cw : w - pad - cw; ctx.font = "600 10px " + K.FONT; ctx.textBaseline = "bottom"; ctx.fillStyle = C.muted; ctx.fillText("the real cloud", cx, 24);
      i.cloud.forEach(function (a, n) {
        var y = 30 + n * 24, drift = !a.managed || (a.type === "server" && a.size !== i.code.size) || (a.type === "firewall" && a.port22 !== i.code.port22) || (a.type === "db" && a.engine !== i.code.db);
        K.rrect(ctx, cx, y, cw, 20, 5); ctx.fillStyle = a.managed ? (drift ? C.signal : (C["c-tls"] || C.accent)) : C.bad; ctx.globalAlpha = 0.25; ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = a.managed ? C.line : C.bad; ctx.stroke();
        ctx.fillStyle = C.ink; ctx.font = "500 " + (small ? 9 : 10) + "px " + K.FONT; ctx.textBaseline = "middle";
        ctx.fillText(clipTxt(ctx, a.type === "server" ? a.name + " · " + a.size + (a.managed ? "" : " · not in code") : a.type === "firewall" ? a.name + " · ssh " + (a.port22 ? "OPEN" : "closed") : a.name + " · " + a.engine + " · " + a.rows + " rows", cw - 14), cx + 8, y + 10);
      });
      var px = small ? pad : pad * 2 + cw, pw = small ? w - 2 * pad : w - 4 * pad - 2 * cw, py = small ? Math.max(30 + tf.length * 14 + 30, 30 + i.cloud.length * 24 + 16) : 30;
      ctx.font = "600 10px " + K.FONT; ctx.textBaseline = "bottom"; ctx.fillStyle = C.muted; ctx.textAlign = "left"; ctx.fillText(plan.length ? "plan: " + plan.length + " to change" : "plan: no changes, code and cloud match", px, py - 6);
      plan.forEach(function (a, n) {
        var y = py + n * 22, col = a.op === "create" ? C.ok : a.op === "update" ? C.signal : C.bad;
        K.rrect(ctx, px, y, pw, 18, 4); ctx.fillStyle = col; ctx.globalAlpha = 0.14; ctx.fill(); ctx.globalAlpha = 1;
        ctx.fillStyle = col; ctx.font = "700 10px ui-monospace, monospace"; ctx.textBaseline = "middle"; ctx.fillText(OPSYM[a.op], px + 6, y + 9);
        ctx.fillStyle = C.ink; ctx.font = "500 " + (small ? 9 : 10) + "px " + K.FONT; ctx.fillText(clipTxt(ctx, a.name + ": " + a.why, pw - 40), px + 34, y + 9);
      });
      run.forEach(function (a, n) { var y = h - 18 - n * 18; ctx.font = "500 10px " + K.FONT; ctx.fillStyle = C.ink; ctx.textBaseline = "middle"; ctx.fillText(a.ch ? "Apply #" + a.a.id + ": " + a.ch.op + " " + a.ch.name + " (" + Math.max(0, a.left).toFixed(0) + " s left)" : "Apply #" + a.a.id, pad, y); });
    }
    function clipTxt(ctx, s, wd) { if (ctx.measureText(s).width <= wd) return s; while (s.length > 1 && ctx.measureText(s + "…").width > wd) s = s.slice(0, -1); return s + "…"; }
    [].forEach.call(document.querySelectorAll("[data-drift]"), function (b) {
      b.addEventListener("click", function () { var k = b.dataset.drift; d.X.drift(k); events.add(d.X.now, k === "resize" ? "Someone resized web-1 in the console. The code still says the old size." : k === "port" ? "Someone opened SSH (port 22) to the internet in the console." : "Someone deleted a server in the console."); show(); });
    });
    function apply(n) {
      var o = d.X;
      for (var c = 0; c < n; c++) { var a = o.apply(); if (a) events.add(o.now, "Apply #" + a.id + " started: " + a.plan.map(function (f) { return OPSYM[f.op] + " " + f.name; }).join(", ") + "."); else events.add(o.now, "Second apply blocked: the state is locked by the first. It waits, then sees nothing left to do."); }
      show();
    }
    $("#ia-apply").addEventListener("click", function () { apply(1); }); $("#ia-apply2").addEventListener("click", function () { apply(2); }); $("#ia-reset").addEventListener("click", reset);
    K.range("ia-n", String, function (v) { if (d.X) { d.X.set({ servers: v }); show(); } });
    K.seg("ia-size", function (v) { d.X.set({ size: v }); show(); }); K.seg("ia-db", function (v) { d.X.set({ db: v }); show(); });
    $("#ia-lock").addEventListener("change", function (e) { d.X.lock = e.target.checked; show(); });
    reset();
    return function (dt) { K.step(d, tick, dt); show(); draw(); };
  };
})(window.Syslab);
