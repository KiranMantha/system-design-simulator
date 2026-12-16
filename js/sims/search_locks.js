/* Full-text search (inverted index vs LIKE) and database deadlocks (lock order, detection). */
(function (S) {
  var K = S.core, C = K.C, $ = K.qs, num = K.num;
  function label(ctx, txt, x, y, o) { o = o || {}; ctx.fillStyle = o.col || C.muted; ctx.font = (o.w || 500) + " " + (o.size || 10) + "px " + K.FONT; ctx.textAlign = o.align || "left"; ctx.textBaseline = o.base || "middle"; ctx.fillText(txt, x, y); }

  // ---- Search: tokenise, stem, build an inverted index, score with TF-IDF ----
  var PRODUCTS = ["Running shoes for men, lightweight and breathable", "Women’s trail running shoe with grip", "Cotton t-shirt for running and gym", "Leather office shoes, black", "Kids school shoes with velcro", "Wireless earphones for running", "Yoga mat, non slip", "Men’s formal shirt, white cotton", "Smart watch that tracks runs and steps", "Walking shoes for women, soft sole"];
  var STOP = { a: 1, an: 1, and: 1, for: 1, the: 1, with: 1, that: 1, of: 1, to: 1, in: 1, on: 1, s: 1, t: 1 };
  function stem(w) {   // crude suffix stripper: running → run, shoes → shoe
    if (w.length > 5 && /ning$/.test(w)) return w.slice(0, -4);
    if (/(ss|x|ch|sh)es$/.test(w)) return w.slice(0, -2);
    var sf = ["ing", "ers", "er", "s"]; for (var i = 0; i < sf.length; i++) if (w.length > sf[i].length + 2 && w.slice(-sf[i].length) === sf[i] && !/ss$/.test(w)) return w.slice(0, -sf[i].length);
    return w;
  }
  function tokens(text, st) { return text.toLowerCase().replace(/[’']/g, "").split(/[^a-z0-9]+/).filter(function (w) { return w && !STOP[w]; }).map(function (w) { return st ? stem(w) : w; }); }
  function buildIndex(docs, st) {
    var idx = new Map();
    docs.forEach(function (d, id) { var tf = new Map(); tokens(d, st).forEach(function (w) { tf.set(w, (tf.get(w) || 0) + 1); }); tf.forEach(function (n, w) { if (!idx.has(w)) idx.set(w, []); idx.get(w).push({ id: id, tf: n }); }); });
    return idx;
  }
  function search(idx, docs, q, st) {
    var terms = Array.from(new Set(tokens(q, st))), score = new Map(), posts = 0;
    terms.forEach(function (w) { var list = idx.get(w) || []; posts += list.length; var idf = Math.log(1 + docs.length / (list.length || 1)); list.forEach(function (p) { score.set(p.id, (score.get(p.id) || 0) + p.tf * idf); }); });
    var hits = []; score.forEach(function (sc, id) { hits.push({ id: id, score: sc, matched: terms.filter(function (w) { return (idx.get(w) || []).some(function (p) { return p.id === id; }); }).length }); });
    hits.sort(function (a, b) { return b.matched - a.matched || b.score - a.score; });   // products matching more of the query terms rank first
    return { terms: terms, hits: hits, postings: posts };
  }
  function like(docs, q) { var s = q.trim().toLowerCase(); return { hits: s ? docs.map(function (d, i) { return { id: i, d: d }; }).filter(function (x) { return x.d.toLowerCase().indexOf(s) >= 0; }).map(function (x) { return x.id; }) : [], scanned: docs.length }; }

  S.sims.es = function () {
    var canvas = K.canvas($("#esCanvas")), t = { q: "running shoes", stem: true, scale: 1e4 };
    function run() {
      t.idx = buildIndex(PRODUCTS, t.stem); t.r = search(t.idx, PRODUCTS, t.q, t.stem); t.l = like(PRODUCTS, t.q);
      K.stat("es-hits", String(t.r.hits.length), t.r.hits.length ? "good" : "bad"); K.stat("es-like", String(t.l.hits.length), t.l.hits.length ? "" : "bad"); K.stat("es-scan", num(t.scale), "bad"); K.stat("es-post", String(t.r.terms.length), "good");
    }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var r = t.r, small = w < 520; if (!r) return;
      var lx = 14, lw = small ? w - 28 : w * 0.36, rx = small ? 14 : lx + lw + 20, rw = small ? w - 28 : w - 14 - rx, y = 8, chip = small ? 14 : 16;
      label(ctx, small ? "index: term → products" : "inverted index: term → products containing it", lx, y, { base: "top" }); y += 16;
      if (!r.terms.length) label(ctx, "type a word", lx, y, { base: "top" });
      r.terms.forEach(function (term) {
        var list = t.idx.get(term) || [];
        K.rrect(ctx, lx, y, lw, chip + 8, 5); ctx.fillStyle = C.surface; ctx.fill(); ctx.strokeStyle = list.length ? C.wire : C.bad; ctx.lineWidth = 1; ctx.stroke();
        label(ctx, "\"" + term + "\"", lx + 6, y + (chip + 8) / 2, { w: 700, size: small ? 10 : 11, col: C.ink });
        var x = lx + (small ? 70 : 80);
        for (var i = 0; i < list.length; i++) { if (x + chip > lx + lw - 4) break; K.rrect(ctx, x, y + 4, chip, chip, 3); ctx.fillStyle = C.wire; ctx.globalAlpha = 0.25; ctx.fill(); ctx.globalAlpha = 1; label(ctx, String(list[i].id + 1), x + chip / 2, y + 4 + chip / 2, { size: 9, w: 600, col: C.ink, align: "center" }); x += chip + 3; }
        if (!list.length) label(ctx, "no products", x, y + (chip + 8) / 2, { size: 9, col: C.bad });
        y += chip + 12;
      });
      if (!small) { label(ctx, "query \"" + t.q + "\" → terms: " + (r.terms.join(", ") || "none"), lx, y + 4, { size: 9, base: "top" }); label(ctx, "title of product 2 → " + tokens(PRODUCTS[1], t.stem).join(", "), lx, y + 18, { size: 9, base: "top" }); }
      var ry = small ? y + 6 : 8; label(ctx, "ranked results (TF-IDF)", rx, ry, { base: "top" }); ry += 16;
      var rowH = small ? 16 : 19, best = Math.max.apply(null, [1e-9].concat(r.hits.map(function (x) { return x.score; }))), rows = Math.max(1, Math.floor((h - ry - (small ? 20 : 44)) / rowH));
      r.hits.slice(0, rows).forEach(function (hit, i) {
        var yy = ry + i * rowH, full = hit.matched === r.terms.length;
        K.rrect(ctx, rx, yy, rw, rowH - 3, 4); ctx.fillStyle = C.surface; ctx.fill(); ctx.fillStyle = full ? C.ok : C.signal; ctx.globalAlpha = 0.22; ctx.fillRect(rx, yy, rw * hit.score / best, rowH - 3); ctx.globalAlpha = 1;
        var txt = (hit.id + 1) + ". " + PRODUCTS[hit.id]; ctx.font = "500 " + (small ? 9 : 10) + "px " + K.FONT; var cut = false; while (ctx.measureText(txt).width > rw - 60 && txt.length > 10) { txt = txt.slice(0, -2); cut = true; }
        label(ctx, txt + (cut ? "…" : ""), rx + 5, yy + (rowH - 3) / 2, { size: small ? 9 : 10, col: C.ink }); label(ctx, hit.matched + "/" + r.terms.length, rx + rw - 5, yy + (rowH - 3) / 2, { size: small ? 9 : 10, col: full ? C.ok : C.muted, align: "right" });
      });
      if (!r.hits.length) label(ctx, "no results", rx, ry, { col: C.bad, base: "top" });
      var fy = h - (small ? 14 : 34);
      label(ctx, small ? "LIKE: " + t.l.hits.length + " found, read " + num(t.scale) : "SQL LIKE '%" + t.q + "%': " + t.l.hits.length + " found after reading all " + num(t.scale) + " products", rx, fy, { size: small ? 9 : 10, w: 600, col: t.l.hits.length ? C.ink : C.bad });
      if (!small) label(ctx, "index: " + r.hits.length + " found by reading " + r.terms.length + " term list" + (r.terms.length === 1 ? "" : "s") + ", whatever the catalogue size", rx, fy + 16, { size: 10, w: 600, col: C.ok });
    }
    $("#es-q").addEventListener("input", function (x) { t.q = x.target.value.slice(0, 60); [].forEach.call($("#es-pre").querySelectorAll("button"), function (b) { b.setAttribute("aria-pressed", String(b.dataset.v === t.q)); }); run(); });
    K.seg("es-pre", function (v) { t.q = v; $("#es-q").value = v; run(); });
    K.seg("es-stem", function (v) { t.stem = v === "on"; run(); });
    K.range("es-size", function (v) { return num(Math.pow(10, v)); }, function (v) { t.scale = Math.pow(10, v); run(); });
    run();
    return function () { draw(); };
  };

  // ---- Deadlocks: two transactions lock the same two rows in opposite order ----
  function makeLocks(o) {
    var t = { accounts: 4, rate: o.rate, work: 0.4, gap: 0.3, detect: o.detect, ordered: o.ordered, now: 0, acc: 0, next: 1, txns: [], owner: [null, null, null, null], done: 0, deadlocks: 0, aborted: 0, waitSum: 0, nextDetect: o.detect, log: [], lastCycle: [] };
    function note(s) { t.log.unshift({ t: t.now, text: s }); if (t.log.length > 8) t.log.pop(); }
    function release(x) { x.held.forEach(function (a) { t.owner[a] = null; }); x.held = []; }
    t.start = function () {
      var from = Math.floor(Math.random() * t.accounts), to; do to = Math.floor(Math.random() * t.accounts); while (to === from);
      var x = { id: t.next++, from: from, to: to, born: t.now, held: [], state: "locking", retry: 0, waited: 0, order: t.ordered ? [Math.min(from, to), Math.max(from, to)] : [from, to] };   // sorted = always lock the lower id first: no cycles
      t.txns.push(x); return x;
    };
    t.cycle = function () {   // wait-for graph: txn → owner of the lock it is waiting on; any loop is a deadlock
      var wait = new Map();
      t.txns.forEach(function (x) { if (x.state === "locking" && x.held.length < 2) { var want = x.order[x.held.length], own = t.owner[want]; if (own != null && own !== x.id) wait.set(x.id, own); } });
      var keys = Array.from(wait.keys());
      for (var i = 0; i < keys.length; i++) { var path = [keys[i]], cur = wait.get(keys[i]); while (cur != null && path.indexOf(cur) < 0) { path.push(cur); cur = wait.get(cur); } if (cur != null) return path.slice(path.indexOf(cur)); }
      return [];
    };
    t.tick = function (dt) {
      t.now += dt; t.acc += t.rate * dt; while (t.acc >= 1) { t.acc -= 1; t.start(); }
      t.txns.forEach(function (x) {
        if (x.state === "retry") { if (t.now >= x.retryAt) { x.state = "locking"; x.born = t.now; } return; }
        if (x.state === "working") { if (t.now >= x.doneAt) { release(x); x.state = "done"; t.done++; } return; }
        if (x.held.length < 2 && !(x.held.length === 1 && t.now < x.nextAt)) { var want = x.order[x.held.length]; if (t.owner[want] == null) { t.owner[want] = x.id; x.held.push(want); x.nextAt = t.now + t.gap; } }
        if (x.held.length === 2) { x.state = "working"; x.doneAt = t.now + t.work; } else { x.waited += dt; t.waitSum += dt; }
      });
      t.txns = t.txns.filter(function (x) { return x.state !== "done"; });
      if (t.now >= t.nextDetect) {
        t.nextDetect = t.now + t.detect; var cyc = t.cycle();
        if (cyc.length) {
          t.deadlocks++; t.lastCycle = cyc.slice();
          var victim = t.txns.filter(function (x) { return cyc.indexOf(x.id) >= 0; }).sort(function (a, b) { return b.born - a.born; })[0];   // abort the youngest transaction in the cycle
          release(victim); victim.state = "retry"; victim.retry++; victim.retryAt = t.now + 0.3; t.aborted++;
          note("deadlock: T" + cyc.join(" → T") + " → T" + cyc[0] + "; aborted T" + victim.id + ", retrying");
        }
      }
    };
    t.name = function (i) { return String.fromCharCode(65 + i); };
    return t;
  }

  S.sims.dlock = function () {
    var canvas = K.canvas($("#dlCanvas")), e = { accum: 0, ordered: false, detect: 1, rate: 1.8, flash: 0 };
    function reset() { e.B = makeLocks({ ordered: e.ordered, detect: e.detect, rate: e.rate }); e.seen = 0; show(); }
    function tick(dt) { var b = e.B; b.tick(dt); if (b.deadlocks !== e.seen) { e.seen = b.deadlocks; e.flash = 1.2; } e.flash = Math.max(0, e.flash - dt); show(); }
    function show() {
      var b = e.B, avg = b.done ? b.waitSum / b.done : 0, q = b.txns.filter(function (x) { return x.state === "locking" && x.held.length < 2; }).length;
      K.stat("dl-done", String(b.done), "good"); K.stat("dl-dead", String(b.deadlocks), b.deadlocks ? "bad" : "good"); K.stat("dl-wait", avg.toFixed(1) + " s", avg > 3 ? "bad" : avg > 0.8 ? "warn" : "good"); K.stat("dl-q", String(q), q > 8 ? "bad" : q > 3 ? "warn" : "");
    }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var b = e.B, small = w < 520, span = small ? w - 28 : w * 0.62, cy = h / 2, off = Math.min(h * 0.33, 90), n = b.accounts;
      var acct = function (i) { return { x: 14 + span * (i + 0.5) / n, y: cy }; }, txns = b.txns.filter(function (x) { return x.state !== "retry"; }).slice(0, 10), pos = new Map(), cols = Math.ceil(txns.length / 2) || 1;
      txns.forEach(function (x, i) { pos.set(x.id, { x: 14 + span * (Math.floor(i / 2) + 0.5) / cols, y: i % 2 ? cy + off : cy - off }); });
      var cyc = {}; (e.flash > 0 ? b.lastCycle : []).forEach(function (id) { cyc[id] = 1; });
      txns.forEach(function (x) {
        var p = pos.get(x.id);
        x.held.forEach(function (a) { var q = acct(a); ctx.strokeStyle = cyc[x.id] ? C.bad : C.ok; ctx.lineWidth = 2.5; ctx.setLineDash([]); ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(p.x, p.y); ctx.stroke(); });   // solid = holds the lock
        if (x.state === "locking" && x.held.length < 2) { var want = x.order[x.held.length]; if (b.owner[want] != null && b.owner[want] !== x.id) { var q = acct(want); ctx.strokeStyle = cyc[x.id] ? C.bad : C.signal; ctx.lineWidth = 2; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke(); ctx.setLineDash([]); } }   // dashed = waiting for it
      });
      for (var i = 0; i < n; i++) {
        var a = acct(i), own = b.owner[i]; K.rrect(ctx, a.x - 22, a.y - 16, 44, 32, 7); ctx.fillStyle = C.surface; ctx.fill(); ctx.strokeStyle = own != null ? C.wire : C.line; ctx.lineWidth = 1.5; ctx.stroke();
        label(ctx, b.name(i), a.x, a.y - 3, { w: 700, size: 13, col: C.ink, align: "center" }); label(ctx, own != null ? "T" + own : "free", a.x, a.y + 9, { size: 8, align: "center" });
      }
      txns.forEach(function (x) {
        var p = pos.get(x.id), col = cyc[x.id] ? C.bad : x.state === "working" ? C.ok : x.held.length ? C.signal : C.muted, r = small ? 11 : 13;
        K.dot(ctx, p, r, C.surface); ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke(); label(ctx, b.name(x.from) + "→" + b.name(x.to), p.x, p.y, { w: 700, size: small ? 8 : 9, col: C.ink, align: "center" });
      });
      if (e.flash > 0) label(ctx, "DEADLOCK: cycle found, victim killed", 14 + span / 2, 6, { w: 700, size: 12, col: C.bad, align: "center", base: "top" });
      label(ctx, small ? "solid = holds · dashed = waits" : "solid line = holds the row lock · dashed = waiting for it", 14, h - 4, { base: "bottom", size: 9 });
      if (small) return;
      var lx = 14 + span + 14, lw = w - 14 - lx; label(ctx, "detector log", lx, 8, { base: "top" });
      b.log.slice(0, Math.floor((h - 30) / 16)).forEach(function (l, i) { var txt = l.text; ctx.font = "500 9px " + K.FONT; while (ctx.measureText(txt).width > lw - 6 && txt.length > 10) txt = txt.slice(0, -2); label(ctx, txt === l.text ? txt : txt + "…", lx, 24 + i * 16, { size: 9, col: C.bad, base: "top" }); });
      if (!b.log.length) label(ctx, "no deadlocks so far", lx, 24, { col: C.ok, base: "top" });
    }
    K.seg("dl-order", function (v) { e.ordered = v === "sorted"; reset(); });
    K.range("dl-det", function (v) { return v.toFixed(1) + " s"; }, function (v) { e.detect = v; if (e.B) { e.B.detect = v; e.B.nextDetect = Math.min(e.B.nextDetect, e.B.now + v); } });
    K.range("dl-rate", function (v) { return v.toFixed(1); }, function (v) { e.rate = v; if (e.B) e.B.rate = v; });
    reset();
    return function (dt) { K.step(e, tick, dt); draw(); };
  };
  // ---- Transactions: atomic commit, rollback on crash, and durability of a "successful" transfer ----
  var NAMES = ["Asha", "Bilal", "Chen", "Divya"], START = 1000, inr = function (n) { return "₹" + n.toLocaleString("en-IN"); };
  function makeBank(o) {
    var n = 4, b = { txn: o.txn, sync: o.sync, rate: 2, step: 0.4, flush: 1, now: 0, acc: 0, next: 1, bal: [], disk: [], open: [], committed: 0, acked: [], crashes: 0, lost: 0, rolledBack: 0, destroyed: 0, lastFlush: 0, log: [] };
    for (var i = 0; i < n; i++) { b.bal.push(START); b.disk.push(START); }
    function note(text, kind) { b.log.unshift({ t: b.now, text: text, kind: kind }); if (b.log.length > 8) b.log.pop(); }
    b.total = function () { return b.bal.reduce(function (a, x) { return a + x; }, 0); }; b.expected = function () { return START * n; }; b.commitMs = function () { return b.sync === "fsync" ? 6 : 1; };
    function begin() {
      var from = Math.floor(Math.random() * n), to; do to = Math.floor(Math.random() * n); while (to === from);
      var x = { id: b.next++, from: from, to: to, amt: 10 + Math.floor(Math.random() * 9) * 10, at: b.now + b.step }; b.open.push(x);
      if (!b.txn) { b.bal[from] -= x.amt; b.disk[from] -= x.amt; }   // no transaction: the debit is saved on its own, before the credit exists
    }
    function finish(x) {
      if (b.txn) b.bal[x.from] -= x.amt; b.bal[x.to] += x.amt; b.committed++;
      if (b.sync === "fsync" || !b.txn) { if (b.txn) b.disk[x.from] -= x.amt; b.disk[x.to] += x.amt; } else b.acked.push(x);   // async commit: told "OK" before the log is on disk
    }
    function flush() { b.acked.forEach(function (x) { b.disk[x.from] -= x.amt; b.disk[x.to] += x.amt; }); b.acked = []; b.lastFlush = b.now; }
    b.tick = function (dt) {
      b.now += dt; b.acc += b.rate * dt; while (b.acc >= 1) { b.acc -= 1; begin(); }
      b.open = b.open.filter(function (x) { if (b.now >= x.at) { finish(x); return false; } return true; });
      if (b.sync === "async" && b.now - b.lastFlush >= b.flush) flush();
    };
    b.crash = function () {
      b.crashes++; var open = b.open.length, unflushed = b.acked.length;
      if (b.txn) { b.rolledBack += open; b.lost += unflushed; note("crash: " + open + " unfinished transfer" + (open === 1 ? "" : "s") + " rolled back" + (unflushed ? ", " + unflushed + ' "successful" one' + (unflushed === 1 ? "" : "s") + " lost (not flushed)" : ""), unflushed ? "bad" : "ok"); }
      else { var gone = b.open.reduce(function (a, x) { return a + x.amt; }, 0); b.destroyed += gone; note("crash: " + open + " transfer" + (open === 1 ? "" : "s") + " debited but never credited, ₹" + gone + " vanished", open ? "bad" : "ok"); }
      b.open = []; b.acked = []; b.bal = b.disk.slice();   // memory is gone; only what reached disk survives
    };
    return b;
  }

  S.sims.txn = function () {
    var canvas = K.canvas($("#txCanvas")), e = { accum: 0, txn: true, sync: "fsync", flash: 0 };
    function reset() { e.L = makeBank({ txn: e.txn, sync: e.sync }); show(); }
    function tick(dt) { e.L.tick(dt); e.flash = Math.max(0, e.flash - dt); show(); }
    function show() {
      var b = e.L, gone = b.destroyed;
      K.stat("tx-miss", inr(gone), gone ? "bad" : "good"); K.stat("tx-rb", String(b.rolledBack), b.rolledBack ? "warn" : ""); K.stat("tx-lost", String(b.lost), b.lost ? "bad" : "good"); K.stat("tx-ms", b.commitMs() + " ms", b.sync === "fsync" ? "warn" : "good");
    }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var b = e.L, small = w < 520, n = b.bal.length;
      if (e.flash > 0) { ctx.fillStyle = C.bad; ctx.globalAlpha = e.flash * 0.25; ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 1; }
      var cw = (w - 28 - (n - 1) * 10) / n, ch = small ? 50 : 60, top = 14;
      b.bal.forEach(function (v, i) {
        var x = 14 + i * (cw + 10); K.rrect(ctx, x, top, cw, ch, 8); ctx.fillStyle = C.surface; ctx.fill(); ctx.strokeStyle = C.line; ctx.lineWidth = 1.2; ctx.stroke();
        label(ctx, NAMES[i], x + cw / 2, top + 6, { w: 600, size: small ? 9 : 10, align: "center", base: "top" }); label(ctx, inr(v), x + cw / 2, top + (small ? 20 : 24), { w: 700, size: small ? 13 : 16, col: v < START - 300 ? C.signal : C.ink, align: "center", base: "top" });
        if (!small && b.disk[i] !== v) label(ctx, "on disk " + inr(b.disk[i]), x + cw / 2, top + 44, { size: 9, align: "center", base: "top" });
      });
      var tot = b.total(), ok = tot === b.expected(), ty = top + ch + 12;
      label(ctx, "Total " + inr(tot) + " " + (ok ? "= " + inr(b.expected()) + " ✓" : "≠ " + inr(b.expected()) + " — money lost"), 14, ty, { w: 700, size: small ? 11 : 13, col: ok ? C.ok : C.bad, base: "top" });
      var ky = ty + (small ? 22 : 26), rh = small ? 15 : 17;
      label(ctx, small ? "in flight" : "transfers in flight (between the two updates)", 14, ky, { base: "top" });
      b.open.slice(0, 3).forEach(function (x, i) {
        var y = ky + 16 + i * rh; K.rrect(ctx, 14, y, w - 28, rh - 3, 4); ctx.fillStyle = C.surface; ctx.fill();
        label(ctx, "#" + x.id + " ₹" + x.amt + " " + NAMES[x.from] + " → " + NAMES[x.to], 20, y + (rh - 3) / 2, { size: small ? 9 : 10, col: C.ink });
        label(ctx, b.txn ? "inside transaction, not visible yet" : "already debited from " + NAMES[x.from] + ", not credited", w - 20, y + (rh - 3) / 2, { size: small ? 9 : 10, col: b.txn ? C.wire : C.signal, align: "right" });
      });
      if (!b.open.length) label(ctx, "none right now", 14, ky + 16, { size: 9, base: "top" });
      if (b.sync === "async" && b.acked.length) label(ctx, b.acked.length + " committed transfer" + (b.acked.length > 1 ? "s" : "") + ' told "OK" but not on disk yet', 14, ky + 16 + 3 * rh + 2, { w: 600, col: C.signal, base: "top" });
      var ly = ky + 16 + 3 * rh + (small ? 18 : 22), lines = Math.max(0, Math.floor((h - ly - 4) / (small ? 13 : 15)));
      b.log.slice(0, lines).forEach(function (l, i) { var txt = l.text; ctx.font = "500 " + (small ? 9 : 10) + "px " + K.FONT; while (ctx.measureText(txt).width > w - 30 && txt.length > 10) txt = txt.slice(0, -2); label(ctx, txt === l.text ? txt : txt + "…", 14, ly + i * (small ? 13 : 15), { size: small ? 9 : 10, col: l.kind === "bad" ? C.bad : C.ok, base: "top" }); });
    }
    $("#tx-crash").addEventListener("click", function () { e.L.crash(); e.flash = 1; show(); });
    K.seg("tx-mode", function (v) { e.txn = v === "txn"; reset(); });
    K.seg("tx-sync", function (v) { e.sync = v; reset(); });
    reset();
    return function (dt) { K.step(e, tick, dt); draw(); };
  };
})(window.Syslab);
