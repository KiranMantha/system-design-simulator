/* Scaling data, part 2: pooling, eviction, sharding, replication, consensus, databases. */
(function (S) {
  var K = S.core, C = K.C, $ = K.qs, fmt = K.ms;

  // ---- Connection pooling: a bounded pool with a wait queue versus one new connection per request ----
  function makePool(size, pooled, dbMax) {
    var s = { size: size, pooled: pooled, dbMax: dbMax, connect: 0.08, wait: 1, busy: [], queue: [], open: 0, done: [], timeouts: 0, refused: 0, t: 0 };
    s.request = function (t, q) {
      if (s.pooled) {
        if (s.busy.length < s.size) { s.busy.push({ end: t + q, start: t }); return "run"; }
        s.queue.push({ t: t, query: q }); return "queued";
      }
      if (s.open >= s.dbMax) { s.refused++; return "refused"; }
      s.open++; s.busy.push({ end: t + s.connect + q, start: t, own: true }); return "run";
    };
    s.advance = function (t) {
      s.t = t;
      for (;;) {   // finish queries in end-time order; a freed connection immediately serves the queue head
        var e = -1, i;
        for (i = 0; i < s.busy.length; i++) if (s.busy[i].end <= t && (e < 0 || s.busy[i].end < s.busy[e].end)) e = i;
        if (e < 0) break;
        var o = s.busy.splice(e, 1)[0];
        s.done.push(o.end - o.start); if (o.own) s.open--;
        while (s.queue.length && o.end - s.queue[0].t > s.wait) { s.queue.shift(); s.timeouts++; }
        if (s.pooled && s.queue.length) { var u = s.queue.shift(); s.busy.push({ end: o.end + u.query, start: u.t }); }
      }
      while (s.queue.length && t - s.queue[0].t > s.wait) { s.queue.shift(); s.timeouts++; }
      while (s.pooled && s.queue.length && s.busy.length < s.size) { var q = s.queue.shift(); s.busy.push({ end: t + q.query, start: q.t }); }
    };
    s.connections = function () { return s.pooled ? s.size : s.open; };
    return s;
  }

  S.sims.pool = function () {
    var canvas = K.canvas($("#plCanvas")), DB_MAX = 100;
    var a = { pooled: true, size: 10, rate: 80, query: 0.05 };

    function reset() {
      Object.assign(a, { t: 0, acc: 0, accum: 0, pool: makePool(a.size, a.pooled, DB_MAX), winT: 0, fails: 0, failRate: 0, lat: [], hist: [] });
      showStats();
    }
    function tick(dt) {
      var p = a.pool; a.t += dt; a.acc += a.rate * dt;
      while (a.acc >= 1) { a.acc -= 1; p.request(a.t, a.query * (0.5 + Math.random())); }
      var before = p.timeouts + p.refused;
      p.advance(a.t);
      a.fails += p.timeouts + p.refused - before;
      Array.prototype.push.apply(a.lat, p.done.splice(0));
      if (a.lat.length > 600) a.lat.splice(0, a.lat.length - 600);
      a.winT += dt;
      if (a.winT >= 0.5) { a.failRate = a.fails / a.winT; a.fails = 0; a.winT = 0; a.hist.push({ q: p.queue.length, b: p.busy.length }); if (a.hist.length > 60) a.hist.shift(); }
      showStats();
    }
    function showStats() {
      var p = a.pool, l = a.lat.slice(-300);
      if (!p) return;
      K.stat("pl-avg", l.length ? fmt(K.mean(l) * 1000) : "–", l.length && K.mean(l) > 0.3 ? "bad" : "");
      K.stat("pl-p95", l.length ? fmt(K.p95(l) * 1000) : "–", l.length && K.p95(l) > 0.6 ? "bad" : "");
      K.stat("pl-q", String(p.queue.length), p.queue.length > a.size ? "bad" : p.queue.length ? "warn" : "good");
      K.stat("pl-err", a.failRate.toFixed(0), a.failRate > 0 ? "bad" : "good");
    }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h, p = a.pool;
      if (!w) return;
      K.background(canvas);
      var nw = K.clamp(w * 0.18, 62, 100), nh = w < 520 ? 36 : 42, cy = Math.max(nh / 2 + 14, h * 0.22);
      var app = { x: Math.max(w * 0.1, nw / 2 + 8), y: cy, w: nw, h: nh }, db = { x: w - Math.max(w * 0.1, nw / 2 + 8), y: cy, w: nw, h: nh };
      var x0 = app.x + nw / 2 + 16, span = db.x - nw / 2 - 16 - x0;
      var n = a.pooled ? a.size : Math.min(Math.max(p.open, 1), 60), per = Math.min(n, w < 520 ? 10 : 20), rows = Math.ceil(n / per);
      var cw = Math.min(18, span / per - 3), ch = Math.min(14, cw * 0.8), top = cy - rows * (ch + 3) / 2;
      K.node(ctx, app, { label: "App", sub: a.rate + " req/s", type: "server" });
      K.node(ctx, db, { label: w < 520 ? "DB" : "Database", sub: p.connections() + (w < 520 ? "/" : " of ") + DB_MAX + (w < 520 ? "" : " conns"), type: "db", state: !a.pooled && p.open >= DB_MAX ? "bad" : "ok" });
      ctx.globalAlpha = 0.3; K.poly(ctx, [app, { x: x0, y: cy }]); K.poly(ctx, [{ x: x0 + span, y: cy }, db]); ctx.globalAlpha = 1;
      ctx.font = "600 10.5px " + K.FONT; ctx.fillStyle = C.muted; ctx.textAlign = "center"; ctx.textBaseline = "bottom";
      ctx.fillText(a.pooled ? "Pool: " + p.busy.length + " of " + a.size + " busy" : p.open + " connections open", x0 + span / 2, top - 4);
      for (var i = 0; i < n; i++) {
        var x = x0 + (span - per * (cw + 3)) / 2 + (i % per) * (cw + 3), y = top + Math.floor(i / per) * (ch + 3), busy = i < p.busy.length;
        K.rrect(ctx, x, y, cw, ch, 3);
        ctx.fillStyle = busy ? (p.busy[i].own && a.t < p.busy[i].start + p.connect ? C.signal : C.ok) : C.surface; ctx.fill();
        ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.stroke();
      }
      var qy = cy + nh / 2 + 14, qn = Math.min(p.queue.length, w < 520 ? 24 : 48);
      ctx.textAlign = "left"; ctx.textBaseline = "top"; ctx.fillStyle = C.muted;
      ctx.fillText(a.pooled ? "Queue: " + p.queue.length + " waiting (give up after 1 s)" : "No queue: each request opens its own connection", 12, qy);
      for (i = 0; i < qn; i++) {
        var age = a.t - p.queue[i].t;
        ctx.beginPath(); ctx.arc(18 + i * 9, qy + 22, 3.2, 0, Math.PI * 2); ctx.fillStyle = age > 0.7 ? C.bad : age > 0.3 ? C.signal : C.wire; ctx.fill();
      }
      var by = qy + 36, bb = h - 10;
      if (bb - by > 24) {
        var hs = a.hist, mx = Math.max(a.pooled ? a.size : 10, 1), bw = (w - 24) / 60, sc = (bb - by - 14) / Math.max(mx, 1);
        hs.forEach(function (q) { mx = Math.max(mx, q.b + q.q); });
        sc = (bb - by - 14) / mx;
        ctx.fillStyle = C.muted; ctx.fillText("Busy connections (green) and waiting requests, last 30 s", 12, by);
        hs.forEach(function (q, j) {
          var x = 12 + j * bw, ww = Math.max(1, bw - 1);
          ctx.globalAlpha = 0.85; ctx.fillStyle = C.ok; ctx.fillRect(x, bb - q.b * sc, ww, q.b * sc);
          ctx.fillStyle = q.q > a.size ? C.bad : C.signal; ctx.fillRect(x, bb - (q.b + q.q) * sc, ww, q.q * sc);
        });
        ctx.globalAlpha = 1;
      }
    }
    K.seg("pl-mode", function (v) { a.pooled = v === "pool"; $("#pl-size").disabled = !a.pooled; reset(); });
    K.range("pl-size", String, function (v) { a.size = v; if (a.pool) a.pool.size = v; });
    K.range("pl-rate", function (v) { return v + " /s"; }, function (v) { a.rate = v; });
    K.range("pl-query", function (v) { return v + " ms"; }, function (v) { a.query = v / 1000; });
    reset();
    return function (dt) { K.step(a, tick, dt * (K.reduced ? 0.6 : 1)); draw(); };
  };

})(window.Syslab);
