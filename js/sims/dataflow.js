/* HTTP caching and batch-vs-stream freshness; more data-platform models follow below. */
(function (S) {
  var K = S.core, C = K.C, $ = K.qs, num = K.num;
  function label(ctx, txt, x, y, o) { o = o || {}; ctx.fillStyle = o.col || C.muted; ctx.font = (o.w || 500) + " " + (o.size || 10) + "px " + K.FONT; ctx.textAlign = o.align || "left"; ctx.textBaseline = o.base || "middle"; ctx.fillText(txt, x, y); }
  var ms = K.ms;

  // ---- HTTP caching: Cache-Control, ETag and 304 Not Modified ----
  function httpCache(o) {
    var gap = 3600 / o.visitsPerHour, changed = 1 - Math.exp(-o.changesPerDay * gap / 86400), size = 200, rtt = 120, kbps = 8000, full = rtt + size * 8 / kbps * 1e3, head = rtt;
    var fresh = o.policy === "max-age" ? Math.min(1, o.maxAgeS / gap) : 0;                       // visits served without asking the server
    var ask = o.policy === "none" ? 1 : 1 - fresh, toServer = o.policy === "none" ? 1 : ask;
    var notModified = o.etag && o.policy !== "none" ? ask * (1 - changed) : 0, full200 = toServer - notModified;
    return { fresh: fresh, serverShare: toServer, notModified: notModified, kbPerVisit: full200 * size + notModified * 0.3, msPerVisit: full200 * full + notModified * head, stale: o.policy === "max-age" ? fresh * changed : 0, changed: changed };
  }
  S.sims.hcache = function () {
    var canvas = K.canvas($("#hcCanvas")), ev = K.events("hc-events", "No caching: every visit is a full download."), a = { pol: "none", age: 300, etag: true, vis: 6, chg: 4, clock: 0, marks: [], acc: 0 };
    var P = function () { return httpCache({ policy: a.pol, maxAgeS: a.age, etag: a.etag, visitsPerHour: a.vis, changesPerDay: a.chg }); };
    var span = function (t) { return t < 60 ? t + " s" : t < 3600 ? Math.round(t / 60) + " min" : t < 86400 ? (t / 3600).toFixed(t % 3600 ? 1 : 0) + " h" : "1 day"; };
    function show(msg) {
      var m = P();
      K.stat("hc-ms", ms(m.msPerVisit), m.msPerVisit > 200 ? "bad" : m.msPerVisit > 50 ? "warn" : "good"); K.stat("hc-kb", m.kbPerVisit < 1 ? Math.round(m.kbPerVisit * 1e3) + " B" : Math.round(m.kbPerVisit) + " KB", m.kbPerVisit > 100 ? "bad" : m.kbPerVisit > 20 ? "warn" : "good");
      K.stat("hc-srv", Math.round(m.serverShare * 100) + "%", m.serverShare > 0.8 ? "warn" : "good"); K.stat("hc-stale", (m.stale * 100).toFixed(m.stale && m.stale < 0.01 ? 1 : 0) + "%", m.stale > 0.05 ? "bad" : m.stale > 0 ? "warn" : "good"); if (msg) ev.add(a.clock, msg);
    }
    function draw(dt) {
      a.clock += dt; var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var m = P(), pad = 14; a.acc += dt * 2.2;
      while (a.acc >= 1) {   // each mark is one page visit: served from cache, revalidated (304), downloaded in full, or stale
        a.acc--; var r = Math.random(), kind;
        if (a.pol === "none") kind = "full"; else if (r < m.fresh) kind = Math.random() < m.changed ? "stale" : "cache"; else kind = Math.random() < m.notModified / Math.max(1e-9, m.serverShare) ? "304" : "full";
        a.marks.push({ x: 0, kind: kind });
      }
      var speed = (w - 2 * pad) / 8; a.marks.forEach(function (x) { x.x += dt * speed; }); a.marks = a.marks.filter(function (x) { return x.x < w - 2 * pad; });
      var base = h / 2 + 30, col = { cache: C.muted, "304": C.ok, full: C.signal, stale: C.bad }, ht = { cache: 10, "304": 18, full: 60, stale: 10 };
      ctx.strokeStyle = C.line; ctx.beginPath(); ctx.moveTo(pad, base); ctx.lineTo(w - pad, base); ctx.stroke();
      a.marks.forEach(function (x) { var px = w - pad - x.x, t = ht[x.kind]; K.rrect(ctx, px - 5, base - t, 10, t, 3); ctx.fillStyle = col[x.kind]; ctx.fill(); });
      label(ctx, a.pol === "none" ? "Cache-Control: no-store" : a.pol === "no-cache" ? "Cache-Control: no-cache" + (a.etag ? '  ·  ETag: "v41"' : "") : "Cache-Control: max-age=" + a.age + (a.etag ? '  ·  ETag: "v41"' : ""), pad, 22, { w: 600, size: 11, col: C.ink, base: "bottom" });
      var items = [["cache", "from cache, no request"], ["304", "304, headers only"], ["full", "200, full 200 KB"], ["stale", "old version shown"]], x0 = pad, y = h - 12; ctx.font = "500 10px " + K.FONT;
      items.forEach(function (it) { ctx.fillStyle = col[it[0]]; ctx.fillRect(x0, y - 9, 9, 9); var t = w < 560 ? it[1].split(",")[0] : it[1]; label(ctx, t, x0 + 13, y, { base: "bottom" }); x0 += ctx.measureText(t).width + 28; });
    }
    K.seg("hc-pol", function (v) { a.pol = v; show(v === "none" ? "no-store: nothing is kept, so every visit downloads the whole file." : v === "no-cache" ? "no-cache: the browser keeps the file but checks with the server on every visit." : "max-age=" + a.age + ": the browser reuses its copy without asking for " + span(a.age) + "."); });
    K.range("hc-age", span, function (v) { a.age = v; show(); });
    $("#hc-etag").addEventListener("change", function (x) { a.etag = x.target.checked; show(a.etag ? "With an ETag the server can answer 304 Not Modified." : 'Without an ETag (or Last-Modified) the server cannot say "unchanged", so it sends the full file.'); });
    K.range("hc-vis", String, function (v) { a.vis = v; show(); }); K.range("hc-chg", String, function (v) { a.chg = v; show(); });
    show();
    return function (dt) { draw(dt); };
  };

  // ---- Batch vs stream: freshness, cost and late data ----
  function pipeline(o) {
    var fresh, cost, late, run, lateShare = 0.05, lateMean = 120;
    if (o.mode === "batch") { run = Math.max(2, o.eps * o.batchMin * 60 / 1.2e6); fresh = o.batchMin * 60 / 2 + run * 60; cost = o.eps * 0.004 + 20; late = lateShare * Math.exp(-o.batchMin * 60 / lateMean) * 0.5; }
    else if (o.mode === "micro") { fresh = o.batchMin * 60 / 2 + 30; cost = o.eps * 0.01 + 120; late = lateShare * Math.exp(-o.watermarkS / lateMean); run = 0; }
    else { fresh = 2 + o.watermarkS / 2; cost = o.eps * 0.02 + 300; late = lateShare * Math.exp(-o.watermarkS / lateMean); run = 0; }   // a longer watermark waits for stragglers: fresher late data, staler output
    return { freshS: fresh, costMonth: cost, lateLost: late, runMin: run };
  }
  var TRUE = Array.from({ length: 121 }, function (_, i) { return 60 + 30 * Math.sin(i / 14) + 18 * Math.sin(i / 5.3 + 1) + (i > 70 && i < 85 ? 45 : 0); });   // orders per minute, with a flash-sale bump

  S.sims.bvs = function () {
    var canvas = K.canvas($("#bsCanvas")), ev = K.events("bs-events", "Hourly batch: the dashboard jumps once an hour."), a = { mode: "batch", every: 60, wm: 60, eps: 2000, clock: 0, t: 0 };
    var P = function () { return pipeline({ mode: a.mode, batchMin: a.every, watermarkS: a.wm, eps: a.eps }); };
    function show() {
      var m = P(), f = m.freshS;
      K.stat("bs-fresh", f < 120 ? Math.round(f) + " s" : Math.round(f / 60) + " min", f > 1800 ? "bad" : f > 300 ? "warn" : "good"); K.stat("bs-cost", "$" + num(m.costMonth), m.costMonth > 500 ? "warn" : "good");
      K.stat("bs-late", (m.lateLost * 100).toFixed(m.lateLost < 0.01 ? 2 : 1) + "% of all", m.lateLost > 0.01 ? "bad" : m.lateLost > 0.002 ? "warn" : "good"); K.stat("bs-run", a.mode === "batch" ? Math.round(m.runMin) + " min" : "always on", "");
      $("#bs-every").disabled = a.mode === "stream"; $("#bs-wm").disabled = a.mode === "batch";
    }
    function draw(dt) {
      a.clock += dt; a.t = Math.min(1, a.t + dt / 6); var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var pad = 16, small = w < 560, x0 = pad + 24, x1 = w - pad, top = 24, bot = h - 40, X = function (t) { return x0 + (x1 - x0) * t / 120; }, Y = function (v) { return bot - (bot - top) * v / 140; }, upto = Math.round(120 * a.t), m = P();
      ctx.strokeStyle = C.line; ctx.beginPath(); ctx.moveTo(x0, top); ctx.lineTo(x0, bot); ctx.lineTo(x1, bot); ctx.stroke();
      ctx.font = "500 9px " + K.FONT; ctx.fillStyle = C.muted; ctx.textAlign = "center"; ctx.textBaseline = "top"; for (var t = 0; t <= 120; t += 30) ctx.fillText(t + " min", X(t), bot + 4);
      label(ctx, "orders per minute", x0 + 4, top - 4, { size: 9, base: "bottom" });
      ctx.strokeStyle = C.muted; ctx.lineWidth = 1.5; ctx.beginPath(); for (t = 0; t <= upto; t++) { if (t) ctx.lineTo(X(t), Y(TRUE[t])); else ctx.moveTo(X(t), Y(TRUE[t])); } ctx.stroke();
      var lag = m.freshS / 60; ctx.strokeStyle = C["c-tcp"]; ctx.lineWidth = 2.5; ctx.beginPath(); var started = false;
      for (t = 0; t <= upto; t++) {   // what the dashboard shows: a staircase for batch, a lagging copy for stream
        var src = a.mode === "stream" ? t - Math.max(0, Math.round(lag)) : Math.floor(t / a.every) * a.every - 1; if (src < 0) continue;
        var px = X(t), py = Y(TRUE[Math.min(src, 120)]); if (started) ctx.lineTo(px, py); else { ctx.moveTo(px, py); started = true; }
      }
      ctx.stroke(); ctx.lineWidth = 1;
      for (var i = 0; i < 12; i++) { var at = (i * 10 + 3) % 120; if (at > upto) continue; var lost = i / 12 < m.lateLost * 60; ctx.beginPath(); ctx.arc(X(at), Y(TRUE[at]) - 10, 3.5, 0, 7); ctx.strokeStyle = lost ? C.bad : C.signal; ctx.stroke(); }   // late events: red ones never make it into the result
      ctx.font = "500 " + (small ? 9 : 10) + "px " + K.FONT; ctx.textBaseline = "top"; ctx.textAlign = "left"; var lx = x0;
      [[C.muted, "real orders"], [C["c-tcp"], "what the dashboard shows"], [C.signal, "late event"], [C.bad, "late, lost"]].forEach(function (l) { ctx.fillStyle = l[0]; ctx.fillRect(lx, h - 16, 10, 3); ctx.fillStyle = C.muted; ctx.fillText(l[1], lx + 14, h - 20); lx += ctx.measureText(l[1]).width + (small ? 20 : 30); });
      if (a.t >= 1) a.t = 0;
    }
    K.seg("bs-mode", function (v) { a.mode = v; a.t = 0; var m = P(); ev.add(a.clock, { batch: "Batch", micro: "Micro-batch", stream: "Stream" }[v] + ": the dashboard is " + (m.freshS < 120 ? Math.round(m.freshS) + " s" : Math.round(m.freshS / 60) + " min") + " behind, about $" + num(m.costMonth) + " a month."); show(); });
    K.range("bs-every", function (v) { return v + " min"; }, function (v) { a.every = v; show(); }); K.range("bs-wm", function (v) { return v + " s"; }, function (v) { a.wm = v; show(); }); K.range("bs-eps", function (v) { return num(v) + "/s"; }, function (v) { a.eps = v; show(); });
    show();
    return function (dt) { draw(dt); };
  };

  // ---- CDC: keeping a search index in step with the database ----
  function rng(seed) { var s = seed >>> 0 || 1; return function () { s = s * 48271 % 2147483647; return s / 2147483647; }; }   // small seeded PRNG so a reset replays the same story
  function makeSync(o) {
    var r = rng(4), s = { mode: o.mode, pollS: o.pollS, crash: o.crash, now: 0, db: new Map(), idx: new Map(), queue: [], nextId: 1, lastPoll: 0, lagSum: 0, lagN: 0, log: [], lostWrites: 0 };
    function apply(op, lag) { if (op.kind === "delete") s.idx.delete(op.id); else s.idx.set(op.id, { v: op.v }); s.lagSum += lag; s.lagN++; }
    function change() {   // a random product edit: mostly inserts and updates, some deletes
      var p = r(), ids = Array.from(s.db.keys()), op;
      if (p < 0.5 || ids.length < 8) op = { kind: "insert", id: s.nextId++, v: 1 };
      else if (p < 0.85) { var id = ids[Math.floor(r() * ids.length)]; op = { kind: "update", id: id, v: s.db.get(id).v + 1 }; }
      else op = { kind: "delete", id: ids[Math.floor(r() * ids.length)] };
      op.t = s.now; if (op.kind === "delete") s.db.delete(op.id); else s.db.set(op.id, { v: op.v, t: s.now });
      if (s.mode === "dual") { if (r() < s.crash) { s.lostWrites++; s.log.push({ t: s.now, kind: "crash", op: op }); } else apply(op, 0); }   // dual write: a crash between the two writes is never repaired
      else if (s.mode === "cdc") s.queue.push({ op: op, at: s.now + 0.5 + r() * 0.8 });                                                           // WAL tailing delivers within a second or so
    }
    s.tick = function (dt) {
      s.now += dt; if (r() < dt * 4) change();
      if (s.mode === "cdc") while (s.queue.length && s.queue[0].at <= s.now) { var q = s.queue.shift(); apply(q.op, s.now - q.op.t); }
      if (s.mode === "poll" && s.now - s.lastPoll >= s.pollS) {   // polling sees updated rows but never the deletes
        s.db.forEach(function (row, id) { if (row.t > s.lastPoll) { var cur = s.idx.get(id); if (!cur || cur.v !== row.v) apply({ kind: "update", id: id, v: row.v }, s.now - row.t); } }); s.lastPoll = s.now;
      }
    };
    s.diff = function () { var n = 0; s.db.forEach(function (row, id) { var c = s.idx.get(id); if (!c || c.v !== row.v) n++; }); s.idx.forEach(function (_, id) { if (!s.db.has(id)) n++; }); return n; };
    s.ghosts = function () { var n = 0; s.idx.forEach(function (_, id) { if (!s.db.has(id)) n++; }); return n; };
    s.avgLag = function () { return s.lagN ? s.lagSum / s.lagN : 0; };
    return s;
  }

  S.sims.cdc = function () {
    var canvas = K.canvas($("#ccCanvas")), ev = K.events("cc-events", "Products are being added, edited and removed."), t = { mode: "cdc", poll: 30, crash: 0.004, accum: 0, seen: 0 };
    function reset() { t.S = makeSync({ mode: t.mode, pollS: t.poll, crash: t.crash }); t.seen = 0; ev.clear(); show(); }
    function tick(dt) { var s = t.S; s.tick(dt); while (t.seen < s.log.length) { var l = s.log[t.seen++]; if (l.kind === "crash") ev.add(l.t, "Crash after the DB write: product #" + l.op.id + " " + (l.op.kind === "delete" ? "was deleted" : "changed") + " in Postgres but not in the index. Nothing will fix it."); } show(); }
    function show() {
      var s = t.S, lag = s.mode === "dual" ? 0 : s.avgLag();
      K.stat("cc-lag", s.lagN ? (lag < 1 ? lag.toFixed(1) : Math.round(lag)) + " s" : "–", lag > 10 ? "bad" : lag > 2 ? "warn" : "good"); K.stat("cc-diff", String(s.diff()), s.diff() > 5 ? "bad" : s.diff() > 1 ? "warn" : "good");
      K.stat("cc-ghost", String(s.ghosts()), s.ghosts() > 0 ? "bad" : "good"); K.stat("cc-q", s.mode === "poll" ? Math.round(3600 / t.poll) + " per hour" : "none", ""); $("#cc-poll").disabled = t.mode !== "poll"; $("#cc-crash").disabled = t.mode !== "dual";
    }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var s = t.S, pad = 12, small = w < 560, colW = (w - 3 * pad) / 2, ids = Array.from(new Set(Array.from(s.db.keys()).concat(Array.from(s.idx.keys())))).sort(function (a, b) { return b - a; }).slice(0, small ? 30 : 48), per = small ? 5 : 8, cell = Math.min(colW / per, (h - 50) / Math.ceil(ids.length / per || 1));
      [["Postgres (source of truth)", 0], ["Search index", 1]].forEach(function (c) {
        var x0 = pad + c[1] * (colW + pad); label(ctx, c[0], x0, 8, { w: 600, col: C.ink, base: "top" });
        ids.forEach(function (id, i) {
          var x = x0 + i % per * cell, y = 26 + Math.floor(i / per) * cell, row = s.db.get(id), ix = s.idx.get(id), own = c[1] ? ix : row, ghost = c[1] && ix && !row, stale = c[1] && row && (!ix || ix.v !== row.v);
          if (!own && !stale) return;
          K.rrect(ctx, x + 1, y + 1, cell - 3, cell - 3, 4); ctx.fillStyle = ghost ? C.bad : C.surface; ctx.globalAlpha = ghost ? 0.35 : 1; ctx.fill(); ctx.globalAlpha = 1;
          ctx.strokeStyle = ghost ? C.bad : stale ? C.signal : c[1] ? C["c-tls"] : C["c-tcp"]; ctx.lineWidth = stale || ghost ? 2 : 1; if (stale && !ix) ctx.setLineDash([3, 2]); ctx.stroke(); ctx.setLineDash([]); ctx.lineWidth = 1;
          if (cell > 22) label(ctx, own ? "#" + id + (cell > 30 ? " v" + own.v : "") : "?", x + cell / 2, y + cell / 2, { size: 9, col: C.ink, align: "center" });
        });
      });
      label(ctx, "amber = index differs from the DB · red = deleted in the DB, still in the index", pad, h - 6, { size: 9, base: "bottom" });
    }
    $("#cc-reset").addEventListener("click", reset);
    K.seg("cc-mode", function (v) { t.mode = v; reset(); ev.add(0, { dual: "The app writes Postgres, then the index. A crash in between loses the second write.", poll: "A job asks Postgres for rows changed since its last run.", cdc: "Debezium reads every change from the write-ahead log and streams it to the index." }[v]); });
    K.range("cc-poll", function (v) { return v + " s"; }, function (v) { t.poll = v; if (t.S) t.S.pollS = v; }); K.range("cc-crash", function (v) { return v + "%"; }, function (v) { t.crash = v / 100; if (t.S) t.S.crash = t.crash; });
    reset();
    return function (dt) { K.step(t, tick, dt * 2); draw(); };
  };

  // ---- Lake vs warehouse vs lakehouse: cost, speed and what you can still do with the data ----
  var STORES = {
    lake: { label: "Data lake (files in object storage)", storeTB: 23, queryS: 40, raw: true, acid: false, schema: "on read" },
    warehouse: { label: "Warehouse (columnar SQL tables)", storeTB: 140, queryS: 2, raw: false, acid: true, schema: "on write" },
    lakehouse: { label: "Lakehouse (open table format on the lake)", storeTB: 25, queryS: 5, raw: true, acid: true, schema: "on write, raw kept" }
  };
  function storeCost(o) {
    var s = STORES[o.store], storage = s.storeTB * o.dataTB, compute = o.dashQueriesPerDay * 30 * s.queryS / 3600 * (o.store === "warehouse" ? 3 : 1.2);
    return { storage: storage, compute: compute, total: storage + compute, dashS: s.queryS, mlOk: o.mlJobs ? s.raw : true, acid: s.acid, schema: s.schema };
  }

  S.sims.lake = function () {
    var canvas = K.canvas($("#whCanvas")), ev = K.events("wh-events", "Compare the three options with your own sizes."), o = { store: "lake", tb: 50, q: 2000, ml: true, clock: 0 };
    var calc = function (st) { return storeCost({ store: st, dataTB: o.tb, dashQueriesPerDay: o.q, mlJobs: o.ml }); };
    function show() { var r = calc(o.store); K.stat("wh-cost", "$" + num(r.total), ""); K.stat("wh-dash", r.dashS + " s", r.dashS > 20 ? "bad" : r.dashS > 4 ? "warn" : "good"); K.stat("wh-ml", r.mlOk ? "yes" : "no", r.mlOk ? "good" : "bad"); K.stat("wh-acid", r.acid ? "yes" : "no", r.acid ? "good" : "warn"); }
    function draw(dt) {
      o.clock += dt; var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var pad = 12, small = w < 560, keys = ["lake", "warehouse", "lakehouse"], res = keys.map(calc), top = Math.max.apply(null, res.map(function (r) { return r.total; })), cw = (w - 2 * pad - 16) / 3, names = { lake: "Data lake", warehouse: "Warehouse", lakehouse: "Lakehouse" };
      keys.forEach(function (k, i) {
        var r = res[i], x = pad + i * (cw + 8), on = k === o.store;
        K.rrect(ctx, x, 10, cw, h - 20, 8); ctx.fillStyle = C.surface; ctx.fill(); ctx.strokeStyle = on ? C["c-tcp"] : C.line; ctx.lineWidth = on ? 2 : 1; ctx.stroke(); ctx.lineWidth = 1;
        label(ctx, names[k], x + cw / 2, 20, { w: 600, size: small ? 10 : 11, col: C.ink, align: "center", base: "top" }); label(ctx, "schema " + r.schema.split(",")[0], x + cw / 2, 36, { size: 9, align: "center", base: "top" });
        var bx = x + cw / 2 - 14, floor = h - 92, span = floor - 56, tot = span * r.total / top, sto = span * r.storage / top;
        ctx.fillStyle = C["c-job"]; ctx.fillRect(bx, floor - sto, 28, sto); ctx.fillStyle = C["c-http"]; ctx.fillRect(bx, floor - tot, 28, tot - sto);
        label(ctx, "$" + num(r.total), x + cw / 2, floor - tot - 3, { w: 600, col: C.ink, align: "center", base: "bottom" });
        [["dashboard " + r.dashS + " s", r.dashS <= 5], [r.mlOk ? "raw data kept" : "raw data gone", r.mlOk], [r.acid ? "transactions" : "no transactions", r.acid]].forEach(function (c, j) { label(ctx, (c[1] ? "✓ " : "✗ ") + c[0], x + cw / 2, floor + 8 + j * 15, { size: small ? 9 : 10, col: c[1] ? C.ok : C.bad, align: "center", base: "top" }); });
      });
      ctx.fillStyle = C["c-job"]; ctx.fillRect(pad + 4, h - 14, 8, 6); label(ctx, "storage", pad + 16, h - 6, { size: 9, base: "bottom" }); ctx.fillStyle = C["c-http"]; ctx.fillRect(pad + 66, h - 14, 8, 6); label(ctx, "query compute", pad + 78, h - 6, { size: 9, base: "bottom" });
    }
    K.seg("wh-store", function (v) { o.store = v; var r = calc(v); ev.add(o.clock, STORES[v].label + ": $" + num(r.total) + " a month, dashboards in " + r.dashS + " s, raw data " + (r.mlOk ? "available" : "not available") + " for ML."); show(); });
    K.range("wh-tb", function (v) { return v + " TB"; }, function (v) { o.tb = v; show(); }); K.range("wh-q", num, function (v) { o.q = v; show(); });
    $("#wh-ml").addEventListener("change", function (x) { o.ml = x.target.checked; show(); });
    show();
    return function (dt) { draw(dt); };
  };

  // ---- Exactly-once: at-most-once, at-least-once and idempotent processing under crashes ----
  function exactlyOnce(o) {
    var r = rng(o.seed), seen = new Set(), charged = new Map(), dup = 0, lost = 0, i = 0;
    while (i < o.n) {
      var id = i, crash = r() < o.crash ? (r() < 0.5 ? "before" : "after") : null;   // worker dies before or after charging
      if (o.mode === "atmost") { i++; if (crash) { lost++; continue; } charged.set(id, 1); continue; }   // acked first: a crash loses the order
      if (crash === "before") continue;                                                                     // retry the same order
      if (!(o.mode === "exactly" && seen.has(id))) { if (charged.has(id)) dup++; charged.set(id, 1); seen.add(id); }
      if (crash !== "after") i++;                                                                           // crash after charging: ack never sent, so it is redelivered
    }
    return { dup: dup, lost: lost };
  }
  S.sims.eo = function () {
    var canvas = K.canvas($("#eoCanvas")), ev = K.events("eo-events", "Press Process to run 1,000 orders through the worker."), e = { mode: "atleast", crash: 0.02, clock: 0, t: 0, seed: 9, res: null, cells: [] };
    var NAMES = { atmost: "At most once", atleast: "At least once", exactly: "Exactly once (idempotent)" };
    function run() {
      e.seed = (e.seed * 7 + 3) % 997 + 1; var t = exactlyOnce({ mode: e.mode, crash: e.crash, seed: e.seed, n: 1000 }); e.res = t; e.t = 0; e.cells = Array(1000).fill("ok");
      var s = 0; function mark(n, k) { for (var j = 0; j < n; j++) { s = (s + 397) % 1000; e.cells[s] = k; } } mark(t.dup, "dup"); mark(t.lost, "lost");
      ev.add(e.clock, NAMES[e.mode] + ": " + (1000 - t.dup - t.lost) + " charged once, " + t.dup + " twice, " + t.lost + " never."); show();
    }
    function show() { var t = e.res; if (!t) return; var once = 1000 - t.dup - t.lost; K.stat("eo-once", num(once), once === 1000 ? "good" : "warn"); K.stat("eo-dup", String(t.dup), t.dup ? "bad" : "good"); K.stat("eo-lost", String(t.lost), t.lost ? "bad" : "good"); K.stat("eo-crash", "about " + Math.round(e.crash * 1000), ""); }
    function draw(dt) {
      e.clock += dt; e.t = Math.min(1, e.t + dt / 2.5); var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var pad = 12, per = w < 560 ? 40 : 50, rows = 1000 / per, cs = Math.min((w - 2 * pad) / per, (h - 36) / rows), upto = Math.floor(1000 * e.t), col = { ok: C.ok, dup: C.bad, lost: C.muted };
      for (var i = 0; i < 1000; i++) {
        var x = pad + i % per * cs, y = 10 + Math.floor(i / per) * cs, on = i < upto;
        ctx.fillStyle = on ? col[e.cells[i] || "ok"] : C.line; ctx.globalAlpha = on ? (e.cells[i] === "lost" ? 0.5 : 0.9) : 0.35; ctx.fillRect(x + 0.5, y + 0.5, cs - 1.5, cs - 1.5);
      }
      ctx.globalAlpha = 1; var lx = pad;
      [[C.ok, "charged once"], [C.bad, "charged twice"], [C.muted, "never charged"]].forEach(function (l) { ctx.fillStyle = l[0]; ctx.fillRect(lx, h - 14, 9, 9); label(ctx, l[1], lx + 13, h - 9, { size: 10 }); lx += ctx.measureText(l[1]).width + 30; });
    }
    $("#eo-run").addEventListener("click", run);
    K.seg("eo-mode", function (v) { e.mode = v; run(); }); (function () {   // the stat <b> and the slider share the id "eo-crash", so address the input by tag
      var inp = K.qs("input#eo-crash"), out = K.qs("#eo-crash-out"), apply = function () { var v = +inp.value; out.textContent = v + " %"; e.crash = v / 100; if (e.res) run(); };
      inp.addEventListener("input", apply); e.crash = +inp.value / 100; out.textContent = inp.value + " %";
    })();
    run();
    return function (dt) { draw(dt); };
  };

  // ---- Backfill: recompute 90 days of history without hurting the live database ----
  function backfill(o) {
    var perBatch = o.throttle ? 0.5 : 0.25, load = o.throttle ? Math.min(0.35, o.parallel * 0.06) : Math.min(1.6, o.parallel * 0.22), full = Math.ceil(o.days / o.parallel) * perBatch;
    var fail = o.failDay && o.failDay < o.days ? o.failDay : 0, wasted = fail ? Math.ceil(fail / o.parallel) * perBatch : 0;
    return { hours: o.checkpoint && fail ? full : full + wasted, full: full, wasted: o.checkpoint ? 0 : wasted, dbLoad: load, prodHurt: load > 0.8, dupRows: fail && !o.checkpoint && o.mode === "append" ? fail * o.rowsPerDay : 0 };
  }
  S.sims.bf = function () {
    var canvas = K.canvas($("#bfCanvas")), ev = K.events("bf-events", "Press Run to start recomputing 90 days."), a = { par: 4, thr: true, mode: "overwrite", fail: true, ck: false, clock: 0, t: 0, running: false };
    var P = function () { return backfill({ days: 90, parallel: a.par, throttle: a.thr, mode: a.mode, failDay: a.fail ? 40 : 0, checkpoint: a.ck, rowsPerDay: 1e6 }); };
    function show() { var t = P(); K.stat("bf-h", t.hours + " h", t.hours > 20 ? "warn" : "good"); K.stat("bf-load", Math.round(t.dbLoad * 100) + "%", t.prodHurt ? "bad" : t.dbLoad > 0.5 ? "warn" : "good"); K.stat("bf-dup", t.dupRows ? (t.dupRows / 1e6) + " million" : "0", t.dupRows ? "bad" : "good"); K.stat("bf-waste", t.wasted + " h", t.wasted ? "warn" : "good"); }
    function draw(dt) {
      a.clock += dt; var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var pad = 12, per = w < 560 ? 15 : 30, m = P();
      if (a.running) a.t = Math.min(1, a.t + dt / 6);
      if (a.running && a.t >= 1) { a.running = false; ev.add(a.clock, "Done in " + m.hours + " h" + (m.dupRows ? ", but " + m.dupRows / 1e6 + " million rows are now counted twice" : "") + "."); }
      var per_h = a.thr ? 0.5 : 0.25, fail = a.fail ? 40 : 0, tFail = fail ? Math.ceil(fail / a.par) * per_h : 0, u = m.hours * a.t, phase = 1, L = u;
      if (fail && u > tFail) { phase = 2; L = u - tFail; }                       // phase 2 = the rerun after the failure
      function done(d) { var n = Math.floor(L / per_h) * a.par; return phase === 1 ? n > d && (!fail || d < fail) : (a.ck && d < fail ? true : n > (a.ck ? d - fail : d)); }
      var cs = Math.min((w - 2 * pad) / per, (h - 90) / (90 / per));
      for (var d = 0; d < 90; d++) {
        var x = pad + d % per * cs, y = 24 + Math.floor(d / per) * cs, ok = a.t > 0 && done(d), twice = phase === 2 && !a.ck && d < fail;
        ctx.fillStyle = ok ? (twice && a.mode === "append" ? C.bad : C.ok) : C.line; ctx.globalAlpha = ok ? 0.9 : 0.4; ctx.fillRect(x + 1, y + 1, cs - 3, cs - 3);
      }
      ctx.globalAlpha = 1;
      label(ctx, a.t === 0 ? "90 days to recompute" : phase === 1 ? "running: " + Math.round(u * 10) / 10 + " h" : "failed at day 40 · rerun " + (a.ck ? "from day 41" : "from day 1") + " · " + Math.round(u * 10) / 10 + " h", pad, 18, { base: "bottom" });
      var gy = h - 30, gw = w - 2 * pad, ld = a.running ? m.dbLoad + 0.3 : 0.3;
      label(ctx, "production database load (live site)", pad, gy - 4, { base: "bottom" });
      ctx.fillStyle = C.line; ctx.fillRect(pad, gy, gw, 12); ctx.fillStyle = ld > 1 ? C.bad : ld > 0.7 ? C.signal : C.ok; ctx.fillRect(pad, gy, gw * Math.min(1, ld / 1.8), 12);
      ctx.strokeStyle = C.ink; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(pad + gw / 1.8, gy - 2); ctx.lineTo(pad + gw / 1.8, gy + 14); ctx.stroke(); ctx.setLineDash([]);
    }
    $("#bf-run").addEventListener("click", function () { a.t = 0; a.running = true; var t = P(); ev.add(a.clock, "Backfill started: " + a.par + " days at a time" + (a.thr ? ", throttled" : ", unthrottled") + (t.prodHurt ? ". The live database is overloaded." : ".")); });
    K.range("bf-par", String, function (v) { a.par = v; show(); }); K.seg("bf-mode", function (v) { a.mode = v; show(); });
    [["bf-thr", "thr"], ["bf-fail", "fail"], ["bf-ck", "ck"]].forEach(function (p) { $("#" + p[0]).addEventListener("change", function (x) { a[p[1]] = x.target.checked; show(); }); });
    show();
    return function (dt) { draw(dt); };
  };

  // ---- Stream windows: event time, watermarks and late clicks ----
  function windowing(o) {
    var r = Math.random, t = { win: o.win, lateness: o.lateness, rate: 8, lateShare: o.lateShare, maxLate: 20, now: 0, acc: 0, inflight: [], open: new Map(), emitted: [], truth: new Map(), done: new Set(), maxSeen: 0, dropped: 0 };
    var start = function (x) { return Math.floor(x / t.win) * t.win; };
    t.watermark = function () { return t.maxSeen - t.lateness; };               // "no click older than this is still coming"
    function arrive(c) {
      if (c.t > t.maxSeen) t.maxSeen = c.t; var w0 = start(c.t);
      if (t.done.has(w0)) { t.dropped++; c.dropped = true; return c; }          // its window was already published
      t.open.set(w0, (t.open.get(w0) || 0) + 1); return c;
    }
    t.tick = function (dt) {
      t.now += dt; t.acc += t.rate * dt; var out = [];
      while (t.acc >= 1) {
        t.acc -= 1; var late = r() < t.lateShare, c = { t: t.now, arr: t.now + (late ? 2 + r() * (t.maxLate - 2) : r() * 1.2), late: late }; t.inflight.push(c);
        var w0 = start(t.now); t.truth.set(w0, (t.truth.get(w0) || 0) + 1);
      }
      t.inflight = t.inflight.filter(function (c) { if (c.arr <= t.now) { out.push(arrive(c)); return false; } return true; });
      var wm = t.watermark();
      Array.from(t.open.keys()).sort(function (a, b) { return a - b; }).forEach(function (w0) { if (w0 + t.win <= wm) { t.emitted.push({ start: w0, count: t.open.get(w0), at: t.now, wait: t.now - (w0 + t.win) }); t.open.delete(w0); t.done.add(w0); } });
      return out;
    };
    t.accuracy = function () { var a = 0, b = 0; t.emitted.forEach(function (e) { a += e.count; b += t.truth.get(e.start) || 0; }); return b ? a / b : 1; };
    t.avgWait = function () { return t.emitted.length ? t.emitted.reduce(function (s, e) { return s + e.wait; }, 0) / t.emitted.length : 0; };
    t.start = start; return t;
  }
  S.sims.stream = function () {
    var canvas = K.canvas($("#anCanvas")), o = { win: 10, lateness: 2, share: 0.1, accum: 0, drops: [], seen: [] };
    function reset() { o.P = windowing({ win: o.win, lateness: o.lateness, lateShare: o.share }); o.drops = []; o.accum = 0; show(); }
    function tick(dt) {
      var p = o.P; p.tick(dt).forEach(function (c) { if (c.dropped) o.drops.push(c); });
      var cut = p.now - 120; o.drops = o.drops.filter(function (c) { return c.t > cut; }); show();
    }
    function show() {
      var p = o.P, acc = p.accuracy(), n = p.emitted.length;
      K.stat("an-wait", n ? p.avgWait().toFixed(1) + " s" : "–", p.avgWait() > 8 ? "warn" : "good"); K.stat("an-acc", n ? Math.round(acc * 100) + "%" : "–", acc < 0.97 ? "bad" : "good");
      K.stat("an-drop", String(p.dropped), p.dropped ? "bad" : "good"); K.stat("an-wins", String(n), "");
    }
    function fmt(t) { var s = Math.floor(t); return Math.floor(s / 60) + ":" + ("0" + s % 60).slice(-2); }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var p = o.P, small = w < 520, pad = 14, right = w - 14, span = Math.max(30, 3 * p.win + p.lateness + 4), hi = p.now + 1, lo = hi - span, X = function (t) { return pad + (right - pad) * (t - lo) / span; };
      var top = 26, ground = h * 0.36 + 10, floor = h * 0.62;
      label(ctx, small ? "in the network" : "in the network (higher = arrives later)", pad, 6, { base: "top" }); label(ctx, "event time →", right, 6, { align: "right", base: "top" });
      var pub = new Map(p.emitted.map(function (e) { return [e.start, e]; }));
      ctx.save(); ctx.beginPath(); ctx.rect(pad, 0, right - pad, h); ctx.clip();
      for (var s = Math.max(0, p.start(lo)); s < hi; s += p.win) {
        var x0 = X(s), x1 = X(s + p.win), e = pub.get(s), n = p.open.get(s) || 0, real = p.truth.get(s) || 0;
        K.rrect(ctx, x0 + 2, ground, x1 - x0 - 4, floor - ground, 6); ctx.fillStyle = e ? C.ok : C.surface; ctx.globalAlpha = e ? 0.16 : 1; ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = e ? C.ok : C.line; ctx.stroke();
        if (x1 - x0 > 34) label(ctx, fmt(s), x0 + 6, ground + 4, { size: 9, base: "top" });
        var cx = (x0 + x1) / 2, cy = (ground + floor) / 2 + 4;
        if (e) { label(ctx, String(e.count), cx, cy - 6, { size: 13, w: 700, col: e.count < real ? C.bad : C.ok, align: "center" }); if (x1 - x0 > 50) label(ctx, e.count < real ? "of " + real : "published", cx, cy + 9, { size: 9, align: "center" }); }
        else if (s <= p.now) { label(ctx, String(n), cx, cy - 6, { size: 13, w: 700, col: C.ink, align: "center" }); if (x1 - x0 > 50) label(ctx, "counting", cx, cy + 9, { size: 9, align: "center" }); }
      }
      p.inflight.forEach(function (c) { var y = ground - 10 - (ground - 10 - top) * Math.min(1, (c.arr - p.now) / p.maxLate); ctx.beginPath(); ctx.arc(X(c.t), y, c.late ? 3.2 : 2.4, 0, 6.3); ctx.fillStyle = c.late ? C.signal : C.ink; ctx.fill(); });
      ctx.strokeStyle = C.bad; ctx.lineWidth = 1.6;
      o.drops.forEach(function (c) { var x = X(c.t), y = floor + 10; ctx.globalAlpha = Math.max(0.25, 1 - (p.now - c.arr) / 15); ctx.beginPath(); ctx.moveTo(x - 3, y - 3); ctx.lineTo(x + 3, y + 3); ctx.moveTo(x + 3, y - 3); ctx.lineTo(x - 3, y + 3); ctx.stroke(); });
      ctx.globalAlpha = 1; ctx.lineWidth = 1;
      function vline(t, col, txt, dash) { var x = X(t); ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.setLineDash(dash ? [5, 4] : []); ctx.beginPath(); ctx.moveTo(x, top - 4); ctx.lineTo(x, floor + 16); ctx.stroke(); ctx.setLineDash([]); ctx.lineWidth = 1; label(ctx, txt, x - 3, floor + 18, { w: 600, col: col, align: "right", base: "top" }); }
      vline(p.now, C.muted, "now", false); if (p.watermark() > lo) vline(p.watermark(), C.signal, "watermark", true);
      ctx.restore();
      if (o.drops.length) label(ctx, "× dropped: arrived after its window was published", pad, floor + 32, { col: C.bad, base: "top" });
      var y0 = floor + 50, rh = small ? 14 : 15, fit = Math.max(1, Math.floor((h - y0 - 4) / rh));
      p.emitted.slice(-fit).reverse().forEach(function (e, i) {
        var y = y0 + i * rh, real = p.truth.get(e.start) || 0; K.rrect(ctx, pad, y, right - pad, rh - 3, 4); ctx.fillStyle = C.surface; ctx.fill();
        label(ctx, fmt(e.start) + "–" + fmt(e.start + p.win) + "  clicks " + e.count + (small ? "" : "  (really " + real + ")"), pad + 6, y + (rh - 3) / 2, { col: C.ink });
        label(ctx, (e.count < real ? "missed " + (real - e.count) + " · " : "") + "after " + e.wait.toFixed(1) + " s", right - 6, y + (rh - 3) / 2, { col: e.count < real ? C.bad : C.ok, align: "right" });
      });
    }
    K.range("an-late", function (v) { return v + " s"; }, function (v) { o.lateness = v; if (o.P) o.P.lateness = v; });
    K.range("an-share", function (v) { return v + "%"; }, function (v) { o.share = v / 100; if (o.P) o.P.lateShare = v / 100; });
    K.range("an-win", function (v) { return v + " s"; }, function (v) { o.win = v; reset(); });
    reset();
    return function (dt) { K.step(o, tick, K.reduced ? dt * 0.6 : dt); draw(); };
  };
})(window.Syslab);
