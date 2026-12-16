/* Testing and release topics: test pyramid, load test, chaos, contract tests, testing in production. */
(function (S) {
  var K = S.core, C = K.C, $ = K.qs, num = K.num, ms = K.ms;
  function label(ctx, txt, x, y, o) { o = o || {}; ctx.fillStyle = o.col || C.muted; ctx.font = (o.w || 500) + " " + (o.size || 10) + "px " + K.FONT; ctx.textAlign = o.align || "left"; ctx.textBaseline = o.base || "middle"; ctx.fillText(txt, x, y); }
  var dot = function (ctx, x, y, r, col) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = col; ctx.fill(); };
  var mins = function (m) { return m < 1 ? Math.round(m * 60) + " s" : m.toFixed(1) + " min"; };

  // ---- Test pyramid: how the mix of unit, integration and end-to-end tests changes speed, flakiness and escaped bugs ----
  var BUG_MIX = { logic: 0.5, integration: 0.25, config: 0.15, capacity: 0.1 }, COST_S = { unit: 0.01, integration: 1, e2e: 20 }, FLAKE = { integration: 5e-4, e2e: 0.01 };
  function pyramid(o) {
    var minutes = (o.unit * COST_S.unit + o.integration * COST_S.integration + o.e2e * COST_S.e2e) / o.workers / 60;
    var flaky = 1 - Math.pow(1 - FLAKE.integration, o.integration) * Math.pow(1 - FLAKE.e2e, o.e2e);                       // chance that at least one test fails for no reason
    var caught = { logic: 1 - Math.exp(-o.unit / 300 - o.e2e / 150), integration: 1 - Math.exp(-o.integration / 40 - o.e2e / 30), config: 1 - Math.exp(-o.e2e / 8 - o.integration / 200), capacity: 0 };   // no functional test finds capacity bugs
    var escaped = {}, total = 0; Object.keys(BUG_MIX).forEach(function (k) { escaped[k] = BUG_MIX[k] * (1 - caught[k]) * 100; total += escaped[k]; });
    var shape = o.e2e > o.integration && o.e2e * 20 > o.unit ? "ice-cream cone" : o.unit >= o.integration * 5 && o.integration >= o.e2e * 3 ? "pyramid" : "trophy";
    return { minutes: minutes, flakyRun: flaky, escaped: escaped, escapedPer100: total, shape: shape };
  }
  S.sims.tpyr = function () {
    var canvas = K.canvas($("#tyCanvas")), ev = K.events("ty-events", "1,000 unit, 100 integration, 10 end-to-end tests."), e = { unit: 1000, int: 100, e2e: 10, clock: 0, shape: null, ready: false };
    var P = function () { return pyramid({ unit: e.unit, integration: e.int, e2e: e.e2e, workers: 4 }); }, NAMES = { logic: "Logic", integration: "Parts disagree", config: "Config / wiring", capacity: "Capacity" };
    function show(msg) {
      var t = P(); K.stat("ty-time", mins(t.minutes), t.minutes > 10 ? "bad" : t.minutes > 3 ? "warn" : "good"); K.stat("ty-flaky", Math.round(t.flakyRun * 100) + "%", t.flakyRun > 0.3 ? "bad" : t.flakyRun > 0.1 ? "warn" : "good");
      K.stat("ty-esc", t.escapedPer100.toFixed(0), t.escapedPer100 > 40 ? "bad" : t.escapedPer100 > 20 ? "warn" : "good"); K.stat("ty-shape", t.shape, t.shape === "pyramid" ? "good" : t.shape === "trophy" ? "warn" : "bad");
      if (msg) ev.add(e.clock, msg); else if (e.ready && t.shape !== e.shape) ev.add(e.clock, "The mix is now a " + t.shape + ": " + t.minutes.toFixed(1) + " min, " + Math.round(t.flakyRun * 100) + "% flaky runs, " + t.escapedPer100.toFixed(0) + " of 100 bugs escape.");
      e.shape = t.shape;
    }
    function draw(dt) {
      e.clock += dt; var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var r = P(), pad = 14, small = w < 560, pw = small ? w - 2 * pad : w * 0.5, ph = small ? h * 0.46 : h - 50, top = 24, bh = ph / 3;
      [["End-to-end", e.e2e, 200, C["c-tls"]], ["Integration", e.int, 500, C["c-tcp"]], ["Unit", e.unit, 5000, C.ok]].forEach(function (b, i) {
        var bw = Math.max(6, Math.sqrt(b[1] / b[2]) * pw), x = pad + (pw - bw) / 2, y = top + i * bh;
        K.rrect(ctx, x, y + 3, bw, bh - 6, 6); ctx.fillStyle = b[3]; ctx.globalAlpha = 0.85; ctx.fill(); ctx.globalAlpha = 1; label(ctx, b[0] + ": " + num(b[1]), pad + pw / 2, y + bh / 2, { w: 600, size: 11, col: C.ink, align: "center" });
      });
      label(ctx, "width = number of tests", pad, top - 6, { base: "bottom" });
      var x0 = small ? pad : pad + pw + 24, y0 = small ? top + ph + 26 : top + 4, bw2 = small ? w - 2 * pad : w - x0 - pad, rh = small ? (h - y0 - 8) / 4 : (ph - 8) / 4;
      label(ctx, "bugs that reach users (of 100 in a change)", x0, y0 - 4, { base: "bottom" });
      Object.keys(BUG_MIX).forEach(function (k, i) {
        var y = y0 + i * rh, all = BUG_MIX[k] * 100, got = r.escaped[k], bh2 = Math.min(12, rh - 18);
        ctx.fillStyle = C.line; ctx.globalAlpha = 0.5; K.rrect(ctx, x0, y + 14, bw2, bh2, 4); ctx.fill(); ctx.globalAlpha = 1;
        K.rrect(ctx, x0, y + 14, Math.max(2, bw2 * got / 50), bh2, 4); ctx.fillStyle = got > all * 0.5 ? C.bad : got > 1 ? C.signal : C.ok; ctx.fill();
        label(ctx, NAMES[k] + ": " + got.toFixed(1) + " of " + all, x0, y + 12, { col: C.ink, base: "bottom" });
      });
    }
    K.range("ty-unit", num, function (v) { e.unit = v; show(); }); K.range("ty-int", num, function (v) { e.int = v; show(); }); K.range("ty-e2e", num, function (v) { e.e2e = v; show(); });
    function preset(u, i, x, msg) { e.ready = false; K.setRange("ty-unit", u); K.setRange("ty-int", i); K.setRange("ty-e2e", x); e.ready = true; show(msg); }
    $("#ty-cone").addEventListener("click", function () { preset(50, 10, 150, "Ice-cream cone: most checks run through the browser. Slow, flaky, and a failure does not say which part broke."); });
    $("#ty-pyr").addEventListener("click", function () { preset(2500, 200, 15, "Healthy pyramid: fast feedback from unit tests, integration tests at every boundary, a few end-to-end journeys."); });
    show(); e.ready = true;
    return function (dt) { draw(dt); };
  };

  // ---- Load test: ramp, spike and soak against a service with a database pool ----
  function capacity(o) { var cpu = o.servers * 400, db = o.pool * 1000 / 10; return { capacity: Math.min(cpu, db), bottleneck: cpu <= db ? "app CPU" : "database pool" }; }   // 400 req/s per server; each request holds a DB connection 10 ms
  function load(o) {
    var c = capacity(o), util = o.rps / c.capacity, p95 = util < 0.98 ? 40 / (1 - util) : 40 * 50 + Math.max(0, util - 1) * 2000, err = util > 1 ? (o.rps - c.capacity) / o.rps : util > 0.98 ? 0.01 : 0;
    var mem = 300 + o.leakMBh * o.hours, crashed = mem >= 1024;
    return { capacity: c.capacity, bottleneck: c.bottleneck, util: util, p95: Math.min(p95, 3e4), errorRate: crashed ? 1 : err, memMB: Math.min(mem, 1024), crashed: crashed };
  }
  function knee(o) { return Math.floor(capacity(o).capacity * (1 - 40 / (o.targetMs || 200))); }              // highest rate that still meets the latency target
  S.sims.ltest = function () {
    var canvas = K.canvas($("#ldCanvas")), ev = K.events("ld-events", "Ramp test: 400 requests/s on 2 servers."), s = { kind: "ramp", rps: 400, srv: 2, pool: 20, leak: 0, clock: 0, t: 0, band: null }, MAXR = 3000, LOGMAX = 3000;
    var cur = function () {
      var b = { servers: s.srv, pool: s.pool, leakMBh: s.leak };
      if (s.kind === "ramp") return Object.assign(b, { rps: Math.round(s.rps * Math.min(1, 0.15 + s.t / 8)), hours: s.t / 600 });
      if (s.kind === "spike") return Object.assign(b, { rps: s.t % 6 < 2 ? Math.round(s.rps * 0.25) : s.rps * 2, hours: s.t / 600 });
      return Object.assign(b, { rps: s.rps, hours: s.t * 2 });                                                     // soak: one second is two hours
    };
    function top(msg) { var c = capacity({ servers: s.srv, pool: s.pool }); K.stat("ld-cap", num(c.capacity), ""); K.stat("ld-bn", c.bottleneck, c.bottleneck === "database pool" ? "warn" : ""); if (msg) ev.add(s.clock, msg); }
    function draw(dt) {
      s.clock += dt; s.t += dt; if (s.kind === "ramp" && s.t > 12) s.t = 0; if (s.kind === "soak" && s.t > 24) s.t = 0;
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var pad = 14, small = w < 560, x0 = pad + 34, base = h - 30, gw = w - x0 - pad, gh = h - 60, c = cur(), r = load(c), cap = capacity({ servers: s.srv, pool: s.pool }).capacity;
      var X = function (v) { return x0 + gw * Math.min(1, v / MAXR); }, Y = function (v) { return base - gh * Math.min(1, Math.log10(Math.max(10, v)) / Math.log10(LOGMAX)); };
      ctx.fillStyle = C.bad; ctx.globalAlpha = 0.12; ctx.fillRect(X(cap), base - gh, x0 + gw - X(cap), gh); ctx.globalAlpha = 1;
      ctx.strokeStyle = C.wire; ctx.lineWidth = 2; ctx.beginPath();
      for (var v = 50; v <= MAXR; v += 25) { var p = load({ rps: v, servers: s.srv, pool: s.pool, leakMBh: 0, hours: 0 }).p95; if (v === 50) ctx.moveTo(X(v), Y(p)); else ctx.lineTo(X(v), Y(p)); }
      ctx.stroke(); ctx.lineWidth = 1;
      var kn = knee({ servers: s.srv, pool: s.pool }); ctx.setLineDash([4, 4]); ctx.strokeStyle = C.signal; ctx.beginPath(); ctx.moveTo(X(kn), base); ctx.lineTo(X(kn), base - gh); ctx.stroke(); ctx.setLineDash([]);
      label(ctx, "knee " + num(kn) + "/s", X(kn), base - gh - 2, { w: 600, col: C.signal, align: "center", base: "bottom" });
      label(ctx, "0", x0, base + 4, { base: "top" }); label(ctx, small ? "3k req/s" : "3,000 requests/s", x0 + gw, base + 4, { align: "right", base: "top" }); label(ctx, "p95", pad, base - gh + 10, { base: "bottom" });
      dot(ctx, X(c.rps), Y(r.crashed ? 3e4 : r.p95), 6, r.errorRate > 0 ? C.bad : r.p95 > 200 ? C.signal : C.ok);
      if (s.kind === "soak") {
        var mw = small ? 120 : 180, mx = w - pad - mw; K.rrect(ctx, mx, 12, mw, 10, 4); ctx.fillStyle = C.line; ctx.fill(); K.rrect(ctx, mx, 12, Math.max(1, mw * r.memMB / 1024), 10, 4); ctx.fillStyle = r.crashed ? C.bad : r.memMB > 800 ? C.signal : C.ok; ctx.fill();
        label(ctx, "hour " + Math.round(c.hours) + ": memory " + num(r.memMB) + " MB" + (r.crashed ? " · OUT OF MEMORY" : ""), w - pad, 25, { col: C.ink, align: "right", base: "top" });
      }
      label(ctx, s.kind + ": " + num(c.rps) + " req/s", s.kind === "soak" ? x0 + 4 : x0 + gw, 10, { w: 600, size: 11, col: C.ink, align: s.kind === "soak" ? "left" : "right", base: "top" });
      K.stat("ld-p95", r.crashed ? "down" : ms(r.p95), r.crashed || r.p95 > 1e3 ? "bad" : r.p95 > 200 ? "warn" : "good"); K.stat("ld-err", Math.round(r.errorRate * 100) + "%", r.errorRate > 0 ? "bad" : "good");
      var band = r.crashed ? "oom" : r.errorRate > 0 ? "err" : r.p95 > 200 ? "slow" : "ok";
      if (band !== s.band && s.band !== null) ev.add(s.clock, { oom: "Hour " + Math.round(c.hours) + ": memory hit 1 GB and the servers crashed. A short test never runs long enough to see this.", err: num(c.rps) + " req/s is past capacity (" + num(r.capacity) + "): " + Math.round(r.errorRate * 100) + "% of requests fail.", slow: num(c.rps) + " req/s: past the knee, requests queue and p95 is " + ms(r.p95) + ".", ok: num(c.rps) + " req/s: comfortable, p95 " + ms(r.p95) + "." }[band]);
      s.band = band;
    }
    K.seg("ld-kind", function (v) { s.kind = v; s.t = 0; s.band = null; top(v === "ramp" ? "Ramp: traffic climbs step by step towards the target." : v === "spike" ? "Spike: traffic jumps from a quarter to twice the target at once." : "Soak: the target traffic held for a day (each second here is 2 hours)."); });
    K.range("ld-rps", num, function (v) { s.rps = v; }); K.range("ld-srv", String, function (v) { s.srv = v; top(); }); K.range("ld-pool", String, function (v) { s.pool = v; top(); });
    K.range("ld-leak", function (v) { return v + " MB/h"; }, function (v) { s.leak = v; top(v ? "Each server leaks " + v + " MB an hour: out of memory after about " + Math.round(724 / v) + " hours." : null); });
    top();
    return function (dt) { draw(dt); };
  };

  // ---- Chaos: inject a fault and see which protections keep the hypothesis true ----
  var CHAOS = { rps: 500, threads: 200, normalMs: 60, slowMs: 3000, timeoutMs: 300, instances: 3 };
  function chaos(o) {
    var n = CHAOS, tries = o.retries === "none" ? 1 : 3, fail = 0, lat = n.normalMs;
    if (o.fault === "kill") fail = 1 / n.instances; if (o.fault === "down") fail = 1; if (o.fault === "latency") { lat = o.timeouts ? n.timeoutMs : n.slowMs; fail = o.timeouts ? 1 : 0; }
    var open = o.breaker && (o.fault === "down" || o.fault === "latency"), pAll = Math.pow(fail, tries), loadB = 1;
    if (open) { loadB = 0.05; lat = 1; pAll = 1; } else for (var k = 1; k < tries; k++) loadB += Math.pow(fail, k);
    var perReq = 40 + (lat + (o.retries === "backoff" && fail > 0 && !open ? 100 : 0)) * (open ? 1 : loadB), need = n.rps * perReq / 1000, sat = need > n.threads, thrFrac = sat ? n.threads / need : 1;
    var okShare = o.fallback ? 1 : 1 - pAll, success = thrFrac * okShare, miss = [];
    if (o.fault === "latency" && !o.timeouts) miss.push("timeouts"); if (o.fault === "kill" && o.retries === "none") miss.push("retries");
    if ((o.fault === "down" || o.fault === "latency") && !o.breaker && o.retries !== "none") miss.push("circuit breaker"); if ((o.fault === "down" || o.fault === "latency") && !o.fallback) miss.push("fallback");
    if (o.retries === "immediate" && fail > 0 && !open) miss.push("backoff");
    return { success: success, p95: sat ? 3e4 : Math.round(perReq), threadsUsed: Math.min(need, n.threads), saturated: sat, loadOnB: loadB, degraded: o.fallback && pAll > 0, usersHurt: (1 - success) * o.blast, missing: miss };
  }
  S.sims.chaos = function () {
    var canvas = K.canvas($("#cxCanvas")), ev = K.events("cx-events", "Steady state: 100% of requests succeed in 60 ms. Hypothesis: at least 99.9%."), t = { fault: "none", ret: "none", to: false, cb: false, fb: false, blast: 1, clock: 0, dots: [], acc: 0 };
    var P = function () { return chaos({ fault: t.fault, retries: t.ret, timeouts: t.to, breaker: t.cb, fallback: t.fb, blast: t.blast / 100 }); };
    function verdict(r) { return t.fault === "none" ? null : r.success >= 0.999 ? "Hypothesis holds" + (r.degraded ? " (users get the cached answer)" : "") + "." : "Hypothesis fails: " + (r.success * 100).toFixed(1) + "% succeed." + (r.missing.length ? " Missing: " + r.missing.join(", ") + "." : ""); }
    function show(msg) {
      var r = P(); K.stat("cx-ok", (r.success * 100).toFixed(r.success > 0.99 && r.success < 1 ? 1 : 0) + "%", r.success >= 0.999 ? "good" : r.success > 0.9 ? "warn" : "bad"); K.stat("cx-p95", r.saturated ? "timeout" : ms(r.p95), r.saturated || r.p95 > 1e3 ? "bad" : r.p95 > 200 ? "warn" : "good");
      K.stat("cx-thr", Math.round(r.threadsUsed) + " / " + CHAOS.threads, r.saturated ? "bad" : r.threadsUsed > 120 ? "warn" : "good"); K.stat("cx-hurt", (r.usersHurt * 100).toFixed(r.usersHurt < 0.01 && r.usersHurt > 0 ? 2 : 1) + "%", r.usersHurt > 0.05 ? "bad" : r.usersHurt > 0 ? "warn" : "good");
      if (msg) { var v = verdict(r); ev.add(t.clock, msg + (v ? " " + v : "")); }
    }
    function draw(dt) {
      t.clock += dt; var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var r = P(), pad = 14, small = w < 560, xu = pad + 20, xa = w * 0.42, xb = w - pad - (small ? 54 : 80), cy = h / 2, ys = [cy - h * 0.3, cy, cy + h * 0.3], bOpen = t.cb && r.loadOnB < 0.1;
      var down = function (i) { return t.fault === "down" || t.fault === "kill" && i === 0; };
      ctx.strokeStyle = C.wire; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(xu + 14, cy); ctx.lineTo(xa - 40, cy); ctx.stroke();
      ys.forEach(function (y, i) { ctx.strokeStyle = bOpen ? C.line : down(i) ? C.bad : t.fault === "latency" ? C.signal : C.wire; ctx.setLineDash(bOpen ? [3, 5] : []); ctx.beginPath(); ctx.moveTo(xa + 40, cy); ctx.lineTo(xb - 30, y); ctx.stroke(); }); ctx.setLineDash([]);
      t.acc += dt * 10; while (t.acc >= 1) { t.acc--; t.dots.push({ t: 0, i: Math.floor(Math.random() * 3), ok: Math.random() < r.success }); }
      var slow = t.fault === "latency" && !t.to ? 0.25 : 1; t.dots.forEach(function (d) { d.t += dt * 0.9 * slow; }); t.dots = t.dots.filter(function (d) { return d.t < 2; });
      t.dots.forEach(function (d) {
        var x, y, col; if (d.t < 1) { x = xu + 14 + (xa - 40 - xu - 14) * d.t; y = cy; col = C.ok; }
        else { var m = d.t - 1; if (r.saturated && !d.ok) { x = xa - 40; y = cy + (d.i - 1) * 6; col = C.bad; } else { x = xa + 40 + (xb - 30 - xa - 40) * m; y = cy + (ys[d.i] - cy) * m; col = d.ok ? C.ok : C.bad; } }
        dot(ctx, x, y, 3, col);
      });
      function box(x, y, bw, bh, name, sub, col) { K.rrect(ctx, x - bw / 2, y - bh / 2, bw, bh, 8); ctx.fillStyle = C.surface; ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke(); ctx.lineWidth = 1; label(ctx, name, x, y - (sub ? 7 : 0), { w: 600, size: 11, col: C.ink, align: "center" }); if (sub) label(ctx, sub, x, y + 8, { align: "center" }); }
      box(xu, cy, small ? 36 : 48, 30, "Users", "", C.wire); box(xa, cy, small ? 72 : 88, small ? 64 : 56, "Service A", t.fb ? "+ fallback" : "", r.saturated ? C.bad : C.ok);
      var bw = small ? 64 : 80, bx = xa - bw / 2, by = cy + (small ? 38 : 34);
      K.rrect(ctx, bx, by, bw, 7, 3); ctx.fillStyle = C.line; ctx.fill(); K.rrect(ctx, bx, by, Math.max(2, bw * r.threadsUsed / CHAOS.threads), 7, 3); ctx.fillStyle = r.saturated ? C.bad : r.threadsUsed > 120 ? C.signal : C.ok; ctx.fill(); label(ctx, "threads", xa, by + 9, { size: 9, align: "center", base: "top" });
      ys.forEach(function (y, i) { box(xb, y, small ? 60 : 76, 30, "B" + (i + 1), down(i) ? "down" : t.fault === "latency" ? "+3 s" : "", down(i) ? C.bad : t.fault === "latency" ? C.signal : C.ok); });
      if (bOpen) label(ctx, "breaker OPEN", (xa + xb) / 2, cy - h * 0.36, { w: 600, col: C.signal, align: "center", base: "bottom" });
      if (r.loadOnB > 1.5) label(ctx, "load on B x" + r.loadOnB.toFixed(1), (xa + xb) / 2, cy - h * 0.36, { w: 600, col: C.bad, align: "center", base: "bottom" });
    }
    var MSG = { none: "Fault removed. Back to steady state.", kill: "Killed B1. Requests sent to it fail until health checks remove it.", latency: "B now answers in 3 seconds instead of 60 ms.", down: "B returns errors on every call." };
    K.seg("cx-fault", function (v) { t.fault = v; show(MSG[v]); });
    K.seg("cx-ret", function (v) { t.ret = v; show(v === "none" ? "Retries off." : v === "immediate" ? "Each failed call is tried twice more at once." : "Each failed call is tried twice more after a short random wait."); });
    [["cx-to", "to", "Calls to B give up after 300 ms, so threads are freed.", "No timeout: a call waits as long as B takes."], ["cx-cb", "cb", "Circuit breaker on: after repeated failures A stops calling B for a while and fails fast.", "Circuit breaker off."], ["cx-fb", "fb", "When B fails, A answers from its cache (maybe a little old) instead of an error.", "No fallback: a failed call to B is an error for the user."]]
      .forEach(function (c) { $("#" + c[0]).addEventListener("change", function (x) { t[c[1]] = x.target.checked; show(t[c[1]] ? c[2] : c[3]); }); });
    K.range("cx-blast", function (v) { return v + "%"; }, function (v) { t.blast = v; show(); });
    show();
    return function (dt) { draw(dt); };
  };

  // ---- Contract tests: which API changes break which consumers, and where the break is caught ----
  var CONSUMERS = [{ id: "web", uses: ["price", "name"] }, { id: "android", uses: ["price"] }, { id: "billing", uses: ["amount"] }];
  function contract(o) {
    var breaking = o.change === "rename" || o.change === "remove" || o.change === "type", affected = breaking ? CONSUMERS.filter(function (c) { return c.uses.indexOf(o.field) >= 0; }).map(function (c) { return c.id; }) : [], broken = [], fails = false;
    if (affected.length && !o.versioning) { if (o.contracts) fails = true; else broken = affected; }                  // contracts stop it in the provider's pipeline; otherwise users find it
    return { breaking: breaking, affected: affected, buildFails: fails, brokenInProd: broken, stuckOldApps: broken.indexOf("android") >= 0, errorsPerMin: broken.length * 120 };
  }
  S.sims.ctest = function () {
    var canvas = K.canvas($("#kcCanvas")), ev = K.events("kc-events", "The provider returns { id, name, price, amount }."), n = { change: "none", ct: false, ver: false, clock: 0 };
    var P = function () { return contract({ change: n.change, field: "price", contracts: n.ct, versioning: n.ver }); };
    var MSG = { none: "No change.", add: 'Provider adds a new field "currency". Old consumers ignore unknown fields.', rename: "Provider renames price to cost.", type: 'Provider sends price as text ("19.99") instead of a number.', remove: "Provider removes price (it says amount is enough)." };
    function show(msg) {
      var e = P(); K.stat("kc-break", e.breaking ? "yes" : "no", e.breaking ? "warn" : "good"); K.stat("kc-where", e.buildFails ? "provider build" : e.brokenInProd.length ? "production" : e.breaking ? "kept v1" : "-", e.brokenInProd.length ? "bad" : e.breaking ? "good" : "");
      K.stat("kc-prod", e.brokenInProd.length ? e.brokenInProd.join(", ") : "none", e.brokenInProd.length ? "bad" : "good"); K.stat("kc-err", String(e.errorsPerMin), e.errorsPerMin ? "bad" : "good");
      if (msg) { var t = ""; if (e.buildFails) t = ' The provider build fails: contract "' + e.affected.join('" and "') + '" expects price. Nothing is deployed.'; else if (e.brokenInProd.length) t = " Deployed. " + e.brokenInProd.join(" and ") + " now fail on every request." + (e.stuckOldApps ? " Old Android versions stay broken until users update." : ""); else if (e.breaking && n.ver) t = " Shipped as v2; old clients keep calling v1."; ev.add(n.clock, msg + t); }
    }
    function draw(dt) {
      n.clock += dt; var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var r = P(), pad = 14, small = w < 560, pw = small ? w - 2 * pad : w * 0.3, pcx = small ? w / 2 : pad + pw / 2 + 10, pcy = small ? 54 : h / 2, ph = small ? 84 : 150;
      K.rrect(ctx, pcx - pw / 2, pcy - ph / 2, pw, ph, 8); ctx.fillStyle = C.surface; ctx.fill(); ctx.strokeStyle = r.buildFails ? C.bad : C.wire; ctx.lineWidth = 2; ctx.stroke(); ctx.lineWidth = 1;
      label(ctx, r.buildFails ? "Provider: BUILD FAILED" : "Provider API" + (n.ver && r.breaking ? " v1 + v2" : ""), pcx - pw / 2 + 10, pcy - ph / 2 + 8, { w: 600, size: 11, col: C.ink, base: "top" });
      var fld = n.change === "rename" ? "cost" : "price", val = n.change === "type" ? '"19.99"' : "19.99", lines = ['"id": 7', '"name": "Pen"', n.change === "remove" ? null : '"' + fld + '": ' + val, '"amount": 1999', n.change === "add" ? '"currency": "INR"' : null].filter(Boolean);
      ctx.font = "500 10px ui-monospace, monospace"; lines.forEach(function (l, i) {
        var hot = l.indexOf(fld) >= 0 && n.change !== "none" && n.change !== "add" || n.change === "add" && l.indexOf("currency") >= 0; ctx.fillStyle = hot ? r.breaking ? C.signal : C.ok : C.muted; ctx.textAlign = "left"; ctx.textBaseline = "top";
        if (small) ctx.fillText(l, pcx - pw / 2 + 10 + i % 3 * (pw - 20) / 3, pcy - ph / 2 + 28 + Math.floor(i / 3) * 16); else ctx.fillText(l, pcx - pw / 2 + 14, pcy - ph / 2 + 30 + i * 17);
      });
      var cw = small ? (w - 2 * pad - 16) / 3 : 150, chh = small ? 70 : Math.min(60, (h - 30) / 3 - 10), cx0 = w - pad - 150;
      CONSUMERS.forEach(function (c, i) {
        var x = small ? pad + i * (cw + 8) : cx0, y = small ? h - chh - 14 : 14 + i * ((h - 28) / 3), bad = r.brokenInProd.indexOf(c.id) >= 0, aff = r.affected.indexOf(c.id) >= 0;
        ctx.strokeStyle = bad ? C.bad : C.wire; ctx.setLineDash(r.buildFails ? [3, 5] : []); ctx.lineWidth = 1.5; ctx.beginPath(); if (small) { ctx.moveTo(x + cw / 2, y); ctx.lineTo(pcx, pcy + ph / 2); } else { ctx.moveTo(pcx + pw / 2, pcy); ctx.lineTo(x, y + chh / 2); } ctx.stroke(); ctx.setLineDash([]); ctx.lineWidth = 1;
        K.rrect(ctx, x, y, cw, chh, 8); ctx.fillStyle = C.surface; ctx.fill(); ctx.strokeStyle = bad ? C.bad : aff && r.buildFails ? C.signal : C.ok; ctx.lineWidth = 2; ctx.stroke(); ctx.lineWidth = 1;
        label(ctx, c.id[0].toUpperCase() + c.id.slice(1), x + 8, y + 7, { w: 600, size: 11, col: C.ink, base: "top" }); label(ctx, "reads: " + c.uses.join(", "), x + 8, y + 24, { base: "top" }); label(ctx, bad ? "ERRORS" : n.ct ? "contract ✓" : "ok", x + 8, y + (small ? 44 : 40), { col: bad ? C.bad : C.ok, base: "top" });
      });
    }
    K.seg("kc-change", function (v) { n.change = v; show(MSG[v]); });
    $("#kc-ct").addEventListener("change", function (x) { n.ct = x.target.checked; show(n.ct ? "Each consumer's contract (the fields it reads, with their types) now runs in the provider's pipeline." : "Contract tests removed."); });
    $("#kc-ver").addEventListener("change", function (x) { n.ver = x.target.checked; show(n.ver ? "Breaking changes go into a new version; v1 keeps its old shape." : "One version only."); });
    show();
    return function (dt) { draw(dt); };
  };

  // ---- Testing in production: big-bang vs feature flag vs dark launch vs shadow traffic ----
  function release(o) {
    var share = o.mode === "bigbang" ? 1 : o.mode === "flag" ? o.rollout / 100 : 0, seen = o.mode === "shadow" || o.mode === "flag";
    return { share: share, usersHurt: Math.round(o.users * share * o.bugRate * (o.mode === "flag" ? Math.min(1, o.killSwitchMin / 60) : 1)), seenBeforeUsers: seen, diffRate: seen ? o.bugRate : 0, extraLoad: o.mode === "shadow" ? 1 : o.mode === "dark" ? 0.1 : 0, doubleSideEffects: o.mode === "shadow" && !o.stubWrites };
  }
  S.sims.tprod = function () {
    var canvas = K.canvas($("#pdCanvas")), ev = K.events("pd-events", "Everyone gets the new version at once."), a = { mode: "bigbang", roll: 5, bug: 2, stub: true, clock: 0, dots: [], acc: 0 };
    var P = function () { return release({ mode: a.mode, rollout: a.roll, bugRate: a.bug / 100, stubWrites: a.stub, killSwitchMin: 1, users: 1e5 }); };
    var MSG = { bigbang: "Everyone gets the new version at once. The bug reaches every user until someone notices and rolls back.", flag: "Feature flag: only a small group gets the new code; errors are watched and the flag is the kill switch.", dark: "Dark launch: the code is in production but switched off, so deploy problems show, wrong answers do not.", shadow: "Shadow traffic: each request also goes to the new version; its answer is compared and discarded." };
    function show(msg) {
      var e = P(); K.stat("pd-hurt", num(e.usersHurt), e.usersHurt > 100 ? "bad" : e.usersHurt > 0 ? "warn" : "good"); K.stat("pd-found", e.seenBeforeUsers ? "yes" : a.mode === "dark" ? "no (feature is off)" : "no", e.seenBeforeUsers ? "good" : "bad");
      K.stat("pd-diff", a.mode === "bigbang" ? "not measured" : a.mode === "dark" ? "-" : (e.diffRate * 100).toFixed(1) + "%", a.mode === "bigbang" ? "bad" : ""); K.stat("pd-load", e.doubleSideEffects ? "+100%, double writes!" : "+" + Math.round(e.extraLoad * 100) + "%", e.doubleSideEffects ? "bad" : e.extraLoad >= 1 ? "warn" : "good"); if (msg) ev.add(a.clock, msg);
    }
    function draw(dt) {
      a.clock += dt; var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var r = P(), pad = 14, small = w < 560, xu = pad + (small ? 42 : 60), xm = w * 0.45, xv = w - pad - (small ? 42 : 60), y1 = h * 0.3, y2 = h * 0.72;
      ctx.strokeStyle = C.wire; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(xu + 16, h / 2); ctx.lineTo(xm - 30, h / 2); ctx.moveTo(xm + 30, h / 2); ctx.lineTo(xv - 50, y1); ctx.moveTo(xm + 30, h / 2); ctx.lineTo(xv - 50, y2); ctx.stroke();
      a.acc += dt * 12; while (a.acc >= 1) { a.acc--; var toNew = Math.random() < r.share; a.dots.push({ t: 0, toNew: toNew, wrong: toNew && Math.random() < a.bug / 100 * 8, shadow: a.mode === "shadow" }); }
      a.dots.forEach(function (d) { d.t += dt * 0.8; }); a.dots = a.dots.filter(function (d) { return d.t < 1.6; });
      a.dots.forEach(function (d) {
        var x, y; if (d.t < 0.6) { x = xu + 16 + (xm - 30 - xu - 16) * d.t / 0.6; y = h / 2; } else { var c = Math.min(1, (d.t - 0.6) / 0.6), f = d.toNew ? y2 : y1; x = xm + 30 + (xv - 50 - xm - 30) * c; y = h / 2 + (f - h / 2) * c; }
        dot(ctx, x, y, 3, d.wrong ? C.bad : C.ok);
        if (d.shadow && d.t > 0.6) { var c2 = Math.min(1, (d.t - 0.6) / 0.6); ctx.globalAlpha = 0.7; dot(ctx, xm + 30 + (xv - 50 - xm - 30) * c2, h / 2 + (y2 - h / 2) * c2, 2.5, C["c-tls"]); ctx.globalAlpha = 1; }          // the copy nobody sees
      });
      function box(x, y, name, sub, col) { var bw = small ? 84 : 120; K.rrect(ctx, x - bw / 2, y - 20, bw, 40, 8); ctx.fillStyle = C.surface; ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke(); ctx.lineWidth = 1; label(ctx, name, x, y - 7, { w: 600, size: 11, col: C.ink, align: "center" }); label(ctx, sub, x, y + 8, { align: "center" }); }
      box(xu, h / 2, "Users", "100k", C.wire); box(xm, h / 2, a.mode === "flag" ? "Flag check" : a.mode === "shadow" ? "Mirror" : "Router", a.mode === "flag" ? a.roll + "% to new" : a.mode === "shadow" ? "copy + compare" : a.mode === "dark" ? "new code off" : "all to new", C.wire);
      box(xv, y1, "Old version", a.mode === "bigbang" ? "retired" : "serves users", a.mode === "bigbang" ? C.line : C.ok);
      box(xv, y2, "New version", a.mode === "shadow" ? "answers thrown away" : a.mode === "dark" ? "deployed, off" : a.mode === "bigbang" ? "serves everyone" : "serves " + a.roll + "%", a.mode === "bigbang" && a.bug > 0 ? C.bad : a.mode === "shadow" ? C["c-tls"] : C.signal);
      if (r.doubleSideEffects) label(ctx, "emails and charges sent twice!", xv, y2 + 24, { w: 600, col: C.bad, align: "center", base: "top" });
      label(ctx, small ? "red = wrong answer" : "green = right answer · red = wrong answer a user saw · purple = shadow copy (user never sees it)", pad, h - 6, { base: "bottom" });
    }
    K.seg("pd-mode", function (v) { a.mode = v; show(MSG[v]); });
    K.range("pd-roll", function (v) { return v + "%"; }, function (v) { a.roll = v; show(); }); K.range("pd-bug", function (v) { return v + "%"; }, function (v) { a.bug = v; show(); });
    $("#pd-stub").addEventListener("change", function (x) { a.stub = x.target.checked; show(a.stub ? "Shadow writes go to fakes: no real email, payment or database write." : "Shadow writes are real: each shadowed checkout charges the card again."); });
    show();
    return function (dt) { draw(dt); };
  };
})(window.Syslab);
