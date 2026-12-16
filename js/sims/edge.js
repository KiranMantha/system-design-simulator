/* Edge and reliability: rate limiting, retries with a circuit breaker, idempotency. */
(function (S) {
  var K = S.core, C = K.C, $ = K.qs, fmt = K.ms;

  // ---- Rate limiting: token bucket, fixed window, sliding window log ----
  function makeLimiter(o) {
    var s = { algo: o.algo, limit: o.limit, burst: o.burst, tokens: o.burst, winStart: -1, winCount: 0, log: [] };
    s.refill = function (dt) { s.tokens = Math.min(s.burst, s.tokens + s.limit * dt); };
    s.allow = function (t) {
      if (s.algo === "tb") { if (s.tokens >= 1) { s.tokens -= 1; return true; } return false; }
      if (s.algo === "fw") { var sec = Math.floor(t); if (sec !== s.winStart) { s.winStart = sec; s.winCount = 0; } if (s.winCount < s.limit) { s.winCount++; return true; } return false; }
      while (s.log.length && s.log[0] <= t - 1) s.log.shift();
      if (s.log.length < s.limit) { s.log.push(t); return true; } return false;
    };
    s.used = function (t) { return s.algo === "fw" ? (Math.floor(t) === s.winStart ? s.winCount : 0) : s.log.filter(function (x) { return x > t - 1; }).length; };
    return s;
  }
  var RL_NAME = { tb: "Token bucket", fw: "Fixed window", sw: "Sliding window" };

  S.sims.rl = function () {
    var canvas = K.canvas($("#rlCanvas")), e = { algo: "tb", limit: 10, burst: 10, rate: 15, pattern: "steady" };
    function reset() { Object.assign(e, { t: 0, acc: 0, accum: 0, events: [], parts: [], winT: 0, w: { ok: 0, no: 0 }, last: null }); e.lim = makeLimiter(e); show(); }
    function tick(dt) {
      e.t += dt; e.lim.refill(dt);
      var frac = e.t % 1, sec = Math.floor(e.t);
      if (e.pattern === "steady") e.acc += e.rate * dt;
      else if (e.pattern === "bursty") e.acc += (e.t % 4 < 0.6 ? e.rate * 4 : e.rate * 0.42) * dt;
      else if (sec % 2 === 0 ? frac >= 0.9 : frac < 0.1) e.acc += e.limit / 0.1 * dt;   // edge: full-limit bursts either side of each window edge
      var n = Math.floor(e.acc); e.acc -= n;
      var keep = Math.min(1, (K.reduced ? 10 : 25) / Math.max(e.rate, e.limit * 2));
      for (var i = 0; i < n; i++) { var ok = e.lim.allow(e.t); e.events.push({ t: e.t, ok: ok }); if (ok) e.w.ok++; else e.w.no++; if (Math.random() < keep) e.parts.push({ ok: ok, t: 0, dur: 1.1 }); }
      while (e.events.length && e.events[0].t < e.t - 10) e.events.shift();
      e.winT += dt;
      if (e.winT >= 1) {   // busiest rolling 1 s among the allowed requests: shows how many really got through
        e.winT -= 1; var ts = e.events.filter(function (x) { return x.ok; }).map(function (x) { return x.t; }), peak = 0, j = 0;
        for (var a = 0; a < ts.length; a++) { while (ts[a] - ts[j] >= 1) j++; peak = Math.max(peak, a - j + 1); }
        e.last = { ok: e.w.ok, no: e.w.no, peak: peak }; e.w = { ok: 0, no: 0 }; show();
      }
    }
    function show() {
      var l = e.last;
      if (!l) { ["rl-ok", "rl-no", "rl-peak"].forEach(function (id) { K.stat(id, "–"); }); return; }
      K.stat("rl-ok", String(l.ok)); K.stat("rl-no", String(l.no), l.no ? "warn" : ""); K.stat("rl-peak", l.peak + " (limit " + e.limit + ")", l.peak > e.limit * 1.15 ? "bad" : "good");
    }
    function draw(dt) {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h;
      if (!w) return;
      K.background(canvas);
      var cy = h * 0.28, nw = K.clamp(w * 0.15, 58, 88), cl = { x: Math.max(w * 0.08, nw / 2 + 8), y: cy, w: nw, h: 40 }, api = { x: w - Math.max(w * 0.08, nw / 2 + 8), y: cy, w: nw, h: 40 };
      var lm = { x: w / 2, y: cy, w: K.clamp(w * 0.4, 140, 230), h: 80 }, rej = { x: w / 2 + lm.w * 0.18, y: h * 0.6 };
      ctx.strokeStyle = C.wire; ctx.lineWidth = 1.5; ctx.globalAlpha = 0.35; K.poly(ctx, [cl, api]); ctx.strokeStyle = C.bad; ctx.setLineDash([4, 4]); K.poly(ctx, [{ x: rej.x, y: lm.y + lm.h / 2 }, rej]); ctx.setLineDash([]); ctx.globalAlpha = 1;
      e.parts = e.parts.filter(function (p) {
        p.t += dt; if (p.t >= p.dur) return false;
        var o = p.t / p.dur, path = p.ok ? [cl, lm, api] : [cl, { x: rej.x, y: lm.y }, rej], pos = K.pathAt(path, o);
        if (!p.ok && o > 0.75) K.xmark(ctx, pos, (o - 0.75) / 0.25, C.bad); else K.glow(ctx, pos, 4, p.ok ? C.ok : C.bad, !p.ok && o > 0.75 ? 1 - (o - 0.75) / 0.25 : 1);
        return true;
      });
      K.node(ctx, cl, { label: "Clients", sub: e.pattern === "edge" ? "edge bursts" : e.rate + " req/s", type: "users" }); K.node(ctx, api, { label: "API", sub: "protected", type: "server" });
      var lx = lm.x - lm.w / 2, ly = lm.y - lm.h / 2; K.rrect(ctx, lx, ly, lm.w, lm.h, 8); ctx.fillStyle = C.surface; ctx.fill(); ctx.strokeStyle = C.wire; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = C.ink; ctx.font = "600 12px " + K.FONT; ctx.textAlign = "center"; ctx.textBaseline = "top"; ctx.fillText(RL_NAME[e.algo], lm.x, ly + 8);
      ctx.font = "500 10.5px " + K.FONT; ctx.fillStyle = C.muted; ctx.textBaseline = "bottom";
      var bx = lx + 12, bw = lm.w - 24, by = ly + 30, L = e.lim;
      if (e.algo === "tb") {
        var per = Math.min(e.burst, Math.floor(bw / 10));
        for (var i = 0; i < e.burst; i++) {
          var x = bx + (i % per) * 10 + 5, y = by + Math.floor(i / per) * 10 + 5; if (y > ly + lm.h - 20) break;
          var f = K.clamp(L.tokens - i, 0, 1); ctx.beginPath(); ctx.arc(x, y, 3.6, 0, Math.PI * 2); ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.stroke();
          if (f > 0) { ctx.globalAlpha = f; ctx.fillStyle = C.signal; ctx.fill(); ctx.globalAlpha = 1; }
        }
        ctx.fillText(L.tokens.toFixed(1) + " of " + e.burst + " tokens, +" + e.limit + "/s", lm.x, ly + lm.h - 6);
      } else {
        var used = L.used(e.t); K.rrect(ctx, bx, by + 2, bw, 12, 4); ctx.fillStyle = C.panel; ctx.fill(); ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.stroke();
        if (used) { K.rrect(ctx, bx, by + 2, bw * Math.min(1, used / e.limit), 12, 4); ctx.fillStyle = used >= e.limit ? C.bad : C.ok; ctx.fill(); }
        if (e.algo === "fw") { ctx.fillStyle = C.wire; ctx.fillRect(bx, by + 20, bw * (e.t % 1), 3); }
        ctx.fillStyle = C.muted; ctx.fillText((e.algo === "fw" ? "This second: " : "Last 1 s: ") + used + " of " + e.limit, lm.x, ly + lm.h - 6);
      }
      ctx.fillStyle = C.bad; ctx.font = "600 11.5px " + K.FONT; ctx.textBaseline = "top"; ctx.textAlign = "center"; ctx.fillText("429 Too Many Requests", rej.x, rej.y + 6);
      var top = h * 0.74, bot = h - 14, mid = (top + bot) / 2, span = 10, X = function (t) { return w - 10 - (e.t - t) / span * (w - 20); };
      ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(10, mid + 0.5); ctx.lineTo(w - 10, mid + 0.5); ctx.stroke();
      for (var s = Math.ceil(e.t - span); s <= e.t; s++) { var gx = Math.round(X(s)) + 0.5; ctx.strokeStyle = e.algo === "fw" ? C.wire : C.grid; ctx.globalAlpha = e.algo === "fw" ? 0.5 : 1; ctx.beginPath(); ctx.moveTo(gx, top - 6); ctx.lineTo(gx, bot); ctx.stroke(); ctx.globalAlpha = 1; }
      ctx.lineWidth = 1.5; e.events.forEach(function (ev) { var gx = X(ev.t); ctx.strokeStyle = ev.ok ? C.ok : C.bad; ctx.globalAlpha = 0.75; ctx.beginPath(); ctx.moveTo(gx, mid); ctx.lineTo(gx, ev.ok ? top : bot); ctx.stroke(); }); ctx.globalAlpha = 1;
      ctx.font = "500 10px " + K.FONT; ctx.fillStyle = C.muted; ctx.textAlign = "left"; ctx.textBaseline = "bottom"; ctx.fillText("allowed", 12, top - 1); ctx.textBaseline = "top"; ctx.fillText("rejected", 12, bot - 9);
      ctx.textAlign = "right"; ctx.textBaseline = "bottom"; ctx.fillText(e.algo === "fw" ? "last 10 s, lines = window edges" : "last 10 s", w - 12, top - 1);
    }
    K.seg("rl-algo", function (v) { e.algo = v; e.lim = makeLimiter(e); $("#rl-burst").disabled = v !== "tb"; });
    K.range("rl-limit", function (v) { return v + " req/s"; }, function (v) { e.limit = v; if (e.lim) e.lim.limit = v; });
    K.range("rl-burst", function (v) { return v + " tokens"; }, function (v) { e.burst = v; if (e.lim) { e.lim.burst = v; e.lim.tokens = Math.min(e.lim.tokens, v); } });
    K.seg("rl-pattern", function (v) { e.pattern = v; $("#rl-rate").disabled = v === "edge"; $("#rl-rate-hint").textContent = v === "edge" ? "Sends the full limit just before and just after each window edge" : "Average across the pattern"; });
    K.range("rl-rate", function (v) { return v + " req/s"; }, function (v) { e.rate = v; });
    reset();
    return function (dt) { K.step(e, tick, dt); draw(dt); };
  };

  // ---- Resilience: timeouts, retries with backoff, circuit breaker around a flaky dependency ----
  var DEP_CAP = 120, DEP_TXT = { ok: "healthy", slow: "slow (900 ms responses)", err: "returning errors for 60% of calls", down: "down: no responses at all" };
  function makeBreaker(o) {
    var r = { state: "closed", log: [], openUntil: 0, probing: 0, okRun: 0, threshold: o.threshold, minCalls: o.minCalls, window: o.window, openFor: o.openFor, probes: o.probes };
    r.canPass = function (t) {
      if (r.state === "open") { if (t < r.openUntil) return false; r.state = "half"; r.probing = 0; r.okRun = 0; }
      if (r.state === "half") { if (r.probing > 0) return false; r.probing++; return true; }
      return true;
    };
    r.trip = function (t) { r.state = "open"; r.openUntil = t + r.openFor; r.log = []; r.probing = 0; r.okRun = 0; };
    r.record = function (t, ok) {
      if (r.state === "half") { r.probing = Math.max(0, r.probing - 1); if (!ok) { r.trip(t); return; } if (++r.okRun >= r.probes) { r.state = "closed"; r.log = []; } return; }
      if (r.state !== "closed") return;
      r.log.push({ t: t, ok: ok }); while (r.log.length && r.log[0].t < t - r.window) r.log.shift();
      var bad = r.log.filter(function (x) { return !x.ok; }).length;
      if (r.log.length >= r.minCalls && bad / r.log.length >= r.threshold) r.trip(t);
    };
    return r;
  }
  var backoff = function (kind, attempt) { if (kind === "none") return 0; var d = 0.1 * Math.pow(2, attempt - 1); return kind === "jitter" ? Math.random() * d : d; };

  S.sims.res = function () {
    var canvas = K.canvas($("#resCanvas")), chart = K.canvas($("#resChart")), events = K.events("res-events", "Nothing yet. Make the dependency slow.");
    var e = { mode: "ok", rps: 80, to: 0.5, retries: 3, bo: "none", cb: false };
    var newBrk = function () { return makeBreaker({ threshold: 0.5, minCalls: 20, window: 2, openFor: 4, probes: 3 }); };
    var newWin = function () { return { req: 0, ok: 0, fail: 0, calls: 0, lat: [] }; };
    function reset() { Object.assign(e, { t: 0, accum: 0, acc: 0, brk: newBrk(), inflight: [], retryQ: [], recent: [], winT: 0, win: newWin(), hist: [], parts: [], last: null, lastState: "closed", vp: 0.2 }); events.clear(); show(); }
    function depResponse() {   // latency grows with load; over 1.6× capacity some calls are shed instantly
      var load = e.recent.length, t = Math.max(1, load / DEP_CAP);
      if (e.mode === "down") return { lat: Infinity, ok: false };
      var base = e.mode === "slow" ? 0.9 : 0.05, lat = base * (0.7 + Math.random() * 0.6) * (1 + (t - 1) * 8), shed = load > DEP_CAP * 1.6 && Math.random() < 1 - DEP_CAP * 1.6 / load, ok = !shed && !(e.mode === "err" && Math.random() < 0.6);
      return { lat: shed ? 0.01 : lat, ok: ok };
    }
    function call(req) {
      if (e.cb && !e.brk.canPass(e.t)) { settle(req, false, e.t + 0.002, "fast"); return; }
      e.win.calls++; e.recent.push(e.t);
      var r = depResponse(), end = e.t + Math.min(r.lat, e.to), ok = r.ok && r.lat <= e.to;
      e.inflight.push({ req: req, end: end, ok: ok, timeout: r.lat > e.to });
      if (Math.random() < e.vp) e.parts.push({ kind: "call", t: 0, dur: 0.5, ok: ok });
    }
    function settle(req, ok, at, how) {
      if (how !== "fast" && e.cb) e.brk.record(at, ok);
      if (ok) { e.win.ok++; e.win.lat.push((at - req.born) * 1000); if (Math.random() < e.vp) e.parts.push({ kind: "ok", t: 0, dur: 0.6 }); return; }
      if (how !== "fast" && req.tries <= e.retries) { var wait = backoff(e.bo, req.tries); req.tries++; e.retryQ.push({ req: req, at: at + wait }); if (Math.random() < e.vp) e.parts.push({ kind: "retry", t: 0, dur: 0.6 }); return; }
      e.win.fail++; e.win.lat.push((at - req.born) * 1000); if (Math.random() < e.vp) e.parts.push({ kind: how === "fast" ? "fast" : "fail", t: 0, dur: 0.6 });
    }
    function tick(dt) {
      e.t += dt; e.vp = Math.min(1, (K.reduced ? 6 : 14) / e.rps);
      while (e.recent.length && e.recent[0] < e.t - 1) e.recent.shift();
      e.inflight = e.inflight.filter(function (a) { if (a.end > e.t) return true; settle(a.req, a.ok, a.end, a.timeout ? "timeout" : ""); return false; });
      e.retryQ = e.retryQ.filter(function (a) { if (a.at > e.t) return true; call(a.req); return false; });
      e.acc += e.rps * dt; var n = Math.floor(e.acc); e.acc -= n;
      for (var i = 0; i < n; i++) { e.win.req++; call({ born: e.t, tries: 1 }); }
      if (e.cb && e.brk.state !== e.lastState) { events.add(e.t, { open: "Breaker opened: too many failures, so calls now fail fast for 4 s", half: "Breaker half-open: letting a few trial calls through", closed: "Breaker closed: trial calls succeeded, traffic flows again" }[e.brk.state]); e.lastState = e.brk.state; }
      e.winT += dt;
      if (e.winT >= 1) {
        e.winT -= 1; var w = e.win, tot = w.ok + w.fail;
        e.last = { ok: tot ? w.ok / tot : 1, p95: K.p95(w.lat), calls: w.calls, amp: w.req ? w.calls / w.req : 0 };
        e.hist.push({ calls: w.calls, fail: w.fail }); if (e.hist.length > 60) e.hist.shift(); e.win = newWin(); show();
      }
    }
    function show() {
      var s = e.last;
      K.stat("res-cb", e.cb ? { closed: "closed", open: "OPEN", half: "half-open" }[e.brk ? e.brk.state : "closed"] : "off", e.cb && e.brk && e.brk.state !== "closed" ? "warn" : "");
      if (!s) { ["res-ok", "res-p95", "res-load", "res-amp"].forEach(function (id) { K.stat(id, "–"); }); return; }
      K.stat("res-ok", K.pct(s.ok), s.ok > 0.98 ? "good" : s.ok > 0.8 ? "warn" : "bad"); K.stat("res-p95", fmt(s.p95), s.p95 > 1000 ? "bad" : s.p95 > 300 ? "warn" : "");
      K.stat("res-load", K.pct(s.calls / DEP_CAP), s.calls > DEP_CAP ? "bad" : s.calls > DEP_CAP * 0.8 ? "warn" : "good"); K.stat("res-amp", "×" + s.amp.toFixed(2), s.amp > 1.5 ? "bad" : s.amp > 1.1 ? "warn" : "");
    }
    function draw(dt) {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h;
      if (!w) return;
      K.background(canvas);
      var cy = h * 0.45, nw = K.clamp(w * 0.18, 72, 112), us = { x: Math.max(w * 0.1, nw / 2 + 8), y: cy, w: nw, h: 46 }, svc = { x: w * 0.45, y: cy, w: K.clamp(w * 0.22, 90, 140), h: 56 }, dep = { x: w - Math.max(w * 0.13, nw / 2 + 10), y: cy, w: nw + 10, h: 56 }, bk = { x: (svc.x + svc.w / 2 + dep.x - dep.w / 2) / 2 };
      ctx.strokeStyle = C.wire; ctx.lineWidth = 1.5; ctx.globalAlpha = 0.4; K.poly(ctx, [us, svc]); K.poly(ctx, [svc, dep]); ctx.globalAlpha = 1;
      var st = e.cb ? e.brk.state : "closed";
      e.parts = e.parts.filter(function (p) {
        p.t += dt; if (p.t >= p.dur) return false;
        var o = p.t / p.dur, path, col;
        if (p.kind === "call") { path = [svc, dep]; col = p.ok ? C.wire : C.bad; } else if (p.kind === "ok") { path = [svc, us]; col = C.ok; }
        else if (p.kind === "retry") { path = [dep, { x: dep.x - 30, y: cy + 46 }, { x: svc.x + 30, y: cy + 46 }, svc]; col = C.signal; }
        else if (p.kind === "fast") { path = [{ x: bk.x - 6, y: cy }, svc, us]; col = C.muted; } else { path = [svc, us]; col = C.bad; }
        K.dot(ctx, K.pathAt(path, o), 3.8, col); return true;
      });
      K.node(ctx, us, { label: "Users", sub: e.rps + " req/s", type: "users" });
      K.node(ctx, svc, { label: "Your service", sub: "timeout " + fmt(e.to * 1000) + " · " + e.retries + " retr" + (e.retries === 1 ? "y" : "ies"), type: "server" });
      var last = e.last, ld = last ? last.calls / DEP_CAP : 0, dc = e.mode === "ok" ? C.wire : e.mode === "slow" ? C.signal : C.bad;
      K.node(ctx, dep, { label: "Dependency", sub: { ok: "healthy", slow: "slow", err: "erroring", down: "down" }[e.mode], type: "server", stroke: dc, subColor: e.mode === "ok" ? C.muted : dc });
      var gx = dep.x - dep.w / 2 + 8, gy = dep.y + dep.h / 2 + 8, gw = dep.w - 16;
      K.rrect(ctx, gx, gy, gw, 6, 3); ctx.fillStyle = C.grid; ctx.fill();
      if (ld > 0) { K.rrect(ctx, gx, gy, gw * K.clamp(ld, 0, 1), 6, 3); ctx.fillStyle = ld >= 1 ? C.bad : ld > 0.8 ? C.signal : C.ok; ctx.fill(); }
      ctx.font = "600 10.5px " + K.FONT; ctx.textAlign = "center"; ctx.textBaseline = "top"; ctx.fillStyle = ld >= 1 ? C.bad : C.muted; ctx.fillText(K.num(last ? last.calls : 0) + " / " + DEP_CAP + " calls/s", dep.x, gy + 10);
      if (e.cb) {
        var col = st === "closed" ? C.ok : st === "open" ? C.bad : C.signal, r = 15;
        ctx.beginPath(); ctx.arc(bk.x, cy, r, 0, Math.PI * 2); ctx.fillStyle = C.surface; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = col; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(bk.x - 8, cy + 3); ctx.lineTo(st === "closed" ? bk.x + 8 : bk.x + 5, st === "closed" ? cy + 3 : st === "open" ? cy - 8 : cy - 3); ctx.lineWidth = 2.5; ctx.stroke();
        ctx.font = "700 10.5px " + K.FONT; ctx.fillStyle = col; ctx.textBaseline = "bottom"; ctx.fillText({ closed: "CLOSED", open: "OPEN", half: "HALF-OPEN" }[st], bk.x, cy - r - 4);
      }
      ctx.font = "500 11px " + K.FONT; ctx.fillStyle = C.muted; ctx.textAlign = "center"; ctx.textBaseline = "top"; ctx.fillText("Dependency is " + DEP_TXT[e.mode], w / 2, h - 22);
      K.chart(chart, e.hist, { lines: [{ key: "calls", col: "wire" }], bars: { key: "fail" }, min: DEP_CAP * 1.2, ref: DEP_CAP, refLabel: "capacity", fmt: function (v) { return K.num(Math.round(v)) + "/s"; } });
    }
    K.seg("res-mode", function (v) { e.mode = v; events.add(e.t, "Dependency is now " + DEP_TXT[v]); });
    K.range("res-rps", function (v) { return v + " req/s"; }, function (v) { e.rps = v; });
    K.range("res-to", function (v) { return fmt(v); }, function (v) { e.to = v / 1000; });
    K.range("res-retries", String, function (v) { e.retries = v; });
    K.seg("res-backoff", function (v) { e.bo = v; });
    $("#res-cb-on").addEventListener("change", function (ev) { e.cb = ev.target.checked; e.brk = newBrk(); e.lastState = "closed"; events.add(e.t, e.cb ? "Circuit breaker on: opens when half the calls in 2 s fail" : "Circuit breaker off"); show(); });
    $("#res-reset").addEventListener("click", reset);
    reset();
    return function (dt) { K.step(e, tick, dt); draw(dt); };
  };

  // ---- Idempotency: retried payments with and without an idempotency key ----
  function makeApi(idem) {
    var t = { idem: idem, store: new Map(), ledger: [], nextCharge: 1 };
    t.handle = function (payment, key) {
      if (t.idem && t.store.has(key)) return { charge: t.store.get(key), replay: true };
      var c = t.nextCharge++; t.ledger.push({ payment: payment, charge: c }); if (t.idem) t.store.set(key, c); return { charge: c, replay: false };
    };
    t.doubles = function () { var seen = new Set(), n = 0; t.ledger.forEach(function (c) { if (seen.has(c.payment)) n++; else seen.add(c.payment); }); return n; };
    return t;
  }

  S.sims.idem = function () {
    var canvas = K.canvas($("#idCanvas")), t = { idem: false, loss: 0.3, retries: 2, rate: 1.5 }, TRAVEL = 0.55, WAIT = 0.5;
    function reset() { Object.assign(t, { t: 0, acc: 0, accum: 0, srv: makeApi(t.idem), flights: [], payments: 0, sent: 0, done: 0, gaveUp: 0, flash: [] }); show(); }
    function send(p, attempt) { t.flights.push({ p: p, attempt: attempt, kind: "req", t: 0 }); }
    function tick(dt) {
      t.t += dt; t.acc += t.rate * dt;
      while (t.acc >= 1) { t.acc -= 1; send(++t.payments, 1); }
      var next = [];
      t.flights.forEach(function (f) {
        f.t += dt;
        if (f.kind === "req" && f.t >= TRAVEL) { var r = t.srv.handle(f.p, "pay-" + f.p); t.flash.push({ t: 0, replay: r.replay }); next.push({ p: f.p, attempt: f.attempt, kind: "res", t: 0, lost: Math.random() < t.loss, replay: r.replay }); return; }
        if (f.kind === "res" && f.lost && f.t >= TRAVEL * 0.5) { next.push({ p: f.p, attempt: f.attempt, kind: "wait", t: 0 }); return; }
        if (f.kind === "res" && f.t >= TRAVEL) { t.done++; return; }
        if (f.kind === "wait" && f.t >= WAIT) { if (f.attempt <= t.retries) { t.sent++; send(f.p, f.attempt + 1); } else t.gaveUp++; return; }
        next.push(f);
      });
      t.flights = next; t.flash = t.flash.filter(function (s) { s.t += dt; return s.t < 0.6; }); show();
    }
    function show() {
      var e = t.srv; if (!e) return;
      K.stat("id-pay", String(t.payments)); K.stat("id-chg", String(e.ledger.length)); var d = e.doubles(); K.stat("id-dbl", String(d), d ? "bad" : "good"); K.stat("id-rty", String(t.sent), t.sent ? "warn" : "");
    }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h;
      if (!w) return;
      K.background(canvas);
      var nw = K.clamp(w * 0.2, 70, 110), cy = Math.max(h * 0.22, 48), cl = { x: Math.max(w * 0.1, nw / 2 + 8), y: cy, w: nw, h: 42 }, api = { x: w / 2, y: cy, w: nw, h: 42 }, led = { x: w - Math.max(w * 0.1, nw / 2 + 8), y: cy, w: nw, h: 42 };
      ctx.strokeStyle = C.wire; ctx.globalAlpha = 0.35; ctx.lineWidth = 1.5; K.poly(ctx, [cl, api, led]); ctx.globalAlpha = 1;
      t.flights.forEach(function (f) {
        if (f.kind === "req") K.glow(ctx, K.pathAt([{ x: cl.x, y: cl.y - 6 }, { x: api.x, y: api.y - 6 }], f.t / TRAVEL), 4.5, f.attempt > 1 ? C.signal : C.wire, 1);
        else if (f.kind === "res") K.glow(ctx, K.pathAt([{ x: api.x, y: api.y + 6 }, { x: cl.x, y: cl.y + 6 }], f.t / TRAVEL), 4.5, f.replay ? C.signal : C.ok, 1);
        else { var p = K.pathAt([{ x: api.x, y: api.y + 6 }, { x: cl.x, y: cl.y + 6 }], 0.5); if (f.t < 0.35) K.xmark(ctx, p, f.t / 0.35, C.bad); ctx.fillStyle = C.bad; ctx.font = "600 10px " + K.FONT; ctx.textAlign = "center"; ctx.textBaseline = "bottom"; if (f.t < 0.35) ctx.fillText("reply lost", p.x, p.y - 8); }
      });
      var fl = t.flash[t.flash.length - 1];
      K.node(ctx, cl, { label: "Client", sub: "up to " + t.retries + " retr" + (t.retries === 1 ? "y" : "ies"), type: "users" });
      K.node(ctx, api, { label: w < 520 ? "API" : "Payment API", sub: t.idem ? "checks key" : "charges all", type: "server", stroke: fl && !fl.replay ? C.ok : fl && fl.replay ? C.signal : C.wire });
      K.node(ctx, led, { label: "Ledger", sub: t.srv.ledger.length + " charges", type: "db" });
      var waiting = t.flights.filter(function (f) { return f.kind === "wait"; }).length;
      if (waiting) { ctx.fillStyle = C.muted; ctx.font = "500 10.5px " + K.FONT; ctx.textAlign = "center"; ctx.textBaseline = "bottom"; ctx.fillText(waiting + " waiting to retry", cl.x, cl.y - cl.h / 2 - 6); }
      var small = w < 520, ty = cy + 40, rh = small ? 14 : 15, rows = Math.max(1, Math.floor((h - ty - 12) / rh)), lx = w * 0.5 + 6, lw = w - lx - 12, kx = 12, kw = w * 0.5 - 24, per = new Map();
      t.srv.ledger.forEach(function (c) { per.set(c.payment, (per.get(c.payment) || 0) + 1); });
      var head = function (s, x) { ctx.fillStyle = C.muted; ctx.font = "600 10.5px " + K.FONT; ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillText(s, x, ty - 2); };
      head(small ? "Charges per payment" : "Ledger: charges per payment", lx);
      Array.from(per).slice(-(rows - 1)).reverse().forEach(function (pr, i) {
        var y = ty + 10 + i * rh, n = pr[1]; K.rrect(ctx, lx, y, lw, rh - 3, 4); ctx.fillStyle = n > 1 ? C.bad : C.surface; ctx.globalAlpha = n > 1 ? 0.85 : 1; ctx.fill(); ctx.globalAlpha = 1;
        ctx.fillStyle = n > 1 ? "#fff" : C.ink; ctx.font = "500 10px " + K.FONT; ctx.textAlign = "left"; ctx.fillText("payment " + pr[0], lx + 6, y + (rh - 3) / 2); ctx.textAlign = "right"; ctx.fillText(n > 1 ? "charged " + n + "×" : "charged once", lx + lw - 6, y + (rh - 3) / 2);
      });
      head(t.idem ? "Key store" : small ? "No key store" : "No key store: a retry looks new", kx);
      if (t.idem) Array.from(t.srv.store).slice(-(rows - 1)).reverse().forEach(function (kv, i) {
        var y = ty + 10 + i * rh; K.rrect(ctx, kx, y, kw, rh - 3, 4); ctx.fillStyle = C.surface; ctx.fill(); ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.stroke();
        ctx.fillStyle = C.ink; ctx.font = "500 10px " + K.FONT; ctx.textAlign = "left"; ctx.fillText(small ? kv[0] + " → #" + kv[1] : kv[0] + "  →  charge #" + kv[1], kx + 6, y + (rh - 3) / 2);
      });
    }
    K.seg("id-key", function (v) { t.idem = v === "on"; reset(); });
    K.range("id-loss", function (v) { return v + "%"; }, function (v) { t.loss = v / 100; });
    K.range("id-retries", String, function (v) { t.retries = v; });
    K.range("id-rate", function (v) { return v + " /s"; }, function (v) { t.rate = v; });
    reset();
    return function (dt) { K.step(t, tick, dt * (K.reduced ? 0.6 : 1)); draw(); };
  };
})(window.Syslab);
