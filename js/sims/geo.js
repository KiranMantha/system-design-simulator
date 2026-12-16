/* Location topics: ride dispatch (geo index) and road routing (Dijkstra / A*). */
(function (S) {
  var K = S.core, C = K.C, $ = K.qs;
  function label(ctx, txt, x, y, o) { o = o || {}; ctx.fillStyle = o.col || C.muted; ctx.font = (o.w || 500) + " " + (o.size || 10) + "px " + K.FONT; ctx.textAlign = o.align || "left"; ctx.textBaseline = o.base || "middle"; ctx.fillText(txt, x, y, o.max); }
  var dot = function (ctx, x, y, r, col, a) { ctx.globalAlpha = a == null ? 1 : a; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = col; ctx.fill(); ctx.globalAlpha = 1; };

  // ---- Ride dispatch: scan every driver, or look only in nearby grid cells ----
  var MAP_KM = 10, SPEED_KMH = 25, minutes = function (d) { return d * MAP_KM / SPEED_KMH * 60; };
  function makeDispatch(o) {
    var t = { n: o.n, cells: o.cells, mode: o.mode, update: o.update, rate: o.rate, now: 0, acc: 0, drivers: [], reqs: 0, checked: 0, pick: 0, stale: 0, writes: 0, last: null, recent: [] };
    var spawn = function () { var a = Math.random() * Math.PI * 2; return { x: Math.random(), y: Math.random(), vx: Math.cos(a) * 0.012, vy: Math.sin(a) * 0.012, kx: 0, ky: 0, next: Math.random() * t.update, busy: 0 }; };
    t.setN = function (n) { while (t.drivers.length < n) { var d = spawn(); d.kx = d.x; d.ky = d.y; t.drivers.push(d); } t.drivers.length = n; t.n = n; }; t.setN(o.n);
    var cell = function (x, y) { return [Math.min(t.cells - 1, Math.floor(x * t.cells)), Math.min(t.cells - 1, Math.floor(y * t.cells))]; };
    t.search = function (rx, ry) {
      var free = t.drivers.filter(function (d) { return !d.busy; }); if (t.mode === "scan") return { cand: free, checked: free.length, ring: null };
      var rc = cell(rx, ry), idx = new Map(); free.forEach(function (d) { var k = cell(d.kx, d.ky).join(); if (!idx.has(k)) idx.set(k, []); idx.get(k).push(d); });       // the index only knows each driver's LAST reported cell
      var cand = [], found = -1, seen = [], ring = 0;
      for (; ring < t.cells; ring++) {                                                                           // widen square rings until a driver turns up, then one ring more
        for (var x = rc[0] - ring; x <= rc[0] + ring; x++) for (var y = rc[1] - ring; y <= rc[1] + ring; y++) { if (Math.max(Math.abs(x - rc[0]), Math.abs(y - rc[1])) !== ring || x < 0 || y < 0 || x >= t.cells || y >= t.cells) continue; seen.push([x, y]); cand = cand.concat(idx.get(x + "," + y) || []); }
        if (cand.length && found < 0) found = ring; if (found >= 0 && ring > found) break;
      }
      return { cand: cand, checked: cand.length, cellsSeen: seen, ring: ring };
    };
    t.request = function () {
      var rx = Math.random(), ry = Math.random(), r = t.search(rx, ry); t.reqs++; t.checked += r.checked;
      if (!r.cand.length) { t.last = Object.assign({ rx: rx, ry: ry, none: true }, r); return t.last; }
      var dKnown = function (d) { return Math.hypot(d.kx - rx, d.ky - ry); }, dReal = function (d) { return Math.hypot(d.x - rx, d.y - ry); };
      var best = r.cand.reduce(function (a, d) { return dKnown(d) < dKnown(a) ? d : a; }), real = dReal(best), nearest = Math.min.apply(null, t.drivers.filter(function (d) { return !d.busy; }).map(dReal)), stale = real > nearest * 1.3 + 0.02;
      if (stale) t.stale++; t.pick += minutes(real); best.busy = 4 + real * 20; best.tx = rx; best.ty = ry;
      t.last = Object.assign({ rx: rx, ry: ry, driver: best, real: real, stale: stale }, r); t.recent.unshift({ min: minutes(real), checked: r.checked, stale: stale }); if (t.recent.length > 10) t.recent.pop(); return t.last;
    };
    t.tick = function (dt) {
      t.now += dt;
      t.drivers.forEach(function (d) {
        if (d.busy) { d.busy = Math.max(0, d.busy - dt); var k = Math.min(1, dt * 1.5); d.x += (d.tx - d.x) * k; d.y += (d.ty - d.y) * k; }
        else { d.x += d.vx * dt; d.y += d.vy * dt; if (d.x < 0 || d.x > 1) { d.vx *= -1; d.x = Math.max(0, Math.min(1, d.x)); } if (d.y < 0 || d.y > 1) { d.vy *= -1; d.y = Math.max(0, Math.min(1, d.y)); } if (Math.random() < dt * 0.15) { var a = Math.random() * Math.PI * 2; d.vx = Math.cos(a) * 0.012; d.vy = Math.sin(a) * 0.012; } }
        d.next -= dt; if (d.next <= 0) { d.next += t.update; d.kx = d.x; d.ky = d.y; t.writes++; }              // location writes: n drivers every `update` seconds
      });
      t.acc += t.rate * dt; var last = null; while (t.acc >= 1) { t.acc -= 1; last = t.request(); } return last;
    };
    t.stats = function () { return { checked: t.reqs ? t.checked / t.reqs : 0, pickup: t.reqs ? t.pick / t.reqs : 0, stale: t.reqs ? t.stale / t.reqs : 0, writesPerSec: t.n / t.update }; };
    t.resetStats = function () { t.reqs = t.checked = t.pick = t.stale = 0; };
    return t;
  }
  S.sims.uber = function () {
    var canvas = K.canvas($("#ubCanvas")), y = { accum: 0, D: makeDispatch({ n: 120, cells: 8, mode: "cells", update: 4, rate: 1 }), flash: 0 };
    function tick(dt) { if (y.D.tick(dt)) y.flash = 0; y.flash += dt; show(); }
    function show() {
      var e = y.D.stats(); if (!y.D.reqs) return; K.stat("ub-chk", e.checked.toFixed(0), e.checked > 100 ? "bad" : e.checked > 40 ? "warn" : "good"); K.stat("ub-eta", e.pickup.toFixed(1) + " min", e.pickup > 2 ? "warn" : "good");
      K.stat("ub-stale", Math.round(e.stale * 100) + "%", e.stale > 0.15 ? "bad" : e.stale > 0.05 ? "warn" : "good"); K.stat("ub-w", e.writesPerSec.toFixed(0), e.writesPerSec > 100 ? "warn" : "");
    }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var i = y.D, small = w < 520, d = Math.min(small ? w - 28 : w * 0.58, h - 28), ox = small ? (w - d) / 2 : 14, oy = (h - d) / 2, P = function (a, b) { return { x: ox + a * d, y: oy + b * d }; }, a = i.last, cs = d / i.cells;
      K.rrect(ctx, ox, oy, d, d, 6); ctx.fillStyle = C.surface; ctx.fill(); ctx.strokeStyle = C.line; ctx.stroke();
      if (i.mode === "cells") {
        if (a && a.cellsSeen) { ctx.fillStyle = C.wire; ctx.globalAlpha = 0.12; a.cellsSeen.forEach(function (c) { ctx.fillRect(ox + c[0] * cs, oy + c[1] * cs, cs, cs); }); ctx.globalAlpha = 1; }         // cells the search had to open
        ctx.strokeStyle = C.line; ctx.globalAlpha = 0.7; ctx.beginPath(); for (var k = 1; k < i.cells; k++) { ctx.moveTo(ox + k * cs + 0.5, oy); ctx.lineTo(ox + k * cs + 0.5, oy + d); ctx.moveTo(ox, oy + k * cs + 0.5); ctx.lineTo(ox + d, oy + k * cs + 0.5); } ctx.stroke(); ctx.globalAlpha = 1;
      } else if (a && !a.none) { ctx.fillStyle = C.wire; ctx.globalAlpha = 0.06; ctx.fillRect(ox, oy, d, d); ctx.globalAlpha = 1; }
      var cand = new Set(a && a.cand || []);
      i.drivers.forEach(function (dr) {
        var p = P(dr.x, dr.y), kp = P(dr.kx, dr.ky);
        if (!dr.busy && Math.hypot(p.x - kp.x, p.y - kp.y) > 3) { ctx.strokeStyle = C.muted; ctx.globalAlpha = 0.35; ctx.beginPath(); ctx.moveTo(kp.x, kp.y); ctx.lineTo(p.x, p.y); ctx.stroke(); ctx.globalAlpha = 1; dot(ctx, kp.x, kp.y, 2, C.muted, 0.4); }          // where the index thinks the driver is
        dot(ctx, p.x, p.y, dr.busy ? 2.2 : 2.8, dr.busy ? C.muted : cand.has(dr) ? C.wire : C.ink, dr.busy ? 0.5 : 0.95);
      });
      if (a) {
        var rp = P(a.rx, a.ry);
        if (a.driver) { var dp = P(a.driver.x, a.driver.y); ctx.strokeStyle = a.stale ? C.bad : C.ok; ctx.lineWidth = 2; ctx.setLineDash([4, 3]); ctx.beginPath(); ctx.moveTo(rp.x, rp.y); ctx.lineTo(dp.x, dp.y); ctx.stroke(); ctx.setLineDash([]); ctx.lineWidth = 1; dot(ctx, dp.x, dp.y, 4.5, a.stale ? C.bad : C.ok); }
        dot(ctx, rp.x, rp.y, 5, C.signal); if (y.flash < 0.6) K.ring(ctx, rp, y.flash / 0.6, C.signal, 6);
      }
      var lx = small ? null : ox + d + 16; if (lx == null || w - lx < 120) return;
      label(ctx, "latest requests", lx, oy, { base: "top" }); var rh = 17;
      i.recent.slice(0, Math.floor((d - 20) / rh)).forEach(function (c, k) { var ry = oy + 16 + k * rh; K.rrect(ctx, lx, ry, w - 14 - lx, rh - 3, 4); ctx.fillStyle = C.surface; ctx.fill(); label(ctx, c.checked + " checked", lx + 6, ry + (rh - 3) / 2, { col: C.ink }); label(ctx, c.min.toFixed(1) + " min" + (c.stale ? " · stale" : ""), w - 20, ry + (rh - 3) / 2, { col: c.stale ? C.bad : C.ok, align: "right" }); });
      [[C.signal, "rider"], [C.wire, "driver checked"], [C.ok, "matched"], [C.bad, "matched, but moved away"]].forEach(function (l, k) { var yy = oy + d - 4 - (3 - k) * 14; dot(ctx, lx + 4, yy - 5, 3.5, l[0]); label(ctx, l[1], lx + 12, yy, { size: 9, base: "bottom" }); });
    }
    var reset = function () { y.D.resetStats(); };
    K.seg("ub-mode", function (v) { y.D.mode = v; reset(); }); K.range("ub-cells", String, function (v) { y.D.cells = v; reset(); }); K.range("ub-n", String, function (v) { y.D.setN(v); reset(); });
    K.range("ub-up", function (v) { return v + " s"; }, function (v) { y.D.update = v; y.D.drivers.forEach(function (s) { s.next = Math.min(s.next, v); }); reset(); });
    return function (dt) { K.step(y, tick, K.reduced ? dt * 0.6 : dt); draw(); };
  };

  // ---- Maps routing: Dijkstra vs A* on a street grid with highways and a traffic jam ----
  var STREET = 1, HIGHWAY = 0.35, JAM = 5;
  function makeCity(o) {
    var g = { W: o.W, H: o.H, hw: o.hw, jam: o.jam, jamOn: true };
    g.id = function (x, y) { return y * g.W + x; }; g.xy = function (i) { return [i % g.W, Math.floor(i / g.W)]; };
    g.inJam = function (x, y) { return g.jamOn && x >= g.jam.x && x < g.jam.x + g.jam.w && y >= g.jam.y && y < g.jam.y + g.jam.h; };
    g.cost = function (x1, y1, x2, y2, live) { var fast = y2 === y1 && y1 % g.hw === 0 || x1 === x2 && x1 % g.hw === 0; return (fast ? HIGHWAY : STREET) * (live && (g.inJam(x1, y1) || g.inJam(x2, y2)) ? JAM : 1); };       // highways every `hw` blocks are 3× faster; jams are 5× slower
    g.neighbours = function (i) { var p = g.xy(i), x = p[0], y = p[1], out = []; if (x > 0) out.push([x - 1, y]); if (x < g.W - 1) out.push([x + 1, y]); if (y > 0) out.push([x, y - 1]); if (y < g.H - 1) out.push([x, y + 1]); return out; };
    return g;
  }
  function route(g, from, to, o) {
    var n = g.W * g.H, dist = new Float64Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1), done = new Uint8Array(n), order = [], tp = g.xy(to), heap = [];
    var h = function (i) { if (!o.astar) return 0; var p = g.xy(i); return (Math.abs(p[0] - tp[0]) + Math.abs(p[1] - tp[1])) * HIGHWAY; };                 // straight-line guess at the fastest possible speed never overestimates
    function push(k, v) { heap.push([k, v]); var i = heap.length - 1; while (i > 0) { var p = i - 1 >> 1; if (heap[p][0] <= heap[i][0]) break; var t = heap[p]; heap[p] = heap[i]; heap[i] = t; i = p; } }
    function pop() { var top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; var i = 0; for (;;) { var l = 2 * i + 1, r = l + 1, m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; var t = heap[m]; heap[m] = heap[i]; heap[i] = t; i = m; } } return top; }
    dist[from] = 0; push(h(from), from);
    while (heap.length) {
      var u = pop()[1]; if (done[u]) continue; done[u] = 1; order.push(u); if (u === to) break; var up = g.xy(u);
      g.neighbours(u).forEach(function (nb) { var v = g.id(nb[0], nb[1]); if (done[v]) return; var nd = dist[u] + g.cost(up[0], up[1], nb[0], nb[1], o.live); if (nd < dist[v]) { dist[v] = nd; prev[v] = u; push(nd + h(v), v); } });
    }
    var path = []; for (var c = to; c !== -1; c = prev[c]) path.unshift(c); return { path: path, order: order, planned: dist[to] };
  }
  function realCost(g, path) { var s = 0; for (var i = 1; i < path.length; i++) { var a = g.xy(path[i - 1]), b = g.xy(path[i]); s += g.cost(a[0], a[1], b[0], b[1], true); } return s; }
  S.sims.maps = function () {
    var canvas = K.canvas($("#gmCanvas")), e = makeCity({ W: 32, H: 18, hw: 6, jam: { x: 12, y: 5, w: 9, h: 7 } }), a = { accum: 0, astar: false, live: true, t: 0, trip: null, seed: 7, ends: null };
    var rnd = function () { a.seed = a.seed * 16807 % 2147483647; return a.seed / 2147483647; };
    function newTrip() { var s, t; do { s = Math.floor(rnd() * e.W * e.H); t = Math.floor(rnd() * e.W * e.H); var p = e.xy(s), q = e.xy(t); if (Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) > 20) break; } while (true); a.ends = [s, t]; plan(); }
    function plan() { var r = route(e, a.ends[0], a.ends[1], { astar: a.astar, live: a.live }); a.trip = Object.assign({}, r, { real: realCost(e, r.path) }); a.t = 0; show(); }
    function tick(dt) { a.t += dt; if (a.t > a.trip.order.length / 220 + 1 + 2.4) newTrip(); }
    function show() {
      var t = a.trip; if (!t) return; K.stat("gm-n", String(t.order.length), t.order.length > 300 ? "warn" : "good"); K.stat("gm-eta", t.planned.toFixed(0) + " min"); K.stat("gm-real", t.real.toFixed(0) + " min");
      var late = (t.real - t.planned) / t.real; K.stat("gm-err", late < 0.02 ? "on time" : "+" + (t.real - t.planned).toFixed(0) + " min late", late < 0.02 ? "good" : "bad");
    }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var d = a.trip, small = w < 520, pad = 14, cs = Math.min((w - 2 * pad) / (e.W - 1), (h - 2 * pad - 14) / (e.H - 1)), ox = (w - cs * (e.W - 1)) / 2, oy = pad + 14, P = function (i) { var p = e.xy(i); return { x: ox + p[0] * cs, y: oy + p[1] * cs }; };
      if (e.jamOn) { var j = e.jam; ctx.fillStyle = C.bad; ctx.globalAlpha = 0.16; ctx.fillRect(ox + (j.x - 0.5) * cs, oy + (j.y - 0.5) * cs, j.w * cs, j.h * cs); ctx.globalAlpha = 1; }
      ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.beginPath(); for (var y = 0; y < e.H; y++) if (y % e.hw) { ctx.moveTo(ox, oy + y * cs); ctx.lineTo(ox + (e.W - 1) * cs, oy + y * cs); } for (var x = 0; x < e.W; x++) if (x % e.hw) { ctx.moveTo(ox + x * cs, oy); ctx.lineTo(ox + x * cs, oy + (e.H - 1) * cs); } ctx.stroke();
      ctx.strokeStyle = C.muted; ctx.lineWidth = small ? 2 : 3; ctx.beginPath(); for (var y2 = 0; y2 < e.H; y2 += e.hw) { ctx.moveTo(ox, oy + y2 * cs); ctx.lineTo(ox + (e.W - 1) * cs, oy + y2 * cs); } for (var x2 = 0; x2 < e.W; x2 += e.hw) { ctx.moveTo(ox + x2 * cs, oy); ctx.lineTo(ox + x2 * cs, oy + (e.H - 1) * cs); } ctx.stroke();
      if (!d) return; var shown = Math.min(d.order.length, Math.floor(a.t * 220)), sq = Math.max(2, cs * 0.42);
      ctx.fillStyle = C.wire; for (var s = 0; s < shown; s++) { var p = P(d.order[s]); ctx.globalAlpha = 0.18 + 0.4 * (s / Math.max(1, d.order.length)); ctx.fillRect(p.x - sq / 2, p.y - sq / 2, sq, sq); } ctx.globalAlpha = 1;       // the search frontier, brightening as it goes
      if (shown >= d.order.length) {
        var f = Math.min(1, (a.t - d.order.length / 220) / 0.6), cnt = Math.max(2, Math.ceil(d.path.length * f));
        ctx.strokeStyle = C.ok; ctx.lineWidth = small ? 3 : 4; ctx.lineJoin = "round"; ctx.beginPath(); d.path.slice(0, cnt).forEach(function (n, i) { var p = P(n); if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); }); ctx.stroke();
        ctx.strokeStyle = C.bad; for (var i = 1; i < cnt; i++) { var A = d.path[i - 1], B = d.path[i], pa = e.xy(A), pb = e.xy(B); if (e.inJam(pa[0], pa[1]) || e.inJam(pb[0], pb[1])) { var p1 = P(A), p2 = P(B); ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke(); } }
      }
      ctx.lineWidth = 1; dot(ctx, P(a.ends[0]).x, P(a.ends[0]).y, 6, C.ink); dot(ctx, P(a.ends[1]).x, P(a.ends[1]).y, 6, C.signal);
      label(ctx, small ? (a.astar ? "A*" : "Dijkstra") + " · " + shown + " explored" : (a.astar ? "A*" : "Dijkstra") + ": " + shown + " of " + e.W * e.H + " intersections explored · white = start · orange = destination", ox, 2, { base: "top" });
    }
    K.seg("gm-alg", function (v) { a.astar = v === "astar"; if (a.ends) plan(); }); K.seg("gm-live", function (v) { a.live = v === "on"; if (a.ends) plan(); }); K.seg("gm-jam", function (v) { e.jamOn = v === "on"; if (a.ends) plan(); });
    newTrip();
    return function (dt) { K.step(a, tick, K.reduced ? dt * 0.6 : dt); draw(); };
  };
})(window.Syslab);
