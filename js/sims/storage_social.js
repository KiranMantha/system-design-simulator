/* Timeline fan-out (tw) and file sync with chunk dedupe (dbx). */
(function (S) {
  var K = S.core, C = K.C, $ = K.qs;
  function label(ctx, txt, x, y, o) { o = o || {}; ctx.fillStyle = o.col || C.muted; ctx.font = (o.w || 500) + " " + (o.size || 10) + "px " + K.FONT; ctx.textAlign = o.align || "left"; ctx.textBaseline = o.base || "middle"; ctx.fillText(txt, x, y, o.max); }
  var short = function (n) { return n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + "M" : n >= 1e3 ? (n / 1e3).toFixed(n >= 1e4 ? 0 : 1) + "k" : String(Math.round(n)); };

  // ---- Timeline fan-out: copy each post into every follower's list (write) or merge at read time (read) ----
  var KINDS = [{ k: "normal", followers: 200, share: 0.97, followees: 260 }, { k: "popular", followers: 2e4, share: 0.0295, followees: 30 }, { k: "celebrity", followers: 2e6, share: 5e-4, followees: 10 }];
  var READ_BASE = 5, READ_PER_MERGE = 0.15;                                                         // ms to open the app: one cache hit + 0.15 ms per account merged live
  function makeTimeline(o) {
    var t = { mode: o.mode, threshold: o.threshold, cap: o.cap || 1e5, rate: o.rate || 40, now: 0, acc: 0, queue: 0, drained: 0, enq: 0, pending: [], posts: 0, delays: { normal: [], celebrity: [] }, recent: [] };
    var pushed = function (k) { return t.mode === "write" || (t.mode === "hybrid" && k.followers < t.threshold); };       // is this post copied into follower lists?
    t.merged = function () { return t.mode === "write" ? 0 : KINDS.reduce(function (s, k) { return s + (t.mode === "read" || k.followers >= t.threshold ? k.followees : 0); }, 0); };
    t.readMs = function () { return READ_BASE + READ_PER_MERGE * t.merged(); };
    var record = function (p) { var a = t.delays[p.kind === "celebrity" ? "celebrity" : "normal"]; a.push(p.visible - p.t); if (a.length > 200) a.shift(); };
    t.post = function (k) {
      k = k || KINDS[KINDS.length - 1]; var p = { kind: k.k, t: t.now, visible: null, inserts: 0 }; t.posts++;
      if (pushed(k)) { p.inserts = k.followers; t.queue += k.followers; t.enq += k.followers; p.until = t.enq; t.pending.push(p); } else { p.visible = t.now; record(p); }
      t.recent.unshift(p); if (t.recent.length > 12) t.recent.pop(); return p;
    };
    t.tick = function (dt) {
      t.now += dt; t.acc += t.rate * dt;
      while (t.acc >= 1) { t.acc -= 1; var r = Math.random(), k = KINDS[0]; for (var i = 0; i < KINDS.length; i++) { if (r < KINDS[i].share) { k = KINDS[i]; break; } r -= KINDS[i].share; } t.post(k); }
      var n = Math.min(t.queue, t.cap * dt); t.queue -= n; t.drained += n;
      while (t.pending.length && t.pending[0].until <= t.drained + 1e-6) { var p = t.pending.shift(); p.visible = t.now; record(p); }   // a post is visible once its last copy is written
    };
    t.avg = function (k) { var a = t.delays[k]; return a.length ? a.reduce(function (s, v) { return s + v; }, 0) / a.length : 0; };
    t.wait = function () { return t.queue / t.cap; };
    return t;
  }
  S.sims.tw = function () {
    var canvas = K.canvas($("#twCanvas")), s = { accum: 0, T: makeTimeline({ mode: "write", threshold: 1e5 }), fly: [], out: [] };
    function tick(dt) {
      var T = s.T, before = T.posts, drained = T.drained; T.tick(dt);
      for (var i = before; i < T.posts; i++) { var p = T.recent[T.posts - 1 - i]; if (p && p.inserts && Math.random() < 0.3) s.fly.push({ t: 0, kind: p.kind }); }
      var lit = Math.min(6, Math.round((T.drained - drained) / T.cap / dt * 3)); for (var j = 0; j < lit; j++) if (Math.random() < 0.5) s.out.push({ t: 0, c: Math.floor(Math.random() * 40) });
      s.fly.forEach(function (f) { f.t += dt * 2; }); s.out.forEach(function (f) { f.t += dt * 2.5; });
      s.fly = s.fly.filter(function (f) { return f.t < 1; }); s.out = s.out.filter(function (f) { return f.t < 1; }); show();
    }
    function show() {
      var T = s.T, rd = T.readMs(), nd = Math.max(T.avg("normal"), T.wait()), cd = T.delays.celebrity.length ? T.avg("celebrity") : null;
      K.stat("tw-read", rd.toFixed(0) + " ms", rd > 30 ? "bad" : rd > 10 ? "warn" : "good"); K.stat("tw-norm", nd.toFixed(1) + " s", T.wait() > 2 ? "bad" : "good");
      K.stat("tw-celeb", cd == null ? "–" : cd.toFixed(1) + " s", cd > 5 ? "bad" : "good"); K.stat("tw-q", short(T.queue), T.queue > 1e5 ? "bad" : T.queue > 2e4 ? "warn" : "good");
    }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return; K.background(canvas);
      var T = s.T, small = w < 520, top = 22, bh = Math.min(70, h * 0.3), bw = small ? (w - 48) / 3 : (w - 80) / 3, bx = function (i) { return 14 + i * (bw + (small ? 10 : 26)); };
      var box = function (i, title, sub, col) { K.rrect(ctx, bx(i), top, bw, bh, 8); ctx.fillStyle = C.surface; ctx.fill(); ctx.strokeStyle = col || C.line; ctx.lineWidth = 1.2; ctx.stroke(); label(ctx, title, bx(i) + bw / 2, top + 12, { col: C.ink, w: 700, size: small ? 10 : 11, align: "center" }); if (sub) label(ctx, sub, bx(i) + bw / 2, top + 26, { size: 9, align: "center", max: bw - 8 }); };
      label(ctx, "write path", 14, top - 10);
      box(0, "new posts", small ? "" : T.rate + " a second"); box(1, small ? "fan-out" : "fan-out queue", small ? "" : "workers copy " + short(T.cap) + "/s", T.queue > 1e5 ? C.bad : null); box(2, small ? "timelines" : "timeline caches", small ? "" : "one list per user");
      var fill = Math.min(1, T.queue / T.cap / 30), qx = bx(1) + 8, qw = bw - 16, qy = top + bh - 22;                // queue depth bar
      K.rrect(ctx, qx, qy, qw, 12, 3); ctx.fillStyle = C.panel; ctx.fill(); ctx.fillStyle = T.queue > 1e5 ? C.bad : C.signal; ctx.globalAlpha = 0.8; ctx.fillRect(qx, qy, qw * fill, 12); ctx.globalAlpha = 1;
      label(ctx, T.queue < 1 ? "empty" : short(T.queue) + " copies · " + (T.queue / T.cap).toFixed(1) + " s", qx + qw / 2, qy + 6, { col: C.ink, w: 600, size: 9, align: "center" });
      var gx = bx(2) + 8, gy = top + (small ? 20 : 34), gw = bw - 16, gh = bh - (small ? 26 : 40), cols = 10, rows = 4, cw = gw / cols, ch = gh / rows;      // timeline cache cells
      ctx.fillStyle = C.panel; for (var c = 0; c < cols * rows; c++) ctx.fillRect(gx + c % cols * cw + 1, gy + Math.floor(c / cols) * ch + 1, cw - 2, ch - 2);
      ctx.fillStyle = C.ok; s.out.forEach(function (o) { ctx.globalAlpha = 1 - o.t; ctx.fillRect(gx + o.c % cols * cw + 1, gy + Math.floor(o.c / cols) * ch + 1, cw - 2, ch - 2); }); ctx.globalAlpha = 1;
      s.fly.forEach(function (f) { var x0 = bx(0) + bw, x1 = bx(1); K.dot(ctx, { x: x0 + (x1 - x0) * f.t, y: top + bh / 2 }, f.kind === "celebrity" ? 5 : 2.6, f.kind === "celebrity" ? C.signal : C.ink, 0.9); });
      // read path
      var ry = top + bh + 34, rh = Math.min(64, h * 0.24), merged = T.merged();
      label(ctx, "read path: open the app · " + T.readMs().toFixed(0) + " ms", 14, ry - 8);
      K.rrect(ctx, 14, ry, bw * 0.7, rh, 8); ctx.fillStyle = C.surface; ctx.fill(); ctx.strokeStyle = C.line; ctx.stroke(); label(ctx, "you", 14 + bw * 0.35, ry + rh / 2, { col: C.ink, w: 600, align: "center" });
      ctx.strokeStyle = C.ok; ctx.lineWidth = 2;
      if (T.mode !== "read") { ctx.beginPath(); ctx.moveTo(14 + bw * 0.7, ry + rh * 0.3); ctx.lineTo(bx(2) + bw / 2, top + bh); ctx.stroke(); label(ctx, small ? "1 lookup" : "1 cache lookup", 14 + bw * 0.75, ry + rh * 0.18, { col: C.ok, size: 9 }); }
      if (merged) {                                                                                                    // one little line per followed account merged live
        var x0 = bx(1), span = bx(2) + bw - x0, n = Math.min(small ? 30 : 60, merged), yy = ry + rh * 0.72, sz = Math.max(2, Math.min(6, span / n - 2));
        ctx.strokeStyle = C.signal; ctx.lineWidth = 1; ctx.fillStyle = C.signal;
        for (var i = 0; i < n; i++) { var x = x0 + span * (i + 0.5) / n; ctx.globalAlpha = 0.35; ctx.beginPath(); ctx.moveTo(14 + bw * 0.7, ry + rh * 0.55); ctx.lineTo(x, yy); ctx.stroke(); ctx.globalAlpha = 0.9; ctx.fillRect(x - sz / 2, yy, sz, sz); } ctx.globalAlpha = 1;
        label(ctx, T.mode === "hybrid" ? "merge posts of the " + merged + " big accounts you follow" : "merge the latest posts of " + merged + " followed accounts", x0 + span / 2, yy + sz + 8, { col: C.signal, size: 9, align: "center" });
      }
      var ly = ry + rh + (merged ? 24 : 12), lh = small ? 14 : 15, rows2 = Math.max(0, Math.floor((h - ly - 4) / lh));           // recent posts and how long each took to show up
      T.recent.slice(0, rows2).forEach(function (p, i) {
        var y = ly + i * lh; K.rrect(ctx, 14, y, w - 28, lh - 3, 4); ctx.fillStyle = C.surface; ctx.fill();
        label(ctx, p.kind + " post" + (p.inserts ? " · " + short(p.inserts) + " copies" : " · stored once"), 20, y + (lh - 3) / 2, { col: p.kind === "celebrity" ? C.signal : C.ink });
        label(ctx, p.visible == null ? "waiting " + (T.now - p.t).toFixed(1) + " s" : "visible after " + (p.visible - p.t).toFixed(1) + " s", w - 20, y + (lh - 3) / 2, { col: p.visible == null ? C.bad : C.ok, align: "right" });
      });
    }
    $("#tw-post").addEventListener("click", function () { var p = s.T.post(); if (p.inserts) s.fly.push({ t: 0, kind: "celebrity" }); show(); });
    K.seg("tw-mode", function (v) { s.T.mode = v; show(); });
    K.range("tw-th", function (v) { return short(Math.pow(10, v)); }, function (v) { s.T.threshold = Math.pow(10, v); show(); });
    return function (dt) { K.step(s, tick, K.reduced ? dt * 0.6 : dt); draw(); };
  };

  // ---- File sync: whole files vs 4 MB chunks, with a content-addressed store that dedupes by hash ----
  var CHUNK_MB = 4;
  function makeSync(o) {
    var t = { chunked: o.chunked, dedupe: o.dedupe, mbps: o.mbps, size: 25, now: 0, store: new Map(), stored: 0, files: [], up: [], down: [], uploaded: 0, saved: 0, syncs: [], next: 1 };
    var id = function () { return "h" + t.next++; }, seed = function (arr) { arr.forEach(function (c) { t.store.set(c, 1); t.stored++; }); };
    t.popular = Array.from({ length: t.size }, id); seed(t.popular);
    var f0 = { name: "report.pptx", chunks: Array.from({ length: t.size }, id), phone: [], server: [], t: null }; seed(f0.chunks); f0.phone = f0.chunks.slice(); f0.server = f0.chunks.slice(); t.files.push(f0);
    function upload(f) {
      t.up = t.up.filter(function (u) { return u.f !== f; }); t.down = t.down.filter(function (u) { return u.f !== f; });
      var need = t.chunked ? f.chunks.filter(function (c, i) { return t.dedupe ? !t.store.has(c) : c !== f.server[i]; }) : f.chunks.slice();      // whole-file mode resends everything
      t.saved += f.chunks.length - need.length; need.forEach(function (c) { t.up.push({ c: c, f: f }); }); f.t = t.now; f.pendingUp = need.length; if (!need.length) toPhone(f); return need.length;
    }
    function toPhone(f) {
      f.server = f.chunks.slice(); var need = t.chunked ? f.chunks.filter(function (c, i) { return f.phone[i] !== c; }) : f.chunks.slice();
      need.forEach(function (c) { t.down.push({ c: c, f: f }); }); f.pendingDown = need.length; if (!need.length) done(f);
    }
    function done(f) { f.phone = f.chunks.slice(); t.syncs.unshift({ name: f.name, secs: t.now - f.t }); if (t.syncs.length > 8) t.syncs.pop(); }
    t.edit = function () { var f = t.files[0]; f.chunks[Math.floor(Math.random() * f.chunks.length)] = id(); return upload(f); };
    var add = function (name, chunks) { var f = { name: name, chunks: chunks, phone: Array(t.size).fill(null), server: Array(t.size).fill(null), t: null }; t.files.push(f); return upload(f); };
    t.addPopular = function () { return add("ubuntu.iso", t.popular.slice()); };
    t.copy = function () { return add("report (copy).pptx", t.files[0].chunks.slice()); };
    t.tick = function (dt) {
      t.now += dt;
      [[t.up, t.mbps / 8 / CHUNK_MB, true], [t.down, t.mbps / 4 / CHUNK_MB, false]].forEach(function (q) {            // download is 2x faster; speeds are chunks per second
        var list = q[0], budget = q[1] * dt;
        while (list.length && budget > 0) {
          var c = list[0]; c.left = c.left == null ? 1 : c.left; var use = Math.min(budget, c.left); c.left -= use; budget -= use; if (c.left > 1e-9) break; list.shift();
          if (q[2]) { t.uploaded += CHUNK_MB; if (!t.dedupe || !t.store.has(c.c)) t.stored++; t.store.set(c.c, 1); if (--c.f.pendingUp === 0) toPhone(c.f); } else if (--c.f.pendingDown === 0) done(c.f);
        }
      });
    };
    t.logical = function () { return (t.files.reduce(function (s, f) { return s + f.chunks.length; }, 0) + t.popular.length) * CHUNK_MB; };
    return t;
  }
  S.sims.dbx = function () {
    var canvas = K.canvas($("#dbCanvas")), s = { accum: 0, chunked: true, dedupe: true, mbps: 40, T: null };
    var mb = function (v) { return v >= 1e3 ? (v / 1e3).toFixed(1) + " GB" : v + " MB"; };
    function reset() { s.T = makeSync({ chunked: s.chunked, dedupe: s.dedupe, mbps: s.mbps }); show(); }
    function tick(dt) { s.T.tick(dt); show(); }
    function show() {
      var T = s.T, last = T.syncs[0], busy = T.up.length || T.down.length;
      K.stat("db-up", mb(T.uploaded), T.uploaded > 200 ? "bad" : T.uploaded > 40 ? "warn" : "good"); K.stat("db-sync", busy ? "syncing…" : last ? last.secs.toFixed(1) + " s" : "–", last && last.secs > 10 ? "bad" : "good");
      K.stat("db-store", mb(T.stored * CHUNK_MB) + " of " + mb(T.logical()), T.stored * CHUNK_MB >= T.logical() ? "warn" : "good"); K.stat("db-skip", String(T.saved), "good");
      $("#db-iso").disabled = T.files.some(function (f) { return f.name === "ubuntu.iso"; }); $("#db-copy").disabled = T.files.some(function (f) { return /copy/.test(f.name); });
    }
    var PAL = function () { return [C.wire, C.ok, C["c-dns"], C["c-tls"], C["c-job"], C.signal]; }, hue = function (c) { return c ? +c.slice(1) * 7 % 6 : -1; };
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return; K.background(canvas);
      var T = s.T, small = w < 520, pal = PAL(), top = 22, pw = small ? (w - 36) / 2 : (w - 28 - 140 - 80) / 2, lx = 14, rx = small ? lx + pw + 8 : w - 14 - pw, mx = lx + pw + 40, mw = small ? 0 : 140;
      var upSet = new Set(T.up.map(function (u) { return u.c; })), downSet = new Set(T.down.map(function (u) { return u.c; }));
      var panel = function (x, name) { K.rrect(ctx, x, top, pw, h - top - 10, 10); ctx.fillStyle = C.surface; ctx.fill(); ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.stroke(); label(ctx, name, x + 12, top + 14, { col: C.ink, w: 700, size: 11 }); };
      panel(lx, "Laptop"); panel(rx, "Phone");
      var strips = function (x, pick, hi) {
        T.files.forEach(function (f, i) {
          var y = top + 30 + i * (small ? 40 : 46), cw = (pw - 20) / f.chunks.length, sh = small ? 14 : 18; label(ctx, f.name, x + 10, y + 4, { size: 9 });
          pick(f).forEach(function (c, j) { var cx = x + 10 + j * cw, cy = y + 13; ctx.fillStyle = c ? pal[hue(c)] : C.panel; ctx.globalAlpha = c ? 0.8 : 1; ctx.fillRect(cx, cy, cw - 1.5, sh); ctx.globalAlpha = 1; if (c && hi.has(c)) { ctx.strokeStyle = C.ink; ctx.lineWidth = 1.5; ctx.strokeRect(cx + 0.5, cy + 0.5, cw - 2.5, sh - 1); } });
        });
      };
      strips(lx, function (f) { return f.chunks; }, upSet); strips(rx, function (f) { return f.chunks.map(function (c, j) { return f.phone[j] === c ? c : null; }); }, downSet);
      if (T.up.length) label(ctx, "outlined = waiting to upload", lx + 10, h - (small ? 28 : 18), { size: 9, base: "bottom" });
      if (small) { label(ctx, T.up.length || T.down.length ? "uploading " + T.up.length + " · downloading " + T.down.length + " chunks" : "in sync", w / 2, h - 12, { col: T.up.length || T.down.length ? C.signal : C.muted, size: 9, align: "center", base: "bottom" }); return; }
      K.rrect(ctx, mx, top + 30, mw, h - top - 80, 10); ctx.fillStyle = C.panel; ctx.fill(); ctx.strokeStyle = C.wire; ctx.lineWidth = 1.5; ctx.stroke();
      label(ctx, "chunk store", mx + mw / 2, top + 46, { col: C.ink, w: 700, size: 11, align: "center" }); label(ctx, T.dedupe ? "one copy per hash" : "every upload kept", mx + mw / 2, top + 60, { size: 9, align: "center" });
      var cols = 10, cs = (mw - 20) / cols; ctx.fillStyle = C.wire; ctx.globalAlpha = 0.55; for (var u = 0; u < Math.min(T.stored, cols * 14); u++) ctx.fillRect(mx + 10 + u % cols * cs, top + 76 + Math.floor(u / cols) * cs * 0.8, cs - 2, cs * 0.8 - 2); ctx.globalAlpha = 1;
      label(ctx, T.stored + " chunks · " + mb(T.stored * CHUNK_MB), mx + mw / 2, h - 56, { col: C.ink, w: 600, align: "center", base: "bottom" });
      var arrow = function (x0, x1, y, on, txt) { ctx.strokeStyle = on ? C.signal : C.line; ctx.lineWidth = on ? 2 : 1; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.lineTo(x1 - 6, y - 4); ctx.moveTo(x1, y); ctx.lineTo(x1 - 6, y + 4); ctx.stroke(); if (on) label(ctx, txt, (x0 + x1) / 2, y - 8, { col: C.signal, size: 9, align: "center" }); };
      arrow(lx + pw + 3, mx - 3, top + 80, T.up.length > 0, T.up.length + " up"); arrow(mx + mw + 3, rx - 3, top + 80, T.down.length > 0, T.down.length + " down");
    }
    $("#db-edit").addEventListener("click", function () { s.T.edit(); show(); }); $("#db-copy").addEventListener("click", function () { s.T.copy(); show(); }); $("#db-iso").addEventListener("click", function () { s.T.addPopular(); show(); });
    K.seg("db-mode", function (v) { s.chunked = v === "chunks"; reset(); }); K.seg("db-dedupe", function (v) { s.dedupe = v === "on"; reset(); });
    K.range("db-bw", function (v) { return v + " Mbps"; }, function (v) { s.mbps = v; if (s.T) s.T.mbps = v; });
    reset();
    return function (dt) { K.step(s, tick, K.reduced ? dt * 0.6 : dt); draw(); };
  };
})(window.Syslab);
