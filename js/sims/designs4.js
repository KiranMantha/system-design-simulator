/* System-design case studies, part 4: chat (WhatsApp ticks) and photo delivery (Instagram CDN). */
(function (S) {
  var K = S.core, C = K.C, $ = K.qs, num = K.num, ms = K.ms;
  function label(ctx, txt, x, y, o) { o = o || {}; ctx.fillStyle = o.col || C.muted; ctx.font = (o.w || 500) + " " + (o.size || 10) + "px " + K.FONT; ctx.textAlign = o.align || "left"; ctx.textBaseline = o.base || "middle"; ctx.fillText(txt, x, y, o.max); }
  var dot = function (ctx, x, y, r, col) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = col; ctx.fill(); };
  var pct = function (x) { return Math.round(x * 100) + "%"; };

  // ---- Chat: sent / delivered / read ticks, offline inbox, retries with de-duplication ----
  var HOP = 0.35, RETRY = 1, READ_DELAY = 0.6, LINES = ["hi!", "are you free?", "call me", "lunch at 1?", "sent the file", "ok 👍", "on my way", "where are you?", "happy birthday 🎉", "see you soon"];
  function makeChat(o) {
    var s = { loss: o.loss, online: true, open: true, now: 0, msgs: [], inbox: [], seen: new Set(), packets: [], timers: [], dups: 0, next: 1 };
    var later = function (dt, fn) { s.timers.push({ at: s.now + dt, fn: fn }); };
    function packet(from, to, kind, m, onArrive, lost) { s.packets.push({ from: from, to: to, kind: kind, id: m.id, t0: s.now, t1: s.now + HOP, lost: !!lost }); later(HOP, function () { if (!lost) onArrive(); }); }
    var ORDER = ["sending", "sent", "delivered", "read"], upgrade = function (m, st) { if (ORDER.indexOf(st) > ORDER.indexOf(m.state)) m.state = st; };      // ticks only ever move forward
    function transmit(m) {
      m.tries++;
      packet("a", "s", "msg", m, function () {
        if (s.seen.has(m.id)) s.dups++; else { s.seen.add(m.id); s.inbox.push(m); m.stored = s.now; deliver(); }                    // the message id lets the server drop a resend
        packet("s", "a", "ack", m, function () { upgrade(m, "sent"); }, Math.random() < s.loss);
      });
      later(RETRY, function () { if (m.state === "sending") transmit(m); });                                                          // no ack in 1 s: send again
    }
    function deliver() {
      if (!s.online) return;
      s.inbox.splice(0).forEach(function (m) {
        packet("s", "b", "msg", m, function () {
          if (!s.online) { s.inbox.push(m); return; } m.atBob = s.now;
          packet("b", "s", "delivered", m, function () { packet("s", "a", "delivered", m, function () { upgrade(m, "delivered"); }); }); markRead(m);
        });
      });
    }
    function markRead(m) { if (s.open && s.online && m.atBob != null && !m.readSent) { m.readSent = true; later(READ_DELAY, function () { packet("b", "s", "read", m, function () { packet("s", "a", "read", m, function () { upgrade(m, "read"); }); }); }); } }
    s.send = function (text) { var m = { id: s.next++, text: text || "", t: s.now, state: "sending", tries: 0, stored: null, atBob: null, readSent: false }; s.msgs.push(m); transmit(m); return m; };
    s.setOnline = function (v) { s.online = v; if (v) { deliver(); s.msgs.forEach(markRead); } };
    s.setOpen = function (v) { s.open = v; if (v) s.msgs.forEach(markRead); };
    s.tick = function (dt) {
      s.now += dt; var due; while ((due = s.timers.filter(function (t) { return t.at <= s.now; })).length) { s.timers = s.timers.filter(function (t) { return t.at > s.now; }); due.sort(function (a, b) { return a.at - b.at; }).forEach(function (t) { t.fn(); }); }
      s.packets = s.packets.filter(function (p) { return s.now < p.t1 + 0.3; });
    };
    s.count = function (st) { return s.msgs.filter(function (m) { return m.state === st; }).length; };
    return s;
  }
  S.sims.chat = function () {
    var canvas = K.canvas($("#chCanvas")), f = { accum: 0, auto: 0, n: 0, C: makeChat({ loss: 0 }) };
    function send() { f.C.send(LINES[f.n++ % LINES.length]); show(); }
    function tick(dt) { f.auto += dt; if (f.auto >= 2.4) { f.auto = 0; send(); } f.C.tick(dt); if (f.C.msgs.length > 40) f.C.msgs.splice(0, f.C.msgs.length - 40); show(); }
    function show() { var e = f.C; K.stat("ch-wait", String(e.inbox.length), e.inbox.length ? "warn" : "good"); K.stat("ch-del", String(e.count("delivered") + e.count("read"))); K.stat("ch-read", String(e.count("read")), "good"); K.stat("ch-dup", String(e.dups), e.dups ? "warn" : ""); }
    function ticks(ctx, x, y, m, col) {
      ctx.lineWidth = 1.5; ctx.strokeStyle = m.state === "read" ? C.wire : col;
      var check = function (dx) { ctx.beginPath(); ctx.moveTo(x + dx - 6, y); ctx.lineTo(x + dx - 3.5, y + 2.5); ctx.lineTo(x + dx + 1, y - 3); ctx.stroke(); };
      if (m.state === "sending") { ctx.beginPath(); ctx.arc(x - 3, y, 3.5, 0, Math.PI * 2); ctx.moveTo(x - 3, y - 2); ctx.lineTo(x - 3, y); ctx.lineTo(x - 1.5, y + 1); ctx.stroke(); ctx.lineWidth = 1; return; }       // a clock while unsent
      check(0); if (m.state !== "sent") check(4); ctx.lineWidth = 1;
    }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var a = f.C, small = w < 520, pw = small ? w * 0.32 : w * 0.28, pad = 10, bx = w - pad - pw, sw = small ? w * 0.22 : w * 0.2, sx = (w - sw) / 2, top = 20, bot = h - 10, X = { a: pad + pw, s: sx, b: bx };
      function phone(x, name, sub) { K.rrect(ctx, x, top, pw, bot - top, 12); ctx.fillStyle = C.surface; ctx.fill(); ctx.strokeStyle = C.line; ctx.stroke(); label(ctx, name, x + pw / 2, top + 6, { w: 700, size: 11, col: C.ink, align: "center", base: "top" }); if (sub) label(ctx, sub, x + pw / 2, top + 20, { size: 9, align: "center", base: "top" }); }
      phone(pad, "Alice"); phone(bx, "Bob", a.online ? a.open ? "chat open" : "chat closed" : "offline");
      K.rrect(ctx, sx, top + 30, sw, bot - top - 60, 10); ctx.fillStyle = C.panel; ctx.fill(); ctx.strokeStyle = C.wire; ctx.lineWidth = 1.5; ctx.stroke(); ctx.lineWidth = 1;
      label(ctx, small ? "server" : "chat server", w / 2, top + 36, { w: 700, size: 11, col: C.ink, align: "center", base: "top" }); label(ctx, small ? "Bob's inbox" : "Bob's inbox (offline queue)", w / 2, top + 52, { size: 9, align: "center", base: "top" });
      a.inbox.slice(0, 12).forEach(function (m, i) { K.rrect(ctx, sx + 8, top + 68 + i * 15, sw - 16, 12, 3); ctx.fillStyle = C.signal; ctx.globalAlpha = 0.25; ctx.fill(); ctx.globalAlpha = 1; label(ctx, "#" + m.id + (small ? "" : " " + m.text), w / 2, top + 74 + i * 15, { size: 9, col: C.ink, align: "center" }); });
      if (a.inbox.length > 12) label(ctx, "+" + (a.inbox.length - 12) + " more", w / 2, top + 74 + 180, { size: 9, align: "center" });
      var rh = small ? 18 : 20, fit = Math.max(1, Math.floor((bot - top - 40) / rh)), bw = pw - 16;
      a.msgs.slice(-fit).forEach(function (m, i) { var y = top + 34 + i * rh; K.rrect(ctx, pad + 8, y, bw, rh - 4, 5); ctx.fillStyle = C.ok; ctx.globalAlpha = 0.16; ctx.fill(); ctx.globalAlpha = 1; label(ctx, small ? "#" + m.id : m.text, pad + 13, y + (rh - 4) / 2, { size: small ? 9 : 10, col: C.ink }); ticks(ctx, pad + 8 + bw - 6, y + (rh - 4) / 2, m, C.muted); });
      var got = a.msgs.filter(function (m) { return m.atBob != null; });
      if (!a.online) label(ctx, "no connection", bx + pw / 2, (top + bot) / 2, { align: "center" });
      else if (a.open) got.slice(-fit).forEach(function (m, i) { var y = top + 34 + i * rh; K.rrect(ctx, bx + 8, y, bw, rh - 4, 5); ctx.fillStyle = C.panel; ctx.fill(); label(ctx, small ? "#" + m.id : m.text, bx + 13, y + (rh - 4) / 2, { size: small ? 9 : 10, col: C.ink }); });
      else { var unread = got.filter(function (m) { return !m.readSent; }).length; label(ctx, "Alice", bx + pw / 2, (top + bot) / 2 - 8, { w: 600, col: C.ink, align: "center" }); if (unread) { dot(ctx, bx + pw / 2, (top + bot) / 2 + 10, 9, C.ok); label(ctx, String(unread), bx + pw / 2, (top + bot) / 2 + 10, { w: 700, col: C.surface, align: "center" }); } }
      var LANE = { msg: 0.3, ack: 0.42, delivered: 0.56, read: 0.7 }, COL = { msg: C.ink, ack: C.muted, delivered: C.ok, read: C.wire };
      a.packets.forEach(function (p) {
        var t = Math.min(1, (a.now - p.t0) / (p.t1 - p.t0)), from = p.from === "s" ? p.to === "a" ? X.s : X.s + sw : X[p.from], to = p.to === "s" ? p.from === "a" ? X.s : X.s + sw : X[p.to], y = top + (bot - top) * LANE[p.kind], x = from + (to - from) * (p.lost ? Math.min(t, 0.5) : t);
        if (p.lost && t >= 0.5) K.xmark(ctx, { x: x, y: y }, Math.min(1, (t - 0.5) * 2), C.bad); else if (t < 1) dot(ctx, x, y, 3, COL[p.kind]);          // a lost ack dies half-way
      });
      if (!small) [["message", "msg"], ["stored ✓", "ack"], ["delivered ✓✓", "delivered"], ["read", "read"]].forEach(function (l) { var y = top + (bot - top) * LANE[l[1]] - 5; label(ctx, l[0], (X.a + X.s) / 2, y, { size: 9, col: COL[l[1]], align: "center", base: "bottom" }); if (l[1] !== "ack") label(ctx, l[0], (X.s + sw + X.b) / 2, y, { size: 9, col: COL[l[1]], align: "center", base: "bottom" }); });
    }
    $("#ch-send").addEventListener("click", send);
    K.seg("ch-net", function (v) { f.C.setOnline(v === "up"); show(); }); K.seg("ch-open", function (v) { f.C.setOpen(v === "open"); show(); }); K.range("ch-loss", function (v) { return v + "%"; }, function (v) { f.C.loss = v / 100; });
    show();
    return function (dt) { K.step(f, tick, K.reduced ? dt * 0.6 : dt); draw(); };
  };

  // ---- Photo delivery: an edge cache per city in front of a faraway store ----
  var CITIES = ["Delhi", "Mumbai", "Bengaluru"], EDGE_MS = 15, ORIGIN_MS = 180, MBPS = 4, SIZE_MB = { orig: 4, feed: 0.15 };
  function zipf(n, s, rnd) { var w = Array.from({ length: n }, function (_, i) { return 1 / Math.pow(i + 1, s); }), tot = w.reduce(function (a, b) { return a + b; }, 0); return function () { var r = rnd() * tot; for (var i = 0; i < n; i++) { r -= w[i]; if (r <= 0) return i; } return n - 1; }; }      // a few photos are far more popular
  function makeMedia(o) {
    var t = { cdn: o.cdn, cache: o.cache, resize: o.resize, edges: CITIES.map(function () { return new Map(); }), n: 0, hits: 0, originReqs: 0, ms: 0, mb: 0, recent: [] }, pick = zipf(o.photos, 1.2, Math.random);
    t.request = function () {
      var city = Math.floor(Math.random() * CITIES.length), photo = pick(), mb = t.resize ? SIZE_MB.feed : SIZE_MB.orig, hit = false;
      if (t.cdn) { var e = t.edges[city]; if (e.has(photo)) { hit = true; e.delete(photo); } e.set(photo, 1); while (e.size > t.cache) e.delete(e.keys().next().value); }                  // LRU: re-insert on every access
      var lat = EDGE_MS + (hit ? 0 : ORIGIN_MS) + mb / MBPS * 1000; t.n++; if (hit) t.hits++; else t.originReqs++; t.ms += lat; t.mb += mb;
      var r = { city: city, photo: photo, hit: hit, ms: lat, size: mb, cdn: t.cdn }; t.recent.unshift(r); if (t.recent.length > 12) t.recent.pop(); return r;
    };
    t.stats = function () { return { hitRate: t.n ? t.hits / t.n : 0, avgMs: t.n ? t.ms / t.n : 0, originShare: t.n ? t.originReqs / t.n : 0, mbPer: t.n ? t.mb / t.n : 0 }; };
    t.resetStats = function () { t.n = t.hits = t.originReqs = t.ms = t.mb = 0; };
    return t;
  }
  S.sims.insta = function () {
    var canvas = K.canvas($("#mdCanvas")), o = { accum: 0, acc: 0, fly: [], M: makeMedia({ cdn: true, cache: 30, resize: true, photos: 300 }) };
    function tick(dt) { for (o.acc += 10 * dt; o.acc >= 1; o.acc -= 1) o.fly.push({ r: o.M.request(), t: 0 }); o.fly.forEach(function (f) { f.t += dt / Math.min(2.2, 0.5 + f.r.ms / 900); }); o.fly = o.fly.filter(function (f) { return f.t < 1; }); show(); }
    function show() {
      var e = o.M.stats(), s = o.M; if (!s.n) return; K.stat("md-ms", ms(e.avgMs), e.avgMs > 400 ? "bad" : e.avgMs > 120 ? "warn" : "good"); K.stat("md-hit", s.cdn ? pct(e.hitRate) : "–", s.cdn ? e.hitRate > 0.6 ? "good" : "warn" : "");
      K.stat("md-org", pct(e.originShare), e.originShare > 0.5 ? "bad" : "good"); K.stat("md-mb", e.mbPer >= 1 ? e.mbPer.toFixed(1) + " MB" : Math.round(e.mbPer * 1e3) + " KB", e.mbPer > 1 ? "bad" : "good");
    }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var i = o.M, small = w < 520, top = 24, rowH = Math.min(64, (h * 0.62 - top) / 3), xp = small ? 34 : 60, xe = w * 0.42, xo = w - (small ? 44 : 70), oy = top + rowH * 1.5, Y = function (k) { return top + rowH * k + rowH / 2; };
      label(ctx, "phones", xp, top - 4, { align: "center", base: "bottom" }); label(ctx, small ? "CDN edge" : "CDN edge in the city", xe, top - 4, { align: "center", base: "bottom" }); label(ctx, "origin", xo, top - 4, { align: "center", base: "bottom" });
      K.node(ctx, { x: xo, y: oy, w: small ? 72 : 150, h: small ? 74 : 58 }, { type: "db", label: small ? "store" : "photo store", sub: small ? "far away" : "Singapore · 180 ms" });
      CITIES.forEach(function (c, k) {
        var y = Y(k); label(ctx, c, xp, y, { w: 600, col: C.ink, align: "center" }); ctx.strokeStyle = C.line; ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.moveTo(xp + 30, y); ctx.lineTo(xe - 40, y); ctx.moveTo(xe + 40, y); ctx.lineTo(xo - (small ? 36 : 56), oy); ctx.stroke(); ctx.setLineDash([]);
        K.node(ctx, { x: xe, y: y, w: small ? 62 : 116, h: rowH * 0.72 }, { type: "cdn", label: i.cdn ? i.edges[k].size + " photos" : "no CDN", state: i.cdn ? "ok" : "off", alpha: i.cdn ? 1 : 0.5, tint: C.ok, load: i.cdn ? i.edges[k].size / i.cache : null });
      });
      o.fly.forEach(function (f) {
        var y = Y(f.r.city), a = { x: xp + 30, y: y }, e = { x: xe, y: y }, org = { x: xo - 30, y: oy }, path = f.r.hit ? [a, e, a] : [a, e, org, e, a], p = K.pathAt(path, f.t); K.glow(ctx, p, 2.6, f.r.hit ? C.ok : C.signal, 0.9);         // green stays at the edge, amber goes all the way back
      });
      var ly = top + rowH * 3 + 14, rh = small ? 14 : 15, rows = Math.max(1, Math.floor((h - ly - 4) / rh)); label(ctx, "latest photo loads", 14, ly - 2, { base: "bottom" });
      i.recent.slice(0, rows).forEach(function (r, k) {
        var y = ly + k * rh; K.rrect(ctx, 14, y, w - 28, rh - 3, 4); ctx.fillStyle = C.surface; ctx.fill(); label(ctx, CITIES[r.city] + " · photo #" + (r.photo + 1) + (small ? "" : r.photo < 10 ? " (popular)" : ""), 20, y + (rh - 3) / 2, { col: C.ink });
        label(ctx, (r.hit ? "edge hit" : r.cdn ? "miss → origin" : "origin") + " · " + ms(r.ms), w - 20, y + (rh - 3) / 2, { col: r.hit ? C.ok : C.signal, align: "right" });
      });
    }
    var reset = function () { o.M.resetStats(); o.fly = []; };
    K.seg("md-cdn", function (v) { o.M.cdn = v === "on"; reset(); }); K.seg("md-size", function (v) { o.M.resize = v === "feed"; reset(); });
    K.range("md-cache", String, function (v) { o.M.cache = v; o.M.edges.forEach(function (e) { while (e.size > v) e.delete(e.keys().next().value); }); reset(); });
    return function (dt) { K.step(o, tick, K.reduced ? dt * 0.6 : dt); draw(); };
  };
})(window.Syslab);
