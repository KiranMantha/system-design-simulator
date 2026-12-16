/* Sharding: range vs hash-mod-N vs consistent hashing (with virtual nodes), hot keys, scatter-gather. */
(function (S) {
  var K = S.core, C = K.C, $ = K.qs;
  var RING = 4294967296, ID0 = 100, ID1 = 520, VN = [1, 2, 5, 10, 50, 100], NAMES = "ABCDEFGHIJ".split(""), HUES = [212, 152, 36, 276, 348, 188, 96, 18, 318, 248], CELEB = "user:150";
  var fnv = function (s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; };
  var color = function (n) { return "hsl(" + HUES[NAMES.indexOf(n)] + " 62% 48%)"; };
  var base = function (o) { return { set: o }; };
  var STEPS = [
    Object.assign({ t: "Why shard?", b: "One database server can only store so much data and answer so many queries. Sharding splits the data across several servers, called shards. Each key, like <code>user:142</code>, lives on exactly one shard, and every app server must agree which one. The rule that decides it is the big design choice.", d: "Each dot is one key. Its colour and its box show which database server holds it." }, base({ mode: "mod", n: 4, vn: 1, traffic: "even" })),
    Object.assign({ t: "Option 1: split by ranges", b: "The simplest rule: sort keys by id and give each server one range, for example ids 100–204 on DB-A and 205–309 on DB-B. A small table of ranges tells the app where to go. Neighbouring ids sit together, so “all users from 150 to 180” is one quick read on one server.", d: "Tap <b>Find</b> for <code>user:142</code>. No maths: just find the range it falls in.", focus: "#sh-find", key: "user:142", look: true }, base({ mode: "range", n: 4, vn: 1, traffic: "even" })),
    Object.assign({ t: "The catch: a hot range", b: "Ids are handed out in order, so the newest users all have the highest ids and all land on the last server. New users are usually the most active, so one server does most of the work while the others sit idle. Dates behave the same way: shard orders by day and today’s server takes every write.", d: "Switch Traffic to <b>New users busy</b> and watch “Traffic per server”.", focus: "#sh-traffic" }, base({ mode: "range", n: 4, vn: 1, traffic: "even" })),
    Object.assign({ t: "Option 2: hash, then mod N", b: "A hash function turns any key into a big number, the same number every time. Divide it by the number of servers N and keep the remainder: that picks the server. Hashing scrambles the order, so busy new users are spread over every server. The price: “ids 150 to 180” is now on every server.", d: "Traffic is still “new users busy”: the traffic bars are now even. Tap <b>Find</b> and follow the three lines of maths.", focus: "#sh-find", key: "user:roshan", look: true }, base({ mode: "mod", n: 4, vn: 1, traffic: "new" })),
    Object.assign({ t: "The catch: adding a server", b: "Your app grows and you add a fifth server. Now N is 5 instead of 4, so the remainder changes for almost every key. Most keys suddenly belong to a different server, and all that data has to be copied across. For a cache, it is like wiping it clean.", d: "Tap <b>Add a server</b>. Keys that had to move get an orange ring. Count them.", focus: "#sh-add" }, base({ mode: "mod", n: 4, vn: 1, traffic: "even" })),
    Object.assign({ t: "Option 3: consistent hashing", b: "Hash the servers too, and put servers and keys on the same circle. A key belongs to the first server you meet walking clockwise from it. So each server owns the slice of the ring just before it.", d: "Tap <b>Find</b> again and follow the orange arrow clockwise from the key to its server.", focus: "#sh-find", look: true }, base({ mode: "ch", n: 4, vn: 1, traffic: "even" })),
    Object.assign({ t: "Adding a server to the ring", b: "A new server lands at one spot on the ring and takes over just part of one slice, from its neighbour. Every other key stays where it was. On average only about 1 ÷ N of the keys move.", d: "Tap <b>Add a server</b>, then look at “How many keys had to move?” to compare with mod N.", focus: "#sh-add" }, base({ mode: "ch", n: 4, vn: 1, traffic: "even" })),
    Object.assign({ t: "Uneven slices and virtual nodes", b: "With one point per server, slices come out random sizes, so one server can get double its fair share. The fix: give each server many points on the ring, called virtual nodes. Many small slices average out.", d: "Drag <b>Virtual nodes per server</b> from 1 up to 100 and watch “Keys per server” even out.", focus: "#sh-vn" }, base({ mode: "ch", n: 4, vn: 1, traffic: "even" })),
    Object.assign({ t: "Hot keys: one celebrity", b: "No placement rule can split a single key. If one celebrity account (here <code>user:150</code>) gets as many reads as everyone else together, the server holding it is overloaded however evenly the keys are spread. Fixes: cache that key in front of the database, or copy it to several servers and read from any copy.", d: "Switch Traffic to <b>Celebrity</b> and look at the traffic bars. Then turn on <b>Cache the hot key</b>.", focus: "#sh-traffic" }, base({ mode: "mod", n: 4, vn: 1, traffic: "even" })),
    Object.assign({ t: "Queries that miss the shard key", b: "A lookup by user id goes to exactly one server. But “find users called Asha” does not use the shard key, so the app must ask every server and wait for the slowest one (scatter-gather). Joins across shards are worse. So choose the shard key your most common queries use, and keep a separate search index for the rest.", d: "Tap <b>Search by name</b> and watch every server answer. The slowest one sets the time.", focus: "#sh-scatter" }, base({ mode: "mod", n: 4, vn: 1, traffic: "even" })),
    { t: "Choosing a strategy", b: "Ranges keep neighbours together but create hot spots. Hash-mod-N spreads load but reshuffles almost everything when N changes. Consistent hashing with virtual nodes moves only about 1 ÷ N of the keys and spreads load evenly. Whatever you pick, plan for hot keys and for queries that skip the shard key.", d: "Free play: every control is unlocked.", set: null }
  ];
  function makeRing(servers, vn) { var p = []; servers.forEach(function (s) { for (var v = 0; v < vn; v++) p.push({ h: fnv("DB-" + s + "#" + v), s: s, v: v }); }); return p.sort(function (a, b) { return a.h - b.h; }); }
  function locate(h, mode, servers, ring) {   // first ring point clockwise from the hash, or hash mod N
    if (mode === "mod") { var i = h % servers.length; return { s: servers[i], i: i }; }
    var lo = 0, hi = ring.length; while (lo < hi) { var m = (lo + hi) >> 1; if (ring[m].h < h) lo = m + 1; else hi = m; } return ring[lo % ring.length];
  }
  function movedShare(hashes, mode, from, to, vn) { var a = makeRing(from, vn), b = makeRing(to, vn), n = 0; hashes.forEach(function (h) { if (locate(h, mode, from, a).s !== locate(h, mode, to, b).s) n++; }); return n / hashes.length; }
  function bounds(n) { var b = []; for (var i = 0; i <= n; i++) b.push(Math.round(ID0 + (ID1 - ID0) * i / n)); return b; }
  function rangeIdx(id, b) { for (var i = 0; i < b.length - 2; i++) if (id < b[i + 1]) return i; return b.length - 2; }
  function idOf(s) { var m = /(\d+)/.exec(String(s)); return m ? +m[1] : null; }
  function splitHot(ids, servers, b, name) {   // range sharding adds a server by halving the busiest range
    var cnt = servers.map(function () { return 0; }); ids.forEach(function (id) { cnt[rangeIdx(id, b)]++; });
    var hot = 0; cnt.forEach(function (c, i) { if (c > cnt[hot]) hot = i; });
    var lo = hot === 0 ? Math.min.apply(null, [b[0]].concat(ids)) : b[hot], hi = hot === servers.length - 1 ? Math.max.apply(null, [b[hot + 1]].concat(ids.map(function (x) { return x + 1; }))) : b[hot + 1];
    var s2 = servers.slice(), b2 = b.slice(); s2.splice(hot + 1, 0, name); b2.splice(hot + 1, 0, Math.round((lo + hi) / 2)); return { servers: s2, bounds: b2 };
  }

  S.sims.sh = function () {
    var canvas = K.canvas($("#shCanvas")), e = { mode: "mod", vn: 1, servers: ["A", "B", "C", "D"], bounds: bounds(4), keys: [], ring: [], movedN: null, flash: 0, cmp: null, look: null, query: null, traffic: "even", cache: false };
    for (var i = 0; i < 60; i++) { var nm = "user:" + (101 + i * 7); e.keys.push({ name: nm, id: 101 + i * 7, h: fnv(nm), owner: null, x: null, y: null, moved: false }); }
    var weight = function (k) { return e.traffic === "celeb" && k.name === CELEB ? (e.cache ? 6 : 59) : e.traffic === "new" && k.id >= 430 ? 6 : 1; };
    var ownerOf = function (k) { return e.mode === "range" ? e.servers[rangeIdx(k.id, e.bounds)] : locate(k.h, e.mode, e.servers, e.ring).s; };
    function loads() { var cnt = {}, traf = {}, tot = 0; e.servers.forEach(function (s) { cnt[s] = 0; traf[s] = 0; }); e.keys.forEach(function (k) { cnt[k.owner]++; var w = weight(k); traf[k.owner] += w; tot += w; }); return { cnt: cnt, traf: traf, tot: tot }; }
    function place(prev) {   // recompute every key's owner; if the server set changed, remember what moved
      if (e.bounds.length !== e.servers.length + 1) e.bounds = bounds(e.servers.length);
      e.ring = makeRing(e.servers, e.vn); e.query = null; var moved = 0;
      e.keys.forEach(function (k) { var o = ownerOf(k); k.moved = !!prev && k.owner !== null && o !== k.owner; if (k.moved) moved++; k.owner = o; });
      if (prev) {
        e.movedN = moved; e.flash = 4; var hs = e.keys.map(function (k) { return k.h; });
        e.cmp = e.mode === "range" ? { range: moved / 60, from: prev.length, to: e.servers.length } : { mod: movedShare(hs, "mod", prev, e.servers, e.vn), ch: movedShare(hs, "ch", prev, e.servers, e.vn), from: prev.length, to: e.servers.length };
      } else { e.movedN = null; e.flash = 0; e.keys.forEach(function (k) { k.moved = false; }); }
      if (e.look) find(e.look.name, true); show();
    }
    function scatter() {
      e.look = null; var l = loads(), n = e.servers.length, seed = Math.floor(performance.now()), lat = {};
      e.servers.forEach(function (s) { lat[s] = Math.round(8 + fnv(s + ":" + seed) % 25 + 70 * Math.max(0, l.traf[s] / l.tot - 1 / n)); });   // busier shards answer slower
      var mx = Math.max.apply(null, Object.keys(lat).map(function (s) { return lat[s]; }));
      e.query = { lat: lat, max: mx + 2, t: 0 };
      $("#sh-calc").innerHTML = "1. The name is not the shard key, so nothing says which server holds “Asha”.<br>2. Ask all " + n + " servers at once: " + e.servers.map(function (s) { return '<b style="color:' + color(s) + '">DB-' + s + "</b> " + lat[s] + " ms"; }).join(", ") + "<br>3. Wait for the slowest, then merge the lists: <b>" + (mx + 2) + " ms</b>. A lookup by id asks just one server.";
    }
    function find(name, keep) {
      name = (name || "").trim() || "user:roshan"; e.query = null;
      var h = fnv(name), n = e.servers.length, q = "<code>" + K.esc(name) + "</code>", box = $("#sh-calc");
      if (e.mode === "range") {
        var id = idOf(name); if (id == null) { e.look = null; box.innerHTML = q + " has no number in it, so it has no place in the sorted ranges. Try <code>user:142</code>."; return; }
        var ri = rangeIdx(id, e.bounds), o = e.servers[ri], b = e.bounds; e.look = { name: name, h: h, owner: o, t: keep && e.look ? e.look.t : 0 };
        box.innerHTML = "1. Read the id from " + q + ": <b>" + id + "</b> (no hashing)<br>2. It falls in the range " + (ri === 0 ? "up to" : b[ri] + " to") + " " + (ri === n - 1 ? "the end" : b[ri + 1] - 1) + '<br>3. That range lives on <b style="color:' + color(o) + '">DB-' + o + "</b>"; return;
      }
      var r = locate(h, e.mode, e.servers, e.ring); e.look = { name: name, h: h, owner: r.s, v: r.v, oh: r.h, t: keep && e.look ? e.look.t : 0 };
      var hs = h.toLocaleString("en-US"), who = '<b style="color:' + color(r.s) + '">DB-' + r.s + "</b>";
      if (e.mode === "mod") box.innerHTML = "1. hash(" + q + ") = <b>" + hs + "</b><br>2. " + hs + " mod " + n + " = <b>" + (h % n) + "</b> (the remainder after dividing by " + n + ")<br>3. Server #" + (h % n) + " in the list is " + who;
      else { var deg = function (x) { return Math.round(x / RING * 360); }; box.innerHTML = "1. hash(" + q + ") = <b>" + hs + "</b>, which is <b>" + deg(h) + "°</b> round the ring<br>2. Walk clockwise to the first server point: <b>" + deg(r.h) + "°</b>" + (e.vn > 1 ? " (virtual node " + r.s + "#" + r.v + ")" : "") + "<br>3. So the key lives on " + who; }
    }
    var pc = function (v) { return K.pct(v); };
    function show() {
      var t = e.servers.length, l = loads(), maxCnt = Math.max.apply(null, [1].concat(Object.keys(l.cnt).map(function (s) { return l.cnt[s]; }))), maxT = Math.max.apply(null, [1e-9].concat(Object.keys(l.traf).map(function (s) { return l.traf[s]; })));
      K.stat("sh-n", String(t)); var share = maxT / l.tot; K.stat("sh-load", pc(share), share > 1.6 / t ? "bad" : share > 1.3 / t ? "warn" : "good");
      $("#sh-tbars").innerHTML = e.servers.map(function (s) { return '<div class="row"><span>DB-' + s + '</span><div class="bar"><span style="width:' + (l.traf[s] / maxT * 100).toFixed(1) + "%;background:" + (l.traf[s] / l.tot > 1.6 / t ? "var(--bad)" : color(s)) + '"></span></div><b>' + pc(l.traf[s] / l.tot) + "</b></div>"; }).join("") +
        '<p class="cmp-note">' + (e.traffic === "even" ? "Every key gets the same number of requests." : e.traffic === "new" ? "The newest users (ids 430 and up) send 6 times more requests." : e.cache ? "The cache answers 9 in 10 reads of " + CELEB + ", so its server is calm again." : CELEB + " alone gets as many reads as all the other users together.") + "</p>";
      K.stat("sh-moved", e.movedN == null ? "–" : e.movedN + " of 60", e.movedN == null ? "" : e.movedN / 60 > 0.5 ? "bad" : "good");
      var busy = maxCnt / 60; K.stat("sh-busy", pc(busy), busy > 1.6 / t ? "bad" : busy > 1.3 / t ? "warn" : "good"); K.stat("sh-ideal", pc(1 / t));
      $("#sh-bars").innerHTML = e.servers.map(function (s) { return '<div class="row"><span>DB-' + s + '</span><div class="bar"><span style="width:' + (l.cnt[s] / maxCnt * 100).toFixed(1) + "%;background:" + color(s) + '"></span></div><b>' + l.cnt[s] + "</b></div>"; }).join("");
      var c = e.cmp, bar = function (lab, v, col) { return '<div class="row"><span>' + lab + '</span><div class="bar"><span style="width:' + v * 100 + "%;background:" + col + '"></span></div><b>' + pc(v) + "</b></div>"; };
      $("#sh-compare").innerHTML = c && c.range != null ? '<div class="bars">' + bar("Ranges", c.range, "var(--ok)") + '</div><p class="cmp-note">' + (c.to > c.from ? "The busiest range (most traffic) was split in half and the new server took the upper half. Only those keys moved." : "The last range was merged into its neighbour. Only its keys moved.") + "</p>"
        : c ? '<div class="bars">' + bar("mod N", c.mod, "var(--bad)") + bar("Ring", c.ch, "var(--ok)") + '</div><p class="cmp-note">Going from ' + c.from + " to " + c.to + " servers. The minimum possible is about " + pc(1 / Math.max(c.from, c.to)) + ": only the share the " + (c.to > c.from ? "new" : "removed") + " server owns has to move.</p>"
        : '<p class="cmp-note" style="margin:0">' + (e.mode === "range" ? "Add or remove a server to see how many keys move." : "Add or remove a server. Both strategies are compared on the same 60 keys.") + "</p>";
      $("#sh-cache").disabled = e.traffic !== "celeb"; $("#sh-add").disabled = t >= 10; $("#sh-remove").disabled = t <= 1; $("#sh-vn").disabled = e.mode === "mod";
    }
    function sync() {
      var vi = VN.indexOf(e.vn); $("#sh-vn").value = vi < 0 ? 0 : vi; $("#sh-vn-out").textContent = String(e.vn);
      [].forEach.call($("#sh-traffic").querySelectorAll("button"), function (b) { b.setAttribute("aria-pressed", String(b.dataset.v === e.traffic)); }); $("#sh-cache").checked = e.cache;
      [].forEach.call($("#sh-mode").querySelectorAll("button"), function (b) { b.setAttribute("aria-pressed", String(b.dataset.v === e.mode)); });
    }
    function draw(dt) {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas); e.flash = Math.max(0, e.flash - dt);
      var n = e.servers.length, TAU = Math.PI * 2, now = performance.now() / 1e3, pulse = Math.min(1, e.flash / 1.5), look = e.look, anchor = null, pos = {};
      if (look) look.t += dt;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      if (e.mode !== "ch") {
        ctx.font = "600 13px " + K.FONT; ctx.fillStyle = C.ink; ctx.fillText(e.mode === "range" ? "each server owns one range of user ids" : "server number = hash(key) mod " + n, w / 2, 16);
        var gap = n > 6 ? 5 : 8, bw = (w - 20 - gap * (n - 1)) / n, top = 76, bh = h - top - 12, per = Math.max(1, Math.floor((bw - 8) / 13)), fill = {};
        e.servers.forEach(function (s, i) {
          var x = 10 + i * (bw + gap), col = color(s);
          K.rrect(ctx, x, top, bw, bh, 8); ctx.globalAlpha = 0.08; ctx.fillStyle = col; ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = col; ctx.lineWidth = look && look.owner === s && look.t > 1 ? 3 : 1.5; ctx.stroke();
          ctx.fillStyle = C.muted; ctx.font = "500 10.5px " + K.FONT; var b = e.bounds;
          ctx.fillText(e.mode === "range" ? (bw < 54 ? String(i === 0 ? ID0 : b[i]) : (i === 0 ? ID0 : b[i]) + "–" + (i === n - 1 ? "…" : b[i + 1] - 1)) : "#" + i, x + bw / 2, top - 24);
          pos[s] = { x: x + bw / 2, y: top + bh * 0.55 }; ctx.fillStyle = col; ctx.font = "700 " + (bw < 40 ? 10.5 : 12.5) + "px " + K.FONT; ctx.fillText(bw < 44 ? s : "DB-" + s, x + bw / 2, top - 10);
          fill[s] = { bx: x, j: 0 }; if (look && look.owner === s) anchor = { x: x + bw / 2, y: top + bh - 16 };
        });
        e.keys.forEach(function (k) { var f = fill[k.owner], j = f.j++; k.tx = f.bx + (bw - per * 13) / 2 + j % per * 13 + 6.5; k.ty = top + 12 + Math.floor(j / per) * 13; });   // keys stack inside their server's box
      } else {
        var cx = w / 2, cy = h / 2 + 6, R = Math.min(w, h) * 0.36, ang = function (x) { return x / RING * TAU - Math.PI / 2; }, ring = e.ring;
        ctx.lineWidth = 16; ctx.strokeStyle = C.line; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.stroke(); ctx.globalAlpha = 0.4;
        for (var i = 0; i < ring.length; i++) { var a0 = ang(i ? ring[i - 1].h : ring[ring.length - 1].h - RING), a1 = ang(ring[i].h); if (a1 <= a0) continue; ctx.strokeStyle = color(ring[i].s); ctx.beginPath(); ctx.arc(cx, cy, R, a0, a1); ctx.stroke(); }   // each server owns the slice just before its point
        ctx.globalAlpha = 1; ctx.font = "500 11px " + K.FONT; ctx.fillStyle = C.muted; ctx.fillText("0°", cx, cy - R - 22); ctx.fillText("clockwise ↻", cx + Math.cos(-Math.PI / 2 + 0.32) * (R + 44), cy + Math.sin(-Math.PI / 2 + 0.32) * (R + 44));
        e.keys.forEach(function (k, i) { var a = ang(k.h), r = R - 30 - i % 3 * 8; k.tx = cx + Math.cos(a) * r; k.ty = cy + Math.sin(a) * r; });
        var big = e.vn <= 2;
        ring.forEach(function (p) {
          var a = ang(p.h), x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R, col = color(p.s);
          if (big) { if (look && look.owner === p.s && look.oh === p.h && look.t > 1.2) { ctx.globalAlpha = 0.3 + 0.2 * Math.sin(now * 6); K.dot(ctx, { x: x, y: y }, 21, C.signal); ctx.globalAlpha = 1; } K.dot(ctx, { x: x, y: y }, 13, col); ctx.fillStyle = C.surface; ctx.font = "700 12px " + K.FONT; ctx.fillText(p.s, x, y + 0.5); }
          else K.dot(ctx, { x: x, y: y }, e.vn > 10 ? 2.6 : 4, col);
        });
        if (look) {   // the orange arc walks clockwise from the key to the first server point
          var a = ang(look.h), d = look.oh - look.h; if (d < 0) d += RING; var end = a + d / RING * TAU, f = K.clamp(look.t / 1.2, 0, 1), cur = a + (end - a) * (1 - Math.pow(1 - f, 3));
          ctx.strokeStyle = C.signal; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, R + 20, a, Math.max(a + 0.001, cur)); ctx.stroke(); K.dot(ctx, { x: cx + Math.cos(cur) * (R + 20), y: cy + Math.sin(cur) * (R + 20) }, 4.5, C.signal);
          anchor = { x: cx + Math.cos(a) * (R - 12), y: cy + Math.sin(a) * (R - 12) };
        }
        ctx.fillStyle = C.ink;
        if (e.movedN != null) { ctx.font = "600 30px " + K.FONT; ctx.fillText(e.movedN + " / 60", cx, cy - 8); ctx.font = "500 12px " + K.FONT; ctx.fillStyle = C.muted; ctx.fillText("keys moved", cx, cy + 16); }
        else if (e.query) { ctx.font = "600 26px " + K.FONT; ctx.fillText(e.query.max + " ms", cx, cy - 8); ctx.font = "500 11.5px " + K.FONT; ctx.fillStyle = C.muted; ctx.fillText("slowest server decides", cx, cy + 14); }
        else { ctx.font = "600 14px " + K.FONT; ctx.fillText(n + " servers", cx, cy - 8); ctx.font = "500 11.5px " + K.FONT; ctx.fillStyle = C.muted; ctx.fillText("60 keys", cx, cy + 12); }
        ring.forEach(function (p) { if (!pos[p.s]) { var a = ang(p.h); pos[p.s] = { x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R }; } });
      }
      var ease = Math.min(1, dt * 6);
      e.keys.forEach(function (k) {
        if (k.x == null) { k.x = k.tx; k.y = k.ty; } k.x += (k.tx - k.x) * ease; k.y += (k.ty - k.y) * ease;
        var wgt = weight(k); if (wgt >= 59) { ctx.globalAlpha = 0.25 + 0.15 * Math.sin(now * 5); K.dot(ctx, { x: k.x, y: k.y }, 12, C.bad); ctx.globalAlpha = 1; }
        K.dot(ctx, { x: k.x, y: k.y }, wgt >= 59 ? 7 : wgt >= 6 ? 6 : 4.5, color(k.owner));
        if (k.moved && e.movedN != null) { ctx.strokeStyle = C.signal; ctx.lineWidth = 2; ctx.globalAlpha = 0.55 + 0.45 * pulse; ctx.beginPath(); ctx.arc(k.x, k.y, 7.5 + 1.5 * Math.sin(now * 5) * pulse, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; }   // orange ring = this key had to move
      });
      if (e.query) {
        var q = e.query, ox = w / 2, oy = e.mode === "ch" ? h / 2 + 6 : 44, got = 0; q.t += dt;
        e.servers.forEach(function (s) {
          var p = pos[s]; if (!p) return; var lat = q.lat[s], f = K.clamp(q.t / (lat / 30), 0, 1), done = f >= 1; if (done) got++;
          ctx.strokeStyle = done ? color(s) : C.muted; ctx.lineWidth = done ? 2 : 1; ctx.setLineDash(done ? [] : [4, 4]); ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(p.x, p.y); ctx.stroke(); ctx.setLineDash([]);
          K.dot(ctx, { x: ox + (p.x - ox) * f, y: oy + (p.y - oy) * f }, 4, done ? color(s) : C.signal);
          if (done) { var slow = lat + 2 === q.max; K.rrect(ctx, p.x - 24, p.y - 31, 48, 18, 9); ctx.fillStyle = C.surface; ctx.fill(); ctx.fillStyle = slow ? C.signal : C.ink; ctx.font = "600 11px " + K.FONT; ctx.fillText(lat + " ms", p.x, p.y - 22); }
        });
        if (e.mode !== "ch") { ctx.font = "600 12px " + K.FONT; ctx.fillStyle = got === n ? C.signal : C.muted; ctx.fillText(got === n ? "All " + n + " answered: slowest " + (q.max - 2) + " ms + merge = " + q.max + " ms" : "Asking all " + n + " servers…", w / 2, 34); }
      }
      if (e.mode !== "ch" && e.movedN != null && !e.query) { ctx.font = "600 12px " + K.FONT; ctx.fillStyle = C.signal; ctx.fillText(e.movedN + " of 60 keys had to move", w / 2, 34); }
      if (look && anchor) {
        var pt = anchor; if (e.mode !== "ch") { var f2 = 1 - Math.pow(1 - K.clamp(look.t, 0, 1), 3); pt = { x: w / 2 + (anchor.x - w / 2) * f2, y: 60 + (anchor.y - 60) * f2 }; }
        ctx.save(); ctx.translate(pt.x, pt.y); ctx.rotate(Math.PI / 4); ctx.fillStyle = C.signal; ctx.fillRect(-6, -6, 12, 12); ctx.strokeStyle = C.surface; ctx.lineWidth = 2; ctx.strokeRect(-6, -6, 12, 12); ctx.restore();
        ctx.font = "600 11.5px " + K.FONT; var tw = ctx.measureText(look.name).width + 14, bx = K.clamp(pt.x - tw / 2, 4, w - tw - 4), by = K.clamp(pt.y - 34, 4, h - 24);
        K.rrect(ctx, bx, by, tw, 20, 10); ctx.fillStyle = C.surface; ctx.fill(); ctx.strokeStyle = C.signal; ctx.lineWidth = 1.5; ctx.stroke(); ctx.fillStyle = C.ink; ctx.fillText(look.name, bx + tw / 2, by + 10.5);
      }
    }
    K.seg("sh-mode", function (v) { e.mode = v; e.cmp = null; if (v === "range") e.bounds = bounds(e.servers.length); e.look = null; $("#sh-calc").textContent = v === "range" ? "Type a key with a number, like user:142, and tap Find." : "Type any key and tap Find to see the calculation."; place(null); });
    K.seg("sh-traffic", function (v) { e.traffic = v; show(); });
    $("#sh-cache").addEventListener("change", function (x) { e.cache = x.target.checked; show(); });
    $("#sh-scatter").addEventListener("click", scatter);
    K.range("sh-vn", function (i) { return String(VN[i]); }, function (i) { e.vn = VN[i]; if (e.keys[0].owner !== null) place(null); });
    $("#sh-add").addEventListener("click", function () {
      var nm = NAMES.find(function (n) { return e.servers.indexOf(n) < 0; }); if (!nm) return; var prev = e.servers.slice();
      if (e.mode === "range") { var ids = []; e.keys.forEach(function (k) { for (var j = 0; j < weight(k); j++) ids.push(k.id); }); var r = splitHot(ids, e.servers, e.bounds, nm); e.servers = r.servers; e.bounds = r.bounds; } else e.servers.push(nm);
      place(prev);
    });
    $("#sh-remove").addEventListener("click", function () { var n = e.servers.length; if (n <= 1) return; var prev = e.servers.slice(); e.servers.pop(); if (e.mode === "range") e.bounds.splice(n - 1, 1); place(prev); });
    $("#sh-find").addEventListener("click", function () { find($("#sh-key").value); });
    $("#sh-key").addEventListener("keydown", function (x) { if (x.key === "Enter") { x.preventDefault(); find($("#sh-key").value); } });
    var lesson = K.lesson("sh", STEPS, function (s) {
      if (s.set) { e.mode = s.set.mode; e.servers = NAMES.slice(0, s.set.n); e.bounds = bounds(s.set.n); e.vn = s.set.vn; e.traffic = s.set.traffic || "even"; e.cache = false; e.cmp = null; sync(); }
      if (s.key) $("#sh-key").value = s.key;
      e.look = null; e.query = null; $("#sh-calc").textContent = "Type any key and tap Find to see the calculation."; place(null); if (s.look) find($("#sh-key").value);
    });
    place(null); sync(); lesson.go(0);
    return function (dt) { draw(dt); };
  };
})(window.Syslab);
