/* Observability: logging pipeline, tracing, sampling, metrics/logs/traces trade-offs, metric cardinality. */
(function (S) {
  var K = S.core, C = K.C, $ = K.qs;
  var tint = function (n, d) { return C[n] || C[d || "wire"]; };

  // ---- Shared models ----
  var INCIDENT = { slowdb: "Checkout is slow (the database)", deploy: "Errors after a deploy", oneuser: "One big customer cannot pay" };
  // How long (minutes) to detect an incident and find its cause given the signals you pay for.
  function investigate(o) {
    var steps = [], det;
    if (o.metrics) { det = 2; steps.push([2, "Metrics alert fired: latency / error rate over the threshold."]); }
    else if (o.logs) { det = 12; steps.push([12, "An alert on error log lines fired."]); }
    else if (o.traces) { det = 25; steps.push([25, "Someone noticed slow traces in the trace view."]); }
    else { det = 60; steps.push([60, "A customer complained on social media. Nothing alerted."]); }
    if (o.incident === "oneuser" && o.metrics && !o.logs && !o.traces) { det = 60; steps.length = 0; steps.push([60, "Totals look normal: one customer is too small to move a metric. Support escalated after an hour."]); }
    var cause = null, found = function (d, msg) { cause = det + d; steps.push([cause, msg]); };
    if (o.incident === "slowdb") {
      if (o.traces) found(3, "A trace shows 1.8 s of a 2 s request inside one database span: the slow query.");
      else if (o.metrics) found(12, "Per-service latency dashboards point at orders-db; you guess which query.");
      else if (o.logs) found(25, "Grepping timing lines across six services finally finds the slow query.");
    } else if (o.incident === "deploy") {
      if (o.metrics) found(3, "Error rate split by version label: only v2.4 fails. Roll back.");
      else if (o.logs) found(8, "Error logs carry the stack trace and the version.");
      else if (o.traces) found(12, "Error traces all come from pods running v2.4.");
    } else {
      if (o.logs) found(5, "Search logs for the customer id: their card country is rejected by a new rule.");
      else if (o.traces && o.sample >= 0.5) found(10, "Their failing requests are in the sampled traces.");
      else if (o.traces) steps.push([det + 30, "Only " + Math.round(o.sample * 100) + "% of traces are kept, so the customer's requests are probably not there."]);
      else if (o.metrics) steps.push([det + 30, "Metrics have no customer id label, so they cannot show one customer."]);
    }
    if (cause == null && !steps.some(function (s) { return /not there|cannot show/.test(s[1]); })) steps.push([det + 60, "No signal shows the cause. Engineers add logging and wait for it to happen again."]);
    return { detect: det, cause: cause, steps: steps };
  }
  function obsCost(o) {
    var n = o.rps * 86400 * 30, m = o.metrics ? 150 : 0, l = o.logs ? n * 800 / 1e9 * 0.5 : 0, t = o.traces ? n * o.sample * 8 / 1e6 * 0.2 : 0;
    return { metrics: m, logs: l, traces: t, total: m + l + t };
  }
  // One checkout request as spans; options change which call is slow and how calls are made.
  function buildTrace(o) {
    var sp = [], id = 0, add = function (svc, op, start, dur, parent, trace) { var s = { id: ++id, svc: svc, op: op, start: start, dur: dur, parent: parent, trace: trace || "t1", err: false }; sp.push(s); return s; };
    var gw = add("gateway", "POST /checkout", 0, 0, null); add("auth", "verify token", 2, 6, gw.id);
    var t0 = 10, ord = add("orders", "create order", t0, 0, gw.id), tr = o.broken ? "t2" : "t1", par = o.broken ? null : ord.id;
    var dbd = o.slow === "db" ? 900 : 35, payd = o.slow === "pay" ? 1200 : 180, inv = 60;
    add("orders-db", "INSERT order", t0 + 2, dbd, par, tr);
    var u = t0 + 2 + dbd;
    if (o.parallel) {
      var p = add("payments", "charge card", u, payd, par, tr); add("inventory", "reserve items", u, inv, par, tr);
      if (o.retries && o.slow === "pay") { p.err = true; add("payments", "charge card (retry)", u + payd, payd, par, tr); u += payd; }
      u += Math.max(payd, inv);
    } else {
      add("inventory", "reserve items", u, inv, par, tr); u += inv;
      var p2 = add("payments", "charge card", u, payd, par, tr); u += payd;
      if (o.retries && o.slow === "pay") { p2.err = true; add("payments", "charge card (retry)", u, payd, par, tr); u += payd; }
    }
    ord.dur = u - t0 + 3; gw.dur = ord.start + ord.dur + 2;
    var leaves = sp.filter(function (s) { return !sp.some(function (m) { return m.parent === s.id; }) && s.svc !== "auth"; });
    var crit = leaves.reduce(function (a, b) { return b.dur > a.dur ? b : a; });
    return { spans: sp, total: gw.dur, crit: crit.svc, traces: new Set(sp.map(function (s) { return s.trace; })).size };
  }
  function sampling(o) {
    var err = o.rps * o.errRate, slow = o.rps * 0.01, norm = o.rps - err - slow, kept, errKept;
    if (o.mode === "head") { kept = o.rps * o.rate; errKept = o.rate; } else { kept = err + slow + norm * o.rate; errKept = 1; }
    var bugs = o.rps * 3600 / 2e6, see = 1 - Math.pow(1 - (o.mode === "head" ? o.rate : 1), bugs);
    return { kept: kept, errKept: errKept, seeBug: see, bufferMB: o.mode === "tail" ? o.rps * o.windowS * 8 * 1 / 1024 : 0 };
  }
  var LABELS = { method: { n: 5, label: "method" }, route: { n: 40, label: "route (templated)" }, rawpath: { n: 2e5, label: "raw URL path" }, status: { n: 8, label: "status code" }, region: { n: 4, label: "region" }, pod: { n: 120, label: "pod name" }, user: { n: 2e6, label: "user id" } };
  function cardinality(o) {
    var product = o.labels.reduce(function (p, l) { return p * LABELS[l].n; }, 1), reqs = o.rps * 3600, active = product * (1 - Math.exp(-reqs / product));
    return { product: product, active: active, memGB: active * 4096 / 1e9, queryMs: 5 + active / 2000 };
  }
  var big = function (v) { return v >= 1e12 ? "over a trillion" : v >= 1e9 ? (v / 1e9).toFixed(1).replace(/\.0$/, "") + "B" : v >= 1e6 ? (v / 1e6).toFixed(1).replace(/\.0$/, "") + "M" : K.num(Math.round(v)); };
  function wrap(ctx, text, x, y, maxW, lh) {
    var words = text.split(" "), line = "", lines = [];
    words.forEach(function (w) { var t = line ? line + " " + w : w; if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; });
    lines.push(line); lines = lines.slice(0, 2);
    var y0 = y - (lines.length - 1) * lh / 2; lines.forEach(function (l, i) { ctx.fillText(l, x, y0 + i * lh); });
  }

  // ---- Logging pipeline: levels, an agent, an optional Kafka buffer, an indexer with finite capacity ----
  var LEVELS = ["DEBUG", "INFO", "WARN", "ERROR"], LRATE = { DEBUG: 2000, INFO: 300, WARN: 30, ERROR: 4 };
  S.sims.logs = function () {
    var canvas = K.canvas($("#lgCanvas")), a = { accum: 0, dots: [], clock: 0 };
    function makeLog() {
      var t = { level: "INFO", buffer: true, cap: 800, now: 0, spike: 0, queue: [], indexed: {}, made: {}, dropped: {}, filtered: 0, acc: {}, hist: [], sec: { t: 0, inn: 0, out: 0 } };
      LEVELS.forEach(function (l) { t.indexed[l] = 0; t.made[l] = 0; t.dropped[l] = 0; });
      t.rate = function (l) { return LRATE[l] * (t.spike > 0 ? (l === "ERROR" ? 25 : 3) : 1); };
      t.waiting = function () { return t.queue.reduce(function (s, q) { return s + q.n; }, 0); };
      t.lag = function () { return t.waiting() / t.cap; };
      t.tick = function (dt) {
        t.now += dt; t.spike = Math.max(0, t.spike - dt);
        LEVELS.forEach(function (l) {
          t.acc[l] = (t.acc[l] || 0) + t.rate(l) * dt; var n = Math.floor(t.acc[l]); if (!n) return;
          t.acc[l] -= n; t.made[l] += n;
          if (LEVELS.indexOf(l) < LEVELS.indexOf(t.level)) { t.filtered += n; return; }
          var room = t.buffer ? Infinity : 1000 - t.waiting(), take = Math.min(n, Math.max(0, room));   // no Kafka: a small in-memory buffer drops lines
          t.dropped[l] += n - take;
          if (take) { var last = t.queue[t.queue.length - 1]; if (last && last.lv === l) last.n += take; else t.queue.push({ lv: l, n: take, t: t.now }); }
          t.sec.inn += take;
        });
        var budget = t.cap * dt;
        while (budget > 0 && t.queue.length) { var q = t.queue[0], m = Math.min(q.n, budget); q.n -= m; budget -= m; t.indexed[q.lv] += m; t.sec.out += m; if (q.n <= 1e-9) t.queue.shift(); }
        if (t.now - t.sec.t >= 1) { t.hist.push({ inn: t.sec.inn, out: t.sec.out }); if (t.hist.length > 90) t.hist.shift(); t.sec = { t: t.now, inn: 0, out: 0 }; }
      };
      t.errorsFound = function () { return t.made.ERROR ? t.indexed.ERROR / t.made.ERROR : 1; };
      t.gbPerDay = function () { return LEVELS.filter(function (l) { return LEVELS.indexOf(l) >= LEVELS.indexOf(t.level); }).reduce(function (s, l) { return s + LRATE[l]; }, 0) * 86400 * 0.5 / 1e6; };
      return t;
    }
    a.L = makeLog();
    var LC = function () { return { DEBUG: C.muted, INFO: C.wire, WARN: C.signal, ERROR: C.bad }; };
    function tick(dt) {
      var L = a.L; L.tick(dt);
      LEVELS.forEach(function (l) { if (Math.random() < Math.min(1, L.rate(l) / 600) * dt * 12) a.dots.push({ lv: l, t: 0, y: Math.random(), keep: LEVELS.indexOf(l) >= LEVELS.indexOf(L.level) }); });
      a.dots.forEach(function (d) { d.t += dt * 1.4; });
      a.dots = a.dots.filter(function (d) { return d.t < 1 && a.dots.length < 220; });
      show();
    }
    function show() {
      var L = a.L, f = L.errorsFound(), lag = L.lag();
      K.stat("lg-found", L.made.ERROR ? K.pct(f) : "–", f < 0.95 ? "bad" : "good");
      K.stat("lg-lag", lag < 0.5 ? "live" : lag.toFixed(0) + " s", lag > 10 ? "bad" : lag > 2 ? "warn" : "good");
      K.stat("lg-drop", K.num(Math.round(L.dropped.ERROR)), L.dropped.ERROR ? "bad" : "good");
      K.stat("lg-gb", L.gbPerDay().toFixed(0) + " GB", L.gbPerDay() > 50 ? "bad" : "");
      $("#lg-inc").disabled = L.spike > 0;
    }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h, L = a.L;
      if (!w) return;
      K.background(canvas);
      var small = w < 520, col = LC(), top = 22, bh = Math.min(90, h * 0.36), gap = small ? 8 : 22, bw = (w - 28 - gap * 3) / 4, bx = function (i) { return 14 + i * (bw + gap); };
      var box = function (i, title, sub, stroke, icon) {
        K.rrect(ctx, bx(i), top, bw, bh, 8); ctx.fillStyle = C.surface; ctx.fill(); ctx.strokeStyle = stroke || C.line; ctx.lineWidth = 1.3; ctx.stroke();
        ctx.fillStyle = C.ink; ctx.font = "700 " + (small ? 10 : 11) + "px " + K.FONT; ctx.textAlign = "center"; ctx.textBaseline = "top"; ctx.fillText(title, bx(i) + bw / 2, top + 6);
        if (!small) K.icon(ctx, icon, bx(i) + bw / 2 - ctx.measureText(title).width / 2 - 11, top + 12, 13, stroke || C.wire);
        if (sub) { ctx.fillStyle = C.muted; ctx.font = "500 9px " + K.FONT; ctx.fillText(sub, bx(i) + bw / 2, top + 20); }
      };
      box(0, "services", small ? "" : L.spike > 0 ? "INCIDENT" : "normal day", L.spike > 0 ? C.bad : null, "server");
      box(1, "agent", small ? "≥ " + L.level : "ships " + L.level + " and up", null, "pool");
      var wt = L.waiting(), cap = L.buffer ? Math.max(5000, wt) : 1000;
      box(2, L.buffer ? "Kafka" : "agent buffer", small ? "" : L.buffer ? "durable, absorbs bursts" : "small, in memory", wt >= cap * 0.98 && !L.buffer ? C.bad : null, "queue");
      box(3, "indexer", small ? "" : K.num(L.cap) + " lines/s", null, "db");
      var qx = bx(2) + 8, qw = bw - 16, qy = top + bh - 20;
      K.rrect(ctx, qx, qy, qw, 11, 3); ctx.fillStyle = C.panel; ctx.fill(); ctx.fillStyle = wt >= cap * 0.98 ? C.bad : C.signal; ctx.globalAlpha = 0.8; ctx.fillRect(qx, qy, qw * Math.min(1, wt / cap), 11); ctx.globalAlpha = 1;
      ctx.fillStyle = C.ink; ctx.font = "600 9px " + K.FONT; ctx.textBaseline = "middle"; ctx.fillText(wt < 1 ? "empty" : K.num(Math.round(wt)) + " waiting", qx + qw / 2, qy + 6);
      a.dots.forEach(function (d) {
        var y = top + 30 + (bh - 50) * d.y, tx = d.keep ? bx(3) + bw / 2 : bx(1) + bw / 2, x = bx(0) + bw * 0.6 + (tx - bx(0) - bw * 0.6) * d.t;
        K.dot(ctx, { x: x, y: y }, d.lv === "ERROR" ? 3 : 2, col[d.lv], d.keep ? 0.9 : 0.35 * (1 - d.t));
      });
      var sy = top + bh + 16, sh = small ? 42 : 46;
      K.rrect(ctx, 14, sy, w - 28, sh, 8); ctx.fillStyle = C.surface; ctx.fill(); ctx.strokeStyle = C.wire; ctx.stroke();
      ctx.font = "600 " + (small ? 10 : 11) + "px " + K.FONT; ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillStyle = C.muted; ctx.fillText("search: level:ERROR", 24, sy + sh / 2 - 8);
      var found = Math.round(L.indexed.ERROR), made = L.made.ERROR, miss = made - found;
      ctx.fillStyle = miss > made * 0.05 ? C.bad : C.ok; ctx.font = "700 " + (small ? 11 : 13) + "px " + K.FONT;
      ctx.fillText(K.num(found) + " found" + (miss > 0 ? " · " + K.num(Math.round(L.dropped.ERROR)) + " lost · " + K.num(Math.max(0, Math.round(miss - L.dropped.ERROR))) + " not indexed yet" : ""), 24, sy + sh / 2 + 9);
      var gy = sy + sh + 26, gb = h - 8; if (gb - gy < 26) return;
      var W = L.hist.slice(-60), bwid = (w - 28) / 60, mx = Math.max.apply(null, [L.cap * 1.3].concat(W.map(function (s) { return s.inn; })));
      ctx.fillStyle = C.muted; ctx.font = "500 9px " + K.FONT; ctx.textBaseline = "bottom"; ctx.fillText("lines per second: arriving (bars) vs indexed (line) · dashed = capacity", 14, gy - 4);
      W.forEach(function (s, i) { var v = (gb - gy) * s.inn / mx; ctx.fillStyle = C.signal; ctx.globalAlpha = 0.45; ctx.fillRect(14 + i * bwid, gb - v, bwid - 1, v); ctx.globalAlpha = 1; });
      ctx.strokeStyle = C.ok; ctx.lineWidth = 2; ctx.beginPath(); W.forEach(function (s, i) { var y = gb - (gb - gy) * s.out / mx; if (i) ctx.lineTo(14 + i * bwid + bwid / 2, y); else ctx.moveTo(14 + i * bwid + bwid / 2, y); }); ctx.stroke();
      var cy = gb - (gb - gy) * L.cap / mx; ctx.strokeStyle = C.muted; ctx.setLineDash([4, 4]); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(14, cy); ctx.lineTo(w - 14, cy); ctx.stroke(); ctx.setLineDash([]);
    }
    $("#lg-inc").addEventListener("click", function () { a.L.spike = 10; show(); });
    K.seg("lg-level", function (v) { a.L.level = v; show(); });
    K.seg("lg-buf", function (v) { a.L.buffer = v === "kafka"; show(); });
    K.range("lg-cap", function (v) { return K.num(v); }, function (v) { a.L.cap = v; });
    return function (dt) { K.step(a, tick, dt * (K.reduced ? 0.6 : 1)); draw(); };
  };

  // ---- Distributed tracing: waterfall of spans, critical path, broken context propagation ----
  var SVC = { gateway: "c-dns", auth: "c-tls", orders: "c-tcp", "orders-db": "c-job", payments: "c-http", inventory: "ok" };
  S.sims.trace = function () {
    var canvas = K.canvas($("#trCanvas")), events = K.events("tr-events", "A normal checkout request. Make something slow.");
    var s = { slow: "none", parallel: false, retries: false, broken: false, clock: 0, t: 0 }, o = buildTrace(s);
    function rebuild(msg) { o = buildTrace(s); s.t = 0; if (msg) events.add(s.clock, msg.replace("#", Math.round(o.total))); show(); }
    function show() {
      K.stat("tr-total", Math.round(o.total) + " ms", o.total > 1000 ? "bad" : o.total > 400 ? "warn" : "good"); K.stat("tr-crit", o.crit, "");
      K.stat("tr-n", String(o.traces), o.traces > 1 ? "bad" : "good"); K.stat("tr-spans", String(o.spans.length), "");
    }
    function draw(dt) {
      s.clock += dt; s.t = Math.min(1, s.t + dt * 1.2);
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h;
      if (!w) return;
      K.background(canvas);
      var pad = 12, small = w < 560, lab = small ? 96 : 150, x0 = pad + lab, x1 = w - pad, total = Math.max.apply(null, o.spans.map(function (q) { return q.start + q.dur; }));
      var X = function (t) { return x0 + (x1 - x0) * t / total; };
      var depth = function (q) { var d = 0, p = q.parent; while (p) { d++; p = o.spans.find(function (n) { return n.id === p; }).parent; } return d; };
      var order = [], kids = function (id) { return o.spans.filter(function (q) { return q.parent === id; }); }, walk = function (q) { order.push(q); kids(q.id).forEach(walk); };
      o.spans.filter(function (q) { return q.parent == null && q.trace === "t1"; }).forEach(walk);
      var second = o.spans.filter(function (q) { return q.trace === "t2"; }), rows = order.length + (second.length ? second.length + 1 : 0), rh = Math.min(28, (h - 40) / rows);
      ctx.font = "500 9px " + K.FONT; ctx.textBaseline = "top"; ctx.textAlign = "center"; ctx.fillStyle = C.muted;
      var step = total > 1500 ? 500 : total > 600 ? 200 : 100;
      for (var t = 0; t <= total; t += step) { var gx = X(t); ctx.fillRect(gx, 16, 1, h - 30); ctx.fillText(t + " ms", gx, 4); }
      var bar = function (q, r, off, ind) {
        var y = 24 + off + r * rh, p = K.clamp(s.t * rows - r * 0.6, 0, 1), bx = X(q.start), bw = Math.max(2, (X(q.start + q.dur) - bx) * p), col = tint(SVC[q.svc], "muted");
        ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillStyle = C.ink; ctx.font = "600 " + (small ? 9 : 10) + "px " + K.FONT; ctx.fillText(q.svc, pad + ind * 8, y + rh / 2 - (small ? 0 : 5));
        if (!small) { ctx.font = "500 9px " + K.FONT; ctx.fillStyle = C.muted; ctx.fillText(q.op, pad + ind * 8, y + rh / 2 + 6); }
        K.rrect(ctx, bx, y + 4, bw, rh - 8, 3); ctx.fillStyle = col; ctx.globalAlpha = 0.85; ctx.fill(); ctx.globalAlpha = 1;
        if (q.err) { ctx.strokeStyle = C.bad; ctx.lineWidth = 2; ctx.stroke(); ctx.lineWidth = 1; }
        if (q.svc === o.crit && p === 1) { ctx.strokeStyle = C.ink; ctx.setLineDash([3, 2]); ctx.strokeRect(bx - 1, y + 3, bw + 2, rh - 6); ctx.setLineDash([]); }
        if (p === 1 && bw > 40) { ctx.fillStyle = C.paper || C.bg || "#000"; ctx.font = "600 9px " + K.FONT; ctx.fillText(Math.round(q.dur) + " ms", bx + 4, y + rh / 2); }
      };
      order.forEach(function (q, r) { bar(q, r, 0, depth(q)); });
      if (second.length) {
        var y = 24 + order.length * rh; ctx.fillStyle = C.bad; ctx.font = "600 10px " + K.FONT; ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillText("a second, unconnected trace (header lost):", pad, y + rh / 2);
        second.forEach(function (q, i) { bar(q, i, (order.length + 1) * rh, 0); });
      }
    }
    K.seg("tr-slow", function (v) { s.slow = v; rebuild(v === "none" ? "Back to normal: # ms." : "The " + (v === "db" ? "database" : "payment provider") + " got slow. The request now takes # ms; the waterfall shows which bar grew."); });
    $("#tr-par").addEventListener("change", function (e) { s.parallel = e.target.checked; rebuild(e.target.checked ? "Payments and inventory now run at the same time: # ms." : "Calls run one after the other again: # ms."); });
    $("#tr-retry").addEventListener("change", function (e) { s.retries = e.target.checked; rebuild(e.target.checked ? "Slow payment calls are retried" + (s.slow === "pay" ? ": the retry waits all over again, # ms." : " (only matters when payments is slow).") : "Retries off: # ms."); });
    $("#tr-broken").addEventListener("change", function (e) { s.broken = e.target.checked; rebuild(e.target.checked ? "Orders dropped the traceparent header. Its children start a new trace, so the first trace no longer shows where the time went." : "The header is passed on again: one trace."); });
    rebuild();
    return function (dt) { draw(dt); };
  };

  // ---- Sampling: head vs tail, how many errors survive, what the collector must buffer ----
  S.sims.samp = function () {
    var canvas = K.canvas($("#smCanvas")), events = K.events("sm-events", "Requests are flowing. Watch which ones are kept.");
    var t = { mode: "head", rate: 0.01, err: 0.002, rps: 5000, win: 30, clock: 0, dots: [], acc: 0, kept: { n: 0, e: 0, s: 0 }, seen: { n: 0, e: 0, s: 0 }, seed: 7 };
    var rnd = function () { t.seed = t.seed * 16807 % 2147483647; return t.seed / 2147483647; };
    var model = function () { return sampling({ mode: t.mode, rate: t.rate, errRate: t.err, rps: t.rps, windowS: t.win }); };
    function show() {
      var m = model();
      K.stat("sm-kept", K.num(Math.round(m.kept)), ""); K.stat("sm-err", Math.round(m.errKept * 100) + "%", m.errKept < 0.5 ? "bad" : "good");
      K.stat("sm-bug", Math.round(m.seeBug * 100) + "% chance", m.seeBug < 0.5 ? "bad" : m.seeBug < 0.9 ? "warn" : "good");
      K.stat("sm-buf", m.bufferMB ? (m.bufferMB >= 1024 ? (m.bufferMB / 1024).toFixed(1) + " GB" : Math.round(m.bufferMB) + " MB") : "none", m.bufferMB > 4096 ? "bad" : m.bufferMB > 1024 ? "warn" : "good");
      $("#sm-win").disabled = t.mode !== "tail";
    }
    function restart(msg) { t.kept = { n: 0, e: 0, s: 0 }; t.seen = { n: 0, e: 0, s: 0 }; t.dots = []; if (msg) events.add(t.clock, msg); show(); }
    function draw(dt) {
      t.clock += dt;
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h;
      if (!w) return;
      K.background(canvas);
      var pad = 14, small = w < 560, sx = w - pad - (small ? 80 : 120), cy = h / 2 - 10;
      t.acc += dt * 40;
      while (t.acc >= 1) {
        t.acc--; var r = rnd(), kind = r < t.err * 10 ? "e" : r < t.err * 10 + 0.08 ? "s" : "n";
        var coin = rnd() < Math.max(t.rate, 0.002) * (t.rate < 0.05 ? 5 : 1), keep = t.mode === "head" ? coin : (kind !== "n" || coin);
        t.seen[kind]++; if (keep) t.kept[kind]++;
        t.dots.push({ x: pad, y: cy + (rnd() - 0.5) * h * 0.5, k: kind, keep: keep, age: 0 });
      }
      var dx = t.mode === "head" ? pad + 40 : sx - 30;
      ctx.strokeStyle = C.line; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(dx, 24); ctx.lineTo(dx, h - 50); ctx.stroke(); ctx.setLineDash([]);
      ctx.font = "500 10px " + K.FONT; ctx.fillStyle = C.muted; ctx.textAlign = "center"; ctx.textBaseline = "top"; ctx.fillText(t.mode === "head" ? "decide here" : "decide after the trace ends", dx, 8);
      if (t.mode === "tail") { ctx.fillStyle = C.signal; ctx.globalAlpha = 0.08; ctx.fillRect(pad + 20, 24, dx - pad - 20, h - 74); ctx.globalAlpha = 1; ctx.fillStyle = C.muted; ctx.fillText("held in collector memory", (pad + dx) / 2, h - 46); }
      ctx.strokeStyle = tint("c-tcp"); ctx.strokeRect(sx, 24, w - pad - sx, h - 74); ctx.fillStyle = C.ink; ctx.font = "600 10px " + K.FONT; ctx.fillText("stored", sx + (w - pad - sx) / 2, 30);
      var col = { n: C.muted, s: C.signal, e: C.bad };
      t.dots = t.dots.filter(function (d) {
        d.age += dt; d.x += dt * w * 0.22; var past = d.x > dx, a = 1;
        if (past && !d.keep) { a = Math.max(0, 1 - (d.x - dx) / 60); if (a <= 0) return false; }
        if (d.x > w - pad - 6) return false;
        ctx.globalAlpha = a; ctx.fillStyle = col[d.k]; ctx.beginPath(); ctx.arc(Math.min(d.x, w - pad - 8), d.y, d.k === "n" ? 2.5 : 4, 0, 7); ctx.fill(); ctx.globalAlpha = 1; return true;
      });
      ctx.textAlign = "left"; ctx.textBaseline = "bottom"; ctx.font = "500 10px " + K.FONT;
      [["n", "normal"], ["s", "slow"], ["e", "errors"]].forEach(function (p, i) {
        var x = pad + i * (small ? (w - 2 * pad) / 3 : 150); ctx.fillStyle = col[p[0]]; ctx.beginPath(); ctx.arc(x + 4, h - 15, 4, 0, 7); ctx.fill();
        ctx.fillStyle = C.muted; ctx.fillText(p[1] + ": " + t.kept[p[0]] + " of " + t.seen[p[0]] + " kept", x + 12, h - 10);
      });
    }
    K.seg("sm-mode", function (v) { t.mode = v; restart(v === "head" ? "Head sampling: a coin flip at the start, before anyone knows how the request will go." : "Tail sampling: wait for the whole trace, keep all errors and slow ones, sample the rest."); });
    K.range("sm-rate", function (v) { return v + "%"; }, function (v) { t.rate = v / 100; restart(); });
    K.range("sm-err-r", function (v) { return v + "%"; }, function (v) { t.err = v / 100; restart(); });
    K.range("sm-rps", function (v) { return K.num(v) + "/s"; }, function (v) { t.rps = v; show(); });
    K.range("sm-win", function (v) { return v + " s"; }, function (v) { t.win = v; show(); });
    show();
    return function (dt) { draw(dt); };
  };

  // ---- Metrics vs logs vs traces: time to detect and explain an incident versus the monthly bill ----
  S.sims.mlt = function () {
    var canvas = K.canvas($("#mlCanvas")), events = K.events("ml-events", "Pick an incident and the signals you have.");
    var e = { incident: "slowdb", metrics: true, logs: true, traces: true, sample: 0.1, rps: 2000, clock: 0, t: 0 };
    var inv = function () { return investigate(e); }, bill = function () { return obsCost(e); };
    function rerun() { e.t = 0; var s = inv(); events.add(e.clock, INCIDENT[e.incident] + ": detected after " + s.detect + " min, " + (s.cause == null ? "cause not found." : "cause found after " + s.cause + " min.")); show(); }
    function show() {
      var s = inv(), c = bill(), usd = function (v) { return "$" + Math.round(v).toLocaleString("en-US"); };
      K.stat("ml-det", s.detect + " min", s.detect > 20 ? "bad" : s.detect > 5 ? "warn" : "good");
      K.stat("ml-cause", s.cause == null ? "not found" : s.cause + " min", s.cause == null || s.cause > 30 ? "bad" : s.cause > 10 ? "warn" : "good");
      K.stat("ml-cost", usd(c.total), c.total > 2e4 ? "bad" : c.total > 5e3 ? "warn" : "good"); K.stat("ml-logs", c.total ? Math.round(c.logs / c.total * 100) + "%" : "–", "");
      $("#ml-s").disabled = !e.traces;
    }
    function draw(dt) {
      e.clock += dt; e.t = Math.min(1, e.t + dt / 4);
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h;
      if (!w) return;
      K.background(canvas);
      var pad = 14, small = w < 560, i = inv(), span = Math.max(70, Math.max.apply(null, i.steps.map(function (l) { return l[0] + 5; }))), x0 = pad + 4, x1 = w - pad - 4, X = function (m) { return x0 + (x1 - x0) * m / span; }, ay = 40;
      ctx.font = "500 10px " + K.FONT; ctx.textBaseline = "bottom"; ctx.textAlign = "left"; ctx.fillStyle = C.muted; ctx.fillText("minutes since the incident started", pad, ay - 14);
      ctx.strokeStyle = C.line; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x0, ay); ctx.lineTo(x1, ay); ctx.stroke(); ctx.lineWidth = 1; ctx.textBaseline = "top"; ctx.textAlign = "center";
      for (var m = 0; m <= span; m += 10) { ctx.fillStyle = C.muted; ctx.fillRect(X(m), ay - 3, 1, 6); ctx.fillText(String(m), X(m), ay + 6); }
      var now = span * e.t;
      ctx.fillStyle = C.bad; ctx.globalAlpha = 0.15; ctx.fillRect(x0, ay - 8, X(Math.min(now, i.cause == null ? span : i.cause)) - x0, 16); ctx.globalAlpha = 1; ctx.textAlign = "left";
      var sy = ay + 30, sh = small ? 34 : 30;
      i.steps.forEach(function (st, r) {
        if (st[0] > now) return;
        var px = X(st[0]), py = sy + r * (sh + 6), last = r === i.steps.length - 1, isCause = i.cause != null && st[0] === i.cause;
        ctx.fillStyle = isCause ? C.ok : r === 0 ? C.signal : C.muted; ctx.beginPath(); ctx.arc(px, ay, 5, 0, 7); ctx.fill();
        ctx.strokeStyle = C.line; ctx.setLineDash([2, 3]); ctx.beginPath(); ctx.moveTo(px, ay + 6); ctx.lineTo(px, py); ctx.stroke(); ctx.setLineDash([]);
        var bw = w - 2 * pad; K.rrect(ctx, pad, py, bw, sh, 6); ctx.fillStyle = C.surface; ctx.fill(); ctx.strokeStyle = isCause ? C.ok : last && i.cause == null ? C.bad : C.line; ctx.stroke();
        ctx.fillStyle = C.ink; ctx.font = "500 " + (small ? 9 : 10) + "px " + K.FONT; ctx.textBaseline = "middle"; wrap(ctx, st[0] + " min · " + st[1], pad + 8, py + sh / 2, bw - 16, small ? 11 : 12); ctx.textBaseline = "top";
      });
      var c = bill(), by = h - 34, bw2 = w - 2 * pad, tot = Math.max(1, c.total), bx = pad;
      ctx.font = "500 10px " + K.FONT; ctx.textBaseline = "bottom"; ctx.fillStyle = C.muted; ctx.fillText("monthly bill at " + e.rps.toLocaleString("en-US") + " requests/s", pad, by - 4);
      [[c.metrics, tint("c-tcp"), "metrics"], [c.logs, tint("c-http"), "logs"], [c.traces, tint("c-tls"), "traces"]].forEach(function (p) {
        var ww = bw2 * p[0] / tot; ctx.fillStyle = p[1]; ctx.fillRect(bx, by, ww, 12);
        if (ww > 60) { ctx.fillStyle = C.paper || C.bg; ctx.textBaseline = "middle"; ctx.fillText(p[2] + " $" + Math.round(p[0]).toLocaleString("en-US"), bx + 4, by + 6); ctx.textBaseline = "bottom"; }
        bx += ww;
      });
    }
    K.seg("ml-inc", function (v) { e.incident = v; rerun(); });
    [["ml-m", "metrics"], ["ml-l", "logs"], ["ml-t", "traces"]].forEach(function (r) { $("#" + r[0]).addEventListener("change", function (ev) { e[r[1]] = ev.target.checked; rerun(); }); });
    K.range("ml-s", function (v) { return v + "%"; }, function (v) { e.sample = v / 100; show(); });
    K.range("ml-rps", function (v) { return v.toLocaleString("en-US") + "/s"; }, function (v) { e.rps = v; show(); });
    rerun();
    return function (dt) { draw(dt); };
  };

  // ---- Metric cardinality: label values multiply into time series ----
  S.sims.card = function () {
    var canvas = K.canvas($("#cdCanvas")), events = K.events("cd-events", "Labels: method, route, status, region.");
    var s = { labels: ["method", "route", "status", "region"], rps: 3000, clock: 0 }, model = function () { return cardinality(s); };
    var mem = function (g) { return g >= 1 ? g.toFixed(1) + " GB" : Math.round(g * 1000) + " MB"; };
    function show() {
      var t = model();
      K.stat("cd-series", big(t.active), t.active > 1e6 ? "bad" : t.active > 1e5 ? "warn" : "good"); K.stat("cd-mem", mem(t.memGB), t.memGB > 16 ? "bad" : t.memGB > 2 ? "warn" : "good");
      K.stat("cd-q", t.queryMs >= 1000 ? (t.queryMs / 1000).toFixed(1) + " s" : Math.round(t.queryMs) + " ms", t.queryMs > 5000 ? "bad" : t.queryMs > 500 ? "warn" : "good"); K.stat("cd-max", big(t.product), "");
    }
    function draw(dt) {
      s.clock += dt;
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h;
      if (!w) return;
      K.background(canvas);
      var pad = 14, small = w < 560, u = model(), L = s.labels, bw = Math.min(small ? 80 : 110, (w - 2 * pad - (L.length - 1) * 18) / Math.max(1, L.length)), bh = 44, top = 30, x = pad;
      ctx.font = "500 10px " + K.FONT; ctx.fillStyle = C.muted; ctx.textAlign = "left"; ctx.textBaseline = "bottom"; ctx.fillText("labels on http_requests_total", pad, top - 8);
      L.forEach(function (l, i) {
        var many = LABELS[l].n > 1000; K.rrect(ctx, x, top, bw, bh, 7); ctx.fillStyle = C.surface; ctx.fill(); ctx.strokeStyle = many ? C.bad : tint("c-tcp"); ctx.lineWidth = many ? 2 : 1; ctx.stroke(); ctx.lineWidth = 1;
        ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = C.ink; ctx.font = "600 " + (small ? 9 : 10) + "px " + K.FONT; ctx.fillText(l === "rawpath" ? "path" : l, x + bw / 2, top + 15);
        ctx.font = "600 " + (small ? 10 : 12) + "px " + K.FONT; ctx.fillStyle = many ? C.bad : C.ink; ctx.fillText(big(LABELS[l].n), x + bw / 2, top + 31);
        if (i < L.length - 1) { ctx.fillStyle = C.muted; ctx.font = "600 12px " + K.FONT; ctx.fillText("×", x + bw + 9, top + bh / 2); }
        x += bw + 18;
      });
      var by = top + bh + 50, bx = pad, bwid = w - 2 * pad, A = function (v) { return bx + bwid * Math.min(1, Math.log10(Math.max(1, v)) / 8); };
      ctx.fillStyle = C.line; ctx.fillRect(bx, by, bwid, 16);
      var act = u.active, col = act > 1e6 ? C.bad : act > 1e5 ? C.signal : C.ok; ctx.fillStyle = col; ctx.fillRect(bx, by, A(act) - bx, 16);
      ctx.font = "500 9px " + K.FONT; ctx.textAlign = "center"; ctx.textBaseline = "top"; ctx.fillStyle = C.muted;
      [[1, "1"], [1e3, "1k"], [1e5, "100k"], [1e6, "1M"], [1e8, "100M"]].forEach(function (p) { var gx = A(p[0]); ctx.fillRect(gx, by - 3, 1, 22); ctx.fillText(p[1], gx, by + 20); });
      ctx.textAlign = "left"; ctx.textBaseline = "bottom"; ctx.fillText("active time series (log scale)", bx, by - 6);
      [[2e5, "one Prometheus server is comfortable"], [2e6, "a big server struggles"]].forEach(function (p, i) {
        var mx = A(p[0]); ctx.strokeStyle = C.ink; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(mx, by - 2); ctx.lineTo(mx, by + 18); ctx.stroke(); ctx.setLineDash([]);
        if (!small || i === 1) { ctx.fillStyle = C.muted; ctx.textBaseline = "top"; ctx.fillText(p[1], Math.min(mx + 4, w - pad - 150), by + 34 + i * 12); }
      });
      ctx.fillStyle = C.ink; ctx.font = "600 12px " + K.FONT; ctx.textBaseline = "top"; ctx.fillText(big(act) + " series · " + mem(u.memGB) + " of memory", bx, by + (small ? 60 : 66));
    }
    Object.keys(LABELS).forEach(function (l) {
      $("#cd-" + l).addEventListener("change", function (ev) {
        var on = ev.target.checked; s.labels = on ? s.labels.concat(l) : s.labels.filter(function (x) { return x !== l; });
        if (!s.labels.length) { s.labels = ["method"]; $("#cd-method").checked = true; }
        var m = model(); events.add(s.clock, (on ? "Added " : "Removed ") + LABELS[l].label + ": " + big(m.active) + " active series, " + mem(m.memGB) + "."); show();
      });
    });
    K.range("cd-rps", function (v) { return big(v) + "/s"; }, function (v) { s.rps = v; show(); });
    show();
    return function (dt) { draw(dt); };
  };
})(window.Syslab);
