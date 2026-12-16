/* Kafka: partitioned logs, keys, consumer groups, lag, rebalancing, replay. */
(function (S) {
  var K = S.core, C = K.C, $ = K.qs;
  var USERS = ["user-12", "user-24", "user-40", "user-45", "user-51", "user-53"], HUES = [212, 36, 152, 348, 276, 188], RATES = [1, 2, 3, 4, 6, 8, 10, 15, 20, 30, 40];
  var userColor = function (i) { return "hsl(" + HUES[i] + " 62% 50%)"; };
  var hash = function (s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };   // stand-in for Kafka's murmur2: same key, same partition
  var BASE = { P: 3, C: 3, rate: 4, speed: 4, keyed: true, B: false };
  var STEPS = [
    { t: "A topic is a log", b: "Kafka stores events in a <b>topic</b>, here called <code>orders</code>. A topic is split into <b>partitions</b>, and each partition is an append-only log: new messages go on the end and are never changed. Each message gets a position number called its <b>offset</b>.", d: "Watch the producer add coloured messages to the end of each partition.", set: BASE },
    { t: "Keys decide the partition", b: "Each message here carries a key, a user ID shown by its colour. Kafka hashes the key to choose the partition, so every event for one user lands in the same partition, in order. Without keys, messages are spread round-robin and one user’s events scatter across partitions with no ordering between them.", d: "Turn <b>Use message keys</b> off, then on again. Watch where each colour goes.", focus: "#k-keyed-row", set: BASE },
    { t: "Consumer groups share the work", b: "Consumers in one group split the partitions: each partition is read by exactly one consumer in the group. That means the number of partitions caps how many consumers can work in parallel. With 3 partitions, a 4th consumer has nothing to do.", d: "Drag <b>Consumers in group A</b> to 4 and find the idle one.", focus: "#k-c", set: BASE },
    { t: "Consumer lag", b: "The ▼ marker shows how far group A has read in each partition (its committed offset). Faded messages are already read but still stored. If producers write faster than consumers read, the gap grows. That gap, called consumer lag, is the number one Kafka health metric.", d: "Raise the <b>Producer rate</b> to 20 msg/s and watch lag climb. Then add partitions and consumers to catch up.", focus: "#k-rate", set: BASE },
    { t: "Crashes and rebalancing", b: "Consumers send heartbeats. When one stops, the group pauses for a moment and hands its partitions to the survivors. Nothing is lost: the new owner continues from the last committed offset.", d: "Tap <b>Crash a consumer</b> and read “What just happened”.", focus: "#k-crash", set: BASE },
    { t: "Reading doesn’t delete", b: "Unlike a classic queue, Kafka keeps messages for a retention period (often days) after they are read. A second group, here analytics, reads the same log on its own with its own offsets, and can rewind to replay old messages.", d: "Turn on <b>Analytics group B</b>, then tap <b>Replay group B from start</b>.", focus: "#k-b-row", set: BASE },
    { t: "Kafka or a queue?", b: "Choose Kafka for event streams that many systems read, replays, and high throughput with per-key ordering. Choose a queue like RabbitMQ or SQS for jobs that should be done once and then removed. Interview tip: mention partitions for scale, keys for ordering, consumer groups for parallelism and lag for health.", d: "Free play: every control is unlocked.", set: null }
  ];

  S.sims.k = function () {
    var canvas = K.canvas($("#kCanvas")), ev = K.events("k-events", "Nothing yet. Try crashing a consumer."), e = { P: 3, C: 3, rate: 6, speed: 4, keyed: true, groupB: false, ready: false, silent: false };
    function log(m) { if (e.ready) ev.add(e.t, m); }
    function reset() {
      Object.assign(e, { t: 0, acc: 0, accum: 0, parts: [], cons: [], nextC: 1, rr: 0, reb: 0, bAcc: 0, winT: 0, w: { in: 0, a: 0, b: 0 }, last: null, anims: [] });
      ev.items = []; ev.render();
      for (var i = 0; i < e.P; i++) e.parts.push({ log: [], end: 0, commit: 0, bOff: 0, owner: null });
      for (i = 0; i < e.C; i++) e.cons.push({ name: "C" + e.nextC++, alive: true, acc: 0 });
      assign(); show(); e.ready = true;
    }
    function alive() { return e.cons.filter(function (c) { return c.alive; }); }
    function assign() { var a = alive(); e.parts.forEach(function (p, i) { p.owner = a.length ? a[i % a.length] : null; }); }   // round-robin partition assignment
    function describe() { return alive().map(function (c) { var ps = e.parts.map(function (p, i) { return p.owner === c ? "P" + i : null; }).filter(Boolean); return c.name + " → " + (ps.length ? ps.join(", ") : "idle"); }).join("; "); }
    function rebalance(msg) { e.reb = e.t + 1.5; e.parts.forEach(function (p) { p.owner = null; }); log(msg); }   // the whole group pauses while partitions are re-handed out
    function syncC() { e.C = e.cons.length; var s = $("#k-c"); s.value = Math.max(1, e.C); $("#k-c-out").textContent = String(e.C); }
    function tick(dt) {
      e.t += dt;
      if (e.reb && e.t >= e.reb) { e.reb = 0; assign(); log("Rebalance finished: " + describe()); }
      e.cons.slice().forEach(function (c) { if (!c.alive && e.t - c.deadAt >= 1) { e.cons.splice(e.cons.indexOf(c), 1); syncC(); rebalance(c.name + " stopped sending heartbeats, so the group pauses and rebalances"); } });
      e.acc += e.rate * dt; var n = Math.floor(e.acc); e.acc -= n;
      for (var i = 0; i < n; i++) {
        var u = Math.floor(Math.random() * USERS.length), pi = e.keyed ? hash(USERS[u]) % e.P : e.rr++ % e.P, p = e.parts[pi];
        p.log.push({ o: p.end, k: u }); p.end++; if (p.log.length > 300) p.log.shift(); e.w.in++; e.anims.push({ type: "in", p: pi, k: u, t: 0, dur: 0.5 });
      }
      e.parts.forEach(function (p) { var first = p.end - p.log.length; if (p.commit < first) p.commit = first; if (p.bOff < first) p.bOff = first; });   // retention trimmed old messages
      if (!e.reb) e.cons.forEach(function (c) {
        if (!c.alive) return;
        var mine = e.parts.filter(function (p) { return p.owner === c; });
        if (!mine.length) { c.acc = 0; return; }
        c.acc += e.speed * dt;
        while (c.acc >= 1) {
          var best = null; mine.forEach(function (p) { if (p.commit < p.end && (!best || p.end - p.commit > best.end - best.commit)) best = p; });   // read from the most-lagged partition first
          if (!best) { c.acc = Math.min(c.acc, 1); break; }
          var m = best.log[best.commit - (best.end - best.log.length)]; best.commit++; c.acc--; e.w.a++;
          if (Math.random() < 0.6) e.anims.push({ type: "out", p: e.parts.indexOf(best), c: c, k: m ? m.k : 0, t: 0, dur: 0.45 });
        }
      });
      if (e.groupB) for (e.bAcc += 5 * dt; e.bAcc >= 1;) {
        var bp = null; e.parts.forEach(function (p) { if (p.bOff < p.end && (!bp || p.end - p.bOff > bp.end - bp.bOff)) bp = p; });
        if (!bp) { e.bAcc = Math.min(e.bAcc, 1); break; } bp.bOff++; e.bAcc--; e.w.b++;
      }
      e.winT += dt;
      if (e.winT >= 1) {
        e.winT -= 1; var a = alive();
        e.last = { in: e.w.in, a: e.w.a, lag: e.parts.reduce(function (s, p) { return s + p.end - p.commit; }, 0), blag: e.parts.reduce(function (s, p) { return s + p.end - p.bOff; }, 0), idle: e.reb ? 0 : a.filter(function (c) { return !e.parts.some(function (p) { return p.owner === c; }); }).length };
        e.w = { in: 0, a: 0, b: 0 }; show();
      }
    }
    function show() {
      var s = e.last; if (!s) { ["k-in", "k-a", "k-lag", "k-idle", "k-blag"].forEach(function (id) { K.stat(id, "–"); }); return; }
      K.stat("k-in", String(s.in)); K.stat("k-a", String(s.a)); K.stat("k-lag", K.num(s.lag), s.lag > 60 ? "bad" : s.lag > 15 ? "warn" : "good");
      K.stat("k-idle", String(s.idle), s.idle ? "warn" : ""); K.stat("k-blag", e.groupB ? K.num(s.blag) : "off", e.groupB && s.blag > 60 ? "warn" : "");
    }
    function keys() { $("#k-keys").innerHTML = USERS.map(function (u, i) { return '<span><i style="background:' + userColor(i) + '"></i>' + u + "</span>"; }).join("") + "<span>▼ group A has read up to here</span>" + (e.groupB ? "<span>▲ group B</span>" : ""); }
    function tri(ctx, x, y, dir, col) { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x - 4, y); ctx.lineTo(x + 4, y); ctx.lineTo(x, y + dir * 6); ctx.closePath(); ctx.fill(); }
    function draw(dt) {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var top = 34, pw = K.clamp(w * 0.16, 58, 84), cw = K.clamp(w * 0.19, 62, 104), cx = w - cw / 2 - 8, bot = e.groupB ? 52 : 14, np = e.parts.length, gap = np > 5 ? 6 : 9, ph = Math.min(38, (h - top - bot - gap * (np - 1)) / np);
      var y0 = top + (h - top - bot - (np * ph + (np - 1) * gap)) / 2, prod = { x: pw / 2 + 8, y: y0 + (np * ph + (np - 1) * gap) / 2, w: pw, h: 46 };
      var lx = prod.x + pw / 2 + 16, lr = cx - cw / 2 - 22, cell = Math.min(14, ph - 14), step = cell + 3, mx = lx + 26, slots = Math.max(1, Math.floor((lr - mx - 34) / step));
      ctx.textBaseline = "middle"; ctx.textAlign = "left"; ctx.font = "600 12px " + K.FONT; ctx.fillStyle = C.ink; ctx.fillText("Topic “orders”, " + np + " partition" + (np > 1 ? "s" : ""), lx, 16);
      if (e.reb) { ctx.textAlign = "right"; ctx.fillStyle = C.signal; ctx.fillText("Rebalancing: group paused", w - 8, 16); }
      var nc = e.cons.length, cg = 6, ch = Math.min(36, (h - top - bot - cg * Math.max(0, nc - 1)) / Math.max(nc, 1)), ct = top + (h - top - bot - (nc * ch + (nc - 1) * cg)) / 2, cpos = new Map();
      e.cons.forEach(function (c, i) { cpos.set(c, { x: cx - cw / 2, y: ct + i * (ch + cg) + ch / 2 }); });
      var rows = e.parts.map(function (p, i) { var y = y0 + i * (ph + gap); return { p: p, y: y, mid: y + ph / 2, s: Math.max(p.end - slots, p.end - p.log.length, 0) }; });
      ctx.lineWidth = 1.5; ctx.strokeStyle = C.wire; ctx.globalAlpha = 0.35;
      rows.forEach(function (r) { K.poly(ctx, [{ x: prod.x + pw / 2, y: prod.y }, { x: lx, y: r.mid }]); if (r.p.owner && cpos.has(r.p.owner)) K.poly(ctx, [{ x: lr, y: r.mid }, cpos.get(r.p.owner)]); }); ctx.globalAlpha = 1;
      rows.forEach(function (r, i) {
        var p = r.p, first = p.end - p.log.length;
        K.rrect(ctx, lx, r.y, lr - lx, ph, 7); ctx.fillStyle = C.surface; ctx.fill(); ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.stroke();
        ctx.fillStyle = C.muted; ctx.font = "700 11px " + K.FONT; ctx.textAlign = "left"; ctx.fillText("P" + i, lx + 6, r.mid);
        for (var o = r.s; o < p.end; o++) { var m = p.log[o - first]; if (!m) continue; K.rrect(ctx, mx + (o - r.s) * step, r.mid - cell / 2, cell, cell, 3); ctx.globalAlpha = o < p.commit ? 0.28 : 1; ctx.fillStyle = userColor(m.k); ctx.fill(); ctx.globalAlpha = 1; }   // faded = already read, still retained
        tri(ctx, mx + (Math.max(p.commit, r.s) - r.s) * step - 1.5, r.y + 1, 1, C.ink);
        if (e.groupB) tri(ctx, mx + (Math.max(p.bOff, r.s) - r.s) * step - 1.5, r.y + ph - 1, -1, C["c-tls"]);
        var lag = p.end - p.commit; ctx.textAlign = "right"; ctx.font = "600 10.5px " + K.FONT; ctx.fillStyle = lag > 20 ? C.bad : lag > 6 ? C.signal : C.muted; ctx.fillText(ph >= 26 ? "lag " + lag : String(lag), lr - 6, r.mid);
        if (ph >= 30) { ctx.font = "500 9px " + K.FONT; ctx.fillStyle = C.muted; ctx.textAlign = "left"; ctx.fillText("offset " + Math.max(0, p.end - 1), mx, r.y + ph - 5); }
      });
      e.anims = e.anims.filter(function (a) {
        a.t += dt; if (a.t >= a.dur) return false; var r = rows[a.p]; if (!r) return false; var k = K.clamp(a.t / a.dur, 0, 1), from, to;
        if (a.type === "in") { from = { x: prod.x + pw / 2, y: prod.y }; to = { x: mx + Math.min(slots - 1, r.p.end - 1 - r.s) * step + cell / 2, y: r.mid }; }
        else { if (!cpos.has(a.c)) return false; from = { x: mx + (Math.max(r.p.commit - 1, r.s) - r.s) * step + cell / 2, y: r.mid }; to = cpos.get(a.c); }
        K.glow(ctx, { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k }, 4, userColor(a.k), 1); return true;
      });
      K.node(ctx, prod, { label: "Producer", sub: e.rate + " msg/s", type: "users" });
      e.cons.forEach(function (c) {
        var pos = cpos.get(c), y = pos.y - ch / 2, mine = e.parts.map(function (p, i) { return p.owner === c ? "P" + i : null; }).filter(Boolean), idle = c.alive && !e.reb && !mine.length;
        K.rrect(ctx, pos.x, y, cw, ch, 6); ctx.fillStyle = C.surface; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = c.alive ? idle ? C.muted : C.wire : C.bad; if (idle || e.reb) ctx.setLineDash([4, 3]); ctx.stroke(); ctx.setLineDash([]);
        var f = ch < 24 ? 10 : 11.5; ctx.font = "700 " + f + "px " + K.FONT; ctx.textAlign = "left"; ctx.fillStyle = c.alive ? C.ink : C.bad; ctx.fillText(c.name, pos.x + 7, pos.y);
        ctx.textAlign = "right"; ctx.font = "500 " + (f - 1) + "px " + K.FONT; ctx.fillStyle = c.alive ? idle ? C.signal : C.muted : C.bad; ctx.fillText(c.alive ? e.reb ? "paused" : idle ? "idle" : mine.join(",") : "crashed", pos.x + cw - 6, pos.y);
      });
      if (nc) { ctx.font = "500 10.5px " + K.FONT; ctx.fillStyle = C.muted; ctx.textAlign = "center"; ctx.fillText("Group A", cx, ct - 11); }
      if (e.groupB) {
        var by = h - bot + 12; K.rrect(ctx, lx, by, lr - lx, 30, 7); ctx.fillStyle = C.surface; ctx.fill(); ctx.strokeStyle = C["c-tls"]; ctx.setLineDash([4, 3]); ctx.lineWidth = 1.5; ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = C.ink; ctx.font = "600 11.5px " + K.FONT; ctx.textAlign = "center"; ctx.fillText("Group B: analytics reads every partition, 5 msg/s", (lx + lr) / 2, by + 15);
      }
    }
    K.range("k-p", String, function (v) { e.P = v; if (e.ready && !e.silent) { reset(); log("Topic recreated with " + v + " partition" + (v > 1 ? "s" : "") + ": " + describe()); } });
    K.range("k-c", String, function (v) {
      if (!e.ready || e.silent) { e.C = v; return; }
      var cur = e.cons.length; if (v === cur) return; var names = [];
      if (v > cur) { while (e.cons.length < v) { var c = { name: "C" + e.nextC++, alive: true, acc: 0 }; e.cons.push(c); names.push(c.name); } e.C = v; rebalance(names.join(", ") + " joined group A, so the group rebalances"); }
      else { while (e.cons.length > v) names.push(e.cons.pop().name); e.C = v; rebalance(names.join(", ") + " left group A, so the group rebalances"); }
    });
    K.range("k-rate", function (i) { return RATES[i] + " msg/s"; }, function (i) { e.rate = RATES[i]; });
    K.range("k-speed", function (v) { return v + " msg/s"; }, function (v) { e.speed = v; });
    $("#k-keyed").addEventListener("change", function (x) { e.keyed = x.target.checked; if (!e.silent) log(e.keyed ? "Keys on: each user’s events always go to the same partition" : "Keys off: messages are spread round-robin, so one user’s events scatter"); });
    $("#k-b").addEventListener("change", function (x) {
      e.groupB = x.target.checked; $("#k-replay").disabled = !e.groupB; keys();
      if (e.ready && !e.silent) { if (e.groupB) { e.parts.forEach(function (p) { p.bOff = p.end - p.log.length; }); log("Group B started reading from the oldest message still kept"); } else log("Group B stopped"); }
    });
    $("#k-replay").addEventListener("click", function () { e.parts.forEach(function (p) { p.bOff = p.end - p.log.length; }); log("Group B rewound its offsets to the start and is replaying old messages"); });
    $("#k-crash").addEventListener("click", function () {
      var a = alive(); if (!a.length) return; var c = a[Math.floor(Math.random() * a.length)]; c.alive = false; c.deadAt = e.t;
      log(c.name + " crashed. Its partitions stop moving until the group notices");
    });
    $("#k-reset").addEventListener("click", reset);
    var idx = function (rate) { return RATES.indexOf(rate); };
    var lesson = K.lesson("k", STEPS, function (s) {
      if (!s.set) return; var t = s.set; e.silent = true;
      K.setRange("k-p", t.P); K.setRange("k-c", t.C); K.setRange("k-rate", idx(t.rate)); K.setRange("k-speed", t.speed);
      $("#k-keyed").checked = t.keyed; e.keyed = t.keyed; $("#k-b").checked = t.B; e.groupB = t.B; $("#k-replay").disabled = !t.B;
      e.silent = false; reset(); keys();
    });
    reset(); keys(); lesson.go(0);
    return function (dt) { K.step(e, tick, dt); draw(dt); };
  };
})(window.Syslab);
