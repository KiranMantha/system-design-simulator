/* Order flow under failure: sagas (undo steps) and inventory (selling the last item once). */
(function (S) {
  var K = S.core, C = K.C, $ = K.qs;
  function label(ctx, txt, x, y, o) { o = o || {}; ctx.fillStyle = o.col || C.muted; ctx.font = (o.w || 500) + " " + (o.size || 10) + "px " + K.FONT; ctx.textAlign = o.align || "left"; ctx.textBaseline = o.base || "middle"; ctx.fillText(txt, x, y); }

  // ---- Saga: four steps, each with an undo; what happens when one fails ----
  var STEPS = [{ k: "order", does: "Create order", undo: "Cancel order" }, { k: "stock", does: "Reserve stock", undo: "Release stock" }, { k: "pay", does: "Charge card", undo: "Refund card" }, { k: "ship", does: "Book courier", undo: "Cancel courier" }];
  function runSaga(fail, compensate) {
    var log = [], done = [], failedAt = null;
    for (var i = 0; i < STEPS.length; i++) { var ok = !(Math.random() < (fail[STEPS[i].k] || 0)); log.push({ k: STEPS[i].k, act: "do", ok: ok }); if (!ok) { failedAt = STEPS[i].k; break; } done.push(STEPS[i].k); }
    if (failedAt && compensate) done.slice().reverse().forEach(function (k) { log.push({ k: k, act: "undo", ok: true }); });                    // compensate in reverse order
    return { ok: !failedAt, failedAt: failedAt, log: log, leftover: failedAt && !compensate ? done.slice() : [] };
  }
  S.sims.saga = function () {
    var canvas = K.canvas($("#sgCanvas")), a = { comp: true, fail: { pay: 0.15, ship: 0.15, stock: 0.1 }, t: 0, accum: 0, cur: null, curT: 0, n: { ok: 0, undo: 0, bad: 0, money: 0 }, recent: [] }, STEP = 0.45;
    function show() { var n = a.n; K.stat("sg-ok", String(n.ok)); K.stat("sg-undo", String(n.undo), n.undo ? "warn" : ""); K.stat("sg-bad", String(n.bad), n.bad ? "bad" : "good"); K.stat("sg-money", String(n.money), n.money ? "bad" : "good"); }
    function reset() { a.t = 0; a.accum = 0; a.cur = null; a.curT = 0; a.n = { ok: 0, undo: 0, bad: 0, money: 0 }; a.recent = []; show(); }
    function finish() {
      var e = a.cur; if (e.ok) a.n.ok++; else if (a.comp) a.n.undo++; else { a.n.bad++; if (e.leftover.indexOf("pay") >= 0) a.n.money++; }   // no undo: the card stays charged for an order that never ships
      a.recent.unshift(e); a.recent.length = Math.min(a.recent.length, 6); a.cur = null;
    }
    function tick(dt) { a.t += dt; if (!a.cur) { a.cur = runSaga(a.fail, a.comp); a.curT = 0; return; } a.curT += dt; if (a.curT >= (a.cur.log.length + 1) * STEP) finish(); show(); }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var small = w < 520, nw = K.clamp((w - 40) / 4 - 10, 62, 130), nh = small ? 36 : 42, cy = h * 0.3, xs = STEPS.map(function (s, i) { return 20 + nw / 2 + i * ((w - 40 - nw) / 3); });
      ctx.strokeStyle = C.wire; ctx.globalAlpha = 0.3; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(xs[0], cy); ctx.lineTo(xs[3], cy); ctx.stroke(); ctx.globalAlpha = 1; ctx.lineWidth = 1;
      var cur = a.cur, idx = cur ? Math.floor(a.curT / STEP) : -1, state = {};
      if (cur) cur.log.slice(0, Math.max(0, idx)).forEach(function (l) { state[l.k] = l.act === "undo" ? "undone" : l.ok ? "done" : "failed"; });
      STEPS.forEach(function (s, i) {
        var st = state[s.k], col = st === "done" ? C.ok : st === "failed" ? C.bad : st === "undone" ? C.signal : C.wire;
        K.node(ctx, { x: xs[i], y: cy, w: nw, h: nh }, { label: small ? s.does.split(" ")[1].replace(/^./, function (c) { return c.toUpperCase(); }) : s.does, sub: st === "undone" ? (small ? "undone" : s.undo) : st || "", stroke: col, subColor: st === "failed" ? C.bad : st === "undone" ? C.signal : st === "done" ? C.ok : undefined });
      });
      if (cur && idx >= 0 && idx < cur.log.length) {
        var l = cur.log[idx], si = STEPS.map(function (s) { return s.k; }).indexOf(l.k), d = a.curT % STEP / STEP, step = STEPS[si];
        if (l.act === "do" && !l.ok && d > 0.5) K.xmark(ctx, { x: xs[si], y: cy }, (d - 0.5) * 2, C.bad); else { ctx.beginPath(); ctx.arc(xs[si], cy - nh / 2 - 10 - (1 - d) * 10, 4.5, 0, 7); ctx.fillStyle = l.act === "undo" ? C.signal : C.wire; ctx.fill(); }
        label(ctx, l.act === "undo" ? "undo: " + step.undo : l.ok ? step.does : step.does + " failed", w / 2, cy + nh / 2 + 12, { w: 600, size: 11, col: l.act === "undo" ? C.signal : l.ok ? C.ink : C.bad, align: "center", base: "top" });
      }
      var y0 = cy + nh / 2 + 36, rh = small ? 14 : 16;
      label(ctx, "Recent orders", 12, y0, { w: 600, size: 10.5 });
      a.recent.slice(0, Math.max(1, Math.floor((h - y0 - 8) / rh))).forEach(function (r, i) {
        var y = y0 + 10 + i * rh, half = !r.ok && !a.comp && r.leftover.length; K.rrect(ctx, 12, y, w - 24, rh - 3, 4); ctx.fillStyle = half ? C.bad : C.surface; ctx.globalAlpha = half ? 0.8 : 1; ctx.fill(); ctx.globalAlpha = 1;
        var f = r.failedAt && STEPS.filter(function (s) { return s.k === r.failedAt; })[0].does.toLowerCase();
        label(ctx, r.ok ? "completed" : half ? f + " failed: left " + r.leftover.join(", ") + " applied" : f + " failed: rolled back", 18, y + (rh - 3) / 2, { col: half ? "#fff" : r.ok ? C.ok : C.signal });
      });
    }
    K.seg("sg-comp", function (v) { a.comp = v === "on"; });
    [["sg-pay", "pay"], ["sg-ship", "ship"], ["sg-stock", "stock"]].forEach(function (p) { K.range(p[0], function (v) { return v + "%"; }, function (v) { a.fail[p[1]] = v / 100; }); });
    reset();
    return function (dt) { K.step(a, tick, K.reduced ? dt * 0.6 : dt); draw(); };
  };

  // ---- Inventory: ten items, a flash sale and three ways to count stock ----
  function makeStore(o) {
    var s = { mode: o.mode, lat: 0.4, ttl: o.ttl, stock: o.stock, initial: o.stock, sold: 0, pending: [], holds: [], soldOut: 0, expired: 0 };
    s.buy = function (t, b) {
      if (s.mode === "hold") { if (s.stock <= 0) { s.soldOut++; return "sold-out"; } s.stock--; s.holds.push({ t: t, until: t + s.ttl, pay: b.pay }); return "held"; }        // reserve first, pay within the TTL
      s.pending.push({ t: t, read: s.stock, at: t + (b.pay == null ? s.lat : b.pay), abandon: b.pay == null }); return "checkout";
    };
    s.tick = function (t) {
      s.pending.filter(function (p) { return p.at <= t; }).forEach(function (p) {
        s.pending.splice(s.pending.indexOf(p), 1); if (p.abandon) return;
        if (s.mode === "naive") { if (p.read > 0) { s.stock = p.read - 1; s.sold++; } else s.soldOut++; }          // read-then-write: two buyers both saw "1 left"
        else if (s.stock > 0) { s.stock--; s.sold++; } else s.soldOut++;                                            // atomic decrement at payment time
      });
      s.holds.slice().forEach(function (p) {
        if (p.pay != null && t >= p.t + p.pay && p.t + p.pay < p.until) { s.holds.splice(s.holds.indexOf(p), 1); s.sold++; }
        else if (t >= p.until) { s.holds.splice(s.holds.indexOf(p), 1); s.stock++; s.expired++; }                  // the hold lapsed, the item goes back on sale
      });
    };
    s.oversold = function () { return Math.max(0, s.sold - s.initial); };
    return s;
  }
  S.sims.inv = function () {
    var canvas = K.canvas($("#ivCanvas")), i = { mode: "hold", ttl: 4, ab: 0.3, rate: 10, t: 0, accum: 0, acc: 0, log: [] }, OPEN = 8;
    function reset() { i.t = 0; i.accum = 0; i.acc = 0; i.inv = makeStore({ mode: i.mode, stock: 10, ttl: i.ttl }); i.log = []; show(); }
    function show() {
      var t = i.inv; if (!t) return; K.stat("iv-sold", Math.min(t.sold, t.initial) + (t.sold > t.initial ? " (+" + t.oversold() + ")" : "") + " of " + t.initial); K.stat("iv-over", String(t.oversold()), t.oversold() ? "bad" : "good");
      K.stat("iv-out", String(t.soldOut)); K.stat("iv-exp", String(t.expired), t.expired ? "warn" : "");
    }
    function tick(dt) {
      var d = i.inv; i.t += dt; d.ttl = i.ttl;
      if (i.t < OPEN) for (i.acc += i.rate * dt; i.acc >= 1; i.acc -= 1) { var pay = Math.random() < i.ab ? null : 0.8 + Math.random() * 2.5; if (d.buy(i.t, { pay: pay }) === "sold-out") i.log.push({ t: i.t }); }
      d.tick(i.t); if (i.t > OPEN + i.ttl + 4) reset(); else show();
    }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var l = i.inv, small = w < 520, per = small ? 6 : 12, sz = Math.min(small ? 40 : 46, (w - 24) / per - 8), gap = 8, x0 = (w - per * (sz + gap) + gap) / 2, y0 = 34;
      var cap = per * Math.max(2, Math.floor((h - y0 - 34) / (sz + gap + 12))), shown = Math.min(l.initial + l.oversold(), cap), hidden = l.initial + l.oversold() - shown;
      label(ctx, i.t < OPEN ? "Sale open: " + (OPEN - i.t).toFixed(1) + " s left" : "Sale closed: holds finishing", w / 2, 14, { w: 600, size: 11, align: "center" });
      var holds = l.holds.slice().sort(function (a, b) { return a.until - b.until; }), sold = Math.min(l.sold, l.initial);
      for (var n = 0; n < shown; n++) {
        var x = x0 + n % per * (sz + gap), y = y0 + Math.floor(n / per) * (sz + gap + 12), col = C.surface, txt = "";
        if (n >= l.initial) { col = C.bad; txt = "oversold"; } else if (n < sold) { col = C.ok; txt = "sold"; } else if (n < sold + holds.length) { col = C.signal; txt = Math.max(0, holds[n - sold].until - i.t).toFixed(1) + " s"; } else { col = C.wire; txt = l.mode === "hold" ? "free" : ""; }
        K.rrect(ctx, x, y, sz, sz, 6); ctx.fillStyle = col; ctx.globalAlpha = col === C.wire ? 0.35 : 0.85; ctx.fill(); ctx.globalAlpha = 1;
        label(ctx, String(n + 1), x + sz / 2, y + sz / 2, { w: 700, size: small ? 11 : 13, col: col === C.wire ? C.ink : "#fff", align: "center" }); label(ctx, txt, x + sz / 2, y + sz + 8, { size: 9.5, align: "center" });
      }
      var sy = y0 + Math.ceil(shown / per) * (sz + gap + 12) + 10;
      if (l.mode !== "hold") {
        var np = l.pending.length; label(ctx, np + " buyers filling in payment details", 12, sy, { size: 10.5 });
        for (var r = 0; r < Math.min(np, small ? 30 : 60); r++) { ctx.beginPath(); ctx.arc(16 + r * 8, sy + 14, 2.8, 0, 7); ctx.fillStyle = C.wire; ctx.fill(); }
      } else label(ctx, "stock counter: " + l.stock + " free, " + l.holds.length + " held", 12, sy, { size: 10.5 });
      if (hidden > 0) label(ctx, "+" + hidden + " more oversold", w - 12, sy, { w: 600, size: 10.5, col: C.bad, align: "right" });
      var rec = i.log.filter(function (e) { return i.t - e.t < 1; }).length; if (rec) label(ctx, '"sold out" × ' + rec + "/s", w - 12, sy + 14, { w: 600, size: 10.5, col: C.bad, align: "right" });
    }
    K.seg("iv-mode", function (v) { i.mode = v; $("#iv-ttl").disabled = v !== "hold"; reset(); });
    K.range("iv-ttl", function (v) { return v + " s"; }, function (v) { i.ttl = v; }); K.range("iv-ab", function (v) { return v + "%"; }, function (v) { i.ab = v / 100; }); K.range("iv-rate", function (v) { return v + " /s"; }, function (v) { i.rate = v; });
    $("#iv-new").addEventListener("click", reset);
    reset();
    return function (dt) { K.step(i, tick, K.reduced ? dt * 0.6 : dt); draw(); };
  };

  // ---- Offline payments: shops store payments while the network is down, then sync ----
  function offlineBank(o) {
    var t = { limit: o.limit, online: true, bal: Array(o.customers).fill(o.balance), stored: [], spentOffline: [], ok: 0, offline: 0, declined: 0, synced: 0, lost: 0, lostAmt: 0 };
    for (var i = 0; i < o.shops; i++) { t.stored.push([]); t.spentOffline.push(Array(o.customers).fill(0)); }
    t.pay = function (shop, cust, amt) {
      if (t.online) { if (t.bal[cust] >= amt) { t.bal[cust] -= amt; t.ok++; return "paid"; } t.declined++; return "declined"; }
      if (t.spentOffline[shop][cust] + amt > t.limit) { t.declined++; return "declined"; }          // each shop can only risk a capped amount per customer
      t.spentOffline[shop][cust] += amt; t.stored[shop].push({ c: cust, amt: amt }); t.offline++; return "stored";
    };
    t.sync = function () {
      t.stored.forEach(function (list, i) { list.forEach(function (x) { if (t.bal[x.c] >= x.amt) { t.bal[x.c] -= x.amt; t.synced++; } else { t.lost++; t.lostAmt += x.amt; } }); t.stored[i] = []; t.spentOffline[i].fill(0); });   // the customer already spent it elsewhere: the shop eats the loss
    };
    t.setOnline = function (v) { t.online = v; if (v) t.sync(); };
    t.waiting = function () { return t.stored.reduce(function (a, l) { return a + l.length; }, 0); };
    return t;
  }
  S.sims.offpay = function () {
    var canvas = K.canvas($("#ofCanvas")), n = { limit: 200, rate: 3, online: true, t: 0, accum: 0, acc: 0, fx: [], day: 0 }, SHOPS = 3, CUST = 5, DAY = 8;
    function reset() { n.t = 0; n.accum = 0; n.acc = 0; n.fx = []; n.day = 0; n.o = offlineBank({ customers: CUST, shops: SHOPS, balance: 500, limit: n.limit }); n.o.online = n.online; show(); }
    function tick(dt) {
      var o = n.o; n.t += dt; o.limit = n.limit; n.acc += n.rate * dt;
      while (n.acc >= 1) { n.acc -= 1; var shop = Math.floor(Math.random() * SHOPS), cust = Math.floor(Math.random() * CUST), amt = 50 * (1 + Math.floor(Math.random() * 4)); n.fx.push({ s: shop, r: o.pay(shop, cust, amt), t: 0 }); }
      if (Math.floor(n.t / DAY) > n.day) { n.day = Math.floor(n.t / DAY); if (o.online) o.bal.fill(500); }          // salaries land: balances refill so the demo keeps running
      n.fx = n.fx.filter(function (f) { return (f.t += dt) < 0.7; }); show();
    }
    function show() {
      var e = n.o; if (!e) return; K.stat("of-off", String(e.offline)); K.stat("of-wait", String(e.waiting()), e.waiting() ? "warn" : "good");
      K.stat("of-lost", e.lost ? e.lost + " (₹" + e.lostAmt.toLocaleString("en-IN") + ")" : "0", e.lost ? "bad" : "good"); K.stat("of-dec", String(e.declined));
    }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var f = n.o, small = w < 520, nw = K.clamp(w * 0.2, 64, 110), nh = small ? 36 : 42, bank = { x: w - Math.max(w * 0.1, nw / 2 + 6), y: h * 0.45, w: nw, h: nh };
      var shops = []; for (var i = 0; i < SHOPS; i++) shops.push({ x: Math.max(w * 0.12, nw / 2 + 6), y: h * (small ? 0.15 + i * 0.25 : 0.2 + i * 0.28), w: nw, h: nh });
      shops.forEach(function (sp) { ctx.strokeStyle = f.online ? C.ok : C.bad; ctx.globalAlpha = f.online ? 0.4 : 0.6; ctx.lineWidth = 1.5; ctx.setLineDash(f.online ? [] : [5, 5]); K.poly(ctx, [sp, bank]); ctx.setLineDash([]); ctx.globalAlpha = 1; ctx.lineWidth = 1; });
      n.fx.forEach(function (x) { var sp = shops[x.s], d = x.t / 0.7; if (x.r === "paid") K.dot(ctx, { x: sp.x + (bank.x - sp.x) * d, y: sp.y + (bank.y - sp.y) * d }, 3.5, C.ok); else K.xmark(ctx, sp, d, x.r === "declined" ? C.bad : C.signal); });
      shops.forEach(function (sp, i) {
        var d = f.stored[i].length; K.node(ctx, sp, { label: "Shop " + (i + 1), sub: d ? d + " stored" : f.online ? "online" : "offline", stroke: d ? C.signal : f.online ? C.wire : C.bad, subColor: d ? C.signal : undefined });
        for (var k = 0; k < Math.min(d, small ? 8 : 16); k++) { K.rrect(ctx, sp.x + sp.w / 2 + 6 + k * 7, sp.y - 4, 5, 8, 1); ctx.fillStyle = C.signal; ctx.fill(); }          // stored payment slips
      });
      K.node(ctx, bank, { label: "Bank server", sub: f.online ? "checks balances" : "unreachable", stroke: f.online ? C.wire : C.bad });
      var by = h - (small ? 6 : 14), x0 = small ? 12 : w * 0.35, cw = (small ? w - 24 : w * 0.5) / CUST;
      f.bal.forEach(function (b, i) { label(ctx, "C" + (i + 1) + " ₹" + b, x0 + i * cw + cw / 2, by, { col: b < 100 ? C.bad : C.muted, align: "center", base: "bottom" }); });
      if (!small) label(ctx, "balances on the server:", 12, by, { base: "bottom" });
    }
    K.seg("of-net", function (v) { n.online = v === "up"; n.o.setOnline(n.online); show(); });
    K.range("of-limit", function (v) { return "₹" + v; }, function (v) { n.limit = v; }); K.range("of-rate", function (v) { return v + " /s"; }, function (v) { n.rate = v; });
    reset();
    return function (dt) { K.step(n, tick, K.reduced ? dt * 0.6 : dt); draw(); };
  };

  // ---- Fraud scoring: signals add up to a risk score, thresholds decide allow / review / block ----
  var SIGNALS = [{ k: "newDevice", label: "new device", pts: 25, legit: 0.18, fraud: 0.55 }, { k: "velocity", label: "5+ payments in 10 min", pts: 30, legit: 0.08, fraud: 0.45 }, { k: "bigAmount", label: "amount 5× usual", pts: 20, legit: 0.12, fraud: 0.45 }, { k: "geo", label: "card country ≠ IP country", pts: 25, legit: 0.06, fraud: 0.35 }];
  function payment(fraudRate) {
    var fraud = Math.random() < fraudRate, p = { fraud: fraud, amount: fraud ? 2000 + Math.floor(Math.random() * 8000) : 200 + Math.floor(Math.random() * 1800), hits: [] };
    SIGNALS.forEach(function (s) { if (Math.random() < (fraud ? s.fraud : s.legit)) p.hits.push(s.k); });
    p.score = p.hits.reduce(function (a, k) { return a + SIGNALS.filter(function (s) { return s.k === k; })[0].pts; }, 0) + Math.floor(Math.random() * 20);
    return p;
  }
  var decide = function (p, th) { return p.score >= th.block ? "block" : p.score >= th.review ? "review" : "allow"; };
  S.sims.fraud = function () {
    var canvas = K.canvas($("#frCanvas")), t = { block: 55, review: 35, rate: 0.05, t: 0, accum: 0, acc: 0, pays: [], recent: [] };
    var th = function () { return { block: t.block, review: Math.min(t.review, t.block) }; };
    function reset() { t.t = 0; t.accum = 0; t.acc = 0; t.pays = []; t.recent = []; show(); }
    function tick(dt) {
      t.t += dt; t.acc += 12 * dt;
      while (t.acc >= 1) { t.acc -= 1; var p = payment(t.rate); t.pays.push(p); t.recent.unshift(p); if (t.recent.length > 8) t.recent.pop(); }
      if (t.pays.length > 2000) t.pays.splice(0, t.pays.length - 2000); show();
    }
    function show() {
      var r = { caught: 0, missed: 0, lostAmt: 0, goodBlocked: 0, reviewed: 0, fraud: 0, good: 0 }, T = th();
      t.pays.forEach(function (p) { var d = decide(p, T); if (p.fraud) { r.fraud++; if (d === "allow") { r.missed++; r.lostAmt += p.amount; } else r.caught++; } else { r.good++; if (d === "block") r.goodBlocked++; } if (d === "review") r.reviewed++; });
      var pc = function (x) { return Math.round(x * 100) + "%"; };
      K.stat("fr-caught", r.fraud ? pc(r.caught / r.fraud) : "–", r.fraud && r.caught / r.fraud < 0.8 ? "bad" : "good"); K.stat("fr-lost", "₹" + r.lostAmt.toLocaleString("en-IN"), r.lostAmt ? "bad" : "good");
      K.stat("fr-good", r.good ? pc(r.goodBlocked / r.good) : "–", r.good && r.goodBlocked / r.good > 0.05 ? "bad" : "good"); K.stat("fr-rev", String(r.reviewed), r.reviewed > t.pays.length * 0.2 ? "warn" : "");
    }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var small = w < 520, T = th(), x0 = 14, x1 = w - 14, base = h * 0.62, top = 24, MAX = 110, X = function (s) { return x0 + (x1 - x0) * s / MAX; }, bins = 22, bw = (x1 - x0) / bins, ok = Array(bins).fill(0), bad = Array(bins).fill(0);
      t.pays.forEach(function (p) { (p.fraud ? bad : ok)[Math.min(bins - 1, Math.floor(p.score / MAX * bins))]++; });
      var peak = Math.max.apply(null, [1].concat(ok, bad.map(function (v) { return v * 4; })));           // fraud is rare, so its bars are drawn 4× taller
      ctx.fillStyle = C.signal; ctx.globalAlpha = 0.08; ctx.fillRect(X(T.review), top, X(T.block) - X(T.review), base - top); ctx.fillStyle = C.bad; ctx.fillRect(X(T.block), top, x1 - X(T.block), base - top); ctx.globalAlpha = 1;
      for (var i = 0; i < bins; i++) {
        var x = x0 + i * bw, a = (base - top) * ok[i] / peak, b = (base - top) * bad[i] * 4 / peak;
        ctx.fillStyle = C.ok; ctx.globalAlpha = 0.75; ctx.fillRect(x + 1, base - a, bw / 2 - 1, a); ctx.fillStyle = C.bad; ctx.fillRect(x + bw / 2, base - b, bw / 2 - 1, b); ctx.globalAlpha = 1;
      }
      ctx.strokeStyle = C.line; ctx.beginPath(); ctx.moveTo(x0, base + 0.5); ctx.lineTo(x1, base + 0.5); ctx.stroke();
      function mark(v, col, txt) { ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(X(v), top - 4); ctx.lineTo(X(v), base); ctx.stroke(); ctx.setLineDash([]); ctx.lineWidth = 1; label(ctx, txt, X(v), top - 5, { w: 600, col: col, align: "center", base: "bottom" }); }
      mark(T.review, C.signal, small ? "review " + T.review : "review from " + T.review); mark(T.block, C.bad, small ? "block " + T.block : "block at " + T.block);
      label(ctx, "honest", x0, base + 4, { col: C.ok, base: "top" }); label(ctx, small ? "fraud (×4)" : "fraud (bars ×4 so they show)", x0 + 48, base + 4, { col: C.bad, base: "top" }); label(ctx, "risk score →", x1, base + 4, { align: "right", base: "top" });
      var y0 = base + 22, rh = small ? 14 : 15;
      t.recent.slice(0, Math.max(1, Math.floor((h - y0 - 4) / rh))).forEach(function (p, i) {
        var y = y0 + i * rh, d = decide(p, T); K.rrect(ctx, x0, y, x1 - x0, rh - 3, 4); ctx.fillStyle = C.surface; ctx.fill();
        label(ctx, "₹" + p.amount.toLocaleString("en-IN") + "  score " + p.score + (small ? "" : "  " + (p.hits.map(function (k) { return SIGNALS.filter(function (s) { return s.k === k; })[0].label; }).join(", ") || "no signals")), x0 + 6, y + (rh - 3) / 2, { col: p.fraud ? C.bad : C.ink });
        label(ctx, d + (p.fraud ? " · fraud" : ""), x1 - 6, y + (rh - 3) / 2, { col: d === "block" ? C.bad : d === "review" ? C.signal : C.ok, align: "right" });
      });
    }
    K.range("fr-block", String, function (v) { t.block = v; show(); }); K.range("fr-review", String, function (v) { t.review = v; show(); }); K.range("fr-rate", function (v) { return v + "%"; }, function (v) { t.rate = v / 100; });
    reset();
    return function (dt) { K.step(t, tick, K.reduced ? dt * 0.6 : dt); draw(); };
  };
})(window.Syslab);
