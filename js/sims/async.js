/* Async and coordination: message queue, real-time delivery strategies, distributed lock with fencing tokens. */
(function (S) {
  var K = S.core, C = K.C, $ = K.qs, fmt = K.ms;
  var tint = function (n) { return C[n] || C.wire; };

  // ---- Message queue: producers, consumers with job times, retries and a dead-letter queue ----
  var Q_RATES = [1, 2, 5, 10, 20, 30, 50, 75, 100, 150, 200];
  S.sims.q = function () {
    var canvas = K.canvas($("#qCanvas")), chart = K.canvas($("#qChart"));
    var e = { rate: 20, cons: 3, job: 100, fail: 5, retries: 3, paused: false };
    function reset() { Object.assign(e, { t: 0, acc: 0, accum: 0, queue: [], workers: [], dlq: 0, id: 0, winT: 0, w: { inn: 0, done: 0, fail: 0 }, hist: [], parts: [], last: null }); sizeWorkers(); show(); }
    function sizeWorkers() {
      while (e.workers.length < e.cons) e.workers.push({ busy: null, until: 0, start: 0 });
      while (e.workers.length > e.cons) { var s = e.workers.pop(); if (s.busy) e.queue.unshift(s.busy); }   // a removed consumer hands its job back
    }
    function tick(dt) {
      e.t += dt; e.acc += e.rate * dt; var n = Math.floor(e.acc); e.acc -= n;
      var vis = Math.min(1, (K.reduced ? 8 : 16) / Math.max(1, e.rate));
      for (var i = 0; i < n; i++) { e.queue.push({ id: e.id++, born: e.t, tries: 0 }); e.w.inn++; if (Math.random() < vis) e.parts.push({ kind: "in", t: 0, dur: 0.6 }); }
      e.workers.forEach(function (w, d) {
        if (w.busy && e.t >= w.until) {
          var job = w.busy; w.busy = null;
          if (Math.random() < e.fail / 100) {
            job.tries++; e.w.fail++;
            if (job.tries > e.retries) { e.dlq++; if (Math.random() < vis * 2) e.parts.push({ kind: "dlq", i: d, t: 0, dur: 0.8 }); }
            else { e.queue.push(job); if (Math.random() < vis * 2) e.parts.push({ kind: "retry", i: d, t: 0, dur: 1 }); }
          } else { e.w.done++; if (Math.random() < vis) e.parts.push({ kind: "done", i: d, t: 0, dur: 0.5 }); }
        }
        if (!w.busy && !e.paused && e.queue.length) { w.busy = e.queue.shift(); w.start = e.t; w.until = e.t + e.job / 1000 * (0.6 + Math.random() * 0.8); if (Math.random() < vis) e.parts.push({ kind: "take", i: d, t: 0, dur: 0.4 }); }
      });
      e.winT += dt;
      if (e.winT >= 1) {
        e.winT -= 1; var w = e.w;
        e.last = { inn: w.inn, done: w.done, fail: w.fail, backlog: e.queue.length, age: e.queue.length ? e.t - e.queue[0].born : 0 };
        e.hist.push({ backlog: e.queue.length, fail: w.fail }); if (e.hist.length > 60) e.hist.shift(); e.w = { inn: 0, done: 0, fail: 0 }; show();
      }
    }
    function show() {
      var cap = e.cons * 1000 / e.job; K.stat("q-cap", K.num(Math.round(cap)) + "/s", e.rate > cap ? "bad" : e.rate > cap * 0.8 ? "warn" : "good");
      var l = e.last;
      if (!l) { ["q-backlog", "q-age", "q-done"].forEach(function (id) { K.stat(id, "–"); }); K.stat("q-dlq", String(e.dlq)); return; }
      K.stat("q-backlog", K.num(l.backlog), l.backlog > 200 ? "bad" : l.backlog > 30 ? "warn" : ""); K.stat("q-age", fmt(l.age * 1000), l.age > 10 ? "bad" : l.age > 2 ? "warn" : "");
      K.stat("q-done", K.num(l.done)); K.stat("q-dlq", String(e.dlq), e.dlq ? "bad" : "");
    }
    function draw(dt) {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h;
      if (!w) return;
      K.background(canvas);
      var nw = K.clamp(w * 0.16, 64, 96), pr = { x: Math.max(w * 0.09, nw / 2 + 8), y: h * 0.42, w: nw, h: 44 }, cw = K.clamp(w * 0.22, 80, 124), cx = w - cw / 2 - 10, qy = h * 0.42, qh = 32, qx0 = pr.x + nw / 2 + 16, qx1 = cx - cw / 2 - 20;
      var dl = { x: (qx0 + qx1) / 2, y: h * 0.85, w: K.clamp(w * 0.24, 84, 116), h: 38 }, p = e.workers.length, gap = p > 6 ? 4 : 6, ch = Math.min(34, (h * 0.78 - gap * (p - 1)) / p), top = qy - (p * ch + (p - 1) * gap) / 2, wy = function (i) { return top + i * (ch + gap) + ch / 2; };
      ctx.strokeStyle = C.wire; ctx.lineWidth = 1.5; ctx.globalAlpha = 0.35; K.poly(ctx, [pr, { x: qx0, y: qy }]);
      for (var i = 0; i < p; i++) K.poly(ctx, [{ x: qx1, y: qy }, { x: cx - cw / 2, y: wy(i) }]);
      ctx.globalAlpha = 0.25; ctx.setLineDash([4, 4]); ctx.strokeStyle = C.bad; K.poly(ctx, [{ x: cx - cw / 2, y: top + p * (ch + gap) }, dl]); ctx.setLineDash([]); ctx.globalAlpha = 1;
      var back = function (i) { return [{ x: cx - cw / 2, y: wy(i) }, { x: qx1, y: qy + qh / 2 + 16 }, { x: qx0 + 10, y: qy + qh / 2 + 16 }, { x: qx0 + 10, y: qy }]; };
      var col = { inn: C.wire, take: C.wire, done: C.ok, retry: C.signal, dlq: C.bad };
      e.parts = e.parts.filter(function (q) {
        q.t += dt; if (q.t >= q.dur || (q.i != null && q.i >= p)) return false;
        var o = q.t / q.dur, path;
        if (q.kind === "in") path = [{ x: pr.x + nw / 2, y: qy }, { x: qx0 + 10, y: qy }]; else if (q.kind === "take") path = [{ x: qx1 - 6, y: qy }, { x: cx - cw / 2, y: wy(q.i) }];
        else if (q.kind === "done") path = [{ x: cx + cw / 2 - 6, y: wy(q.i) }, { x: w - 2, y: wy(q.i) }]; else if (q.kind === "retry") path = back(q.i); else path = [{ x: cx - cw / 2, y: wy(q.i) }, dl];
        K.glow(ctx, K.pathAt(path, o), 3.8, col[q.kind], q.kind === "done" ? 1 - o : 1); return true;
      });
      K.rrect(ctx, qx0, qy - qh / 2, qx1 - qx0, qh, qh / 2); ctx.fillStyle = C.surface; ctx.fill(); ctx.strokeStyle = C.wire; ctx.lineWidth = 1.5; ctx.stroke();
      var slot = 10, cap = Math.max(1, Math.floor((qx1 - qx0 - 20) / slot)), shown = Math.min(e.queue.length, cap);
      for (var k = 0; k < shown; k++) { ctx.fillStyle = e.queue[k].tries ? C.signal : C.wire; ctx.fillRect(qx1 - 14 - k * slot, qy - 4, 8, 8); }
      ctx.fillStyle = C.ink; ctx.font = "600 11.5px " + K.FONT; ctx.textAlign = "center"; ctx.textBaseline = "bottom"; ctx.fillText(e.queue.length ? K.num(e.queue.length) + " waiting" : "Queue empty", (qx0 + qx1) / 2, qy - qh / 2 - 6);
      ctx.font = "500 10px " + K.FONT; ctx.fillStyle = C.muted; ctx.textBaseline = "top"; ctx.textAlign = "right"; ctx.fillText("head", qx1 - 6, qy + qh / 2 + 3); ctx.textAlign = "left"; ctx.fillText("tail", qx0 + 6, qy + qh / 2 + 3);
      K.node(ctx, pr, { label: "Producers", sub: e.rate + " msg/s", type: "users" }); K.node(ctx, dl, { label: "Dead letters", sub: String(e.dlq), type: "queue", stroke: C.bad, subColor: e.dlq ? C.bad : C.muted });
      e.workers.forEach(function (wk, i) {
        var x = cx - cw / 2, y = wy(i) - ch / 2; K.rrect(ctx, x, y, cw, ch, 6); ctx.fillStyle = C.surface; ctx.fill();
        if (wk.busy) { var f = K.clamp((e.t - wk.start) / (wk.until - wk.start), 0, 1); ctx.save(); K.rrect(ctx, x, y, cw, ch, 6); ctx.clip(); ctx.globalAlpha = 0.25; ctx.fillStyle = C.ok; ctx.fillRect(x, y, cw * f, ch); ctx.restore(); }
        K.rrect(ctx, x, y, cw, ch, 6); ctx.strokeStyle = e.paused ? C.muted : C.wire; ctx.lineWidth = 1.5; if (e.paused) ctx.setLineDash([4, 3]); ctx.stroke(); ctx.setLineDash([]);
        var fs = ch < 24 ? 10.5 : 11.5; ctx.font = "600 " + fs + "px " + K.FONT; ctx.fillStyle = C.ink; ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillText((cw >= 110 ? "Consumer " : "C") + (i + 1), x + 7, wy(i));
        ctx.textAlign = "right"; ctx.fillStyle = C.muted; ctx.font = "500 " + (fs - 1) + "px " + K.FONT; ctx.fillText(e.paused ? "paused" : wk.busy ? "busy" : "idle", x + cw - 7, wy(i));
      });
      K.chart(chart, e.hist, { lines: [{ key: "backlog", col: "wire" }], bars: { key: "fail" }, min: 10, fmt: function (v) { return K.num(Math.round(v)) + " msgs"; } });
    }
    K.range("q-rate", function (i) { return Q_RATES[i] + " msg/s"; }, function (i) { e.rate = Q_RATES[i]; show(); });
    K.range("q-cons", String, function (v) { e.cons = v; if (e.workers) sizeWorkers(); show(); });
    K.range("q-job", function (v) { return v + " ms"; }, function (v) { e.job = v; show(); });
    K.range("q-fail", function (v) { return v + "%"; }, function (v) { e.fail = v; });
    K.range("q-retries", String, function (v) { e.retries = v; });
    $("#q-pause").addEventListener("change", function (ev) { e.paused = ev.target.checked; });
    $("#q-burst").addEventListener("click", function () { for (var i = 0; i < 300; i++) e.queue.push({ id: e.id++, born: e.t, tries: 0 }); });
    $("#q-reset").addEventListener("click", reset);
    reset();
    return function (dt) { K.step(e, tick, dt); draw(dt); };
  };

  // ---- Real-time delivery: short polling, long polling, SSE and WebSocket on the same event stream ----
  var HDR = 800, SSE_FRAME = 20, WS_FRAME = 6, WINDOW = 20;
  var STRATS = [["poll", "Short polling", "signal"], ["lp", "Long polling", "c-tls"], ["sse", "Server-Sent Events", "c-dns"], ["ws", "WebSocket", "ok"]];
  var RT_EVENTS = [2, 6, 12, 30, 60, 120], RT_CLIENTS = [1e3, 1e4, 1e5, 1e6];
  function makeChannel(kind, o) {
    var half = o.rtt / 2, s = { kind: kind, pending: [], deliveries: [], requests: [0], empties: 0, emptyAt: [], next: 0, at: half };
    if (kind === "poll") s.requests = [];
    var flush = function (upTo, td) { var ready = s.pending.filter(function (t) { return t <= upTo; }); s.pending = s.pending.filter(function (t) { return t > upTo; }); ready.forEach(function (t) { s.deliveries.push({ te: t, td: td }); }); return ready.length; };
    s.event = function (t) { if (kind === "sse" || kind === "ws") s.deliveries.push({ te: t, td: t + half }); else s.pending.push(t); };
    s.advance = function (t) {
      if (kind === "poll") {
        while (s.next + half <= t) { var arr = s.next + half; s.requests.push(s.next); if (!flush(arr, s.next + o.rtt)) { s.empties++; s.emptyAt.push(s.next + o.rtt); } s.next += o.poll; }
      } else if (kind === "lp") {
        for (;;) {
          var first = s.pending.length ? Math.min.apply(null, s.pending) : Infinity, when = Math.max(s.at, first);
          if (first !== Infinity && when <= t) { flush(when, when + half); s.at = when + o.rtt; s.requests.push(when + half); continue; }
          if (first === Infinity && s.at + o.hold <= t) { s.empties++; s.emptyAt.push(s.at + o.hold + half); s.requests.push(s.at + o.hold + half); s.at += o.hold + o.rtt; continue; }
          break;
        }
      }
    };
    return s;
  }
  var bytesFmt = function (b) { return b >= 1e6 ? (b / 1e6).toFixed(1) + " MB" : b >= 1e3 ? (b / 1e3).toFixed(0) + " kB" : Math.round(b) + " B"; };

  S.sims.rt = function () {
    var canvas = K.canvas($("#rtCanvas")), e = { ev: 30, poll: 5, rtt: 0.1, clients: 1e5, up: false };
    var expo = function (rate) { return -Math.log(1 - Math.random()) / rate; };
    function reset() {
      Object.assign(e, { t: 0, accum: 0, events: [], ups: [], winT: 0 });
      e.nextEv = expo(e.ev / 60); e.nextUp = 0;
      e.ch = STRATS.map(function (s) { return makeChannel(s[0], { rtt: e.rtt, poll: e.poll, hold: 30 }); }); table();
    }
    function tick(dt) {
      e.t += dt;
      while (e.nextEv <= e.t) { var t = e.nextEv; e.events.push(t); e.ch.forEach(function (c) { c.event(t); }); e.nextEv = t + expo(e.ev / 60); }
      if (e.up) while (e.nextUp <= e.t) { e.ups.push(e.nextUp); e.nextUp += expo(e.ev / 60); } else e.nextUp = e.t;
      e.ch.forEach(function (c) { c.advance(e.t); });
      var cut = e.t - 61; e.events = e.events.filter(function (x) { return x > cut; }); e.ups = e.ups.filter(function (x) { return x > cut; });
      e.ch.forEach(function (c) { c.deliveries = c.deliveries.filter(function (d) { return d.td > cut; }); c.requests = c.requests.filter(function (x) { return x > cut; }); c.emptyAt = c.emptyAt.filter(function (x) { return x > cut; }); });
      e.winT += dt; if (e.winT >= 1) { e.winT -= 1; table(); }
    }
    function metrics(ch, kind) {
      var span = Math.min(60, Math.max(1, e.t)), from = e.t - span, dl = ch.deliveries.filter(function (d) { return d.td > from && d.td <= e.t; });
      var avg = dl.length ? dl.reduce(function (a, d) { return a + d.td - d.te; }, 0) / dl.length : null, up = e.ups.filter(function (x) { return x > from; }).length;
      var reqs = ch.requests.filter(function (x) { return x > from && x <= e.t; }).length + (kind === "ws" ? 0 : up), perMin = reqs / span * 60;
      var bytes = reqs * HDR + dl.length * (kind === "ws" ? WS_FRAME : kind === "sse" ? SSE_FRAME : 0) + (kind === "ws" ? up * WS_FRAME : 0);
      return { avg: avg, perMin: perMin, bytes: bytes / span * 60, srv: e.clients * perMin / 60, conns: kind === "poll" ? e.clients * Math.min(1, e.rtt / e.poll) : e.clients };
    }
    function table() {
      var rows = STRATS.map(function (s, i) { var m = metrics(e.ch[i], s[0]); m.name = s[1]; return m; });
      var min = function (f) { return Math.min.apply(null, rows.map(f).filter(function (v) { return v != null; })); }, bestD = min(function (r) { return r.avg; }), bestS = min(function (r) { return r.srv; });
      $("#rt-table").innerHTML = "<thead><tr><th>Strategy</th><th>Avg delay</th><th>Requests / min<br><small>one user</small></th><th>Header bytes / min<br><small>one user</small></th><th>Server requests / s<br><small>" + K.num(e.clients) + " users</small></th><th>Open connections</th></tr></thead><tbody>" +
        rows.map(function (r) { return '<tr><th scope="row">' + r.name + '</th><td class="' + (r.avg != null && r.avg <= bestD * 1.05 ? "good" : "") + '">' + (r.avg == null ? "–" : fmt(r.avg * 1000)) + "</td><td>" + r.perMin.toFixed(1) + "</td><td>" + bytesFmt(r.bytes) + '</td><td class="' + (r.srv <= bestS * 1.05 ? "good" : r.srv > bestS * 5 ? "bad" : "") + '">' + K.num(r.srv) + "</td><td>" + K.num(r.conns) + "</td></tr>"; }).join("") + "</tbody>";
    }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h;
      if (!w) return;
      K.background(canvas);
      var lx0 = K.clamp(w * 0.2, 84, 150) + 10, lx1 = w - 12, top = 34, rowH = (h - top - 10) / 4, X = function (t) { return lx1 - (e.t - t) / WINDOW * (lx1 - lx0); };
      ctx.font = "600 11.5px " + K.FONT; ctx.textBaseline = "middle"; ctx.textAlign = "left"; ctx.fillStyle = C.ink; ctx.fillText("Server events", 10, 18);
      ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(lx0, 18.5); ctx.lineTo(lx1, 18.5); ctx.stroke();
      e.events.forEach(function (t) { if (t < e.t - WINDOW) return; ctx.save(); ctx.translate(X(t), 18); ctx.rotate(Math.PI / 4); ctx.fillStyle = C.ink; ctx.fillRect(-3.5, -3.5, 7, 7); ctx.restore(); });
      if (e.up) e.ups.forEach(function (t) { if (t >= e.t - WINDOW) K.dot(ctx, { x: X(t), y: 28 }, 2.5, C.muted); });
      STRATS.forEach(function (s, i) {
        var ch = e.ch[i], y0 = top + i * rowH, cy = y0 + rowH / 2, col = tint(s[2]);
        K.rrect(ctx, 6, y0 + 4, w - 12, rowH - 8, 8); ctx.fillStyle = C.surface; ctx.globalAlpha = 0.6; ctx.fill(); ctx.globalAlpha = 1;
        ctx.fillStyle = col; ctx.font = "700 11.5px " + K.FONT; ctx.textAlign = "left"; ctx.fillText(s[1], 14, cy);
        if (s[0] === "sse" || s[0] === "ws") { ctx.fillStyle = C.wire; ctx.globalAlpha = 0.25; ctx.fillRect(lx0, cy - 3, lx1 - lx0, 6); ctx.globalAlpha = 1; }
        if (s[0] === "lp") { var rq = ch.requests; for (var k = 0; k < rq.length; k++) { var a = Math.max(rq[k], e.t - WINDOW), b = k + 1 < rq.length ? rq[k + 1] : e.t; if (b < e.t - WINDOW) continue; ctx.fillStyle = C.wire; ctx.globalAlpha = 0.25; ctx.fillRect(X(a), cy - 3, Math.max(1, X(b) - X(a) - 2), 6); ctx.globalAlpha = 1; } }
        ctx.strokeStyle = C.muted; ctx.lineWidth = 1.5;
        var rq2 = ch.requests.filter(function (x) { return x > e.t - WINDOW && x <= e.t; }); if (s[0] !== "ws" && e.up) e.ups.forEach(function (x) { if (x > e.t - WINDOW) rq2.push(x); });
        rq2.forEach(function (x) { var gx = Math.round(X(x)) + 0.5; ctx.beginPath(); ctx.moveTo(gx, cy + 6); ctx.lineTo(gx, cy + 14); ctx.stroke(); });
        ch.deliveries.forEach(function (d) {
          if (d.td < e.t - WINDOW || d.td > e.t) return;
          var a = Math.max(lx0, X(d.te)), b = X(d.td); ctx.strokeStyle = col; ctx.globalAlpha = 0.45; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(a, cy - 8); ctx.lineTo(b, cy - 8); ctx.stroke(); ctx.globalAlpha = 1; K.dot(ctx, { x: b, y: cy - 8 }, 4, col);
          var age = e.t - d.td; if (!K.reduced && age < 0.6) K.ring(ctx, { x: b, y: cy - 8 }, age / 0.6, col, 4);
        });
        ch.emptyAt.forEach(function (x) { if (x < e.t - WINDOW || x > e.t) return; var p = { x: X(x), y: cy + 22 }; ctx.save(); ctx.globalAlpha = 0.55; ctx.strokeStyle = C.bad; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(p.x - 3, p.y - 3); ctx.lineTo(p.x + 3, p.y + 3); ctx.moveTo(p.x + 3, p.y - 3); ctx.lineTo(p.x - 3, p.y + 3); ctx.stroke(); ctx.restore(); });
      });
      ctx.fillStyle = C.muted; ctx.font = "500 10px " + K.FONT; ctx.textAlign = "right"; ctx.textBaseline = "bottom"; ctx.fillText("last " + WINDOW + " s → now", lx1, top - 1);
    }
    K.range("rt-ev", function (i) { return RT_EVENTS[i] + " / min"; }, function (i) { e.ev = RT_EVENTS[i]; if (e.ch) e.nextEv = Math.min(e.nextEv, e.t + expo(e.ev / 60)); });
    K.range("rt-poll", function (v) { return v + " s"; }, function (v) { e.poll = v; if (e.ch) reset(); });
    K.range("rt-rtt", function (v) { return v + " ms"; }, function (v) { e.rtt = v / 1000; if (e.ch) reset(); });
    K.range("rt-clients", function (i) { return K.num(RT_CLIENTS[i]); }, function (i) { e.clients = RT_CLIENTS[i]; if (e.ch) table(); });
    $("#rt-up").addEventListener("change", function (ev) { e.up = ev.target.checked; e.nextUp = e.t; });
    $("#rt-reset").addEventListener("click", reset);
    reset();
    return function (dt) { K.step(e, tick, dt); draw(); };
  };

  // ---- Distributed lock: leases expire, a paused worker wakes up and writes with a stale lock; fencing tokens stop it ----
  function makeLock(ttl) {
    var t = { ttl: ttl, holder: null, token: 0, expires: 0 };
    t.free = function (now) { return !t.holder || now >= t.expires; };
    t.acquire = function (who, now) { if (!t.free(now)) return null; t.token++; t.holder = who; t.expires = now + t.ttl; return t.token; };
    t.release = function (who, token) { if (t.holder === who && t.token === token) { t.holder = null; return true; } return false; };
    t.valid = function (who, token, now) { return t.holder === who && t.token === token && now < t.expires; };
    return t;
  }
  function makeStore(fencing) {
    var t = { fencing: fencing, maxToken: 0, writes: [] };
    t.write = function (who, token) {
      if (token < t.maxToken) { var r = t.fencing ? "rejected" : "unsafe"; t.writes.push({ who: who, token: token, res: r }); return r; }   // an older lease wrote after a newer one
      t.maxToken = token; t.writes.push({ who: who, token: token, res: "ok" }); return "ok";
    };
    t.count = function (r) { return t.writes.filter(function (x) { return x.res === r; }).length; };
    return t;
  }

  S.sims.lock = function () {
    var canvas = K.canvas($("#lkCanvas")), t = { fencing: false, ttl: 2, pause: 3, chance: 0.3 }, WORK = 0.9, HOP = 0.35, NAMES = ["A", "B", "C"];
    function reset() {
      Object.assign(t, { t: 0, accum: 0, lock: makeLock(t.ttl), store: makeStore(t.fencing), waits: 0, fx: [], workers: NAMES.map(function (n, i) { return { n: n, state: "idle", t: 0, wait: 0.3 + i * 0.45, token: 0, pauseLeft: 0 }; }) }); show();
    }
    function tick(dt) {
      t.t += dt; var L = t.lock; L.ttl = t.ttl;
      t.workers.forEach(function (s) {
        s.t += dt;
        if (s.state === "idle" && s.t >= s.wait) { s.state = "ask"; s.t = 0; t.fx.push({ k: "ask", w: s.n, t: 0 }); }
        else if (s.state === "ask" && s.t >= HOP) {
          var tok = L.acquire(s.n, t.t);
          if (tok) { s.state = "work"; s.t = 0; s.token = tok; s.pauseLeft = Math.random() < t.chance ? t.pause : 0; }
          else { t.waits++; s.state = "idle"; s.t = 0; s.wait = 0.4 + Math.random() * 0.4; }
        } else if (s.state === "work") { if (s.pauseLeft > 0 && s.t >= WORK * 0.4) { s.state = "frozen"; s.t = 0; } else if (s.t >= WORK) { s.state = "write"; s.t = 0; t.fx.push({ k: "write", w: s.n, t: 0 }); } }
        else if (s.state === "frozen" && s.t >= s.pauseLeft) { s.pauseLeft = 0; s.state = "work"; s.t = WORK * 0.4; }
        else if (s.state === "write" && s.t >= HOP) { var r = t.store.write(s.n, s.token); t.fx.push({ k: r, w: s.n, t: 0 }); L.release(s.n, s.token); s.state = "idle"; s.t = 0; s.wait = 0.5 + Math.random() * 0.8; }
      });
      t.fx = t.fx.filter(function (f) { f.t += dt; return f.t < HOP + 0.4; }); show();
    }
    function show() {
      var s = t.store; if (!s) return;
      K.stat("lk-ok", String(s.count("ok"))); var bad = s.count("unsafe"); K.stat("lk-bad", String(bad), bad ? "bad" : "good"); K.stat("lk-rej", String(s.count("rejected")), s.count("rejected") ? "warn" : ""); K.stat("lk-wait", String(t.waits));
    }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h;
      if (!w) return;
      K.background(canvas);
      var small = w < 520, nw = K.clamp(w * 0.2, 64, 110), nh = small ? 34 : 40, y0 = Math.max(nh / 2 + 6, h * 0.1), sp = Math.max(nh + 6, Math.min(62, h * 0.62 / 3));
      var lk = { x: w / 2, y: y0 + sp, w: nw + (small ? 6 : 20), h: 54 }, st = { x: w - Math.max(w * 0.1, nw / 2 + 8), y: y0 + sp, w: nw, h: 46 };
      var ws = t.workers.map(function (wk, i) { return { wk: wk, x: Math.max(w * 0.1, nw / 2 + 8), y: y0 + i * sp, w: nw, h: nh }; }), L = t.lock;
      ctx.strokeStyle = C.wire; ctx.globalAlpha = 0.25; ctx.lineWidth = 1.2; ws.forEach(function (a) { K.poly(ctx, [a, lk]); K.poly(ctx, [a, st]); }); ctx.globalAlpha = 1;
      t.fx.forEach(function (f) {
        var a = ws.find(function (x) { return x.wk.n === f.w; }); if (!a) return; var k = K.clamp(f.t / HOP, 0, 1);
        if (f.k === "ask") K.glow(ctx, K.pathAt([a, lk], k), 4, C.wire, 1); else if (f.k === "write") K.glow(ctx, K.pathAt([a, st], k), 4.5, C.signal, 1);
        else if (f.t < 0.4) K.ring(ctx, { x: st.x, y: st.y }, f.t / 0.4, f.k === "ok" ? C.ok : f.k === "unsafe" ? C.bad : C.muted);
      });
      ws.forEach(function (a) {
        var s = a.wk.state, held = L.holder === a.wk.n && t.t < L.expires, stale = (s === "work" || s === "frozen" || s === "write") && !L.valid(a.wk.n, a.wk.token, t.t);
        var lab = s === "frozen" ? "frozen…" : s === "work" ? (stale ? "lease gone!" : "working") : s === "write" ? "writing" : s === "ask" ? "asking" : "idle";
        K.node(ctx, a, { label: "Worker " + a.wk.n, sub: lab, type: "server", stroke: s === "frozen" ? C.bad : held ? C.ok : stale ? C.bad : C.wire, subColor: stale || s === "frozen" ? C.bad : undefined });
        if (a.wk.token && (s === "work" || s === "frozen" || s === "write")) { ctx.fillStyle = C.muted; ctx.font = "600 10px " + K.FONT; ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillText("#" + a.wk.token, a.x + a.w / 2 + 4, a.y); }
      });
      var free = L.free(t.t);
      K.node(ctx, lk, { label: "Lock", sub: free ? "free" : "held by " + L.holder + " · #" + L.token, type: "lock", stroke: free ? C.wire : C.ok });
      if (!free) { var f = K.clamp((L.expires - t.t) / L.ttl, 0, 1); ctx.beginPath(); ctx.strokeStyle = C.signal; ctx.lineWidth = 3; ctx.arc(lk.x, lk.y - lk.h / 2 - 12, 7, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2); ctx.stroke(); ctx.fillStyle = C.muted; ctx.font = "500 10px " + K.FONT; ctx.textAlign = "center"; ctx.textBaseline = "bottom"; ctx.fillText("lease " + (L.expires - t.t).toFixed(1) + " s", lk.x, lk.y - lk.h / 2 - 22); }
      K.node(ctx, st, { label: "Storage", sub: t.fencing ? "max token #" + t.store.maxToken : "accepts all", type: "db" });
      var ly = y0 + 2 * sp + nh / 2 + 16, rh = small ? 14 : 15, rows = Math.max(1, Math.floor((h - ly - 6) / rh)), lx = 12, lw = w - 24;
      ctx.fillStyle = C.muted; ctx.font = "600 10.5px " + K.FONT; ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillText("Writes to storage, newest first", lx, ly);
      t.store.writes.slice(-(rows - 1)).reverse().forEach(function (a, i) {
        var y = ly + 8 + i * rh; K.rrect(ctx, lx, y, lw, rh - 3, 4); ctx.fillStyle = a.res === "unsafe" ? C.bad : C.surface; ctx.globalAlpha = a.res === "rejected" ? 0.55 : a.res === "unsafe" ? 0.85 : 1; ctx.fill(); ctx.globalAlpha = 1;
        ctx.fillStyle = a.res === "unsafe" ? "#fff" : C.ink; ctx.font = "500 10px " + K.FONT; ctx.textAlign = "left"; ctx.fillText("Worker " + a.who + " with token #" + a.token, lx + 6, y + (rh - 3) / 2);
        ctx.textAlign = "right"; ctx.fillText(a.res === "ok" ? "saved" : a.res === "unsafe" ? "saved over newer data" + (small ? "" : "!") : "refused: old token", lx + lw - 6, y + (rh - 3) / 2);
      });
    }
    K.seg("lk-fence", function (v) { t.fencing = v === "on"; reset(); });
    K.range("lk-ttl", function (v) { return v + " s"; }, function (v) { t.ttl = v; });
    K.range("lk-pause", function (v) { return v + " s"; }, function (v) { t.pause = v; });
    K.range("lk-chance", function (v) { return v + "%"; }, function (v) { t.chance = v / 100; });
    reset();
    return function (dt) { K.step(t, tick, dt * (K.reduced ? 0.6 : 1)); draw(); };
  };
})(window.Syslab);
