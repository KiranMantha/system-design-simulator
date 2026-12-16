/* System-design case studies, part 3: shopping cart, ticket booking, service discovery. */
(function (S) {
  var K = S.core, C = K.C, $ = K.qs, num = K.num;
  function label(ctx, txt, x, y, o) { o = o || {}; ctx.fillStyle = o.col || C.muted; ctx.font = (o.w || 500) + " " + (o.size || 10) + "px " + K.FONT; ctx.textAlign = o.align || "left"; ctx.textBaseline = o.base || "middle"; ctx.fillText(txt, x, y, o.max); }
  var pct = function (x) { return Math.round(x * 100) + "%"; };

  // ---- Shopping cart: where the cart lives, and what checkout re-checks ----
  var STORE = { browser: { ms: 0, kb: 0 }, cache: { ms: 1, kb: 2 }, db: { ms: 8, kb: 0.5 } };
  function makeCart(o) {
    var e = { store: o.store, ttl: o.ttl, recheck: o.recheck, rate: o.rate, day: o.day, now: 0, acc: 0, carts: [], done: [], n: { ok: 0, lost: 0, bad: 0, updated: 0, left: 0 }, views: 0 };
    e.add = function () { var back = -Math.log(1 - Math.random()) * 2, c = { t: e.now, back: back, switch: Math.random() < 0.35, buys: Math.random() < 0.6, items: 1 + Math.floor(Math.random() * 4) }; e.carts.push(c); return c; };       // shoppers return after ~2 days on average; a third use another device
    e.age = function (c) { return (e.now - c.t) / e.day; };
    function finish(c) {
      var r;
      if (e.store === "browser" && c.switch) r = "lost"; else if (e.store === "cache" && c.back > e.ttl) r = "lost"; else if (!c.buys) r = "left";
      else { var priceMoved = Math.random() < Math.min(0.6, 0.1 * c.back), soldOut = Math.random() < Math.min(0.4, 0.05 * c.back); r = priceMoved || soldOut ? (e.recheck ? "updated" : "bad") : "ok"; }       // the longer a cart waits, the likelier it is stale
      e.n[r]++; e.views++; c.out = r; e.done.unshift(c); if (e.done.length > 14) e.done.pop();
    }
    e.tick = function (dt) { e.now += dt; e.acc += e.rate * dt; while (e.acc >= 1) { e.acc -= 1; e.add(); } e.carts = e.carts.filter(function (c) { if (e.age(c) >= c.back) { finish(c); return false; } return true; }); };
    e.held = function () { return e.store === "cache" ? e.carts.filter(function (c) { return e.age(c) <= e.ttl; }).length : e.store === "db" ? e.carts.length : 0; };
    e.lostShare = function () { var t = e.n.ok + e.n.lost + e.n.bad + e.n.updated + e.n.left; return t ? e.n.lost / t : 0; };
    e.badShare = function () { var t = e.n.ok + e.n.bad + e.n.updated; return t ? e.n.bad / t : 0; };
    e.reset = function () { e.n = { ok: 0, lost: 0, bad: 0, updated: 0, left: 0 }; e.views = 0; e.done = []; };
    return e;
  }
  S.sims.cart = function () {
    var canvas = K.canvas($("#ctCanvas")), c = { accum: 0, C: makeCart({ store: "cache", ttl: 3, recheck: true, rate: 4, day: 2 }) }, OUT = { ok: ["bought", "ok"], updated: ["shown new price/stock", "wire"], bad: ["wrong price or sold out", "bad"], lost: ["cart was gone", "bad"], left: ["did not buy", "muted"] };
    function show() {
      var t = c.C; if (!(t.n.ok + t.n.lost + t.n.bad + t.n.updated + t.n.left)) return;
      K.stat("ct-lost", pct(t.lostShare()), t.lostShare() > 0.1 ? "bad" : t.lostShare() > 0 ? "warn" : "good"); K.stat("ct-bad", pct(t.badShare()), t.badShare() > 0 ? "bad" : "good");
      K.stat("ct-ms", STORE[t.store].ms + " ms", t.store === "db" ? "warn" : "good"); K.stat("ct-held", t.store === "browser" ? "0 (in browsers)" : String(t.held()));
    }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var a = c.C, small = w < 520, pad = 14, pw = small ? w - 14 : w * 0.62, top = 26, ph = small ? h * 0.55 : h - 26, DAYS = 7, X = function (d) { return pad + (pw - pad) * Math.min(d, DAYS) / DAYS; };
      K.rrect(ctx, pad, top, pw - pad, ph - top, 8); ctx.fillStyle = C.surface; ctx.fill(); ctx.strokeStyle = C.line; ctx.stroke();
      for (var d = 0; d <= DAYS; d++) label(ctx, d === 0 ? "today" : d + "d", Math.min(pw - 8, Math.max(pad + 12, X(d))), ph + 3, { size: 9, align: "center", base: "top" });
      label(ctx, small ? "waiting carts by age" : "waiting carts by age · hollow = returns on another device", pad, top - 4, { size: 9, base: "bottom" });
      if (a.store === "cache") { ctx.fillStyle = C.bad; ctx.globalAlpha = 0.1; ctx.fillRect(X(a.ttl), top, pw - X(a.ttl), ph - top); ctx.globalAlpha = 1; ctx.strokeStyle = C.bad; ctx.lineWidth = 2; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(X(a.ttl), top); ctx.lineTo(X(a.ttl), ph); ctx.stroke(); ctx.setLineDash([]); ctx.lineWidth = 1; label(ctx, "TTL: deleted", X(a.ttl) + 4, top + 4, { w: 600, size: 9, col: C.bad, base: "top" }); }
      a.carts.forEach(function (cc) {
        var age = a.age(cc); cc.lane = cc.lane == null ? Math.random() : cc.lane; var x = X(age), y = top + 10 + (ph - top - 20) * cc.lane, gone = a.store === "cache" && age > a.ttl;
        if (cc.switch) { ctx.strokeStyle = gone ? C.bad : C.ink; ctx.lineWidth = 1.3; ctx.globalAlpha = gone ? 0.5 : 0.9; ctx.beginPath(); ctx.arc(x, y, 3.2, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; ctx.lineWidth = 1; }
        else { ctx.globalAlpha = gone ? 0.5 : 0.9; ctx.beginPath(); ctx.arc(x, y, 3.2, 0, 7); ctx.fillStyle = gone ? C.bad : C.ink; ctx.fill(); ctx.globalAlpha = 1; }
      });
      var lx = small ? 14 : pw + 16, ly = small ? ph + 34 : top, lw = w - 14 - lx, rh = small ? 14 : 16, total = Math.max(1, Object.keys(a.n).reduce(function (s, k) { return s + a.n[k]; }, 0));
      label(ctx, "shoppers coming back", lx, ly - (small ? 12 : 16), { base: "top" });
      Object.keys(OUT).forEach(function (k, i) { var y = ly + i * rh; ctx.fillStyle = C[OUT[k][1]]; ctx.globalAlpha = 0.75; ctx.fillRect(lx, y + 2, lw * 0.45 * a.n[k] / total, rh - 5); ctx.globalAlpha = 1; label(ctx, a.n[k] + " " + OUT[k][0], lx + lw * 0.47, y + rh / 2, { size: 9, col: C.ink }); });
      if (!small) {
        var y0 = ly + 5 * rh + 14, rows = Math.max(0, Math.floor((ph - y0) / rh)); label(ctx, "latest", lx, y0 - 14, { base: "top" });
        a.done.slice(0, rows).forEach(function (d, i) { var y = y0 + i * rh; K.rrect(ctx, lx, y, lw, rh - 3, 4); ctx.fillStyle = C.surface; ctx.fill(); label(ctx, d.back.toFixed(1) + "d later" + (d.switch ? ", new device" : ""), lx + 5, y + (rh - 3) / 2, { size: 9, col: C.ink }); label(ctx, OUT[d.out][0], lx + lw - 5, y + (rh - 3) / 2, { size: 9, col: C[OUT[d.out][1]], align: "right" }); });
      }
    }
    K.seg("ct-store", function (v) { c.C.store = v; c.C.reset(); show(); });
    K.range("ct-ttl", function (v) { return v + (v > 1 ? " days" : " day"); }, function (v) { c.C.ttl = v; c.C.reset(); });
    K.seg("ct-check", function (v) { c.C.recheck = v === "on"; c.C.reset(); });
    return function (dt) { K.step(c, function (d) { c.C.tick(d); show(); }, K.reduced ? dt * 0.6 : dt); draw(); };
  };

  // ---- Ticket booking: double selling, availability check, seat holds ----
  function makeShow(o) {
    var e = { rows: o.rows, cols: o.cols, mode: o.mode, ttl: o.ttl, rate: o.rate, now: 0, acc: 0, seats: [], paying: [], n: { sold: 0, double: 0, refund: 0, gaveUp: 0, expired: 0 }, log: [], shows: 1, soldOutAt: null };
    var free = function (s) { return !s.booked && (e.mode !== "hold" || !s.hold || s.hold.until < e.now); };
    var appeal = function (s) { var r = (s.r - o.rows * 0.35) / o.rows, c = (s.c - (o.cols - 1) / 2) / o.cols; return Math.exp(-(r * r + c * c) * 10); };           // everyone wants the middle seats
    var note = function (text, kind) { e.log.unshift({ t: e.now, text: text, kind: kind }); if (e.log.length > 10) e.log.pop(); };
    e.reset = function () { e.seats = Array.from({ length: o.rows * o.cols }, function (_, i) { return { i: i, r: Math.floor(i / o.cols), c: i % o.cols, booked: 0, hold: null }; }); e.paying = []; e.soldOutAt = null; }; e.reset();
    e.arrive = function () {
      var open = e.seats.filter(free); if (!open.length) return null; var tot = open.reduce(function (a, s) { return a + appeal(s); }, 0), r = Math.random() * tot, pick = open[0];
      for (var i = 0; i < open.length; i++) { r -= appeal(open[i]); if (r <= 0) { pick = open[i]; break; } }
      var p = { seat: pick, t: e.now, end: e.now + 2 + Math.random() * 8, quit: Math.random() < 0.25, id: Math.floor(Math.random() * 1e9) };           // each buyer takes 2-10 s to pay; a quarter give up
      if (e.mode === "hold") pick.hold = { until: e.now + e.ttl, by: p.id }; e.paying.push(p); return p;
    };
    function settle(p) {
      var s = p.seat, name = "row " + String.fromCharCode(65 + s.r) + " seat " + (s.c + 1);
      if (p.quit) { e.n.gaveUp++; note(name + ": buyer closed the tab" + (e.mode === "hold" && s.hold && s.hold.by === p.id ? ", seat stays held until the timer ends" : ""), "muted"); return; }
      if (e.mode === "none") { if (s.booked) { s.booked++; e.n.double++; note(name + ": sold twice!", "bad"); } else { s.booked = 1; e.n.sold++; note(name + ": sold", "ok"); } return; }       // no check: the last writer wins and both are charged
      if (e.mode === "hold" && !(s.hold && s.hold.by === p.id && s.hold.until >= e.now)) { e.n.expired++; if (s.booked || s.hold && s.hold.by !== p.id && s.hold.until >= e.now) { e.n.refund++; note(name + ": hold ran out, seat taken, refund", "bad"); return; } }
      if (s.booked) { e.n.refund++; note(name + ": paid but seat taken, refund", "bad"); return; }
      s.booked = 1; s.hold = null; e.n.sold++; note(name + ": sold", "ok");
    }
    e.tick = function (dt) {
      e.now += dt; if (e.soldOutAt != null) { if (e.now - e.soldOutAt > 3) { e.reset(); e.shows++; } return; }
      for (e.acc += e.rate * dt; e.acc >= 1; e.acc -= 1) e.arrive();
      e.paying = e.paying.filter(function (p) { if (e.now >= p.end) { settle(p); return false; } return true; });
      e.seats.forEach(function (s) { if (s.hold && s.hold.until < e.now && !e.paying.some(function (p) { return p.id === s.hold.by; })) s.hold = null; });
      if (e.seats.every(function (s) { return s.booked; })) { e.soldOutAt = e.now; note("sold out, next show in 3 s", "ok"); }
    };
    e.held = function () { return e.seats.filter(function (s) { return !s.booked && s.hold && s.hold.until >= e.now; }).length; };
    return e;
  }
  S.sims.tix = function () {
    var canvas = K.canvas($("#tkCanvas")), n = { accum: 0, mode: "hold", ttl: 10, rate: 1.5 };
    function reset() { n.V = makeShow({ rows: 8, cols: 14, mode: n.mode, ttl: n.ttl, rate: n.rate }); show(); }
    function show() { var e = n.V; if (!e) return; K.stat("tk-sold", String(e.n.sold), "good"); K.stat("tk-double", String(e.n.double), e.n.double ? "bad" : "good"); K.stat("tk-refund", String(e.n.refund), e.n.refund ? "bad" : "good"); K.stat("tk-held", e.mode === "hold" ? String(e.held()) : "–", e.held() > 10 ? "warn" : ""); }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var o = n.V, small = w < 520, gw = small ? w - 28 : w * 0.56, gap = small ? 3 : 4, cs = Math.min((gw - (o.cols - 1) * gap) / o.cols, (h - (small ? 96 : 56) - (o.rows - 1) * gap) / o.rows), bw = o.cols * cs + (o.cols - 1) * gap, x0 = small ? (w - bw) / 2 : 14, y0 = 36;
      ctx.fillStyle = C.muted; ctx.globalAlpha = 0.5; K.rrect(ctx, x0 + bw * 0.15, 14, bw * 0.7, 6, 3); ctx.fill(); ctx.globalAlpha = 1; label(ctx, "STAGE", x0 + bw / 2, 22, { size: 9, align: "center", base: "top" });
      var cnt = new Map(); o.paying.forEach(function (p) { cnt.set(p.seat.i, (cnt.get(p.seat.i) || 0) + 1); });
      o.seats.forEach(function (s) {
        var x = x0 + s.c * (cs + gap), y = y0 + s.r * (cs + gap), held = o.mode === "hold" && !s.booked && s.hold && s.hold.until >= o.now, pay = cnt.get(s.i) || 0;
        K.rrect(ctx, x, y, cs, cs, Math.min(4, cs / 4)); ctx.fillStyle = s.booked > 1 ? C.bad : s.booked ? C.ok : held ? C.signal : C.surface; ctx.globalAlpha = s.booked || held ? 0.85 : 1; ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = C.line; ctx.stroke();
        if (held) { var f = Math.max(0, (s.hold.until - o.now) / o.ttl); ctx.fillStyle = C.surface; ctx.globalAlpha = 0.6; ctx.fillRect(x + 1, y + cs - 3, (cs - 2) * (1 - f), 2); ctx.globalAlpha = 1; }          // the timer drains as the hold runs out
        if (pay && !s.booked && o.mode !== "hold" || pay > 1) { ctx.strokeStyle = pay > 1 ? C.bad : C.wire; ctx.lineWidth = 2; K.rrect(ctx, x + 1, y + 1, cs - 2, cs - 2, 3); ctx.stroke(); ctx.lineWidth = 1; if (pay > 1 && cs > 12) label(ctx, String(pay), x + cs / 2, y + cs / 2 + 1, { w: 700, size: Math.min(11, cs * 0.55), col: C.bad, align: "center" }); }
      });
      var ly = y0 + o.rows * (cs + gap) + 8, lx = x0;
      [[C.surface, "free"], [C.signal, "held"], [C.wire, "someone paying"], [C.ok, "sold"], [C.bad, "sold twice"]].forEach(function (l) { if (l[1] === "held" && o.mode !== "hold") return; ctx.fillStyle = l[0]; ctx.fillRect(lx, ly, 8, 8); ctx.strokeStyle = C.line; ctx.strokeRect(lx + 0.5, ly + 0.5, 7, 7); label(ctx, l[1], lx + 11, ly + 4, { size: 9 }); ctx.font = "500 9px " + K.FONT; lx += ctx.measureText(l[1]).width + 22; });
      if (o.soldOutAt != null) label(ctx, "SOLD OUT", x0 + bw / 2, y0 + o.rows * (cs + gap) / 2, { w: 700, size: 13, col: C.ok, align: "center" });
      var fx = small ? 14 : x0 + bw + 18, fy = small ? ly + 18 : y0, fw = w - 14 - fx, rh = small ? 14 : 16, rows = Math.max(0, Math.floor((h - fy - 6) / rh));
      o.log.slice(0, rows).forEach(function (l, i) { var y = fy + i * rh; K.rrect(ctx, fx, y, fw, rh - 3, 4); ctx.fillStyle = C.surface; ctx.fill(); var t = l.text; ctx.font = "500 " + (small ? 9 : 10) + "px " + K.FONT; while (ctx.measureText(t).width > fw - 10 && t.length > 8) t = t.slice(0, -2); label(ctx, t === l.text ? t : t + "…", fx + 5, y + (rh - 3) / 2, { size: small ? 9 : 10, col: C[l.kind] }); });
    }
    K.seg("tk-mode", function (v) { n.mode = v; reset(); }); K.range("tk-ttl", function (v) { return v + " s"; }, function (v) { n.ttl = v; if (n.V) n.V.ttl = v; }); K.range("tk-rate", String, function (v) { n.rate = v; if (n.V) n.V.rate = v; });
    reset();
    return function (dt) { K.step(n, function (d) { n.V.tick(d); show(); }, K.reduced ? dt * 0.6 : dt); draw(); };
  };

  // ---- Service discovery: heartbeats, TTL and client-side caches of the registry ----
  function makeRegistry(o) {
    var t = { ttl: o.ttl, cache: o.cache, rate: o.rate, now: 0, acc: 0, next: o.n + 1, inst: [], clients: [], ok: 0, failed: 0, beats: 0, lookups: 0, served: {}, recent: [] };
    for (var i = 1; i <= o.n; i++) t.inst.push({ id: i, up: true, beat: 0, born: 0 });
    t.registry = function () { return t.inst.filter(function (s) { return t.now - s.beat <= t.ttl; }).map(function (s) { return s.id; }); };       // an instance is listed while its last heartbeat is younger than the TTL
    for (var c = 0; c < o.clients; c++) t.clients.push({ list: t.registry(), next: o.cache * (c + 1) / o.clients });
    t.kill = function () { var a = t.inst.filter(function (s) { return s.up; })[0]; if (a) { a.up = false; a.diedAt = t.now; } return a; };
    t.add = function () { var s = { id: t.next++, up: true, beat: t.now, born: t.now }; t.inst.push(s); return s; };
    t.tick = function (dt) {
      t.now += dt; t.inst.forEach(function (a) { if (a.up && t.now - a.beat >= t.ttl / 3) { a.beat = t.now; t.beats++; } });
      t.inst = t.inst.filter(function (a) { return a.up || t.now - a.beat <= t.ttl + 5; });
      t.clients.forEach(function (c) { c.next -= dt; if (c.next <= 0) { c.next += t.cache; c.list = t.registry(); t.lookups++; } });
      for (t.acc += t.rate * dt; t.acc >= 1; t.acc -= 1) {
        var c = t.clients[Math.floor(Math.random() * t.clients.length)]; if (!c.list.length) { t.failed++; continue; }
        var id = c.list[Math.floor(Math.random() * c.list.length)], inst = t.inst.filter(function (u) { return u.id === id; })[0], ok = !!(inst && inst.up);       // clients call whatever their cached list says, even a dead instance
        if (ok) { t.ok++; t.served[id] = (t.served[id] || 0) + 1; } else t.failed++; t.recent.unshift({ id: id, ok: ok, t: t.now }); if (t.recent.length > 40) t.recent.pop();
      }
    };
    t.cleared = function (s) { return t.clients.every(function (c) { return c.list.indexOf(s.id) < 0; }) && t.registry().indexOf(s.id) < 0; };
    return t;
  }
  S.sims.disc = function () {
    var canvas = K.canvas($("#dsCanvas")), i = { accum: 0, D: makeRegistry({ ttl: 15, cache: 10, clients: 3, rate: 30, n: 4 }), dead: null, clearT: null, born: null, firstT: null };
    function tick(dt) {
      var t = i.D; t.tick(dt); if (i.dead && i.clearT == null && t.cleared(i.dead)) i.clearT = t.now - i.dead.diedAt; if (i.born && i.firstT == null && t.served[i.born.id]) i.firstT = t.now - i.born.born; show();
    }
    function show() {
      var e = i.D, t = e.ok + e.failed; K.stat("ds-fail", t ? e.failed + " (" + pct(e.failed / t) + ")" : "–", e.failed ? "bad" : "good");
      K.stat("ds-clear", i.dead ? i.clearT != null ? i.clearT.toFixed(1) + " s" : "still used…" : "–", i.dead ? i.clearT != null && i.clearT < 6 ? "good" : "bad" : ""); K.stat("ds-new", i.born ? i.firstT != null ? i.firstT.toFixed(1) + " s" : "waiting…" : "–", i.born ? "warn" : "");
      K.stat("ds-load", (e.inst.filter(function (o) { return o.up; }).length * 3 / e.ttl + e.clients.length / e.cache).toFixed(1)); $("#ds-kill").disabled = e.inst.filter(function (o) { return o.up; }).length < 2; $("#ds-add").disabled = e.inst.length > 6;
    }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var s = i.D, small = w < 520, reg = s.registry(), n = s.inst.length, nw = Math.min(110, (w - 28 - (n - 1) * 8) / n), y1 = small ? 12 : 20, nh = small ? 40 : 52, X1 = function (k) { return (w - (n * nw + (n - 1) * 8)) / 2 + k * (nw + 8); };
      var rx = w / 2 - (small ? 80 : 110), ry = y1 + nh + (small ? 14 : 30), rw = small ? 160 : 220, rh = small ? 36 : 44, nc = s.clients.length, cw = Math.min(150, (w - 28 - (nc - 1) * 12) / nc), cy = small ? Math.max(ry + rh + 24, h - 50) : h - 64, ch = small ? 44 : 54, X2 = function (k) { return (w - (nc * cw + (nc - 1) * 12)) / 2 + k * (cw + 12); };
      var xs = {}; s.inst.forEach(function (inst, k) { xs[inst.id] = X1(k) + nw / 2; });
      s.recent.filter(function (r) { return s.now - r.t < 0.35; }).forEach(function (r, k) { var from = X2(k % nc) + cw / 2, to = xs[r.id]; if (to == null) return; ctx.strokeStyle = r.ok ? C.ok : C.bad; ctx.globalAlpha = 0.5 * (1 - (s.now - r.t) / 0.35); ctx.lineWidth = r.ok ? 1.2 : 2; ctx.beginPath(); ctx.moveTo(from, cy); ctx.lineTo(to, y1 + nh); ctx.stroke(); ctx.globalAlpha = 1; ctx.lineWidth = 1; });
      s.inst.forEach(function (inst, k) {
        var x = X1(k), frac = Math.min(1, (s.now - inst.beat) / s.ttl);
        K.node(ctx, { x: x + nw / 2, y: y1 + nh / 2, w: nw, h: nh }, { type: "server", label: small ? "inst " + inst.id : "instance " + inst.id, sub: inst.up ? (s.served[inst.id] || 0) + " served" : "crashed", state: inst.up ? frac > 0.66 ? "warn" : "ok" : "bad", load: 1 - frac, meter: true, tint: C.ok });
        if (inst.up && s.now - inst.beat < 0.3) { ctx.strokeStyle = C.wire; ctx.globalAlpha = 1 - (s.now - inst.beat) / 0.3; ctx.beginPath(); ctx.moveTo(x + nw / 2, y1 + nh); ctx.lineTo(rx + rw / 2, ry); ctx.stroke(); ctx.globalAlpha = 1; }          // heartbeat to the registry
        if (reg.indexOf(inst.id) < 0 && !inst.up) label(ctx, "removed", x + nw / 2, y1 + nh + 3, { size: 8, align: "center", base: "top" });
      });
      K.node(ctx, { x: rx + rw / 2, y: ry + rh / 2, w: rw, h: rh }, { type: "log", label: "registry", sub: "alive: " + (reg.join(", ") || "none") });
      if (!small) label(ctx, "bar under each instance = time since its last heartbeat", 14, ry + rh + 8, { size: 9 });
      s.clients.forEach(function (c, k) {
        var x = X2(k), stale = c.list.some(function (id) { var u = s.inst.filter(function (q) { return q.id === id; })[0]; return !u || !u.up; }) || reg.some(function (id) { return c.list.indexOf(id) < 0; });
        K.node(ctx, { x: x + cw / 2, y: cy + ch / 2, w: cw, h: ch }, { type: "users", label: "client " + (k + 1), sub: "cached: " + c.list.join(", "), subColor: stale ? C.signal : C.muted, state: stale ? "warn" : "ok", load: Math.max(0, c.next / s.cache), meter: true });
      });
      label(ctx, small ? "orange = stale cache" : "orange client = its cached list is out of date · bar = time to next refresh", 14, cy - 4, { size: 9, base: "bottom" });
    }
    $("#ds-kill").addEventListener("click", function () { i.dead = i.D.kill(); i.clearT = null; show(); }); $("#ds-add").addEventListener("click", function () { i.born = i.D.add(); i.firstT = null; show(); });
    K.range("ds-ttl", function (v) { return v + " s"; }, function (v) { i.D.ttl = v; }); K.range("ds-cache", function (v) { return v + " s"; }, function (v) { i.D.cache = v; i.D.clients.forEach(function (c) { c.next = Math.min(c.next, v); }); });
    show();
    return function (dt) { K.step(i, tick, K.reduced ? dt * 0.6 : dt); draw(); };
  };
})(window.Syslab);
