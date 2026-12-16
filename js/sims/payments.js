/* Payments: gateway auth/capture + webhooks, wallet transfers, UPI timeouts, nightly reconciliation. */
(function (S) {
  var K = S.core, C = K.C, $ = K.qs;
  var inr = function (n) { return "₹" + n.toLocaleString("en-IN"); };
  var rint = function (n) { return Math.floor(Math.random() * n); };
  function label(ctx, txt, x, y, o) {
    o = o || {}; ctx.fillStyle = o.col || C.muted; ctx.font = (o.w || 500) + " " + (o.size || 10.5) + "px " + K.FONT;
    ctx.textAlign = o.align || "left"; ctx.textBaseline = o.base || "middle"; ctx.fillText(txt, x, y);
  }

  // ---- Payment gateway: authorise, capture later, hold expiry, webhooks with backoff ----
  function makeGateway(o) {
    var g = { decline: o.decline, captureAfter: o.captureAfter, authTTL: o.authTTL, pays: [], hooks: [], merchantUp: true, delivered: 0, nextId: 1 };
    function hook(p, ev, due) { g.hooks.push({ id: p.id, ev: ev, due: due, tries: 0 }); }
    g.pay = function (amount, t) {
      var p = { id: g.nextId++, amount: amount, t: t, state: Math.random() < g.decline ? "declined" : "authorized" };
      g.pays.push(p); hook(p, "payment." + p.state, t); return p;
    };
    g.refund = function (p, t) { if (p.state !== "captured") return false; p.state = "refunded"; hook(p, "payment.refunded", t); return true; };
    g.tick = function (t) {
      g.pays.forEach(function (p) {
        if (p.state !== "authorized") return;
        if (g.captureAfter <= g.authTTL && t - p.t >= g.captureAfter) { p.state = "captured"; hook(p, "payment.captured", t); }
        else if (t - p.t >= g.authTTL) { p.state = "expired"; hook(p, "payment.expired", t); }
      });
      g.hooks.forEach(function (h) {
        if (h.done || h.due > t) return;
        h.tries++;
        if (g.merchantUp) { h.done = true; g.delivered++; } else h.due = t + Math.min(8, 0.5 * Math.pow(2, h.tries - 1));   // exponential backoff, capped at 8 s
      });
      g.hooks = g.hooks.filter(function (h) { return !h.done; });
    };
    g.count = function (s) { return g.pays.filter(function (p) { return p.state === s; }).length; };
    g.sum = function (s) { return g.pays.filter(function (p) { return p.state === s; }).reduce(function (a, p) { return a + p.amount; }, 0); };
    return g;
  }
  var PG_COLS = [["authorized", "Authorised (held)", "Held"], ["captured", "Captured", "Captured"], ["refunded", "Refunded", "Refunded"], ["expired", "Hold expired", "Expired"], ["declined", "Declined", "Declined"]];

  S.sims.pg = function () {
    var canvas = K.canvas($("#pgCanvas")), e = { capAfter: 2, ttl: 6, dec: 0.1, up: true }, RATE = 1.5;
    function reset() { Object.assign(e, { t: 0, accum: 0, acc: 0, g: makeGateway(e), flash: [] }); show(); }
    function tick(dt) {
      var g = e.g; e.t += dt; g.captureAfter = e.capAfter; g.authTTL = e.ttl; g.decline = e.dec; g.merchantUp = e.up;
      e.acc += RATE * dt;
      while (e.acc >= 1) { e.acc -= 1; g.pay(100 * (1 + rint(20)), e.t); }
      var before = g.delivered; g.tick(e.t);
      for (var i = 0; i < Math.min(4, g.delivered - before); i++) e.flash.push({ t: 0 });
      if (g.pays.length > 300) g.pays = g.pays.filter(function (p) { return p.state === "authorized" || e.t - p.t < 40; });
      e.flash = e.flash.filter(function (f) { return (f.t += dt) < 0.6; });
      show();
    }
    function show() {
      var g = e.g; if (!g) return;
      K.stat("pg-cap", inr(g.sum("captured"))); K.stat("pg-held", String(g.count("authorized")));
      var x = g.count("expired"); K.stat("pg-exp", String(x), x ? "bad" : "good");
      K.stat("pg-hooks", String(g.hooks.length), g.hooks.length > 10 ? "bad" : g.hooks.length ? "warn" : "good");
    }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var g = e.g, small = w < 520, top = 40, colW = (w - 24) / PG_COLS.length, sq = small ? 9 : 11, perRow = Math.max(1, Math.floor((colW - 6) / (sq + 2))), area = h * 0.7;
      PG_COLS.forEach(function (c, i) {
        var x0 = 12 + i * colW;
        label(ctx, small ? c[2] : c[1], x0, top - 24, { w: 600, size: small ? 9 : 10.5 });
        label(ctx, String(g.count(c[0])), x0, top - 10, { w: 700, size: small ? 12 : 13, col: C.ink });
        var rows = Math.floor((area - top) / (sq + 2)), list = g.pays.filter(function (p) { return p.state === c[0]; }).slice(-perRow * rows);
        var col = c[0] === "captured" ? C.ok : c[0] === "authorized" ? C.signal : c[0] === "refunded" ? C.wire : c[0] === "expired" ? C.bad : C.muted;
        list.forEach(function (p, k) {
          K.rrect(ctx, x0 + (k % perRow) * (sq + 2), top + Math.floor(k / perRow) * (sq + 2), sq, sq, 2);
          if (c[0] === "authorized") ctx.globalAlpha = K.clamp(1 - (e.t - p.t) / g.authTTL, 0.25, 1);   // a held auth fades as its hold runs out
          ctx.fillStyle = col; ctx.fill(); ctx.globalAlpha = 1;
        });
      });
      var by = h * 0.88, nw = small ? 64 : 96, nh = small ? 26 : 30, gw = { x: Math.max(w * 0.12, 50), y: by, w: nw, h: nh }, mr = { x: w - Math.max(w * 0.12, 50), y: by, w: nw, h: nh };
      ctx.strokeStyle = e.up ? C.wire : C.bad; ctx.globalAlpha = 0.4; ctx.lineWidth = 1.5; ctx.setLineDash(e.up ? [] : [4, 4]); K.poly(ctx, [gw, mr]); ctx.setLineDash([]); ctx.globalAlpha = 1;
      e.flash.forEach(function (f) { K.glow(ctx, K.pathAt([gw, mr], f.t / 0.6), 3.5, C.ok, 1); });
      var queued = Math.min(g.hooks.length, small ? 14 : 30);
      for (var i = 0; i < queued; i++) K.dot(ctx, { x: gw.x + gw.w / 2 + 10 + i * 7, y: by - 14 }, 2.6, C.signal);
      K.node(ctx, gw, { label: "Gateway", sub: "" }); K.node(ctx, mr, { label: "Merchant", sub: "", stroke: e.up ? C.wire : C.bad, dashed: !e.up });
      label(ctx, e.up ? "webhooks delivered: " + g.delivered : small ? "merchant down: " + g.hooks.length + " retrying" : "merchant down: " + g.hooks.length + " webhooks retrying with backoff", w / 2, by - 22, { align: "center", base: "bottom", size: 10 });
    }
    K.range("pg-capafter", function (v) { return v ? v + " s" : "at once"; }, function (v) { e.capAfter = v; });
    K.range("pg-ttl", function (v) { return v + " s"; }, function (v) { e.ttl = v; });
    K.range("pg-dec", function (v) { return v + "%"; }, function (v) { e.dec = v / 100; });
    K.seg("pg-merchant", function (v) { e.up = v === "up"; });
    $("#pg-refund").addEventListener("click", function () {
      var p = e.g.pays.filter(function (x) { return x.state === "captured"; }).pop(); if (p) e.g.refund(p, e.t);
    });
    reset();
    return function (dt) { K.step(e, tick, dt); draw(); };
  };

  // ---- Wallet: read-modify-write races vs row locks vs an append-only ledger ----
  var WL_NAMES = ["Asha", "Ravi", "Meera", "Kabir", "Zoya", "Dev"], WL_N = 6;
  function makeBank(mode, lat) {
    var b = { mode: mode, lat: lat, bal: [], locks: {}, pending: [], waiting: [], rows: 0, done: 0, failed: 0, start: 1000 * WL_N };
    for (var i = 0; i < WL_N; i++) b.bal.push(1000);
    b.total = function () { return b.bal.reduce(function (a, x) { return a + x; }, 0); };
    function begin(tx, t) { tx.readFrom = b.bal[tx.from]; tx.readTo = b.bal[tx.to]; tx.end = t + b.lat; b.pending.push(tx); }   // balances are READ now, written when the transfer ends
    b.transfer = function (from, to, amt, t) {
      var tx = { from: from, to: to, amt: amt };
      if (b.mode === "lock" && (b.locks[from] || b.locks[to])) { b.waiting.push(tx); return; }
      if (b.mode === "lock") { b.locks[from] = b.locks[to] = true; }
      begin(tx, t);
    };
    b.tick = function (t) {
      b.pending.filter(function (x) { return x.end <= t; }).forEach(function (x) {
        b.pending.splice(b.pending.indexOf(x), 1);
        if (b.mode === "ledger") {   // ledger: re-check against the live balance, append two rows that sum to zero
          if (b.bal[x.from] < x.amt) b.failed++; else { b.rows += 2; b.bal[x.from] -= x.amt; b.bal[x.to] += x.amt; b.done++; }
        } else if (x.readFrom < x.amt) b.failed++;
        else { b.bal[x.from] = x.readFrom - x.amt; b.bal[x.to] = x.readTo + x.amt; b.done++; }   // writes back the STALE read: a parallel transfer is overwritten
        if (b.mode === "lock") { delete b.locks[x.from]; delete b.locks[x.to]; }
      });
      if (b.mode === "lock") b.waiting.slice().forEach(function (x) {
        if (!b.locks[x.from] && !b.locks[x.to]) { b.waiting.splice(b.waiting.indexOf(x), 1); b.locks[x.from] = b.locks[x.to] = true; begin(x, t); }
      });
    };
    return b;
  }

  S.sims.wallet = function () {
    var canvas = K.canvas($("#wlCanvas")), e = { mode: "none", rate: 8, lat: 0.3 };
    var money = function (n) { return (n < 0 ? "−₹" : "₹") + Math.abs(Math.round(n)).toLocaleString("en-IN"); };
    function reset() { Object.assign(e, { t: 0, accum: 0, acc: 0, b: makeBank(e.mode, e.lat), hist: [] }); show(); }
    function tick(dt) {
      var b = e.b; e.t += dt; b.lat = e.lat; e.acc += e.rate * dt;
      while (e.acc >= 1) { e.acc -= 1; var a = rint(WL_N), c = rint(WL_N - 1); if (c >= a) c++; b.transfer(a, c, 50 + rint(20) * 10, e.t); }
      b.tick(e.t);
      if (!e.hist.length || e.t - e.hist[e.hist.length - 1].t >= 0.25) { e.hist.push({ t: e.t, v: b.total() }); if (e.hist.length > 120) e.hist.shift(); }
      show();
    }
    function show() {
      var b = e.b; if (!b) return; var tot = b.total(), drift = tot - b.start;
      K.stat("wl-total", money(tot), drift ? "bad" : "good"); K.stat("wl-drift", drift ? (drift > 0 ? "+" : "") + money(drift) : "none", drift ? "bad" : "good");
      K.stat("wl-done", String(b.done)); K.stat("wl-fail", String(b.failed));
    }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var b = e.b, small = w < 520, top = 22, bh = h * (small ? 0.32 : 0.42), cw = (w - 24) / WL_N, base = top + bh, maxBal = Math.max.apply(null, [3000].concat(b.bal));
      var busy = {}; b.pending.forEach(function (x) { busy[x.from] = busy[x.to] = true; });
      for (var i = 0; i < WL_N; i++) {
        var v = b.bal[i], x = 12 + i * cw + cw * 0.15, bw = cw * 0.7, bar = bh * K.clamp(v / maxBal, 0, 1);
        K.rrect(ctx, x, base - bar, bw, Math.max(2, bar), 4);
        ctx.fillStyle = b.mode === "lock" && b.locks[i] ? C.signal : busy[i] ? C.wire : C.ok; ctx.globalAlpha = 0.85; ctx.fill(); ctx.globalAlpha = 1;
        label(ctx, money(v), x + bw / 2, base - bar - 3, { align: "center", base: "bottom", col: C.ink, w: 600, size: small ? 9.5 : 11 });
        label(ctx, WL_NAMES[i], x + bw / 2, base + 4, { align: "center", base: "top", size: small ? 9.5 : 10.5 });
        if (b.mode === "lock" && b.locks[i] && !small) label(ctx, "locked", x + bw / 2, base + 17, { align: "center", base: "top", size: 10.5 });
      }
      b.pending.forEach(function (p) {   // a transfer in flight is an arc travelling between the two accounts
        var x1 = 12 + (p.from + 0.5) * cw, x2 = 12 + (p.to + 0.5) * cw, f = K.clamp(1 - (p.end - e.t) / b.lat, 0, 1), y = base + (small ? 22 : 34), arc = small ? 10 : 18;
        ctx.strokeStyle = C.wire; ctx.globalAlpha = 0.5; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x1, y); ctx.quadraticCurveTo((x1 + x2) / 2, y + arc, x2, y); ctx.stroke(); ctx.globalAlpha = 1;
        K.dot(ctx, { x: x1 + (x2 - x1) * f, y: y + arc * 2 * f * (1 - f) }, 3.5, C.signal);
      });
      var cTop = h * (small ? 0.8 : 0.78), cBot = h - 8, hist = e.hist;
      if (hist.length > 1) {
        var lo = Math.min.apply(null, [b.start * 0.8].concat(hist.map(function (p) { return p.v; }))), hi = Math.max.apply(null, [b.start * 1.2].concat(hist.map(function (p) { return p.v; })));
        var X = function (i) { return 12 + i * (w - 24) / 119; }, Y = function (v) { return cBot - (v - lo) / (hi - lo) * (cBot - cTop); };
        ctx.strokeStyle = C.line; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(12, Y(b.start)); ctx.lineTo(w - 12, Y(b.start)); ctx.stroke(); ctx.setLineDash([]);
        ctx.strokeStyle = hist[hist.length - 1].v === b.start ? C.ok : C.bad; ctx.lineWidth = 2; ctx.beginPath();
        hist.forEach(function (p, i) { if (i) ctx.lineTo(X(i), Y(p.v)); else ctx.moveTo(X(i), Y(p.v)); }); ctx.stroke();
        label(ctx, small ? "total money (dashed = ₹6,000)" : "total money over time (dashed = ₹6,000)", 12, cTop - 2, { base: "bottom", size: 10 });
      }
      if (b.mode === "ledger") label(ctx, b.rows + " ledger rows, each pair sums to 0", w - 12, 4, { align: "right", base: "top", size: 10 });
    }
    K.seg("wl-mode", function (v) { e.mode = v; reset(); });
    K.range("wl-rate", function (v) { return v + " /s"; }, function (v) { e.rate = v; });
    K.range("wl-lat", function (v) { return Math.round(v * 1000) + " ms"; }, function (v) { e.lat = v; });
    reset();
    return function (dt) { K.step(e, tick, dt); draw(); };
  };

  // ---- UPI: debit succeeds, credit is late: pending, then a late credit or an auto-reversal ----
  function makeUpi(o) {
    var u = { timeout: 2, resolveAfter: 6, fast: 0.25, slow: 3, remitterUp: true, benefUp: true, benefSlow: false, txns: [], nextId: 1 };
    u.pay = function (t, amount) {
      var x = { id: u.nextId++, t: t, amount: amount };
      u.txns.push(x);
      if (!u.remitterUp) { x.state = "declined"; x.debited = false; return x; }
      x.debited = true;
      if (!u.benefUp) { x.state = "pending"; x.creditAt = null; return x; }
      var d = u.benefSlow ? u.slow : u.fast; x.creditAt = t + d; x.state = d <= u.timeout ? "success" : "pending";   // slower than the timeout = we cannot tell yet
      return x;
    };
    u.tick = function (t) {
      u.txns.forEach(function (x) {
        if (x.state !== "pending") return;
        if (x.creditAt != null && t >= x.creditAt) { x.state = "late"; x.doneAt = t; }
        else if (t - x.t >= u.resolveAfter) { x.state = "reversed"; x.doneAt = t; }
      });
    };
    u.count = function (s) { return u.txns.filter(function (x) { return x.state === s; }).length; };
    u.inLimbo = function () { return u.txns.filter(function (x) { return x.state === "pending"; }).reduce(function (a, x) { return a + x.amount; }, 0); };
    return u;
  }

  S.sims.upi = function () {
    var canvas = K.canvas($("#upCanvas")), e = {}, RATE = 1.2, STEP = 0.35;   // STEP = seconds a particle spends per hop
    function reset() { Object.assign(e, { t: 0, accum: 0, acc: 0, u: makeUpi(), parts: [] }); show(); }
    function tick(dt) {
      var u = e.u; e.t += dt; e.acc += RATE * dt;
      while (e.acc >= 1) { e.acc -= 1; e.parts.push({ x: u.pay(e.t, 100 * (1 + rint(20))), t: 0 }); }
      var was = {}; u.txns.forEach(function (x) { was[x.id] = x.state; });
      u.tick(e.t);
      u.txns.forEach(function (x) { if (was[x.id] === "pending" && x.state !== "pending") e.parts.push({ x: x, t: 0, fin: x.state }); });
      if (u.txns.length > 300) u.txns = u.txns.filter(function (x) { return x.state === "pending" || e.t - x.t < 60; });
      e.parts = e.parts.filter(function (p) { return (p.t += dt) < STEP * 6; });
      show();
    }
    function show() {
      var u = e.u; if (!u) return;
      K.stat("up-ok", String(u.count("success") + u.count("late")));
      var n = u.count("pending"); K.stat("up-pend", n ? n + " (" + inr(u.inLimbo()) + ")" : "0", n ? "warn" : "good");
      K.stat("up-rev", String(u.count("reversed")), u.count("reversed") ? "warn" : ""); K.stat("up-dec", String(u.count("declined")), u.count("declined") ? "bad" : "");
    }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var u = e.u, small = w < 520, nw = K.clamp(w * 0.2, 64, 112), nh = small ? 36 : 42, edge = Math.max(w * 0.1, nw / 2 + 6);
      var app = { x: edge, y: h * 0.3, w: nw, h: nh }, shop = { x: edge, y: h * 0.72, w: nw, h: nh }, sw = { x: w / 2, y: h * 0.5, w: nw, h: nh };
      var bank = { x: w - edge, y: h * 0.3, w: nw, h: nh }, sbank = { x: w - edge, y: h * 0.72, w: nw, h: nh };
      ctx.strokeStyle = C.wire; ctx.globalAlpha = 0.3; ctx.lineWidth = 1.5; [app, shop, bank, sbank].forEach(function (n) { K.poly(ctx, [n, sw]); }); ctx.globalAlpha = 1;
      e.parts.forEach(function (p) {
        var d = p.t / STEP, tx = p.x, path, col;
        if (p.fin) {   // late credit travels back to the shop; a reversal travels back to the payer
          col = p.fin === "late" ? C.ok : C.signal; path = p.fin === "late" ? [sbank, sw, shop] : [sw, bank, sw, app];
          if (d < path.length - 1) K.glow(ctx, K.pathAt(path, d / (path.length - 1)), 4, col, 1); return;
        }
        if (tx.state === "declined") { if (d < 2) K.glow(ctx, K.pathAt([app, sw, bank], d / 2), 4, C.wire, 1); else if (d < 2.6) K.xmark(ctx, bank, (d - 2) / 0.6, C.bad); return; }
        var hops = [app, sw, bank, sw, sbank], n = hops.length - 1;
        if (d < n) K.glow(ctx, K.pathAt(hops, d / n), 4, d < 2 ? C.wire : C.signal, 1);
        else if (tx.state === "success" && d < n + 1) K.glow(ctx, K.pathAt([sbank, sw, shop], d - n), 4, C.ok, 1);
        else if (tx.state === "pending" && d < n + 0.6) K.ring(ctx, sbank, (d - n) / 0.6, C.signal);
      });
      K.node(ctx, app, { label: small ? "Your app" : "Your app (PSP)", sub: "pays ₹" }); K.node(ctx, shop, { label: small ? "Shop app" : "Shop app (PSP)", sub: "gets paid" });
      K.node(ctx, sw, { label: "NPCI", sub: "UPI switch" });
      K.node(ctx, bank, { label: "Your bank", sub: "debit", stroke: u.remitterUp ? C.wire : C.bad, dashed: !u.remitterUp, subColor: u.remitterUp ? undefined : C.bad });
      K.node(ctx, sbank, { label: small ? "Shop bank" : "Shop's bank", sub: u.benefUp ? u.benefSlow ? "slow" : "credit" : "down", stroke: u.benefUp ? u.benefSlow ? C.signal : C.wire : C.bad, dashed: !u.benefUp, subColor: u.benefUp ? (u.benefSlow ? C.signal : undefined) : C.bad });
      var pend = u.txns.filter(function (x) { return x.state === "pending"; });
      if (pend.length) {
        var y = small ? 6 : sw.y + nh / 2 + 8, oldest = Math.max.apply(null, pend.map(function (x) { return e.t - x.t; }));
        label(ctx, small ? pend.length + " pending: debited, not credited" : pend.length + " pending: debited, not yet credited", sw.x, y, { align: "center", base: "top", col: C.signal, w: 600 });
        label(ctx, u.benefUp ? "waiting for the late credit answer" : small ? "reversal after " + u.resolveAfter + " s" : "auto-reversal after " + u.resolveAfter + " s (oldest " + oldest.toFixed(1) + " s)", sw.x, y + 14, { align: "center", base: "top", size: 10 });
      }
    }
    K.seg("up-rem", function (v) { e.u.remitterUp = v === "up"; });
    K.seg("up-ben", function (v) { e.u.benefUp = v !== "down"; e.u.benefSlow = v === "slow"; });
    reset();
    return function (dt) { K.step(e, tick, dt); draw(); };
  };

  // ---- Reconciliation: match our payments table to the bank file, day after day ----
  function makeDay(day, n, o) {
    var ours = [], bank = [], later = [];
    for (var i = 0; i < n; i++) {
      var id = "D" + day + "-" + String(i + 1).padStart(3, "0"), amt = 100 * (1 + rint(30));
      if (Math.random() >= o.lost) ours.push({ id: id, amt: amt });                                   // lost = we never recorded it
      var b = { id: id, amt: Math.random() < o.amount ? amt - Math.round(amt * 0.02) : amt };         // fee skimmed: amounts differ
      (Math.random() < o.late ? later : bank).push(b);                                                // late = bank settles it tomorrow
    }
    return { ours: ours, bank: bank, later: later };
  }
  function matchRows(ours, bank) {
    var byB = {}, byO = {}, rows = [];
    bank.forEach(function (x) { byB[x.id] = x; }); ours.forEach(function (x) { byO[x.id] = x; });
    ours.forEach(function (x) {
      var b = byB[x.id];
      rows.push(!b ? { id: x.id, res: "missing-bank", ours: x.amt } : { id: x.id, res: b.amt !== x.amt ? "amount" : "matched", ours: x.amt, bank: b.amt });
    });
    bank.forEach(function (x) { if (!byO[x.id]) rows.push({ id: x.id, res: "missing-ours", bank: x.amt }); });
    return rows;
  }

  S.sims.recon = function () {
    var canvas = K.canvas($("#rcCanvas")), e = { lost: 0.1, late: 0.15, amt: 0.05 }, N = 12, DAY = 6;
    function reset() { Object.assign(e, { t: 0, accum: 0, day: 0, carryOurs: [], carryBank: [], tot: { matched: 0, "missing-bank": 0, "missing-ours": 0, amount: 0 }, rows: [], ours: [], bank: [], dayT: DAY }); nextDay(); show(); }
    function nextDay() {
      e.day++; e.dayT = 0;
      var d = makeDay(e.day, N, { lost: e.lost, late: e.late, amount: e.amt });
      e.ours = e.carryOurs.concat(d.ours); e.bank = e.carryBank.concat(d.bank);   // yesterday's unmatched items roll into today's run
      e.rows = matchRows(e.ours, e.bank);
      e.carryOurs = e.rows.filter(function (r) { return r.res === "missing-bank"; }).map(function (r) { return { id: r.id, amt: r.ours }; });
      e.carryBank = d.later; e.counted = 0;
    }
    function tick(dt) {
      e.t += dt; e.dayT += dt;
      var upto = Math.min(e.rows.length, Math.floor(e.dayT / (DAY * 0.7) * e.rows.length));
      for (; e.counted < upto; e.counted++) { var r = e.rows[e.counted]; if (r.res !== "missing-bank") e.tot[r.res]++; }
      if (e.dayT >= DAY) { e.tot["missing-bank"] = e.carryOurs.length; nextDay(); }
      show();
    }
    function show() {
      var t = e.tot; if (!t) return;
      K.stat("rc-ok", String(t.matched)); K.stat("rc-bank", String(e.carryOurs.length), e.carryOurs.length ? "warn" : "good");
      K.stat("rc-ours", String(t["missing-ours"]), t["missing-ours"] ? "bad" : "good"); K.stat("rc-amt", String(t.amount), t.amount ? "bad" : "good");
    }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var small = w < 520, top = 30, rows = Math.max(e.ours.length, e.bank.length, 1), rh = Math.max(11, Math.min(16, (h - top - 8) / rows)), cw = small ? w * 0.36 : w * 0.3, lx = 12, rx = w - 12 - cw;
      label(ctx, small ? "Our records" : "Our records (payments table)", lx, top - 14, { w: 600 }); label(ctx, small ? "Bank file" : "Bank settlement file", rx + cw, top - 14, { w: 600, align: "right" });
      label(ctx, "Day " + e.day, w / 2, top - 14, { w: 600, col: C.ink, align: "center" });
      var shown = Math.min(e.rows.length, Math.floor(e.dayT / (DAY * 0.7) * e.rows.length)), res = {};
      e.rows.slice(0, shown).forEach(function (r) { res[r.id] = r.res; });
      var colOf = function (s) { return s === "matched" ? C.ok : s === "missing-bank" ? C.signal : s === "missing-ours" || s === "amount" ? C.bad : C.line; };
      var yO = {}, yB = {};
      function cell(x, y, id, amt) {
        var s = res[id], old = id.indexOf("D" + e.day + "-") !== 0;   // carried-over rows from a previous day are drawn muted
        K.rrect(ctx, x, y, cw, rh - 2, 3); ctx.fillStyle = C.surface; ctx.fill(); ctx.strokeStyle = s ? colOf(s) : C.line; ctx.lineWidth = s && s !== "matched" ? 1.8 : 1; ctx.stroke();
        label(ctx, id, x + 5, y + (rh - 2) / 2, { col: old ? C.muted : C.ink, size: small ? 9 : 10 }); label(ctx, inr(amt), x + cw - 5, y + (rh - 2) / 2, { col: old ? C.muted : C.ink, size: small ? 9 : 10, align: "right" });
      }
      e.ours.forEach(function (r, i) { yO[r.id] = top + i * rh; cell(lx, yO[r.id], r.id, r.amt); });
      e.bank.forEach(function (r, i) { yB[r.id] = top + i * rh; cell(rx, yB[r.id], r.id, r.amt); });
      e.rows.slice(0, shown).forEach(function (r) {
        var a = yO[r.id], b = yB[r.id], m = (rh - 2) / 2;
        ctx.strokeStyle = colOf(r.res); ctx.lineWidth = 1.4; ctx.globalAlpha = 0.75;
        if (a != null && b != null) { ctx.beginPath(); ctx.moveTo(lx + cw, a + m); ctx.lineTo(rx, b + m); ctx.stroke(); }
        else { ctx.setLineDash([3, 3]); ctx.beginPath(); if (a != null) { ctx.moveTo(lx + cw, a + m); ctx.lineTo(lx + cw + 18, a + m); } else { ctx.moveTo(rx, b + m); ctx.lineTo(rx - 18, b + m); } ctx.stroke(); ctx.setLineDash([]); }
        ctx.globalAlpha = 1;
      });
      if (!small) {
        var items = [["matched", C.ok], ["not in bank yet", C.signal], ["break", C.bad]], y = h - 10; ctx.font = "500 10px " + K.FONT;
        var widths = items.map(function (i) { return ctx.measureText(i[0]).width + 26; }), x = w / 2 - widths.reduce(function (a, b) { return a + b; }, 0) / 2;
        items.forEach(function (it, i) { ctx.fillStyle = it[1]; ctx.fillRect(x, y - 1.5, 12, 3); label(ctx, it[0], x + 16, y); x += widths[i]; });
      }
    }
    K.range("rc-lost", function (v) { return v + "%"; }, function (v) { e.lost = v / 100; });
    K.range("rc-late", function (v) { return v + "%"; }, function (v) { e.late = v / 100; });
    K.range("rc-amtr", function (v) { return v + "%"; }, function (v) { e.amt = v / 100; });
    reset();
    return function (dt) { K.step(e, tick, dt); draw(); };
  };
})(window.Syslab);
