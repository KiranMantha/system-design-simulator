/* System-design case studies, part 1: CDN edge, news feed ranking, search autocomplete. */
(function (S) {
  var K = S.core, C = K.C, $ = K.qs, num = K.num, ms = K.ms;
  function label(ctx, txt, x, y, o) { o = o || {}; ctx.fillStyle = o.col || C.muted; ctx.font = (o.w || 500) + " " + (o.size || 10) + "px " + K.FONT; ctx.textAlign = o.align || "left"; ctx.textBaseline = o.base || "middle"; ctx.fillText(txt, x, y, o.max); }
  var dot = function (ctx, x, y, r, col) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = col; ctx.fill(); };
  function xorshift(seed) { var n = seed >>> 0 || 1; return function () { n ^= n << 13; n >>>= 0; n ^= n >>> 17; n ^= n << 5; n >>>= 0; return n / 4294967296; }; }
  var span = function (s) { return s < 60 ? Math.round(s) + " s" : s < 3600 ? Math.round(s / 60) + " min" : (s / 3600).toFixed(1) + " h"; };

  // ---- CDN edge: hit ratio from TTL, cache-key variants, stale-while-revalidate and purge ----
  function cdnModel(o) {
    var hitFor = function (rate, ttl) { return ttl <= 0 ? 0 : rate * ttl / (1 + rate * ttl); };           // a URL is a hit if it was asked again within the TTL
    var objs = 1e4 * o.keyVariants, hot = 0.2 * objs, cold = 0.8 * objs, hit = 0.8 * hitFor(0.8 * o.rps / hot, o.ttlS) + 0.2 * hitFor(0.2 * o.rps / cold, o.ttlS), miss = 1 - hit, wait = o.swr ? miss * 0.3 : miss;   // 80% of traffic hits 20% of the URLs
    return { hit: hit, originRps: o.rps * miss, avgMs: 20 + wait * 180, userMiss: wait, staleS: o.purge ? 1 : o.ttlS / 2 };
  }
  S.sims.cdn = function () {
    var canvas = K.canvas($("#ceCanvas")), ev = K.events("ce-events", "TTL 60 s, clean cache key."), t = { ttl: 60, key: 1, rps: 5000, swr: false, purge: false, clock: 0, dots: [], acc: 0, last: null };
    var P = function () { return cdnModel({ rps: t.rps, ttlS: t.ttl, keyVariants: t.key, swr: t.swr, purge: t.purge }); };
    function show() {
      var e = P(); K.stat("ce-hit", Math.round(e.hit * 100) + "%", e.hit > 0.9 ? "good" : e.hit > 0.6 ? "warn" : "bad"); K.stat("ce-org", num(e.originRps) + "/s", e.originRps > t.rps * 0.3 ? "bad" : e.originRps > t.rps * 0.1 ? "warn" : "good");
      K.stat("ce-ms", Math.round(e.avgMs) + " ms", e.avgMs > 100 ? "bad" : e.avgMs > 50 ? "warn" : "good"); K.stat("ce-stale", span(e.staleS), e.staleS > 300 ? "bad" : e.staleS > 30 ? "warn" : "good");
      var band = e.hit > 0.9 ? "high" : e.hit > 0.6 ? "mid" : "low"; if (band !== t.last) { if (t.last !== null) ev.add(t.clock, "Hit ratio " + Math.round(e.hit * 100) + "%: the origin now serves " + num(e.originRps) + " requests a second."); t.last = band; }
    }
    function draw(dt) {
      t.clock += dt; var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var o = P(), pad = 14, xu = pad + 20, xe = w * 0.45, xo = w - pad - 50, cy = (h - 40) / 2 + 10, small = w < 560;
      t.acc += dt * 12; while (t.acc >= 1) { t.acc--; var hit = Math.random() < o.hit; t.dots.push({ t: 0, hit: hit, y: (Math.random() - 0.5) * (h - 110), slow: !hit && !(t.swr && Math.random() < 0.7) }); }
      t.dots.forEach(function (d) { d.t += dt * (d.hit ? 1.2 : 0.8); }); t.dots = t.dots.filter(function (d) { return d.t < (d.hit ? 2 : 3); });
      K.node(ctx, { x: xe, y: cy, w: small ? 80 : 110, h: small ? 74 : 56 }, { type: "cdn", label: "Edge", sub: Math.round(o.hit * 100) + "% hits", tint: C.ok });
      K.node(ctx, { x: xo, y: cy, w: small ? 80 : 110, h: small ? 74 : 56 }, { type: "server", label: "Origin", sub: num(o.originRps) + "/s", state: o.originRps > t.rps * 0.3 ? "bad" : "ok", tint: o.originRps > t.rps * 0.3 ? C.bad : C["c-tcp"] });
      label(ctx, "users", xu, cy - 40, { w: 600, size: 11, col: C.ink, align: "center", base: "bottom" }); for (var a = 0; a < 5; a++) dot(ctx, xu, cy - 28 + a * 14, 4, C.muted);
      t.dots.forEach(function (d) {
        var x, y = cy + d.y * 0.4; if (d.t < 1) x = xu + (xe - 40 - xu) * d.t; else if (d.hit) x = xe - 40 - (xe - 40 - xu) * (d.t - 1); else if (d.t < 2) x = xe + 40 + (xo - 40 - xe - 40) * (d.t - 1); else x = xo - 40 - (xo - 40 - xu) * (d.t - 2);
        dot(ctx, x, y, 3, d.hit ? C.ok : d.slow ? C.signal : C["c-tls"]);
      });
      var by = h - 26, bw = w - 2 * pad; ctx.fillStyle = C.line; ctx.fillRect(pad, by, bw, 10); ctx.fillStyle = o.originRps > t.rps * 0.3 ? C.bad : C["c-tcp"]; ctx.fillRect(pad, by, bw * Math.min(1, o.originRps / t.rps), 10);
      label(ctx, small ? "origin load " + Math.round(o.originRps / t.rps * 100) + "% · green hit · amber miss" : "origin load: " + Math.round(o.originRps / t.rps * 100) + "% of all requests · green = edge hit · amber = miss, user waits · purple = refreshed in background", pad, by - 3, { base: "bottom" });
    }
    K.range("ce-ttl", span, function (v) { t.ttl = v; show(); }); K.range("ce-key", String, function (v) { t.key = v; show(); }); K.range("ce-rps", function (v) { return num(v) + "/s"; }, function (v) { t.rps = v; show(); });
    $("#ce-swr").addEventListener("change", function (e) { t.swr = e.target.checked; ev.add(t.clock, t.swr ? "Expired copies are served at once and refreshed in the background." : "Users wait for the origin when a copy has expired."); show(); });
    $("#ce-purge").addEventListener("change", function (e) { t.purge = e.target.checked; ev.add(t.clock, t.purge ? "Each deploy purges changed URLs, so users see new content in about a second." : "Without purge, a change shows only when the TTL runs out."); show(); });
    show();
    return function (dt) { draw(dt); };
  };

  // ---- News feed: chronological vs popular vs ranked, with clickbait and diversity ----
  var PEOPLE = ["Mom", "Best friend", "Sister", "Old classmate", "Coworker", "Neighbour", "Gym buddy", "Cousin", "Tech news page", "Meme page", "Cricket page", "Viral videos"], AFFINITY = [0.95, 0.9, 0.85, 0.45, 0.5, 0.3, 0.4, 0.6, 0.55, 0.25, 0.5, 0.15];
  function candidates(n, seed, burst) {
    var r = xorshift(seed), out = [];
    for (var u = 0; u < n; u++) {
      var author = r() < 0.45 ? 8 + Math.floor(r() * 4) : Math.floor(r() * 8), page = author >= 8, bait = page && r() < 0.4, quality = bait ? 0.15 + r() * 0.2 : 0.3 + r() * 0.7, age = r() * 48;
      out.push({ id: u, author: author, name: PEOPLE[author], page: page, bait: bait, quality: quality, age: age, likes: Math.round((page ? 2500 : 120) * (bait ? 1.6 : quality) * (0.5 + r()) * Math.exp(-age / 60)), affinity: AFFINITY[author] });
    }
    if (burst) for (var b = 0; b < 8; b++) out.push({ id: n + b, author: 1, name: PEOPLE[1], page: false, bait: false, quality: 0.7 + r() * 0.2, age: r() * 2, likes: Math.round(60 + r() * 80), affinity: AFFINITY[1] });      // best friend posts a burst
    return out;
  }
  var value = function (p) { return (0.55 * p.affinity + 0.45 * p.quality) * (p.bait ? 0.25 : 1) * Math.exp(-p.age / 30); };      // what the user would actually enjoy (hidden from the ranker)
  function score(p, o) {
    if (o.mode === "chrono") return -p.age; if (o.mode === "popular") return p.likes;
    var s = (0.6 * p.affinity + 0.4 * p.quality) * Math.pow(0.5, p.age / o.halfLife); return o.baitFilter && p.bait ? s * 0.2 : s;
  }
  function rankFeed(posts, o) {
    var k = 10, scored = posts.map(function (p) { return { p: p, s: score(p, o) }; }).sort(function (a, b) { return b.s - a.s; });
    if (!o.diversity || o.mode === "chrono") return scored.slice(0, k).map(function (x) { return x.p; });
    var out = [], used = {}, rest = scored.slice();
    while (out.length < k && rest.length) {                                      // each extra post from the same author is discounted by half
      var bi = 0, bs = -Infinity; rest.forEach(function (d, i) { var c = used[d.p.author] || 0, sg = d.s >= 0 ? 1 : -1, v = d.s * Math.pow(0.5, c * sg); if (v > bs) { bs = v; bi = i; } });
      var pick = rest.splice(bi, 1)[0]; used[pick.p.author] = (used[pick.p.author] || 0) + 1; out.push(pick.p);
    }
    return out;
  }
  function feedStats(list) { var n = list.length || 1; return { value: list.reduce(function (a, p) { return a + value(p); }, 0) / n, authors: new Set(list.map(function (p) { return p.author; })).size, bait: list.filter(function (p) { return p.bait; }).length, close: list.filter(function (p) { return p.affinity >= 0.8; }).length }; }
  S.sims.feed = function () {
    var canvas = K.canvas($("#fdCanvas")), ev = K.events("fd-events", "Change how the feed is ordered to see what moves to the top."), a = { mode: "ranked", halfLife: 12, baitFilter: true, diversity: true, burst: false, clock: 0, anim: 0 }, posts = candidates(60, 7, false), list = [], last = "";
    var NAMES = { chrono: "Newest first", popular: "Most liked", ranked: "Ranked" };
    function rebuild(announce) {
      posts = candidates(60, 7, a.burst); list = rankFeed(posts, a); a.anim = 0; var st = feedStats(list), key = JSON.stringify(st);
      if (announce && key !== last) ev.add(a.clock, NAMES[a.mode] + ": " + st.close + " of 10 from close people, " + st.bait + " clickbait, " + st.authors + " authors, value " + Math.round(st.value * 100) + "."); last = key; show();
    }
    function show() {
      var t = feedStats(list); K.stat("fd-val", String(Math.round(t.value * 100)), t.value > 0.45 ? "good" : t.value > 0.3 ? "warn" : "bad"); K.stat("fd-close", t.close + " of 10", t.close >= 3 ? "good" : t.close >= 1 ? "warn" : "bad");
      K.stat("fd-baitn", String(t.bait), t.bait ? "bad" : "good"); K.stat("fd-auth", String(t.authors), t.authors >= 6 ? "good" : t.authors >= 4 ? "warn" : "bad");
      var ranked = a.mode === "ranked"; $("#fd-half").disabled = !ranked; $("#fd-bait").disabled = !ranked; $("#fd-div").disabled = a.mode === "chrono";
    }
    function draw(dt) {
      a.clock += dt; a.anim = Math.min(1, a.anim + dt * 2.5); var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var pad = 12, small = w < 560, lw = small ? w - 2 * pad : w * 0.5, rows = 10, rh = Math.min(34, ((small ? h * 0.62 : h) - pad * 2 - 16) / rows);
      label(ctx, "top of the feed", pad, pad + 4, { w: 600 });
      list.forEach(function (p, i) {
        var y = pad + 16 + i * rh, show1 = Math.min(1, Math.max(0, a.anim * 12 - i)), x = pad + (1 - show1) * 20;
        ctx.globalAlpha = show1; K.rrect(ctx, x, y, lw - 8, rh - 4, 5); ctx.fillStyle = C.surface; ctx.fill(); ctx.strokeStyle = p.bait ? C.bad : p.page ? C["c-http"] : C["c-tls"]; ctx.stroke();
        label(ctx, i + 1 + ". " + p.name + (p.bait ? " · bait" : ""), x + 8, y + (rh - 4) / 2 - (rh > 26 ? 5 : 0), { w: 600, size: small ? 9 : 10, col: C.ink });
        if (rh > 26) label(ctx, Math.round(p.age) + " h ago · " + p.likes.toLocaleString("en-IN") + " likes", x + 8, y + (rh - 4) / 2 + 7, { size: 9 });
        var bw = small ? 50 : 70, bx = x + lw - 16 - bw - 8, v = Math.min(1, value(p) / 0.85); ctx.fillStyle = C.line; ctx.fillRect(bx, y + (rh - 4) / 2 - 3, bw, 6); ctx.fillStyle = v > 0.5 ? C.ok : v > 0.25 ? C.signal : C.bad; ctx.fillRect(bx, y + (rh - 4) / 2 - 3, bw * v, 6); ctx.globalAlpha = 1;
      });
      var sx = small ? pad : pad + lw + 12, sy = small ? pad + 16 + rows * rh + 18 : pad + 16, sw = small ? w - 2 * pad : w - sx - pad, sh = small ? h - sy - 22 : h - sy - 26;
      if (sh < 40) return;
      ctx.strokeStyle = C.line; ctx.strokeRect(sx + 0.5, sy + 0.5, sw, sh); label(ctx, "all candidates · newer ←  age  → 48 h", sx + 4, sy + sh + 4, { size: 9, base: "top" }); label(ctx, "more likes ↑", sx + 4, sy + 12, { size: 9, base: "bottom" });
      var inList = new Set(list.map(function (p) { return p.id; })), mx = Math.log10(Math.max.apply(null, posts.map(function (p) { return p.likes; })) + 1);
      posts.forEach(function (p) { var x = sx + 6 + (sw - 12) * p.age / 48, y = sy + sh - 6 - (sh - 14) * Math.log10(p.likes + 1) / mx, on = inList.has(p.id); ctx.globalAlpha = on ? 1 : 0.35; dot(ctx, x, y, on ? 4.5 : 3, p.bait ? C.bad : p.page ? C["c-http"] : C["c-tls"]); if (on) { ctx.strokeStyle = C.ink; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x, y, 4.5, 0, 7); ctx.stroke(); ctx.lineWidth = 1; } ctx.globalAlpha = 1; });
      [[C["c-tls"], "people"], [C["c-http"], "pages"], [C.bad, "clickbait"]].forEach(function (l, i) { var x = sx + sw - (small ? 190 : 200) + i * (small ? 64 : 68); dot(ctx, x, sy + 10, 3.5, l[0]); label(ctx, l[1], x + 7, sy + 10); });
    }
    K.seg("fd-mode", function (v) { a.mode = v; rebuild(true); }); K.range("fd-half", function (v) { return v + " h"; }, function (v) { a.halfLife = v; rebuild(false); });
    [["fd-bait", "baitFilter"], ["fd-div", "diversity"], ["fd-burst", "burst"]].forEach(function (c) { $("#" + c[0]).addEventListener("change", function (e) { a[c[1]] = e.target.checked; rebuild(true); }); });
    rebuild(false);
    return function (dt) { draw(dt); };
  };

  // ---- Search autocomplete: a trie with stored top-5 lists, debouncing and browser cache ----
  var QUERIES = [["system design", 900], ["system design interview", 700], ["sql vs nosql", 420], ["sharding", 380], ["load balancer", 650], ["load balancing algorithms", 300], ["rate limiter", 360], ["redis cache", 500], ["raft consensus", 150], ["kafka vs rabbitmq", 340], ["kubernetes", 610], ["kafka", 560], ["cap theorem", 450], ["consistent hashing", 330], ["cdn", 280], ["circuit breaker", 190], ["caching strategies", 260], ["saga pattern", 140], ["sql joins", 230], ["sre", 90], ["search engine design", 160], ["spotify system design", 120], ["stripe api", 110], ["s3 storage classes", 100], ["rest vs graphql", 300], ["replication lag", 130], ["read replicas", 170], ["react hooks", 520], ["regex", 410]];
  var QPS_SCALE = 5e4;
  function newNode() { return { c: {}, count: 0, top: [], word: null }; }
  function trieAdd(root, word, n) { var node = root; for (var i = 0; i < word.length; i++) node = node.c[word[i]] || (node.c[word[i]] = newNode()); node.word = word; node.count += n; }
  function words(node, out) { if (node.word) out.push([node.word, node.count]); for (var k in node.c) words(node.c[k], out); return out; }
  function nodes(node) { var n = 1; for (var k in node.c) n += nodes(node.c[k]); return n; }
  var topOf = function (list, k) { return list.slice().sort(function (a, b) { return b[1] - a[1] || (a[0] < b[0] ? -1 : 1); }).slice(0, k); };
  function rebuildTop(node, k) { (function walk(n) { n.top = topOf(words(n, []), k); for (var c in n.c) walk(n.c[c]); })(node); }
  function buildTrie() { var t = newNode(); QUERIES.forEach(function (q) { trieAdd(t, q[0], q[1]); }); rebuildTop(t, 5); return t; }
  function lookup(root, prefix, mode) {
    var node = root; for (var i = 0; i < prefix.length; i++) { node = node.c[prefix[i]]; if (!node) return { list: [], visited: prefix.length, ms: 0.05 }; }
    if (mode === "scan") { var cnt = nodes(node), vis = prefix.length + cnt * QPS_SCALE / 40; return { list: topOf(words(node, []), 5).map(function (x) { return x[0]; }), visited: vis, ms: 0.05 + vis * 4e-4 }; }      // scanning stands in for millions of queries under the prefix
    return { list: node.top.slice(0, 5).map(function (x) { return x[0]; }), visited: prefix.length, ms: 0.05 + prefix.length * 0.002 };
  }
  function keyDelays(text, seed) { var a = seed || 3, r = function () { a = a * 16807 % 2147483647; return a / 2147483647; }; return Array.from(text).map(function (ch, i) { return i === text.length - 1 ? Infinity : Math.round(160 * (0.4 + r() * 1.2) + (ch === " " ? 180 : 0)); }); }
  function requestsFor(text, delays, o) { var n = 0, seen = new Set(); for (var i = 0; i < text.length; i++) { if (delays[i] > o.debounce) { var p = text.slice(0, i + 1); if (o.cache && seen.has(p)) continue; seen.add(p); n++; } } return n; }       // a pause longer than the debounce sends one request
  var DEFAULT_TRIE = buildTrie();
  S.sims.ac = function () {
    var canvas = K.canvas($("#acCanvas")), ev = K.events("ac-events", "Typing starts on its own. Change the settings and watch the requests."), e = { mode: "topk", deb: 0, cache: true, users: 2e4, clock: 0, typed: 0, t: 0, trend: false, text: "system design interview" }, trie = buildTrie(), delays = keyDelays(e.text);
    function show() {
      var text = e.text, d = keyDelays(text), per = requestsFor(text, d, { debounce: e.deb, cache: e.cache }), rps = e.users * per / 60, avg = 0;
      for (var i = 0; i < text.length; i++) avg += lookup(DEFAULT_TRIE, text.slice(0, i + 1), e.mode).ms; avg /= text.length; var cpu = rps * avg / 1000;
      K.stat("ac-ms", avg < 1 ? avg.toFixed(2) + " ms" : avg.toFixed(0) + " ms", avg > 20 ? "bad" : avg > 2 ? "warn" : "good"); K.stat("ac-per", per + " of " + text.length + " keys", per > text.length * 0.6 ? "warn" : "good");
      K.stat("ac-rps", num(rps) + "/s", ""); K.stat("ac-cpu", cpu < 1 ? "under 1" : cpu.toFixed(0), cpu > 64 ? "bad" : cpu > 8 ? "warn" : "good");
    }
    function restart() { e.typed = 0; e.t = 0; delays = keyDelays(e.text); show(); }
    function draw(dt) {
      e.clock += dt; var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var pad = 14, small = w < 560; e.t += dt * 1000;
      while (e.typed < e.text.length && e.t >= (delays[e.typed - 1] == null ? 0 : delays[e.typed - 1])) { e.t -= delays[e.typed - 1] == null ? 0 : delays[e.typed - 1]; e.typed++; }
      if (e.typed >= e.text.length && e.t > 2200) restart();
      var typed = e.text.slice(0, Math.max(1, e.typed)), r = lookup(trie, typed, e.mode), bx = pad, bw = w - 2 * pad, by = pad + 4, bh = 32;
      K.rrect(ctx, bx, by, bw, bh, 16); ctx.fillStyle = C.surface; ctx.fill(); ctx.strokeStyle = C["c-tcp"]; ctx.stroke(); label(ctx, typed + (Math.floor(e.clock * 2) % 2 ? "|" : ""), bx + 16, by + bh / 2, { size: 13, col: C.ink });
      r.list.forEach(function (s, i) {
        var y = by + bh + 8 + i * 22; ctx.fillStyle = i % 2 ? C.panel : C.surface; ctx.fillRect(bx + 8, y, bw - 16, 21); label(ctx, s.slice(0, typed.length), bx + 18, y + 11, { size: small ? 11 : 12, col: C.ink });
        ctx.font = "500 " + (small ? 11 : 12) + "px " + K.FONT; var tw = ctx.measureText(s.slice(0, typed.length)).width; label(ctx, s.slice(typed.length), bx + 18 + tw, y + 11, { size: small ? 11 : 12, col: s.indexOf("sora") === 0 ? C.signal : C.muted });
      });
      var qy = h - 46, cw = (w - 2 * pad) / e.text.length, seen = new Set();
      label(ctx, small ? "keys: filled = request sent" : "each key typed: filled = request sent to the server, hollow = skipped (debounce or cache)", pad, qy - 6, { base: "bottom" });
      for (var i = 0; i < e.text.length; i++) {
        var sent = delays[i] > e.deb && !(e.cache && seen.has(e.text.slice(0, i + 1))); if (sent) seen.add(e.text.slice(0, i + 1)); var x = pad + i * cw + cw / 2;
        ctx.globalAlpha = i < e.typed ? 1 : 0.3; ctx.beginPath(); ctx.arc(x, qy + 8, Math.min(6, cw * 0.35), 0, 7); if (sent) { ctx.fillStyle = C["c-tcp"]; ctx.fill(); } else { ctx.strokeStyle = C.muted; ctx.stroke(); }
        label(ctx, e.text[i] === " " ? "␣" : e.text[i], x, qy + 18, { size: small ? 8 : 10, col: C.ink, align: "center", base: "top" }); ctx.globalAlpha = 1;
      }
      label(ctx, 'server walked ' + num(r.visited) + ' nodes for "' + typed + '"', w - pad, qy - 6, { size: 9, align: "right", base: "bottom" });
    }
    $("#ac-trend").addEventListener("click", function () {
      if (e.trend) return; e.trend = true; trieAdd(trie, "sora video model", 5000); e.text = "so"; restart();
      ev.add(e.clock, e.mode === "scan" ? '"sora video model" is trending. Scanning reads live counts, so it is the top suggestion for "so" at once.' : '"sora video model" is trending, but the stored top-5 lists are a snapshot. Type "so": it is missing until the rebuild job runs.'); $("#ac-trend").disabled = true;
    });
    $("#ac-rebuild").addEventListener("click", function () { rebuildTop(trie, 5); ev.add(e.clock, "The batch job rebuilt every top-5 list from fresh counts." + (e.trend ? " The trending query now shows." : "")); });
    K.seg("ac-mode", function (v) { e.mode = v; show(); ev.add(e.clock, v === "scan" ? "Each lookup now walks every completion under the prefix, with live counts." : "Each lookup reads the top 5 stored at the prefix node."); });
    K.range("ac-deb", function (v) { return v + " ms"; }, function (v) { e.deb = v; show(); }); K.range("ac-users", num, function (v) { e.users = v; show(); });
    $("#ac-cache").addEventListener("change", function (x) { e.cache = x.target.checked; show(); });
    restart();
    return function (dt) { draw(dt); };
  };
})(window.Syslab);
