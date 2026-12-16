/* System-design case studies, part 2: presence, web crawler, distributed cache. */
(function (S) {
  var K = S.core, C = K.C, $ = K.qs, num = K.num;
  function label(ctx, txt, x, y, o) { o = o || {}; ctx.fillStyle = o.col || C.muted; ctx.font = (o.w || 500) + " " + (o.size || 10) + "px " + K.FONT; ctx.textAlign = o.align || "left"; ctx.textBaseline = o.base || "middle"; ctx.fillText(txt, x, y, o.max); }
  var dot = function (ctx, x, y, r, col) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = col; ctx.fill(); };
  function lcg(seed) { var c = seed; return function () { c = c * 48271 % 2147483647; return c / 2147483647; }; }

  // ---- Presence: heartbeats, timeouts and how many status updates a million users cause ----
  function presenceCost(o) {
    var live = o.users * o.online, hbRps = live / o.hb, timeout = o.misses * o.hb, detect = Math.max(0, timeout - o.hb / 2), falsePerHour = 3600 / o.hb * Math.pow(o.loss, o.misses), changes = o.changesPerHour + 2 * falsePerHour;      // false flaps add changes too
    var share = o.fanout === "all" ? 1 : o.visible; return { live: live, heartbeatRps: hbRps, timeout: timeout, detect: detect, falsePerHour: falsePerHour, updatesRps: live * changes / 3600 * o.friends * share };
  }
  function presenceUser(o) {
    var r = lcg(o.seed || 11), t = { hb: o.hb, misses: o.misses, loss: o.loss, now: 0, next: o.hb, last: 0, up: true, shown: "online", crashedAt: null, detectedAt: null, flaps: 0, beats: [], log: [] };
    t.crash = function () { if (t.up) { t.up = false; t.crashedAt = t.now; t.log.push({ t: t.now, kind: "crash" }); } };
    t.back = function () { t.up = true; t.crashedAt = null; t.detectedAt = null; t.next = t.now; };
    t.tick = function (dt) {
      t.now += dt;
      while (t.up && t.now >= t.next) { var lost = r() < t.loss; t.beats.push({ t: t.next, lost: lost }); if (t.beats.length > 80) t.beats.shift(); if (!lost) { t.last = t.next; if (t.shown === "offline") { t.shown = "online"; t.log.push({ t: t.now, kind: "online" }); } } t.next += t.hb; }
      if (t.shown === "online" && t.now - t.last > t.misses * t.hb) { t.shown = "offline"; if (t.up) { t.flaps++; t.log.push({ t: t.now, kind: "false" }); } else { t.detectedAt = t.now; t.log.push({ t: t.now, kind: "detected" }); } }       // no beat for misses × interval means offline
    };
    return t;
  }
  S.sims.pres = function () {
    var canvas = K.canvas($("#prCanvas")), ev = K.events("pr-events", "Heartbeats are flowing. Close the laptop to see how long friends keep seeing green."), s = { hb: 30, misses: 2, loss: 0.05, fan: "all", accum: 0, seen: 0, line: [], sample: 0 }, SPEED = 6;
    var P = function () { return presenceCost({ users: 1e6, online: 0.3, hb: s.hb, misses: s.misses, loss: s.loss, friends: 200, fanout: s.fan, visible: 0.05, changesPerHour: 2 }); };
    function reset() { s.U = presenceUser({ hb: s.hb, misses: s.misses, loss: s.loss }); s.seen = 0; s.line = []; s.sample = 0; show(); }
    function show() {
      var e = P(); K.stat("pr-det", Math.round(e.detect) + " s avg", e.detect > 90 ? "bad" : e.detect > 30 ? "warn" : "good"); K.stat("pr-flap", e.falsePerHour < 0.01 ? "almost none" : e.falsePerHour.toFixed(e.falsePerHour < 1 ? 2 : 0), e.falsePerHour > 1 ? "bad" : e.falsePerHour > 0.1 ? "warn" : "good");
      K.stat("pr-hbs", num(e.heartbeatRps), e.heartbeatRps > 5e4 ? "warn" : ""); K.stat("pr-up", num(e.updatesRps), e.updatesRps > 1e5 ? "bad" : e.updatesRps > 2e4 ? "warn" : "good");
      $("#pr-crash").disabled = !!s.U && !s.U.up; $("#pr-back").disabled = !s.U || s.U.up;
    }
    function tick(dt) {
      var u = s.U; u.tick(dt); s.sample += dt; if (s.sample >= 1) { s.sample = 0; s.line.push({ up: u.up, shown: u.shown }); if (s.line.length > 300) s.line.shift(); }
      while (s.seen < u.log.length) { var l = u.log[s.seen++]; if (l.kind === "detected") ev.add(l.t, "Friends now see offline, " + Math.round(l.t - u.crashedAt) + " s after the laptop closed (timeout " + u.misses * u.hb + " s)."); if (l.kind === "false") ev.add(l.t, "False offline: " + u.misses + " heartbeat" + (u.misses > 1 ? "s" : "") + " lost in a row, but the user is still there."); if (l.kind === "online" && u.up) ev.add(l.t, "A heartbeat got through: back to online."); }
    }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var u = s.U, pad = 14, small = w < 560, win = small ? 150 : 300, x0 = pad, x1 = w - pad, X = function (t) { return x1 - (u.now - t) / win * (x1 - x0); };
      K.rrect(ctx, pad, pad, small ? 150 : 190, 40, 8); ctx.fillStyle = C.surface; ctx.fill(); ctx.strokeStyle = C.line; ctx.stroke();
      dot(ctx, pad + 20, pad + 20, 10, C.muted); ctx.beginPath(); ctx.arc(pad + 27, pad + 27, 5, 0, 7); ctx.fillStyle = u.shown === "online" ? C.ok : C.line; ctx.fill(); ctx.strokeStyle = C.surface; ctx.lineWidth = 2; ctx.stroke(); ctx.lineWidth = 1;
      label(ctx, "Priya", pad + 38, pad + 14, { w: 600, size: 12, col: C.ink }); label(ctx, u.shown === "online" ? "online" : "offline", pad + 38, pad + 28); label(ctx, u.up ? "laptop open" : "laptop closed", w - pad, pad + 20, { w: 600, col: u.up ? C.ok : C.bad, align: "right" });
      var by = pad + 70; label(ctx, "heartbeats, last " + win + " s (red = lost)", pad, by - 6, { base: "bottom" }); ctx.strokeStyle = C.line; ctx.beginPath(); ctx.moveTo(x0, by + 14); ctx.lineTo(x1, by + 14); ctx.stroke();
      u.beats.forEach(function (b) { var x = X(b.t); if (x < x0) return; ctx.fillStyle = b.lost ? C.bad : C["c-tcp"]; ctx.fillRect(x - 1.5, by + 2, 3, 24); });
      if (u.crashedAt != null) { var cx = X(u.crashedAt); if (cx >= x0) { ctx.strokeStyle = C.bad; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(cx, by - 2); ctx.lineTo(cx, by + 64); ctx.stroke(); ctx.setLineDash([]); } }
      var fy = by + 44; label(ctx, "what friends see", pad, fy - 4, { base: "bottom" });
      s.line.forEach(function (p, i) { var t = u.now - (s.line.length - 1 - i), x = X(t); if (x < x0) return; ctx.fillStyle = p.shown === "online" ? p.up ? C.ok : C.signal : C.line; ctx.fillRect(x, fy, Math.max(1, (x1 - x0) / win), 14); });
      label(ctx, "green online · amber still green after the laptop closed · grey offline", pad, fy + 18, { size: 9, base: "top" });
      var c = P(), cy = fy + 44, bh = Math.min(18, (h - cy - 20) / 2 - 8); if (bh < 8) return; var mx = Math.max(c.heartbeatRps, c.updatesRps, 1);
      [["heartbeats", c.heartbeatRps, C["c-tcp"]], ["status updates to friends", c.updatesRps, C["c-job"]]].forEach(function (b, i) { var y = cy + i * (bh + 18); label(ctx, b[0] + " for 1M users: " + num(b[1]) + "/s", pad, y + 12, { base: "bottom" }); ctx.fillStyle = C.line; ctx.fillRect(pad, y + 14, w - 2 * pad, bh * 0.6); ctx.fillStyle = b[2]; ctx.fillRect(pad, y + 14, (w - 2 * pad) * Math.sqrt(b[1] / mx), bh * 0.6); });
    }
    $("#pr-crash").addEventListener("click", function () { s.U.crash(); ev.add(s.U.now, "Laptop lid closed: no goodbye message, the heartbeats just stop."); show(); }); $("#pr-back").addEventListener("click", function () { s.U.back(); show(); });
    K.range("pr-hb", function (v) { return v + " s"; }, function (v) { s.hb = v; reset(); }); K.range("pr-miss", String, function (v) { s.misses = v; reset(); }); K.range("pr-loss", function (v) { return v + "%"; }, function (v) { s.loss = v / 100; reset(); });
    K.seg("pr-fan", function (v) { s.fan = v; show(); });
    reset();
    return function (dt) { K.step(s, tick, dt * SPEED); show(); draw(); };
  };

  // ---- Web crawler: frontier, politeness, dedupe and traps ----
  var SITES = [{ name: "news.example", pages: 400 }, { name: "wiki.example", pages: 600 }, { name: "shop.example", pages: 300 }, { name: "blog.example", pages: 120 }, { name: "docs.example", pages: 200 }, { name: "forum.example", pages: 350 }, { name: "small-site.example", pages: 40 }, { name: "calendar.example", pages: Infinity, trap: true }];
  var FETCH_S = 0.5, MIN_GAP = 1;
  function makeCrawler(o) {
    var r = lcg(5), hosts = SITES.map(function (s) { return Object.assign({ next: 0, last: -99, hits: [], fetched: 0, unique: 0 }, s); }), t = { workers: o.workers, polite: o.polite, delay: o.delay, dedupe: o.dedupe, depthLimit: o.depthLimit, now: 0, frontier: [], seen: new Set(), fetchedSet: new Set(), busy: [], fetched: 0, unique: 0, dupes: 0, trapPages: 0, skippedDepth: 0, violations: 0, hosts: hosts };
    hosts.forEach(function (h, i) { t.frontier.push({ host: i, page: 0, depth: 0 }); t.seen.add(i + ":0"); });
    function links(u) {
      var h = hosts[u.host], out = [];
      if (h.trap) { out.push({ host: u.host, page: u.page + 1, depth: u.depth + 1 }); if (r() < 0.5) out.push({ host: Math.floor(r() * (hosts.length - 1)), page: 0, depth: u.depth + 1 }); return out; }      // a calendar's "next month" link never ends
      for (var i = 0; i < 5; i++) { var same = r() < 0.75, hi = same ? u.host : Math.floor(r() * hosts.length), g = hosts[hi], page = g.trap ? 0 : Math.floor(Math.pow(r(), 1.6) * g.pages); out.push({ host: hi, page: page, depth: u.depth + 1 }); }
      return out;
    }
    function pick() { var n = Math.min(t.frontier.length, 300); for (var i = 0; i < n; i++) { var u = t.frontier[i], h = hosts[u.host]; if (!t.polite || t.now >= h.next - 1e-6) { t.frontier.splice(i, 1); return u; } } return null; }       // skip hosts we must wait for
    t.tick = function (dt) {
      t.now += dt;
      t.busy = t.busy.filter(function (b) {
        if (t.now < b.done) return true; var u = b.u, h = hosts[u.host], key = u.host + ":" + u.page; t.fetched++; h.fetched++;
        if (t.fetchedSet.has(key)) t.dupes++; else { t.fetchedSet.add(key); t.unique++; h.unique++; } if (h.trap) t.trapPages++;
        links(u).forEach(function (l) { var k = l.host + ":" + l.page; if (l.depth > t.depthLimit) { t.skippedDepth++; return; } if (t.dedupe && t.seen.has(k)) return; t.seen.add(k); if (t.frontier.length < 5000) t.frontier.push(l); });
        return false;
      });
      while (t.busy.length < t.workers) {
        var u = pick(); if (!u) break; var h = hosts[u.host]; h.hits.push(t.now); while (h.hits.length && h.hits[0] <= t.now - 1) h.hits.shift();
        if (t.now - h.last < MIN_GAP - 1e-6) t.violations++; h.last = t.now; h.next = t.now + t.delay; t.busy.push({ u: u, done: t.now + FETCH_S });
      }
    };
    t.rate = function () { return t.now ? t.fetched / t.now : 0; }; t.uniqueShare = function () { return t.fetched ? t.unique / t.fetched : 1; }; t.trapShare = function () { return t.fetched ? t.trapPages / t.fetched : 0; }; t.hostRate = function (i) { return hosts[i].hits.filter(function (x) { return x > t.now - 1; }).length; };
    return t;
  }
  S.sims.crawl = function () {
    var canvas = K.canvas($("#crCanvas")), ev = K.events("cr-events", "Crawling started from the home page of each site."), a = { workers: 8, dedupe: true, polite: true, delay: 1, depth: 8, accum: 0, flags: {}, lastVio: 0 };
    function reset() { a.C = makeCrawler({ workers: a.workers, dedupe: a.dedupe, polite: a.polite, delay: a.delay, depthLimit: a.depth }); a.flags = {}; a.lastVio = 0; ev.clear(); show(); }
    function sync() { var c = a.C; c.workers = a.workers; c.dedupe = a.dedupe; c.polite = a.polite; c.delay = a.delay; c.depthLimit = a.depth; }
    function tick(dt) {
      var c = a.C; c.tick(dt);
      if (!a.flags.dup && c.dupes > 20) { a.flags.dup = 1; ev.add(c.now, c.dupes + " pages fetched twice already: without a seen-set the same URLs keep coming back."); }
      if (c.violations - a.lastVio >= 20) { a.lastVio = c.violations; if (!a.flags.vio) { a.flags.vio = 1; ev.add(c.now, "Sites are being hit faster than once a second. Small sites slow down or block the crawler."); } }
      if (!a.flags.trap && c.trapShare() > 0.25 && c.fetched > 100) { a.flags.trap = 1; ev.add(c.now, "A quarter of all fetches are calendar pages (depth " + c.depthLimit + "). That is a crawler trap."); }
    }
    function show() {
      var c = a.C; K.stat("cr-rate", c.rate().toFixed(1), ""); K.stat("cr-new", Math.round(c.uniqueShare() * 100) + "%", c.uniqueShare() < 0.8 ? "bad" : c.uniqueShare() < 0.95 ? "warn" : "good");
      K.stat("cr-trap", Math.round(c.trapShare() * 100) + "%", c.trapShare() > 0.25 ? "bad" : c.trapShare() > 0.1 ? "warn" : "good"); K.stat("cr-vio", num(c.violations), c.violations > 0 ? "bad" : "good"); $("#cr-delay").disabled = !a.polite;
    }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var n = a.C, pad = 12, small = w < 560, per = small ? 2 : 4, cw = (w - 2 * pad - (per - 1) * 8) / per, rows = Math.ceil(n.hosts.length / per), ch = Math.min(64, (h * 0.62 - pad) / rows - 8);
      n.hosts.forEach(function (hs, i) {
        var x = pad + i % per * (cw + 8), y = pad + Math.floor(i / per) * (ch + 8), r = n.hostRate(i), fast = !hs.trap && r > 1 / MIN_GAP;
        K.rrect(ctx, x, y, cw, ch, 7); ctx.fillStyle = C.surface; ctx.fill(); ctx.strokeStyle = fast ? C.bad : hs.trap ? C.signal : C.line; ctx.lineWidth = fast ? 2 : 1; ctx.stroke(); ctx.lineWidth = 1;
        label(ctx, hs.name.replace(".example", ""), x + 8, y + 12, { w: 600, size: small ? 9 : 10, col: C.ink }); label(ctx, r + "/s now · " + num(hs.fetched) + " fetched", x + 8, y + 26, { size: 9, col: fast ? C.bad : C.muted });
        var frac = hs.trap ? Math.min(1, hs.fetched / 400) : Math.min(1, hs.unique / hs.pages); ctx.fillStyle = C.line; ctx.fillRect(x + 8, y + ch - 14, cw - 16, 6); ctx.fillStyle = hs.trap ? C.signal : C["c-tcp"]; ctx.fillRect(x + 8, y + ch - 14, (cw - 16) * frac, 6);
      });
      var y = pad + rows * (ch + 8) + 14, tw = w - 2 * pad, tot = Math.max(1, n.fetched);
      label(ctx, num(n.fetched) + " fetches · frontier " + num(n.frontier.length) + " URLs waiting", pad, y - 2, { base: "bottom" });
      var segs = [[(n.unique - n.trapPages) / tot, C.ok, "new pages"], [n.trapPages / tot, C.signal, "trap pages"], [n.dupes / tot, C.bad, "repeats"]], x = pad;
      segs.forEach(function (g) { var sw = tw * Math.max(0, g[0]); ctx.fillStyle = g[1]; ctx.fillRect(x, y + 2, sw, 12); x += sw; });
      var lx = pad; segs.forEach(function (g) { ctx.fillStyle = g[1]; ctx.fillRect(lx, y + 20, 8, 8); label(ctx, g[2], lx + 11, y + 19, { size: 9, base: "top" }); ctx.font = "500 9px " + K.FONT; lx += ctx.measureText(g[2]).width + 26; });
      var wy = y + 40; if (wy + 16 > h) return; label(ctx, "workers", pad, wy, { size: 9, base: "top" }); var cell = Math.min(14, (w - 2 * pad - 50) / Math.max(1, n.workers) - 2);
      for (var i = 0; i < n.workers; i++) { ctx.fillStyle = i < n.busy.length ? C["c-tcp"] : C.line; ctx.fillRect(pad + 50 + i * (cell + 2), wy, cell, 10); }
    }
    $("#cr-reset").addEventListener("click", reset);
    K.range("cr-work", String, function (v) { a.workers = v; if (a.C) sync(); }); K.range("cr-delay", function (v) { return v + " s"; }, function (v) { a.delay = v; if (a.C) sync(); }); K.range("cr-depth", String, function (v) { a.depth = v; if (a.C) sync(); });
    $("#cr-dedupe").addEventListener("change", function (e) { a.dedupe = e.target.checked; reset(); }); $("#cr-polite").addEventListener("change", function (e) { a.polite = e.target.checked; sync(); show(); });
    reset();
    return function (dt) { K.step(a, tick, dt); show(); draw(); };
  };

  // ---- Distributed cache: hash mod N vs consistent hashing, virtual nodes, hot keys ----
  function fnv(str) { var s = 2166136261; for (var i = 0; i < str.length; i++) { s ^= str.charCodeAt(i); s = Math.imul(s, 16777619); } s ^= s >>> 16; s = Math.imul(s, 2246822507); s ^= s >>> 13; s = Math.imul(s, 3266489909); s ^= s >>> 16; return s >>> 0; }
  var RING = 4294967296, NAMES = ["A", "B", "C", "D", "E", "F", "G", "H"], KEYS = Array.from({ length: 4000 }, function (_, i) { return "user:" + i; });
  function ring(servers, v) { var pts = []; servers.forEach(function (n) { for (var i = 0; i < v; i++) pts.push({ h: fnv("node-" + n + "#" + i), n: n }); }); return pts.sort(function (a, b) { return a.h - b.h; }); }
  function ringOwner(pts, key) { var h = fnv(key), lo = 0, hi = pts.length; while (lo < hi) { var m = lo + hi >> 1; if (pts[m].h < h) lo = m + 1; else hi = m; } return pts[lo % pts.length].n; }
  function place(keys, servers, o) { if (o.scheme === "mod") return keys.map(function (k) { return servers[fnv(k) % servers.length]; }); var pts = ring(servers, o.vnodes); return keys.map(function (k) { return ringOwner(pts, k); }); }
  var counts = function (a, servers) { var c = {}; servers.forEach(function (s) { c[s] = 0; }); a.forEach(function (x) { c[x]++; }); return servers.map(function (s) { return c[s]; }); };
  function trafficShares(assign, servers, o) {
    var c = counts(assign, servers), shares = c.map(function (n) { return n / assign.length * (1 - o.hot); }), holders = [], hk = "celebrity:1";
    if (o.scheme === "mod") { var base = fnv(hk) % servers.length; for (var t = 0; t < Math.min(o.replicas, servers.length); t++) holders.push((base + t) % servers.length); }
    else { var pts = ring(servers, o.vnodes), h = fnv(hk), d = pts.findIndex(function (p) { return p.h >= h; }); if (d < 0) d = 0; for (var i = 0; holders.length < Math.min(o.replicas, servers.length) && i < pts.length; i++) { var idx = servers.indexOf(pts[(d + i) % pts.length].n); if (holders.indexOf(idx) < 0) holders.push(idx); } }     // replicas are the next distinct servers clockwise
    holders.forEach(function (i) { shares[i] += o.hot / holders.length; }); return { shares: shares, max: Math.max.apply(null, shares), holders: holders, counts: c };
  }
  S.sims.dcache = function () {
    var canvas = K.canvas($("#dcCanvas")), ev = K.events("dc-events", "Five cache servers share 4,000 keys."), e = { scheme: "ring", v: 100, hot: 0, rep: 1, n: 5, clock: 0, moved: new Set(), lastMoved: null, flash: 0 };
    var cfg = function () { return { scheme: e.scheme, vnodes: e.v }; }, servers = function () { return NAMES.slice(0, e.n); }, assign = place(KEYS, servers(), cfg());
    var COL = function (i) { return [C["c-tcp"], C["c-tls"], C["c-job"], C["c-http"], C["c-dns"], C.ok, C.signal, C.muted][i]; };
    function change(msg) {
      var next = place(KEYS, servers(), cfg()); e.moved = new Set(); var m = 0; next.forEach(function (s, i) { if (s !== assign[i]) { e.moved.add(i); m++; } }); var frac = m / KEYS.length; assign = next;
      if (msg) { e.lastMoved = frac; e.flash = 1; ev.add(e.clock, msg.replace("%", Math.round(frac * 100) + "%")); } show();
    }
    function show() {
      var sv = servers(), c = counts(assign, sv), avg = KEYS.length / sv.length, imb = Math.max.apply(null, c) / avg, t = trafficShares(assign, sv, { hot: e.hot / 100, replicas: e.rep, scheme: e.scheme, vnodes: e.v });
      K.stat("dc-moved", e.lastMoved == null ? "–" : Math.round(e.lastMoved * 100) + "%", e.lastMoved == null ? "" : e.lastMoved > 0.5 ? "bad" : e.lastMoved > 0.3 ? "warn" : "good"); K.stat("dc-max", imb.toFixed(2) + "×", imb > 1.4 ? "bad" : imb > 1.15 ? "warn" : "good");
      K.stat("dc-hots", Math.round(t.max * 100) + "% of reads", t.max > 2 / e.n ? "bad" : t.max > 1.3 / e.n ? "warn" : "good"); K.stat("dc-n", String(e.n), ""); $("#dc-add").disabled = e.n >= NAMES.length; $("#dc-rm").disabled = e.n <= 2; $("#dc-v").disabled = e.scheme === "mod";
    }
    function draw(dt) {
      e.clock += dt; e.flash = Math.max(0, e.flash - dt * 0.4); var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var pad = 14, small = w < 560, sv = servers(), rad = Math.min(small ? w * 0.36 : w * 0.24, (small ? h * 0.5 : h) / 2 - pad - 10), cx = small ? w / 2 : pad + rad + 20, cy = pad + rad + 10, ang = function (hh) { return hh / RING * Math.PI * 2 - Math.PI / 2; }, at = function (a, r) { return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r }; };
      ctx.strokeStyle = C.line; ctx.lineWidth = e.scheme === "ring" ? 6 : 1; ctx.globalAlpha = e.scheme === "ring" ? 0.5 : 0.25; ctx.beginPath(); ctx.arc(cx, cy, rad, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; ctx.lineWidth = 1;
      for (var i = 0; i < KEYS.length; i += 10) {
        var p = at(ang(fnv(KEYS[i])), rad - 12), si = NAMES.indexOf(assign[i]); ctx.fillStyle = COL(si); ctx.globalAlpha = 0.75; ctx.beginPath(); ctx.arc(p.x, p.y, 2, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
        if (e.flash > 0 && e.moved.has(i)) { ctx.strokeStyle = C.bad; ctx.globalAlpha = e.flash; ctx.beginPath(); ctx.arc(p.x, p.y, 4.5, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }          // keys that just changed server
      }
      if (e.scheme === "ring") ring(sv, Math.min(e.v, 60)).forEach(function (pt) { var q = at(ang(pt.h), rad); ctx.fillStyle = COL(NAMES.indexOf(pt.n)); ctx.beginPath(); ctx.arc(q.x, q.y, e.v <= 3 ? 6 : 3, 0, 7); ctx.fill(); if (e.v <= 3) { var lq = at(ang(pt.h), rad + 14); label(ctx, pt.n, lq.x, lq.y, { w: 600, col: C.ink, align: "center" }); } });
      else label(ctx, "server = hash(key) mod " + e.n, cx, cy, { w: 600, size: 11, align: "center" });
      var t = trafficShares(assign, sv, { hot: e.hot / 100, replicas: e.rep, scheme: e.scheme, vnodes: e.v }), c = t.counts, bx = small ? pad : cx + rad + 40, by = small ? cy + rad + 24 : pad + 14, bw = small ? w - 2 * pad : w - bx - pad, rh = Math.min(26, (h - by - 10) / sv.length);
      if (rh < 10) return; var top = Math.max.apply(null, t.shares.concat(1.6 / sv.length));
      label(ctx, "share of traffic per server (line = fair share)", bx, by - 2, { base: "bottom" });
      sv.forEach(function (n, i) { var y = by + i * rh; ctx.fillStyle = C.line; ctx.fillRect(bx + 20, y + 3, bw - 100, rh - 8); ctx.fillStyle = COL(i); ctx.fillRect(bx + 20, y + 3, (bw - 100) * t.shares[i] / top, rh - 8); label(ctx, n, bx + 4, y + rh / 2, { w: 600, col: C.ink }); label(ctx, Math.round(t.shares[i] * 100) + "% · " + c[i] + " keys" + (t.holders.indexOf(i) >= 0 && e.hot ? " · hot" : ""), bx + bw - 76, y + rh / 2, { size: 9 }); });
      var fx = bx + 20 + (bw - 100) * (1 / sv.length) / top; ctx.strokeStyle = C.ink; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(fx, by); ctx.lineTo(fx, by + sv.length * rh); ctx.stroke(); ctx.setLineDash([]);
    }
    $("#dc-add").addEventListener("click", function () { e.n++; change("Added server " + NAMES[e.n - 1] + ": % of keys now live on a different server" + (e.scheme === "mod" ? ", so most of the cache is cold." : ", taken only from its neighbours on the ring.")); });
    $("#dc-rm").addEventListener("click", function () { e.n--; change("Removed server " + NAMES[e.n] + ": % of keys moved" + (e.scheme === "mod" ? "." : ", only the keys it held.")); });
    K.seg("dc-scheme", function (v) { e.scheme = v; e.lastMoved = null; assign = place(KEYS, servers(), cfg()); e.moved = new Set(); show(); });
    K.range("dc-v", String, function (v) { e.v = v; e.lastMoved = null; assign = place(KEYS, servers(), cfg()); show(); }); K.range("dc-hot", function (v) { return v + "%"; }, function (v) { e.hot = v; show(); }); K.range("dc-rep", String, function (v) { e.rep = v; show(); });
    show();
    return function (dt) { draw(dt); };
  };
})(window.Syslab);
