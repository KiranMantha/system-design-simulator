/* AI topics, part 1: how an LLM reads and writes, and vector search. */
(function (S) {
  var K = S.core, C = K.C, $ = K.qs, num = K.num, ms = K.ms;
  function label(ctx, txt, x, y, o) { o = o || {}; ctx.fillStyle = o.col || C.muted; ctx.font = (o.w || 500) + " " + (o.size || 10) + "px " + K.FONT; ctx.textAlign = o.align || "left"; ctx.textBaseline = o.base || "middle"; ctx.fillText(txt, x, y); }
  function xorshift(seed) { var n = seed >>> 0 || 1; return function () { n ^= n << 13; n >>>= 0; n ^= n >>> 17; n ^= n << 5; n >>>= 0; return n / 4294967296; }; }

  // ---- LLM basics: tokens, context window, temperature ----
  var VOCAB = ["▁the", "▁cache", "▁is", "▁full", "▁fast", "▁cold", "▁warm", "▁data", "▁base", "▁database", "▁server", "▁request", "▁un", "believ", "able", "▁scal", "ab", "ility", "▁micro", "services", "▁load", "▁balanc", "er", "ing", "s", "ed", "▁a", "▁to", "▁of", ".", ",", "?"];
  function tokenize(text) {
    var out = []; String(text).toLowerCase().trim().split(/\s+/).filter(Boolean).forEach(function (word) {
      var rest = "▁" + word;
      while (rest.length) { var piece = null; for (var n = Math.min(rest.length, 16); n > 0; n--) { if (VOCAB.indexOf(rest.slice(0, n)) >= 0) { piece = rest.slice(0, n); break; } } if (!piece) piece = rest[0]; out.push(piece); rest = rest.slice(piece.length); }   // longest known piece first, else a single character
    });
    return out;
  }
  var NEXT = [["▁full", 2.2], ["▁cold", 1.6], ["▁warm", 1.2], ["▁fast", 1], ["▁empty", 0.4], ["▁purple", -1.5]];       // made-up scores for the word after "the cache is"
  function softmax(scores, T) {
    if (T <= 0) { var top = Math.max.apply(null, scores); return scores.map(function (s) { return s === top ? 1 : 0; }); }
    var mx = Math.max.apply(null, scores), ex = scores.map(function (s) { return Math.exp((s - mx) / T); }), sum = ex.reduce(function (a, b) { return a + b; }, 0); return ex.map(function (e) { return e / sum; });
  }
  S.sims.llm = function () {
    var canvas = K.canvas($("#lgCanvas")), ev = K.events("lg-events", "Pick a text, then press the button to generate."), t = { text: "short", win: 16, T: 0.7, picks: [], seed: 1 };
    var TEXTS = { short: "The cache is", rare: "Unbelievable scalability of microservices load balancing", long: "The database is full. The server is cold. The request is slow. The cache is" };
    function show(msg) {
      var toks = tokenize(TEXTS[t.text]), drop = Math.max(0, toks.length - t.win), p = softmax(NEXT.map(function (n) { return n[1]; }), t.T), odd = (p[4] + p[5]) * 100;
      K.stat("lg-tok", String(toks.length)); K.stat("lg-drop", String(drop), drop ? "bad" : "good"); K.stat("lg-top", Math.round(p[0] * 100) + "%"); K.stat("lg-odd", odd < 1 ? "<1" : odd.toFixed(0), odd > 10 ? "bad" : odd > 2 ? "warn" : "good"); if (msg) ev.add(0, msg);
    }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var pad = 12, toks = tokenize(TEXTS[t.text]), drop = Math.max(0, toks.length - t.win);
      label(ctx, "Tokens (▁ = start of a word). Grey = outside the context window", pad, pad);
      var x = pad, y = pad + 14, step = 30; ctx.font = "600 12px " + K.FONT;
      toks.forEach(function (tok, i) {
        var tw = ctx.measureText(tok).width + 14; if (x + tw > w - pad) { x = pad; y += step; }
        K.rrect(ctx, x, y, tw, 22, 6); var out = i < drop; ctx.fillStyle = out ? C.line : i % 2 ? C["c-tcp"] : C["c-tls"]; ctx.globalAlpha = out ? 0.35 : 0.85; ctx.fill(); ctx.globalAlpha = 1;
        label(ctx, tok, x + tw / 2, y + 11, { w: 600, size: 12, col: out ? C.muted : C.ink, align: "center" }); x += tw + 5;
      });
      var p = softmax(NEXT.map(function (n) { return n[1]; }), t.T), top = y + step + 22, bh = Math.max(10, (h - top - pad) / NEXT.length - 6), bw = w - pad * 2 - 150;
      label(ctx, 'Next word after "…the cache is" (temperature ' + t.T.toFixed(2) + ")", pad, top - 8);
      NEXT.forEach(function (n, i) {
        var by = top + i * (bh + 6), picked = t.picks.filter(function (q) { return q === i; }).length;
        label(ctx, n[0].replace("▁", ""), pad, by + bh / 2, { w: 600, size: 11, col: C.ink });
        K.rrect(ctx, pad + 70, by, bw, bh, 4); ctx.fillStyle = C.line; ctx.globalAlpha = 0.4; ctx.fill(); ctx.globalAlpha = 1; K.rrect(ctx, pad + 70, by, Math.max(2, bw * p[i]), bh, 4); ctx.fillStyle = i >= 4 ? C.bad : C.ok; ctx.fill();
        label(ctx, (p[i] * 100).toFixed(p[i] < 0.01 ? 1 : 0) + "%" + (picked ? "  · picked " + picked + "×" : ""), pad + 76 + bw, by + bh / 2, { w: 600, size: 11, col: C.ink });
      });
    }
    K.seg("lg-text", function (v) { t.text = v; show('"' + TEXTS[v] + '" is ' + tokenize(TEXTS[v]).length + " tokens."); });
    K.range("lg-win", function (v) { return v + " tokens"; }, function (v) { t.win = v; show(); }); K.range("lg-temp", function (v) { return (v / 100).toFixed(2); }, function (v) { t.T = v / 100; t.picks = []; show(); });
    $("#lg-gen").addEventListener("click", function () {
      var r = xorshift(t.seed++), p = softmax(NEXT.map(function (n) { return n[1]; }), t.T); t.picks = [];
      for (var i = 0; i < 10; i++) { var u = r(), acc = 0, k = NEXT.length - 1; for (var j = 0; j < p.length; j++) { acc += p[j]; if (u < acc) { k = j; break; } } t.picks.push(k); }
      show("10 picks: " + t.picks.map(function (k) { return NEXT[k][0].replace("▁", ""); }).join(", ") + ".");
    });
    show();
    return function () { draw(); };
  };

  // ---- Vector search: flat (exact) vs IVF (scan only the nearest groups) ----
  function makeCloud(n, groups, seed) {
    var r = xorshift(seed), centres = [], pts = [];
    for (var g = 0; g < groups; g++) centres.push({ x: 0.08 + 0.84 * r(), y: 0.08 + 0.84 * r() });
    for (var i = 0; i < n; i++) { var c = i % groups, a = r() * Math.PI * 2, d = Math.sqrt(r()) * 0.11; pts.push({ x: centres[c].x + Math.cos(a) * d, y: centres[c].y + Math.sin(a) * d, c: c }); }
    return { points: pts, centres: centres };
  }
  var d2 = function (a, b) { return (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y); };
  function nearestCentre(centres, p) { var best = 0, bd = Infinity; centres.forEach(function (c, i) { var d = d2(c, p); if (d < bd) { bd = d; best = i; } }); return best; }
  function flatSearch(pts, q, k) { return { ids: pts.map(function (p, i) { return [d2(p, q), i]; }).sort(function (a, b) { return a[0] - b[0]; }).slice(0, k).map(function (x) { return x[1]; }), compared: pts.length }; }
  function ivfSearch(cloud, q, k, nprobe) {
    var lists = cloud.centres.map(function (c, i) { return [d2(c, q), i]; }).sort(function (a, b) { return a[0] - b[0]; }).slice(0, nprobe).map(function (x) { return x[1]; }), set = new Set(lists), cand = [];
    cloud.points.forEach(function (p, i) { if (set.has(nearestCentre(cloud.centres, p))) cand.push(i); });             // only vectors filed under the probed groups are looked at
    return { ids: cand.map(function (i) { return [d2(cloud.points[i], q), i]; }).sort(function (a, b) { return a[0] - b[0]; }).slice(0, k).map(function (x) { return x[1]; }), compared: cloud.centres.length + cand.length, lists: lists };
  }
  var recallOf = function (found, truth) { return truth.length ? found.filter(function (i) { return truth.indexOf(i) >= 0; }).length / truth.length : 1; };
  function avgRecall(cloud, nprobe) { var r = xorshift(9), sum = 0; for (var i = 0; i < 40; i++) { var q = { x: r(), y: r() }; sum += recallOf(ivfSearch(cloud, q, 10, nprobe).ids, flatSearch(cloud.points, q, 10).ids); } return sum / 40; }
  var SIZES = [1e3, 1e4, 1e5, 1e6, 1e7, 1e8];
  function searchCost(n, o) { var lists = Math.max(1, Math.round(Math.sqrt(n))), cmp = o.index === "flat" ? n : lists + Math.min(n, o.nprobe * n / lists); return { compared: cmp, ms: cmp * 0.2 / 1000 }; }   // 0.2 µs per comparison
  S.sims.vsrch = function () {
    var canvas = K.canvas($("#vxCanvas")), cloud = makeCloud(1200, 12, 3), ev = K.events("vx-events", "Tap the map to ask a different question."), s = { idx: "ivf", np: 1, size: 3, q: { x: 0.47, y: 0.52 } };
    var palette = function () { return [C.ok, C["c-tcp"], C["c-tls"], C["c-dns"], C["c-http"], C["c-job"], C.signal, C.wire]; };
    var run = function () { return s.idx === "flat" ? Object.assign(flatSearch(cloud.points, s.q, 10), { lists: null }) : ivfSearch(cloud, s.q, 10, s.np); };
    function show(msg) {
      var r = run(), truth = flatSearch(cloud.points, s.q, 10).ids, rec = recallOf(r.ids, truth), n = SIZES[s.size], a = searchCost(n, { index: s.idx, nprobe: s.np }), f = searchCost(n, { index: "flat" });
      K.stat("vx-cmp", Math.round(r.compared) + " of 1,200"); K.stat("vx-rec", Math.round(rec * 100) + "%", rec >= 0.95 ? "good" : rec >= 0.7 ? "warn" : "bad");
      K.stat("vx-big", ms(Math.max(a.ms, 0.01)).replace("0 ms", "<1 ms"), a.ms > 500 ? "bad" : a.ms > 50 ? "warn" : "good"); K.stat("vx-ratio", s.idx === "flat" ? "100%" : (a.compared / f.compared * 100).toFixed(a.compared / f.compared < 0.01 ? 2 : 1) + "%");
      if (msg) ev.add(0, msg); else if (rec < 1 && s.idx === "ivf") ev.add(0, "Missed " + Math.round((1 - rec) * 10) + " of the true 10 nearest: they sit in a group that was not scanned.");
    }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var pad = 12, size = Math.min(w, h) - pad * 2, ox = (w - size) / 2, oy = pad, cols = palette(), r = run(), probed = r.lists ? new Set(r.lists) : null, X = function (p) { return ox + p.x * size; }, Y = function (p) { return oy + p.y * size; };
      cloud.points.forEach(function (p) { var g = nearestCentre(cloud.centres, p); ctx.globalAlpha = probed && !probed.has(g) ? 0.18 : 0.75; ctx.fillStyle = cols[g % cols.length]; ctx.beginPath(); ctx.arc(X(p), Y(p), 2.2, 0, 7); ctx.fill(); });
      ctx.globalAlpha = 1; ctx.strokeStyle = C.ink; ctx.lineWidth = 1.5; r.ids.forEach(function (i) { var p = cloud.points[i]; ctx.beginPath(); ctx.arc(X(p), Y(p), 5, 0, 7); ctx.stroke(); });
      if (probed) { ctx.setLineDash([4, 3]); ctx.strokeStyle = C.muted; cloud.centres.forEach(function (c, i) { if (probed.has(i)) { ctx.beginPath(); ctx.arc(X(c), Y(c), size * 0.13, 0, 7); ctx.stroke(); } }); ctx.setLineDash([]); }
      ctx.lineWidth = 1; ctx.fillStyle = C.bad; ctx.beginPath(); for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 4 : 9; ctx.lineTo(X(s.q) + Math.cos(a) * rr, Y(s.q) + Math.sin(a) * rr); } ctx.closePath(); ctx.fill();
      label(ctx, "★ question · ○ 10 nearest found" + (probed ? " · dashed = groups scanned" : ""), ox, h - 2, { base: "bottom" });
    }
    $("#vxCanvas").addEventListener("click", function (e) {
      var rc = e.target.getBoundingClientRect(), size = Math.min(canvas.w, canvas.h) - 24, ox = (canvas.w - size) / 2, x = (e.clientX - rc.left - ox) / size, y = (e.clientY - rc.top - 12) / size;
      if (x < 0 || x > 1 || y < 0 || y > 1) return; s.q = { x: x, y: y }; show();
    });
    K.seg("vx-idx", function (v) { s.idx = v; show(v === "flat" ? "Flat search: every vector is compared with the question. Exact, but the work grows with the data." : "IVF: only the groups closest to the question are scanned."); });
    K.range("vx-probe", String, function (v) { s.np = v; show("Scanning " + v + " group" + (v > 1 ? "s" : "") + ": average recall over many questions " + Math.round(avgRecall(cloud, v) * 100) + "%."); });
    K.range("vx-size", function (v) { return SIZES[v].toLocaleString("en-US"); }, function (v) { s.size = v; show(); });
    show();
    return function () { draw(); };
  };
})(window.Syslab);
