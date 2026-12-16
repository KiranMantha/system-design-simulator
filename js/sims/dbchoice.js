/* Choosing a database: SQL vs NoSQL under load, and how an index changes a query plan. */
(function (S) {
  var K = S.core, C = K.C, $ = K.qs, num = K.num;
  function label(ctx, txt, x, y, o) { o = o || {}; ctx.fillStyle = o.col || C.muted; ctx.font = (o.w || 500) + " " + (o.size || 10) + "px " + K.FONT; ctx.textAlign = o.align || "left"; ctx.textBaseline = o.base || "middle"; ctx.fillText(txt, x, y); }

  // ---- SQL vs NoSQL: a queueing model per node, fed by a mix of key lookups, joins and transactions ----
  var SQL = { cap: 15e3, replicas: 2, key: 1.5, join: 6, txn: 5 };                                    // one big primary + read replicas
  var NOSQL = { capPerNode: 1e4, key: 1.5, rtt: 2, lookupsPerJoin: 3, anomalyPerTxn: 0.02, stale: 0.03 };   // joins become app-side lookups; transactions become two writes
  var wait = function (base, rho) { return rho >= 0.98 ? Infinity : base / (1 - rho); };               // M/M/1-style latency blow-up near saturation
  function compare(o) {
    var load = o.load, rel = o.rel, nodes = o.nodes, joins = load * rel / 2, txns = load * rel / 2, keys = load - joins - txns;
    var rhoS = (joins + txns + keys / (1 + SQL.replicas)) / SQL.cap;
    var sql = { rho: rhoS, lat: { key: wait(SQL.key, rhoS), join: wait(SQL.join, rhoS), txn: wait(SQL.txn, rhoS) }, anomalies: 0, stale: 0 };
    var work = keys + joins * NOSQL.lookupsPerJoin + txns * 2, rhoN = work / (NOSQL.capPerNode * nodes), kn = wait(NOSQL.key, rhoN);
    var nosql = { rho: rhoN, lat: { key: kn, join: (kn + NOSQL.rtt) * NOSQL.lookupsPerJoin, txn: (kn + NOSQL.rtt) * 2 }, anomalies: txns * NOSQL.anomalyPerTxn, stale: NOSQL.stale };
    [sql, nosql].forEach(function (x) { x.avg = load ? (keys * x.lat.key + joins * x.lat.join + txns * x.lat.txn) / load : 0; });
    sql.maxLoad = SQL.cap / (rel + (1 - rel) / (1 + SQL.replicas)); nosql.maxLoad = NOSQL.capPerNode * nodes / (1 - rel + rel / 2 * NOSQL.lookupsPerJoin + rel);
    return { sql: sql, nosql: nosql };
  }

  S.sims.sqln = function () {
    var canvas = K.canvas($("#sqCanvas")), t = { accum: 0, load: 8000, rel: 0.3, nodes: 4, dots: [] };
    var ms = function (v) { return v === Infinity ? "overloaded" : v.toFixed(1) + " ms"; }, cap = function (v) { return Number.isFinite(v) ? v : 60; };
    function tick(dt) {
      t.r = compare(t);
      if (Math.random() < dt * Math.min(30, t.load / 800)) t.dots.push({ t: 0, side: Math.random() < 0.5 ? 0 : 1, kind: Math.random() < t.rel ? Math.random() < 0.5 ? "join" : "txn" : "key", lane: Math.random() });
      t.dots.forEach(function (d) { d.t += dt * 1.5; }); t.dots = t.dots.filter(function (d) { return d.t < 1; }); show();
    }
    function show() {
      var a = t.r = compare(t);
      K.stat("sq-sql", ms(a.sql.avg), a.sql.avg > a.nosql.avg * 1.2 ? "bad" : "good"); K.stat("sq-nosql", ms(a.nosql.avg), a.nosql.avg > a.sql.avg * 1.2 ? "bad" : "good");
      K.stat("sq-max", num(a.sql.maxLoad) + " / " + num(a.nosql.maxLoad)); K.stat("sq-anom", a.nosql.anomalies.toFixed(0), a.nosql.anomalies > 10 ? "bad" : a.nosql.anomalies > 0 ? "warn" : "good");
    }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var l = t.r || compare(t), small = w < 520, pad = 14, gap = small ? 10 : 24, cw = (w - 2 * pad - gap) / 2, xs = [pad, pad + cw + gap], top = 8, headH = small ? 16 : 20, rowH = small ? 18 : 22, kinds = { key: C.wire, join: C["c-tls"], txn: C.signal };
      var worst = Math.max.apply(null, [20].concat(["key", "join", "txn"].reduce(function (a, k) { return a.concat([Math.min(60, cap(l.sql.lat[k])), Math.min(60, cap(l.nosql.lat[k]))]); }, [])));
      [["SQL (relational)", l.sql], ["NoSQL (key-value / document)", l.nosql]].forEach(function (side, si) {
        var x0 = xs[si], p = side[1], n = si ? t.nodes : 3, perRow = si ? Math.min(n, small ? 4 : 8) : 3, rows = Math.ceil(n / perRow), bw = (cw - (perRow - 1) * 5) / perRow, bh = Math.min(small ? 26 : 32, (h * 0.32 - (rows - 1) * 5) / rows), y0 = top + headH;
        label(ctx, small ? side[0].split(" ")[0] : side[0], x0, top, { w: 700, size: small ? 10 : 12, col: C.ink, base: "top" });
        for (var i = 0; i < n; i++) {   // each box is one database node; its fill level is that node's utilisation
          var bx = x0 + i % perRow * (bw + 5), by = y0 + Math.floor(i / perRow) * (bh + 5), rho = si || i === 0 ? p.rho : p.rho * 0.6, hot = rho >= 0.9;
          K.rrect(ctx, bx, by, bw, bh, 5); ctx.fillStyle = C.surface; ctx.fill(); ctx.strokeStyle = hot ? C.bad : C.line; ctx.lineWidth = 1.2; ctx.stroke();
          var f = Math.min(1, rho); ctx.fillStyle = hot ? C.bad : rho > 0.6 ? C.signal : C.ok; ctx.globalAlpha = 0.35; ctx.fillRect(bx + 1, by + bh - 1 - (bh - 2) * f, bw - 2, (bh - 2) * f); ctx.globalAlpha = 1;
          if (bw > 34) label(ctx, si ? "shard " + (i + 1) : i ? "replica" : "primary", bx + bw / 2, by + bh / 2, { size: small ? 8 : 9, w: 600, col: C.ink, align: "center" });
        }
        var ly = y0 + rows * (bh + 5) + (small ? 10 : 16);
        [["key", "lookup by key"], ["join", "join"], ["txn", "transaction"]].forEach(function (k, ki) {
          var y = ly + ki * rowH, v = p.lat[k[0]], bwid = cw * 0.48, bxp = x0 + cw * 0.5;
          label(ctx, k[1], x0, y + 6, { size: small ? 9 : 10 }); ctx.fillStyle = C.panel; ctx.fillRect(bxp, y, bwid, 12); ctx.fillStyle = v === Infinity ? C.bad : kinds[k[0]]; ctx.globalAlpha = 0.8; ctx.fillRect(bxp, y, bwid * Math.min(1, cap(v) / worst), 12); ctx.globalAlpha = 1;
          label(ctx, ms(v), bxp + bwid - 3, y + 6, { size: 9, w: 600, col: C.ink, align: "right" });
        });
        var ny = ly + 3 * rowH + (small ? 6 : 10), fs = small ? 9 : 10;
        label(ctx, si ? (small ? p.anomalies.toFixed(0) + " half-done/s" : "transactions: " + p.anomalies.toFixed(0) + " half-done updates/s") : (small ? "atomic" : "transactions: all-or-nothing"), x0, ny, { size: fs, w: 600, col: si ? C.bad : C.ok, base: "top" });
        label(ctx, si ? (small ? K.pct(p.stale) + " stale reads" : "reads: " + K.pct(p.stale) + " may be stale (eventual)") : (small ? "fresh reads" : "reads: fresh from the primary"), x0, ny + (small ? 13 : 15), { size: fs, w: 600, col: si ? C.signal : C.ok, base: "top" });
        label(ctx, "max ≈ " + num(p.maxLoad) + " requests/s", x0, ny + (small ? 26 : 30), { size: 9, base: "top" });
      });
      t.dots.forEach(function (d) { K.dot(ctx, { x: xs[d.side] + cw * d.lane, y: top + headH - 8 + d.t * 12 }, 2, kinds[d.kind], 1 - d.t); });
    }
    K.range("sq-load", function (v) { return num(v); }, function (v) { t.load = v; show(); });
    K.range("sq-rel", function (v) { return v + "%"; }, function (v) { t.rel = v / 100; show(); });
    K.range("sq-nodes", String, function (v) { t.nodes = v; show(); });
    return function (dt) { K.step(t, tick, dt); draw(); };
  };

  // ---- Query plan: the same query with no index, a single-column index and a composite index ----
  var COST = { seq: 2e-4, rand: 0.004, sortPerRowLog: 4e-4, filter: 5e-5 }, LIMIT = 20;
  function plan(o) {
    var mine = Math.min(o.rows, o.perCustomer), paid = Math.round(mine * o.paid), out = Math.min(LIMIT, paid), steps = [], ms = 0, read, fmt = function (n) { return n.toLocaleString("en-IN"); };
    if (o.index === "none") { read = o.rows; ms += o.rows * COST.seq + o.rows * COST.filter; steps.push({ op: "Seq Scan on orders", rows: o.rows, note: "reads every row" }, { op: "Filter: customer_id = ? AND status = paid", rows: paid, note: fmt(o.rows - paid) + " rows thrown away" }); }
    else if (o.index === "customer") { read = mine; ms += mine * COST.rand + mine * COST.filter; steps.push({ op: "Index Scan using idx_customer", rows: mine, note: "only this customer’s orders" }, { op: "Filter: status = paid", rows: paid, note: fmt(mine - paid) + " rows thrown away" }); }
    else { read = out; ms += out * COST.rand; steps.push({ op: "Index Scan Backward using idx_cust_status_created", rows: out, note: "already filtered and in date order" }); }   // composite index is already sorted: no sort step
    var sorted = o.index !== "composite";
    if (sorted) { ms += paid * Math.log2(Math.max(2, paid)) * COST.sortPerRowLog; steps.push({ op: "Sort by created_at DESC", rows: paid, note: "every match sorted to keep 20" }); }
    steps.push({ op: "Limit " + LIMIT, rows: out, note: "" });
    return { steps: steps.reverse(), ms: ms, read: read, out: out, sorted: sorted };
  }
  var rowsFmt = function (v) { return v >= 1e6 ? (v / 1e6).toFixed(v >= 1e7 || v % 1e6 === 0 ? 0 : 1) + "M" : num(v); };

  S.sims.qplan = function () {
    var canvas = K.canvas($("#qpCanvas")), a = { rows: 1e6, perCustomer: Math.round(Math.pow(10, 2.5)), paid: 0.6, index: "none" };
    var dur = function (v) { return v >= 1e3 ? (v / 1e3).toFixed(1) + " s" : v >= 1 ? v.toFixed(0) + " ms" : v.toFixed(2) + " ms"; };
    function show() {
      var p = a.p = plan(a);
      K.stat("qp-read", rowsFmt(p.read), p.read > 1e5 ? "bad" : p.read > 1e3 ? "warn" : "good"); K.stat("qp-ms", dur(p.ms), p.ms > 100 ? "bad" : p.ms > 5 ? "warn" : "good");
      K.stat("qp-sort", p.sorted ? "needed" : "none", p.sorted ? "warn" : "good"); K.stat("qp-out", String(p.out));
    }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var p = a.p || plan(a), small = w < 520, n = p.steps.length, x0 = small ? 14 : w * 0.12, bw = small ? w - 28 : w * 0.76, gap = small ? 16 : 30, bh = Math.min(small ? 40 : 48, (h - 30 - (n - 1) * gap) / n), y0 = (h - (n * bh + (n - 1) * gap)) / 2;
      label(ctx, small ? "plan (read bottom-up)" : "execution plan · rows flow upward, as in EXPLAIN ANALYZE", 14, 4, { base: "top" });
      var lg = Math.log10(Math.max(10, a.rows)), note = bh >= 38;
      p.steps.forEach(function (s, i) {
        var y = y0 + i * (bh + gap), first = i === n - 1, bad = first && a.index === "none" || s.op.indexOf("Sort") === 0, nt = note ? s.note : "";
        K.rrect(ctx, x0, y, bw, bh, 8); ctx.fillStyle = C.surface; ctx.fill(); ctx.strokeStyle = bad ? C.bad : first ? C.ok : C.line; ctx.lineWidth = 1.4; ctx.stroke();
        label(ctx, s.op, x0 + 10, y + bh / 2 - (nt ? 7 : 0), { w: 700, size: small ? 10 : 12, col: C.ink });
        if (nt) label(ctx, nt, x0 + 10, y + bh / 2 + 8, { size: small ? 9 : 10, col: bad ? C.bad : C.muted });
        label(ctx, rowsFmt(s.rows) + " rows", x0 + bw - 10, y + bh / 2 - (nt ? 7 : 0), { w: 600, size: small ? 10 : 11, col: C.ink, align: "right" });
        if (i > 0) {   // arrow into the node above: thicker = more rows flowing
          var cx = x0 + bw / 2, th = Math.max(1.5, (small ? 6 : 10) * Math.log10(Math.max(1, s.rows)) / lg), col = s.rows > 1e5 ? C.bad : s.rows > 1e3 ? C.signal : C.ok;
          ctx.strokeStyle = col; ctx.lineWidth = th; ctx.beginPath(); ctx.moveTo(cx, y); ctx.lineTo(cx, y - gap + 6); ctx.stroke(); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(cx - 6 - th / 2, y - gap + 8); ctx.lineTo(cx + 6 + th / 2, y - gap + 8); ctx.lineTo(cx, y - gap); ctx.closePath(); ctx.fill();
        }
      });
    }
    K.seg("qp-idx", function (v) { a.index = v; show(); });
    K.range("qp-rows", function (v) { return rowsFmt(Math.round(Math.pow(10, v))); }, function (v) { a.rows = Math.round(Math.pow(10, v)); show(); });
    K.range("qp-mine", function (v) { return rowsFmt(Math.round(Math.pow(10, v))); }, function (v) { a.perCustomer = Math.round(Math.pow(10, v)); show(); });
    show();
    return function () { draw(); };
  };
})(window.Syslab);
