/* Distributed systems: URL shortener, Raft leader election and replication, CAP under a network partition. */
(function (S) {
  var K = S.core, C = K.C, $ = K.qs;
  var B62 = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

  // ---- URL shortener: counter vs random codes, a small LRU cache, 301 vs 302 redirects ----
  function toBase62(n) { var s = ""; do { s = B62[n % 62] + s; n = Math.floor(n / 62); } while (n > 0); return s; }
  function makeCodes(scheme, len) {
    var a = { scheme: scheme, len: len, used: new Set(), next: 1000, collisions: 0, full: false };
    a.make = function () {
      if (a.scheme === "counter") { var c = toBase62(a.next++); a.used.add(c); return c; }
      if (a.used.size >= Math.pow(62, a.len)) { a.full = true; return null; }
      for (;;) { var s = ""; for (var i = 0; i < a.len; i++) s += B62[Math.floor(Math.random() * 62)]; if (!a.used.has(s)) { a.used.add(s); return s; } a.collisions++; }   // a random code that already exists must be redrawn
    };
    return a;
  }
  function makeLru(cap) {
    var m = new Map();
    return { get: function (k) { if (!m.has(k)) return false; var v = m.get(k); m.delete(k); m.set(k, v); return true; }, put: function (k) { if (m.has(k)) m.delete(k); m.set(k, 1); if (m.size > cap) m.delete(m.keys().next().value); }, size: function () { return m.size; } };
  }

  S.sims.url = function () {
    var canvas = K.canvas($("#usCanvas")), e = { scheme: "counter", len: 2, cache: true, code: "302", rate: 20 }, DUR = 0.45, CREATE = 4;
    function reset() {
      Object.assign(e, { t: 0, accum: 0, accC: 0, accR: 0, codes: makeCodes(e.scheme, e.len), lru: makeLru(25), links: [], seen: new Set(), parts: [], hits: 0, reads: 0, dbWin: 0, dbRate: 0, winT: 0, browser: 0, recent: [] });
      var total = Math.pow(62, e.len);
      $("#us-len-hint").textContent = e.scheme === "random" ? new Intl.NumberFormat("en", { notation: "compact" }).format(total) + " possible codes" : "Not used: the counter decides the length"; $("#us-len").disabled = e.scheme !== "random"; show();
    }
    function popular() {   // Zipf-like: early links are clicked much more
      var n = e.links.length, sum = 0, i; for (i = 0; i < n; i++) sum += 1 / (i + 1);
      var r = Math.random() * sum; for (i = 0; i < n; i++) { r -= 1 / (i + 1); if (r <= 0) return e.links[i]; } return e.links[n - 1];
    }
    function tick(dt) {
      e.t += dt; e.accC += CREATE * dt;
      while (e.accC >= 1) { e.accC -= 1; var c = e.codes.make(); if (c) { e.links.push(c); e.recent.unshift(c); e.recent.length = Math.min(e.recent.length, 6); e.parts.push({ k: "create", t: 0 }); } }
      if (e.links.length) {
        e.accR += e.rate * dt;
        while (e.accR >= 1) {
          e.accR -= 1; var code = popular(), who = code + ":" + Math.floor(Math.random() * 40);
          if (e.code === "301" && e.seen.has(who)) { e.browser++; if (Math.random() < 0.15) e.parts.push({ k: "browser", t: 0 }); continue; }   // 301: the browser remembers and never asks again
          e.seen.add(who); e.reads++;
          var hit = e.cache && e.lru.get(code);
          if (hit) e.hits++; else { e.dbWin++; if (e.cache) e.lru.put(code); }
          if (Math.random() < 0.25) e.parts.push({ k: hit ? "hit" : "miss", t: 0 });
        }
      }
      e.winT += dt; if (e.winT >= 1) { e.dbRate = e.dbWin / e.winT; e.dbWin = 0; e.winT = 0; }
      e.parts = e.parts.filter(function (p) { return (p.t += dt) < DUR * 2; }); show();
    }
    function show() {
      if (!e.codes) return;
      K.stat("us-links", K.num(e.links.length)); K.stat("us-hit", e.reads ? K.pct(e.hits / e.reads) : "–", e.cache ? "good" : "bad");
      K.stat("us-db", e.dbRate.toFixed(0), e.dbRate > e.rate * 0.6 ? "bad" : e.dbRate > e.rate * 0.25 ? "warn" : "good"); K.stat("us-col", K.num(e.codes.collisions) + (e.codes.full ? " (full!)" : ""), e.codes.collisions ? "warn" : "");
    }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h;
      if (!w) return;
      K.background(canvas);
      var small = w < 520, nw = K.clamp(w * 0.19, 62, 104), nh = small ? 36 : 42, y = Math.max(nh / 2 + 18, h * 0.2), y2 = y + nh + (small ? 18 : 28), my = (y + y2) / 2;
      var us = { x: Math.max(w * 0.09, nw / 2 + 6), y: my, w: nw, h: nh }, app = { x: w * 0.4, y: my, w: nw, h: nh }, ca = { x: w - Math.max(w * 0.09, nw / 2 + 6), y: y, w: nw, h: nh }, db = { x: ca.x, y: y2, w: nw, h: nh };
      ctx.strokeStyle = C.wire; ctx.globalAlpha = 0.3; ctx.lineWidth = 1.5; K.poly(ctx, [us, app]); K.poly(ctx, [app, ca]); K.poly(ctx, [app, db]); ctx.globalAlpha = 1;
      e.parts.forEach(function (p) {
        var o = K.clamp(p.t / DUR, 0, 2);
        if (p.k === "create") K.glow(ctx, o < 1 ? K.pathAt([us, app], o) : K.pathAt([app, db], o - 1), 4.5, C.signal, 1);
        else if (p.k === "hit") K.glow(ctx, o < 1 ? K.pathAt([us, app], o) : K.pathAt([app, ca], o - 1), 3.5, C.ok, 1);
        else if (p.k === "miss") K.glow(ctx, o < 1 ? K.pathAt([us, app], o) : K.pathAt([app, db], o - 1), 3.5, e.cache ? C.wire : C.bad, 1);
        else if (o < 1) { ctx.globalAlpha = 1 - o; ctx.beginPath(); ctx.arc(us.x, us.y - nh / 2 - 6, 4 + o * 10, 0, Math.PI * 2); ctx.strokeStyle = C.ok; ctx.lineWidth = 2; ctx.stroke(); ctx.globalAlpha = 1; }
      });
      K.node(ctx, us, { label: "Users", sub: e.code === "301" ? K.num(e.browser) + " from memory" : e.rate + " clicks/s", type: "users" });
      K.node(ctx, app, { label: small ? "App" : "App server", sub: e.code === "301" ? "301 redirect" : "302 redirect", type: "server" });
      K.node(ctx, ca, { label: "Cache", sub: e.cache ? e.lru.size() + " of 25 links" : "off", type: "cache", dashed: !e.cache, stroke: e.cache ? C.wire : C.line });
      K.node(ctx, db, { label: "Database", sub: K.num(e.links.length) + " links", type: "db", stroke: e.dbRate > e.rate * 0.6 ? C.bad : C.wire });
      var ly = y2 + nh / 2 + 18; ctx.font = "600 10.5px " + K.FONT; ctx.fillStyle = C.muted; ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillText("Newest short links", 12, ly);
      var rh = small ? 14 : 15, rows = Math.max(1, Math.floor((h - ly - 8) / rh));
      e.recent.slice(0, rows).forEach(function (c, i) {
        var yy = ly + 8 + i * rh; K.rrect(ctx, 12, yy, w - 24, rh - 3, 4); ctx.fillStyle = C.surface; ctx.fill(); ctx.fillStyle = C.ink; ctx.font = "500 10px " + K.FONT; ctx.textAlign = "left"; ctx.fillText("sho.rt/" + c, 18, yy + (rh - 3) / 2);
        ctx.fillStyle = C.muted; ctx.textAlign = "right"; ctx.fillText(small ? "→ long URL" : "→ example.com/blog/" + (1000 + e.links.indexOf(c)) + "?ref=newsletter", w - 18, yy + (rh - 3) / 2);
      });
    }
    K.seg("us-scheme", function (v) { e.scheme = v; reset(); });
    K.range("us-len", function (v) { return v + " letters"; }, function (v) { e.len = v; reset(); });
    K.seg("us-cache", function (v) { e.cache = v === "on"; e.lru = makeLru(25); e.hits = 0; e.reads = 0; });
    K.seg("us-code", function (v) { e.code = v; e.seen = new Set(); e.browser = 0; });
    K.range("us-rate", function (v) { return v + " /s"; }, function (v) { e.rate = v; });
    reset();
    return function (dt) { K.step(e, tick, dt * (K.reduced ? 0.6 : 1)); draw(); };
  };

  // ---- Raft: randomised election timeouts, heartbeats, log replication and commit on a majority ----
  function makeRaft(n) {
    var f = { n: n, heartbeat: 0.5, term: 0, nodes: [], commit: 0, events: [], t: 0 };
    var timeout = function () { return 1.5 + Math.random() * 1.5; }, majority = function () { return Math.floor(n / 2) + 1; };
    for (var i = 0; i < n; i++) f.nodes.push({ id: i, state: "follower", term: 0, voted: null, up: true, log: 0, left: timeout(), hb: 0 });
    f.majority = majority; f.leader = function () { return f.nodes.find(function (x) { return x.up && x.state === "leader"; }) || null; };
    var ev = function (k, o) { f.events.push(Object.assign({ k: k, t: f.t }, o)); };
    function stand(c) {   // timeout fired: become a candidate, ask everyone for a vote
      c.state = "candidate"; c.term++; c.voted = c.id; c.left = timeout(); var votes = 1; ev("stand", { id: c.id, term: c.term });
      f.nodes.forEach(function (p) {
        if (p === c || !p.up) return;
        if (p.term < c.term) { p.term = c.term; p.voted = null; if (p.state !== "follower") p.state = "follower"; }
        if (p.term === c.term && p.voted === null && c.log >= p.log) { p.voted = c.id; p.left = timeout(); votes++; ev("vote", { from: p.id, to: c.id }); }   // only vote for a log at least as up to date
      });
      if (votes >= majority()) { c.state = "leader"; c.hb = 0; f.term = c.term; ev("leader", { id: c.id, term: c.term }); f.nodes.forEach(function (p) { if (p !== c && p.up && p.state === "leader") p.state = "follower"; }); }
    }
    function beat(l) {
      f.nodes.forEach(function (p) { if (p === l || !p.up) return; if (p.term <= l.term) { p.term = l.term; p.state = "follower"; p.left = timeout(); if (p.log < l.log) { p.log = l.log; ev("copy", { to: p.id }); } } });
      ev("beat", { id: l.id });
      if (f.nodes.filter(function (p) { return p.up && p.log >= l.log && p.term === l.term; }).length >= majority() && l.log > f.commit) { f.commit = l.log; ev("commit", { index: f.commit }); }
    }
    f.tick = function (dt) {
      f.t += dt;
      f.nodes.forEach(function (p) { if (!p.up) return; if (p.state === "leader") { p.hb += dt; if (p.hb >= f.heartbeat) { p.hb = 0; beat(p); } return; } p.left -= dt; if (p.left <= 0) stand(p); });
    };
    f.write = function () { var l = f.leader(); if (!l) return false; l.log++; ev("append", { id: l.id, index: l.log }); return true; };
    f.crash = function (i) { f.nodes[i].up = false; ev("crash", { id: i }); };
    f.restart = function (i) { var r = f.nodes[i]; r.up = true; r.state = "follower"; r.left = timeout(); ev("restart", { id: i }); };
    return f;
  }

  S.sims.raft = function () {
    var canvas = K.canvas($("#rfCanvas")), d = { n: 5, rate: 1 };
    function reset() { Object.assign(d, { t: 0, accum: 0, acc: 0, raft: makeRaft(d.n), seen: 0, fx: [] }); show(); }
    function tick(dt) {
      var r = d.raft; d.t += dt; r.tick(dt); d.acc += d.rate * dt; while (d.acc >= 1) { d.acc -= 1; r.write(); }
      for (; d.seen < r.events.length; d.seen++) d.fx.push(Object.assign({ age: 0 }, r.events[d.seen]));
      if (r.events.length > 400) { r.events.splice(0, r.events.length - 50); d.seen = r.events.length; }
      d.fx = d.fx.filter(function (u) { return (u.age += dt) < 0.6; }); show();
    }
    function show() {
      var r = d.raft; if (!r) return; var l = r.leader();
      K.stat("rf-leader", l ? "S" + (l.id + 1) : "none", l ? "good" : "bad"); K.stat("rf-term", String(Math.max.apply(null, r.nodes.map(function (x) { return x.term; })))); K.stat("rf-commit", String(r.commit));
      var up = r.nodes.filter(function (x) { return x.up; }).length; K.stat("rf-up", up + " of " + r.n, up >= r.majority() ? "good" : "bad");
    }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h;
      if (!w) return;
      K.background(canvas);
      var r = d.raft, n = r.n, cx = w * (w < 520 ? 0.5 : 0.36), cy = h * 0.5, R = Math.min(w * (w < 520 ? 0.33 : 0.24), h * 0.36), rad = K.clamp(Math.min(w, h) * 0.065, 16, 26);
      var pos = r.nodes.map(function (s, i) { var a = -Math.PI / 2 + i * 2 * Math.PI / n; return { x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R }; });
      ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.globalAlpha = 0.6; for (var i = 0; i < n; i++) for (var j = i + 1; j < n; j++) { ctx.beginPath(); ctx.moveTo(pos[i].x, pos[i].y); ctx.lineTo(pos[j].x, pos[j].y); ctx.stroke(); } ctx.globalAlpha = 1;
      d.fx.forEach(function (s) {
        var c = s.age / 0.6;
        if (s.k === "beat") { for (var a = 0; a < n; a++) if (a !== s.id && r.nodes[a].up) { var o = pos[s.id], p = pos[a]; K.glow(ctx, { x: o.x + (p.x - o.x) * c, y: o.y + (p.y - o.y) * c }, 3, C.ok, 1 - c * 0.4); } }
        else if (s.k === "vote") { var a2 = pos[s.from], o2 = pos[s.to]; K.glow(ctx, { x: a2.x + (o2.x - a2.x) * c, y: a2.y + (o2.y - a2.y) * c }, 3.5, C.signal, 1); }
        else if (s.k === "stand" || s.k === "leader") K.ring(ctx, pos[s.id], c, s.k === "leader" ? C.ok : C.signal); else if (s.k === "crash") K.ring(ctx, pos[s.id], c, C.bad);
      });
      r.nodes.forEach(function (s, i) {
        var p = pos[i], col = s.up ? (s.state === "leader" ? C.ok : s.state === "candidate" ? C.signal : C.wire) : C.line;
        ctx.beginPath(); ctx.arc(p.x, p.y, rad, 0, Math.PI * 2); ctx.fillStyle = C.surface; ctx.fill(); ctx.lineWidth = s.state === "leader" ? 3.5 : 2; ctx.strokeStyle = col; ctx.setLineDash(s.up ? [] : [4, 3]); ctx.stroke(); ctx.setLineDash([]);
        if (s.up && s.state !== "leader") { var k = K.clamp(s.left / 3, 0, 1); ctx.beginPath(); ctx.arc(p.x, p.y, rad + 4, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); ctx.strokeStyle = C.signal; ctx.globalAlpha = 0.55; ctx.lineWidth = 2; ctx.stroke(); ctx.globalAlpha = 1; }
        ctx.fillStyle = s.up ? C.ink : C.muted; ctx.font = "700 " + (rad > 20 ? 13 : 11) + "px " + K.FONT; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("S" + (i + 1), p.x, p.y - 5);
        ctx.font = "500 " + (rad > 20 ? 10 : 9) + "px " + K.FONT; ctx.fillStyle = C.muted; ctx.fillText(s.up ? (s.state === "leader" ? "leader" : s.state === "candidate" ? "candidate" : "term " + s.term) : "down", p.x, p.y + 8);
        var bs = 6, cnt = Math.min(s.log, 14), x0 = p.x - cnt * (bs + 1) / 2, y0 = p.y + rad + (s.up && s.state !== "leader" ? 8 : 5);
        for (var q = 0; q < cnt; q++) { var idx = s.log - cnt + q + 1; ctx.fillStyle = idx <= r.commit ? C.ok : C.signal; ctx.globalAlpha = s.up ? 1 : 0.4; ctx.fillRect(x0 + q * (bs + 1), y0, bs, bs); }
        ctx.globalAlpha = 1;
      });
      if (w >= 520) {
        var lx = w * 0.68, ly = h * 0.18; ctx.textAlign = "left"; ctx.textBaseline = "top"; ctx.font = "600 11px " + K.FONT; ctx.fillStyle = C.ink; ctx.fillText("How to read it", lx, ly);
        ctx.font = "500 10.5px " + K.FONT; ctx.fillStyle = C.muted;
        ["Green ring: the leader", "Amber arc: time left before a follower", "  stands for election", "Squares: log entries", "  green = committed (on a majority)", "  amber = not committed yet", "Majority of " + n + ": " + r.majority() + " servers"].forEach(function (t, k) { ctx.fillText(t, lx, ly + 18 + k * 15); });
      }
    }
    K.seg("rf-n", function (v) { d.n = +v; reset(); });
    $("#rf-kill").addEventListener("click", function () { var l = d.raft.leader(); if (l) d.raft.crash(l.id); });
    $("#rf-killf").addEventListener("click", function () { var f = d.raft.nodes.find(function (x) { return x.up && x.state !== "leader"; }); if (f) d.raft.crash(f.id); });
    $("#rf-heal").addEventListener("click", function () { d.raft.nodes.forEach(function (x) { if (!x.up) d.raft.restart(x.id); }); });
    K.range("rf-rate", function (v) { return v + " /s"; }, function (v) { d.rate = v; });
    reset();
    return function (dt) { K.step(d, tick, dt * (K.reduced ? 0.6 : 1)); draw(); };
  };

  // ---- CAP theorem: a partition splits 2 copies in Mumbai from 1 in Singapore; CP refuses, AP drifts apart ----
  function makeCap(mode) {
    var e = { mode: mode, split: false, sides: { M: { nodes: 2, v: 0, ts: 0 }, S: { nodes: 1, v: 0, ts: 0 } }, clock: 0, splitWrites: { M: 0, S: 0 }, ok: 0, errors: 0, stale: 0, lost: 0 };
    var other = function (s) { return s === "M" ? "S" : "M"; }, majority = function (s) { return e.sides[s].nodes * 2 > 3; };
    e.write = function (side, v) {
      if (e.split && e.mode === "CP" && !majority(side)) { e.errors++; return "error"; }
      var ts = ++e.clock, me = e.sides[side]; me.v = v; me.ts = ts;
      if (e.split) e.splitWrites[side]++; else { var o = e.sides[other(side)]; o.v = v; o.ts = ts; }
      e.ok++; return "ok";
    };
    e.read = function (side) {
      if (e.split && e.mode === "CP" && !majority(side)) { e.errors++; return { res: "error" }; }
      var me = e.sides[side], o = e.sides[other(side)], stale = e.split && o.ts > me.ts; if (stale) e.stale++; e.ok++; return { res: stale ? "stale" : "ok", v: me.v };
    };
    e.partition = function () { e.split = true; e.splitWrites = { M: 0, S: 0 }; };
    e.heal = function () {   // last write wins: writes on the older side are thrown away
      if (!e.split) return 0;
      var m = e.sides.M, s = e.sides.S, win = m.ts >= s.ts ? "M" : "S", lose = other(win), lost = e.splitWrites[lose];
      e.lost += lost; e.sides[lose].v = e.sides[win].v; e.sides[lose].ts = e.sides[win].ts; e.split = false; return lost;
    };
    e.diverged = function () { return e.sides.M.v !== e.sides.S.v; };
    return e;
  }

  S.sims.capt = function () {
    var canvas = K.canvas($("#cpCanvas")), s = { mode: "CP", wr: 0.3 }, LIFE = 0.5;
    function reset() { Object.assign(s, { t: 0, accum: 0, acc: 0, cap: makeCap(s.mode), parts: [], lastHeal: null }); s.cap.sides.M.v = s.cap.sides.S.v = 100; show(); }
    function tick(dt) {
      var a = s.cap; s.t += dt; s.acc += 6 * dt;
      while (s.acc >= 1) {
        s.acc -= 1; var side = Math.random() < 0.6 ? "M" : "S", isW = Math.random() < s.wr, res;
        if (isW) res = a.write(side, a.sides[side].v + Math.round(50 + Math.random() * 450)); else res = a.read(side).res;
        s.parts.push({ side: side, w: isW, r: res, t: 0 });
      }
      s.parts = s.parts.filter(function (p) { return (p.t += dt) < LIFE * 1.6; }); show();
    }
    function show() {
      var t = s.cap; if (!t) return; var tot = t.ok + t.errors;
      K.stat("cp-avail", tot ? K.pct(t.ok / tot) : "–", t.errors ? "warn" : "good"); K.stat("cp-err", String(t.errors), t.errors ? "bad" : "good"); K.stat("cp-stale", String(t.stale), t.stale ? "bad" : "good"); K.stat("cp-lost", String(t.lost), t.lost ? "bad" : "good");
    }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h;
      if (!w) return;
      K.background(canvas);
      var o = s.cap, small = w < 520, bw = w * 0.4, top = h * 0.16, bh = h * 0.62, lx = w * 0.06, rx = w - lx - bw;
      function box(x, title, side) {
        K.rrect(ctx, x, top, bw, bh, 10); ctx.fillStyle = C.panel; ctx.globalAlpha = 0.6; ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.stroke();
        ctx.fillStyle = C.muted; ctx.font = "600 11px " + K.FONT; ctx.textAlign = "left"; ctx.textBaseline = "top"; ctx.fillText(title, x + 10, top + 8);
        var sd = o.sides[side], refusing = o.split && o.mode === "CP" && side === "S";
        ctx.font = "700 " + (small ? 15 : 20) + "px " + K.FONT; ctx.fillStyle = refusing ? C.muted : o.split && o.diverged() ? C.signal : C.ink; ctx.textAlign = "center"; ctx.fillText(refusing ? "refusing" : "₹" + sd.v, x + bw / 2, top + bh - (small ? 26 : 32));
        ctx.font = "500 10px " + K.FONT; ctx.fillStyle = C.muted; ctx.fillText("cart total here", x + bw / 2, top + bh - (small ? 10 : 13));
      }
      box(lx, "Mumbai: 2 copies", "M"); box(rx, "Singapore: 1 copy", "S");
      var nodes = { M: [{ x: lx + bw * 0.3, y: top + bh * 0.42 }, { x: lx + bw * 0.7, y: top + bh * 0.42 }], S: [{ x: rx + bw * 0.5, y: top + bh * 0.42 }] }, nr = K.clamp(w * 0.03, 10, 16), q0 = lx + bw, q1 = rx, sy = top + bh * 0.42;
      ctx.strokeStyle = o.split ? C.bad : C.ok; ctx.lineWidth = 2.5; ctx.setLineDash(o.split ? [5, 5] : []); ctx.beginPath(); ctx.moveTo(q0, sy); ctx.lineTo(q1, sy); ctx.stroke(); ctx.setLineDash([]);
      if (o.split) { var mx = (q0 + q1) / 2; ctx.strokeStyle = C.bad; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(mx - 7, sy - 7); ctx.lineTo(mx + 7, sy + 7); ctx.moveTo(mx + 7, sy - 7); ctx.lineTo(mx - 7, sy + 7); ctx.stroke(); ctx.fillStyle = C.bad; ctx.font = "600 10px " + K.FONT; ctx.textAlign = "center"; ctx.textBaseline = "bottom"; ctx.fillText("partition", mx, sy - 10); }
      ["M", "S"].forEach(function (side) {
        nodes[side].forEach(function (p) {
          var refused = o.split && o.mode === "CP" && side === "S", drift = o.split && o.mode === "AP" && o.diverged(), col = refused ? C.bad : drift ? C.signal : C.ok;
          ctx.beginPath(); ctx.arc(p.x, p.y, nr, 0, Math.PI * 2); ctx.fillStyle = C.surface; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = col; ctx.stroke(); K.icon(ctx, "db", p.x, p.y, nr * 1.15, col);
        });
      });
      s.parts.forEach(function (p) {
        var from = p.side === "M" ? { x: lx + bw * 0.5, y: top + bh + 20 } : { x: rx + bw * 0.5, y: top + bh + 20 }, to = nodes[p.side][0], a = p.t / LIFE;
        if (a < 1) K.glow(ctx, K.pathAt([from, to], a), 3.5, p.w ? C.signal : C.wire, 1); else K.ring(ctx, to, Math.min(1, (a - 1) / 0.6), p.r === "error" ? C.bad : p.r === "stale" ? C.signal : C.ok);
      });
      ctx.fillStyle = C.muted; ctx.font = "500 10px " + K.FONT; ctx.textAlign = "center"; ctx.textBaseline = "top"; ctx.fillText("users", lx + bw / 2, top + bh + 24); ctx.fillText("users", rx + bw / 2, top + bh + 24);
      ctx.textBaseline = "bottom";
      if (s.lastHeal != null && s.t - s.lastHeal.t < 4) { ctx.fillStyle = s.lastHeal.n ? C.bad : C.ok; ctx.font = "600 11px " + K.FONT; ctx.fillText(s.lastHeal.n ? "Healed: last write wins, " + s.lastHeal.n + " write" + (s.lastHeal.n > 1 ? "s" : "") + " thrown away" : "Healed: nothing to reconcile", w / 2, top - 4); }
      else { ctx.fillStyle = C.muted; ctx.font = "500 10.5px " + K.FONT; ctx.fillText(o.split ? (o.mode === "CP" ? "CP: the minority side refuses" : "AP: both sides answer, copies drift apart") : "Link up: every copy agrees", w / 2, top - 4); }
    }
    K.seg("cp-mode", function (v) { s.mode = v; reset(); });
    $("#cp-cut").addEventListener("click", function () { if (!s.cap.split) s.cap.partition(); });
    $("#cp-heal").addEventListener("click", function () { if (s.cap.split) { var n = s.cap.heal(); s.lastHeal = { n: n, t: s.t }; } });
    K.range("cp-wr", function (v) { return v + "%"; }, function (v) { s.wr = v / 100; });
    reset();
    return function (dt) { K.step(s, tick, dt * (K.reduced ? 0.6 : 1)); draw(); };
  };
})(window.Syslab);
