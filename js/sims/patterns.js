/* Data patterns: event sourcing, the outbox, gossip failure detection, CRDT merges, HTTP caching. */
(function (S) {
  var K = S.core, C = K.C, $ = K.qs, num = K.num;
  function label(ctx, txt, x, y, o) { o = o || {}; ctx.fillStyle = o.col || C.muted; ctx.font = (o.w || 500) + " " + (o.size || 10) + "px " + K.FONT; ctx.textAlign = o.align || "left"; ctx.textBaseline = o.base || "middle"; ctx.fillText(txt, x, y); }
  var big = function (v) { return v >= 1e6 ? (v / 1e6).toFixed(v % 1e6 ? 1 : 0) + "M" : num(v); };
  var dur = function (v) { return v < 1 ? Math.round(v * 1e3) + " ms" : v < 120 ? v.toFixed(v < 10 ? 1 : 0) + " s" : (v / 60).toFixed(1) + " min"; };

  // ---- Event sourcing: log of changes + read models, vs overwriting rows ----
  function esModel(o) {
    if (o.mode === "crud") return { history: false, canRebuild: false, rebuildS: null, lagS: 0, lagGrowing: false };
    var replay = o.snapshotEvery > 0 ? Math.min(o.snapshotEvery, o.events) : o.events;   // a snapshot means only the tail has to be replayed
    var behind = o.eventsPerS > o.projectorPerS;
    return { history: true, canRebuild: true, rebuildS: replay / o.projectorPerS, lagGrowing: behind, lagS: behind ? (o.eventsPerS - o.projectorPerS) * 60 / o.projectorPerS : 0.05 };
  }

  S.sims.evsrc = function () {
    var canvas = K.canvas($("#srCanvas")), ev = K.events("sr-events", "Every change is appended to the log."), e = { mode: "es", rate: 500, proj: 2000, snap: 0, events: 1e6, clock: 0, bug: false, rebuild: -1, head: 0, tail: 0 };
    var P = function () { return esModel({ mode: e.mode, events: e.events, snapshotEvery: e.snap, eventsPerS: e.rate, projectorPerS: e.proj }); };
    function show() {
      var m = P();
      K.stat("sr-hist", m.history ? "every change" : "latest value only", m.history ? "good" : "bad");
      K.stat("sr-lag", e.mode === "crud" ? "none (one table)" : m.lagGrowing ? dur(m.lagS) + " and growing" : dur(m.lagS), m.lagGrowing ? "bad" : "good");
      K.stat("sr-reb", m.canRebuild ? dur(m.rebuildS) : "impossible", m.canRebuild ? m.rebuildS > 60 ? "warn" : "good" : "bad");
      K.stat("sr-ev", e.mode === "crud" ? "none" : big(e.events), ""); $("#sr-proj").disabled = $("#sr-snap").disabled = e.mode === "crud";
    }
    function draw(dt) {
      e.clock += dt; var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var m = P(), pad = 14, small = w < 560; e.head += dt * Math.min(8, e.rate / 100);
      var speed = e.mode === "es" ? Math.min(e.rate, e.proj) : e.rate; e.tail = Math.min(e.head, e.tail + dt * Math.min(8, speed / 100)); if (!m.lagGrowing) e.tail = Math.max(e.tail, e.head - 1);
      if (e.rebuild >= 0) { e.rebuild += dt / 3; if (e.rebuild >= 1) { e.rebuild = -1; e.bug = false; ev.add(e.clock, "Replayed the log: the balance view is correct again (" + dur(m.rebuildS) + " at real scale)."); } }
      var logY = small ? 60 : h * 0.42, lx = pad + (small ? 0 : 70), lw = w - 2 * pad - (small ? 0 : 200), cell = 14, count = Math.floor(lw / cell);
      label(ctx, e.mode === "es" ? "event log (append only)" : "orders table (rows overwritten)", lx, logY - 6, { w: 600, size: 11, col: C.ink, base: "bottom" });
      if (!small) { label(ctx, "commands", pad, logY - 6, { base: "bottom" }); K.rrect(ctx, pad, logY, 56, cell * 1.4, 4); ctx.fillStyle = C.signal; ctx.globalAlpha = 0.7; ctx.fill(); ctx.globalAlpha = 1; }
      var head = Math.floor(e.head) % count;
      for (var i = 0; i < count; i++) {   // CRUD overwrites cells in place; the event log keeps every one, newest on the right edge of the write head
        var age = (head - i + count) % count, fresh = age < 2;
        K.rrect(ctx, lx + i * cell, logY, cell - 2, cell * 1.4, 2); ctx.fillStyle = e.mode === "crud" ? (i % 7 === head % 7 ? C.signal : C.surface) : fresh ? C.signal : C["c-tcp"]; ctx.globalAlpha = e.mode === "crud" ? 1 : Math.max(0.25, 1 - age / count); ctx.fill(); ctx.globalAlpha = 1;
      }
      var views = [["balance view", e.bug], ["search index", false]], vy = logY + cell * 1.4 + 30, status = e.mode === "crud" ? "same table" : m.lagGrowing ? "behind " + dur(m.lagS) : "up to date";
      views.forEach(function (v, i) {
        var bx = small ? pad + i * (w / 2) : w - pad - 180, by = small ? vy : logY - 40 + i * 60, bw = small ? w / 2 - 2 * pad : 170;
        K.rrect(ctx, bx, by, bw, 40, 6); ctx.fillStyle = C.surface; ctx.fill(); ctx.strokeStyle = v[1] ? C.bad : C.ok; ctx.lineWidth = 2; ctx.stroke(); ctx.lineWidth = 1;
        label(ctx, v[0] + (v[1] ? " (wrong numbers)" : ""), bx + 24, by + 6, { w: 600, col: C.ink, base: "top" }); K.dot(ctx, { x: bx + 14, y: by + 16 }, 5, v[1] ? C.bad : C.ok);
        label(ctx, e.rebuild >= 0 && i === 0 ? "rebuilding " + Math.round(e.rebuild * 100) + "%" : status, bx + 8, by + 22, { size: 9, col: m.lagGrowing ? C.bad : C.muted, base: "top" });
        if (e.rebuild >= 0 && i === 0) { ctx.fillStyle = C.ok; ctx.fillRect(bx, by + 38, bw * e.rebuild, 3); }
      });
      label(ctx, e.mode === "es" ? small ? "purple = new events · views rebuild from the log" : "purple = new events · read models are built from the log and can be thrown away and rebuilt" : small ? "rows overwritten: no history" : "each update overwrites the old value: no history, no replay", pad, h - 4, { base: "bottom" });
    }
    $("#sr-bug").addEventListener("click", function () { e.bug = true; ev.add(e.clock, "A deploy writes wrong balances into the view for 10 minutes."); });
    $("#sr-fix").addEventListener("click", function () {
      if (!e.bug) { ev.add(e.clock, "Nothing to fix yet: ship the bug first."); return; }
      if (e.mode === "crud") { ev.add(e.clock, "Code fixed, but the wrong balances overwrote the old ones. Without history you must patch data by hand."); return; }
      e.rebuild = 0; ev.add(e.clock, "Code fixed. Dropping the view and replaying " + big(e.snap || e.events) + " events.");
    });
    K.seg("sr-mode", function (v) { e.mode = v; e.rebuild = -1; ev.add(e.clock, v === "es" ? "Changes are stored as events; views are built from them." : "Changes overwrite rows in place."); show(); });
    K.range("sr-rate", function (v) { return num(v) + "/s"; }, function (v) { e.rate = v; show(); });
    K.range("sr-proj", function (v) { return num(v) + "/s"; }, function (v) { e.proj = v; show(); });
    K.range("sr-snap", function (v) { return v ? num(v) + " events" : "off"; }, function (v) { e.snap = v; show(); });
    show();
    return function (dt) { draw(dt); };
  };

  // ---- Outbox: the dual-write problem and how a transactional outbox fixes it ----
  function outboxModel(o) {
    var crashes = Math.round(o.orders * o.crashRate);
    if (o.mode === "dual") return { lost: Math.round(crashes / 2), ghost: crashes - Math.round(crashes / 2), duplicates: 0, delayMs: 5 };   // half crash before publish (lost event), half after (ghost event)
    return { lost: 0, ghost: 0, duplicates: crashes, delayMs: o.mode === "cdc" ? 100 : 500 + 500 };   // outbox is at-least-once: duplicates instead of loss, so consumers must dedupe
  }

  S.sims.outbox = function () {
    var canvas = K.canvas($("#obCanvas")), ev = K.events("ob-events", "Orders are saved, then published."), e = { mode: "dual", orders: 1e4, cr: 1, clock: 0, flow: [], acc: 0, crash: 0, crashKind: "" };
    function show() {
      var m = outboxModel({ mode: e.mode, orders: e.orders, crashRate: e.cr / 100 });
      K.stat("ob-lost", num(m.lost) + " a day", m.lost ? "bad" : "good"); K.stat("ob-ghost", num(m.ghost) + " a day", m.ghost ? "bad" : "good");
      K.stat("ob-dup", m.duplicates ? num(m.duplicates) + " a day (dedupe)" : "none", m.duplicates ? "warn" : "good"); K.stat("ob-delay", m.delayMs < 1e3 ? Math.round(m.delayMs) + " ms" : (m.delayMs / 1e3).toFixed(1) + " s", "");
    }
    function draw(dt) {
      e.clock += dt; var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var small = w < 560, pad = 14, pos = { svc: { x: pad + 60, y: h / 2 }, db: { x: w * 0.5, y: h * 0.28 }, kafka: { x: w - pad - 60, y: h * 0.72 } }; if (e.mode !== "dual") pos.relay = { x: w * 0.5, y: h * 0.72 };
      var node = function (p, name, sub, col, type) { K.node(ctx, { x: p.x, y: p.y, w: small ? 92 : 150, h: small ? 66 : 52 }, { type: type, label: name, sub: sub, state: col === C.bad ? "bad" : col === C.signal ? "warn" : "ok", tint: col }); };
      var link = function (a, b) { ctx.strokeStyle = C.line; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); };
      if (e.mode === "dual") { link(pos.svc, pos.db); link(pos.svc, pos.kafka); } else { link(pos.svc, pos.db); link(pos.db, pos.relay); link(pos.relay, pos.kafka); }
      node(pos.svc, "Order service", e.crash > 0 ? "CRASHED" : "running", e.crash > 0 ? C.bad : C["c-tcp"], "server"); node(pos.db, "Database", e.mode === "dual" ? "orders" : "orders + outbox (1 tx)", C.ok, "db"); node(pos.kafka, "Kafka", "OrderPlaced", C["c-tls"], "queue");
      if (pos.relay) node(pos.relay, e.mode === "cdc" ? "CDC (reads WAL)" : "Relay (polls outbox)", "publish, then mark sent", C.signal, "pool");
      if (e.crash > 0) e.crash -= dt;
      e.acc += dt * 3; while (e.acc >= 1) { e.acc--; e.flow.push({ t: 0 }); }
      e.flow.forEach(function (f) { f.t += dt * 0.7; }); e.flow = e.flow.filter(function (f) { return f.t < 1; });
      e.flow.forEach(function (f) {
        var a, b, s = f.t * 2;
        if (e.mode === "dual") { a = pos.svc; b = s < 1 ? pos.db : pos.kafka; s = s < 1 ? s : s - 1; }   // two independent legs
        else if (s < 1) { a = pos.svc; b = pos.db; } else { s -= 1; a = s < 0.5 ? pos.db : pos.relay; b = s < 0.5 ? pos.relay : pos.kafka; s = s < 0.5 ? s * 2 : (s - 0.5) * 2; }
        K.dot(ctx, { x: a.x + (b.x - a.x) * s, y: a.y + (b.y - a.y) * s }, 3.5, C.ok);
      });
      if (e.crash > 0 && e.crashKind) label(ctx, e.crashKind, w / 2, 8, { w: 700, size: 12, col: C.bad, align: "center", base: "top" });
      label(ctx, small ? e.mode === "dual" ? "two writes: a crash can split them" : "one transaction; published at least once" : e.mode === "dual" ? "two separate writes: a crash between them splits order and event" : "order + event row commit together; the relay publishes at least once", pad, h - 4, { base: "bottom" });
    }
    $("#ob-crash").addEventListener("click", function () {
      e.crash = 2.5;
      if (e.mode === "dual") { var lost = Math.random() < 0.5; e.crashKind = lost ? "Order saved, event never sent" : "Event sent, order rolled back"; ev.add(e.clock, lost ? "Crash after the DB commit: payment never hears about this order." : "Published first, then the DB write failed: email service confirms an order that does not exist."); }
      else { e.crashKind = "Order + event rolled back together, or both kept"; ev.add(e.clock, "Crash. The transaction either kept the order and its outbox row, or neither. The relay publishes what is in the outbox; if it dies after publishing, it sends that event again."); }
    });
    K.seg("ob-mode", function (v) { e.mode = v; e.flow = []; ev.add(e.clock, { dual: "Save the order, then publish to Kafka: two separate writes.", outbox: "Order and event row commit in one transaction; a poller publishes new rows.", cdc: "Order and event row commit together; CDC streams the outbox from the write-ahead log." }[v]); show(); });
    K.range("ob-orders", function (v) { return num(v) + "/day"; }, function (v) { e.orders = v; show(); });
    K.range("ob-crash-r", function (v) { return v.toFixed(1) + "%"; }, function (v) { e.cr = v; show(); });
    show();
    return function (dt) { draw(dt); };
  };

  // ---- Gossip: how many messages, and how fast does a cluster notice a dead node? ----
  function gossipModel(o) {
    var msgs = o.mode === "central" ? o.nodes : o.mode === "all" ? o.nodes * (o.nodes - 1) : o.nodes * o.fanout;
    var rounds = o.mode === "gossip" ? Math.ceil(Math.log(o.nodes) / Math.log(o.fanout + 1)) : 1;   // each round multiplies the nodes that know by (fanout+1)
    return { msgsPerS: msgs, rounds: rounds, detectS: o.timeoutS + (o.mode === "gossip" ? rounds : 0), falsePerHour: o.nodes * 3600 * Math.exp(-o.timeoutS / (o.jitterMs / 1e3)), singlePoint: o.mode === "central" };
  }

  S.sims.gossip = function () {
    var canvas = K.canvas($("#gpCanvas")), ev = K.events("gp-events", "Each node tells 3 random peers what it knows, once a second."), e = { mode: "gossip", n: 100, to: 5, jit: 300, clock: 0, dead: -1, known: new Set(), t0: 0, round: 0, acc: 0 };
    var P = function () { return gossipModel({ mode: e.mode, nodes: e.n, timeoutS: e.to, jitterMs: e.jit, fanout: 3 }); };
    var perHour = function (v) { return v >= 100 ? num(v) + " an hour" : v >= 1 ? v.toFixed(1) + " an hour" : v >= 1 / 24 ? (v * 24).toFixed(1) + " a day" : "almost never"; };
    function show() {
      var m = P();
      K.stat("gp-msg", num(m.msgsPerS), m.msgsPerS > 5e4 ? "bad" : m.msgsPerS > 5e3 ? "warn" : "good"); K.stat("gp-det", m.detectS + " s", m.detectS > 15 ? "warn" : "good");
      K.stat("gp-fp", perHour(m.falsePerHour), m.falsePerHour > 1 ? "bad" : m.falsePerHour > 1 / 24 ? "warn" : "good"); K.stat("gp-spof", m.singlePoint ? "yes: the monitor" : "no", m.singlePoint ? "bad" : "good");
    }
    function draw(dt) {
      e.clock += dt; var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var m = P(), shown = Math.min(e.n, 40), cx = w / 2, cy = h / 2 + 4, R = Math.min(w, h) / 2 - 30, at = function (i) { var a = i / shown * Math.PI * 2 - Math.PI / 2; return { x: cx + R * Math.cos(a), y: cy + R * Math.sin(a) }; };
      if (e.dead >= 0 && e.clock - e.t0 > e.to) {   // after the timeout, news of the death spreads: one round for all/central, geometric growth for gossip
        e.acc += dt; var step = m.rounds > 1 ? 0.8 : 0.3;
        while (e.acc >= step && e.known.size < shown - 1) {
          e.acc -= step; e.round++;
          if (e.mode === "gossip") { var knows = Array.from(e.known), tell = Math.max(1, knows.length * 3); for (var k = 0; k < tell; k++) { var t = Math.floor(Math.random() * shown); if (t !== e.dead) e.known.add(t); } }
          else for (var j = 0; j < shown; j++) if (j !== e.dead) e.known.add(j);
          if (e.known.size >= shown - 1) ev.add(e.clock, "Every node knows after " + (e.mode === "gossip" ? e.round + " gossip rounds" : "one round") + " (at " + e.n + " nodes: " + m.detectS + " s in total).");
        }
      }
      ctx.strokeStyle = C.line; ctx.globalAlpha = 0.6; var tick = Math.floor(e.clock * 2);
      if (e.mode === "central") for (var i = 0; i < shown; i++) { var p = at(i); ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(p.x, p.y); ctx.stroke(); }
      else { var fan = e.mode === "all" ? Math.min(shown - 1, 12) : 3; for (i = 0; i < shown; i++) { var a = at(i); for (var f = 1; f <= fan; f++) { var b = at((i + (i * 7 + tick * 13 + f * 11) % (shown - 1) + 1) % shown); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); } } }   // peers change every half second
      ctx.globalAlpha = 1;
      if (e.mode === "central") { K.dot(ctx, { x: cx, y: cy }, 14, C.surface); ctx.strokeStyle = C.signal; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, 14, 0, Math.PI * 2); ctx.stroke(); ctx.lineWidth = 1; label(ctx, "mon", cx, cy, { size: 9, w: 600, col: C.ink, align: "center" }); }
      for (i = 0; i < shown; i++) { var q = at(i), dead = i === e.dead; K.dot(ctx, q, dead ? 7 : 6, dead ? C.bad : e.known.has(i) ? C.signal : C.ok); }
      label(ctx, e.n > shown ? "showing " + shown + " of " + num(e.n) + " nodes" : e.n + " nodes", 10, 6, { base: "top" });
      label(ctx, e.dead >= 0 && e.clock - e.t0 <= e.to ? "waiting for the " + e.to + " s timeout..." : "green = alive · red = dead · amber = knows about the death", 10, h - 4, { base: "bottom" });
    }
    $("#gp-kill").addEventListener("click", function () { e.dead = Math.floor(Math.random() * Math.min(e.n, 40)); e.known = new Set(); e.t0 = e.clock; e.round = 0; e.acc = 0; ev.add(e.clock, "Node " + (e.dead + 1) + " died. Peers notice after " + e.to + " s of silence."); });
    K.seg("gp-mode", function (v) { e.mode = v; e.dead = -1; e.known = new Set(); ev.add(e.clock, { central: "One monitor pings every node.", all: "Every node pings every other node.", gossip: "Each node tells 3 random peers what it knows." }[v] + " " + num(P().msgsPerS) + " messages a second."); show(); });
    K.range("gp-n", String, function (v) { e.n = v; e.dead = -1; e.known = new Set(); show(); });
    K.range("gp-to", function (v) { return v + " s"; }, function (v) { e.to = v; show(); }); K.range("gp-jit", function (v) { return v + " ms"; }, function (v) { e.jit = v; show(); });
    show();
    return function (dt) { draw(dt); };
  };

  // ---- CRDTs: what survives when two regions count likes during a network split ----
  function crdtModel(o) {
    var each = o.writesPerS * o.partitionS, expected = each * 2, skew = Math.round(o.writesPerS * 2 * o.skewMs / 1e3);
    if (o.mode === "lww") return { final: each, expected: expected, lost: each + skew, conflicts: 0 };       // last-write-wins: one side's whole count is overwritten
    if (o.mode === "vclock") return { final: expected, expected: expected, lost: 0, conflicts: each };      // vector clocks keep both versions; app code must merge them
    return { final: expected, expected: expected, lost: 0, conflicts: 0 };                                    // CRDT counter: per-region slots, merge = sum
  }

  S.sims.crdt = function () {
    var canvas = K.canvas($("#cvCanvas")), ev = K.events("cv-events", "Both regions see each other: every like is copied across."), t = { mode: "lww", w: 10, p: 60, skew: 0, clock: 0, phase: "sync", t: 0, a: 0, b: 0 };
    var P = function () { return crdtModel({ mode: t.mode, writesPerS: t.w, partitionS: t.p, skewMs: t.skew }); };
    function show() {
      var m = P();
      K.stat("cv-final", num(m.final), m.final < m.expected ? "bad" : "good"); K.stat("cv-exp", num(m.expected), ""); K.stat("cv-lost", num(m.lost), m.lost ? "bad" : "good"); K.stat("cv-conf", m.conflicts ? num(m.conflicts) + " to merge" : "none", m.conflicts ? "warn" : "good");
    }
    function draw(dt) {
      t.clock += dt; var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var m = P(), pad = 14;
      if (t.phase === "split") {
        t.t += dt / 4; t.a = Math.round(m.expected / 2 * Math.min(1, t.t)); t.b = t.a;
        if (t.t >= 1) { t.phase = "healed"; ev.add(t.clock, t.mode === "lww" ? "Healed. Frankfurt's timestamp is later, so its " + num(m.expected / 2) + " overwrites Mumbai's. " + num(m.lost) + " likes are gone." : t.mode === "vclock" ? "Healed. The vector clocks show both versions are concurrent: your code receives both and adds them up (" + num(m.final) + ")." : "Healed. The CRDT keeps one count per region and sums them: " + num(m.final) + ", with no merge code."); }
      }
      var bw = Math.min(200, (w - 3 * pad) / 2), bh = 110, by = 54;
      [["Mumbai", t.a], ["Frankfurt", t.b]].forEach(function (r, k) {
        var x = k === 0 ? pad : w - pad - bw; K.rrect(ctx, x, by, bw, bh, 8); ctx.fillStyle = C.surface; ctx.fill(); ctx.strokeStyle = C["c-tcp"]; ctx.lineWidth = 2; ctx.stroke(); ctx.lineWidth = 1;
        label(ctx, r[0], x + bw / 2 + 9, by + 14, { w: 600, size: 11, col: C.ink, align: "center" }); label(ctx, t.phase === "sync" ? "0" : num(r[1]), x + bw / 2, by + 44, { w: 700, size: 22, col: C.ink, align: "center" });
        label(ctx, t.mode === "crdt" && t.phase !== "sync" ? "likes (own slot: " + (k ? "fra" : "mum") + " = " + num(r[1]) + ")" : "likes", x + bw / 2, by + 72, { size: 9, align: "center" });
      });
      if (t.phase !== "healed") for (var a = 0; a < 2; a++) {   // users liking on each side, even while split
        var fx = a === 0 ? pad + bw / 2 : w - pad - bw / 2;
        for (var k = 0; k < 3; k++) { var p = (t.clock * 0.9 + k / 3 + a * 0.17) % 1; K.dot(ctx, { x: fx - 20 + k * 20, y: 8 + p * (by - 10) }, 3, C["c-job"], 1 - p * 0.5); }
        label(ctx, "users · " + t.w + " likes/s", fx + 30, 6, { size: 9, base: "top" });
      }
      var lx = pad + bw, rx = w - pad - bw, ly = by + bh / 2;
      if (t.phase === "sync") [0, 1].forEach(function (d) { var g = (t.clock * 0.7 + d * 0.5) % 1, x = d ? rx - (rx - lx) * g : lx + (rx - lx) * g; K.dot(ctx, { x: x, y: ly + (d ? 7 : -7) }, 3, C["c-http"]); });   // replication traffic while connected
      ctx.strokeStyle = t.phase === "split" ? C.bad : C.ok; ctx.setLineDash(t.phase === "split" ? [4, 4] : []); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(rx, ly); ctx.stroke(); ctx.setLineDash([]); ctx.lineWidth = 1;
      label(ctx, t.phase === "split" ? "network split" : "connected", (lx + rx) / 2, ly - 4, { w: 600, col: t.phase === "split" ? C.bad : C.muted, align: "center", base: "bottom" });
      if (t.phase === "healed") {
        var my = by + bh + 30; K.rrect(ctx, w / 2 - 110, my, 220, 60, 8); ctx.fillStyle = C.surface; ctx.fill(); ctx.strokeStyle = m.lost ? C.bad : C.ok; ctx.lineWidth = 2; ctx.stroke(); ctx.lineWidth = 1;
        label(ctx, "after merge: " + num(m.final) + " likes", w / 2, my + 16, { w: 600, size: 11, col: C.ink, align: "center" }); label(ctx, m.lost ? num(m.lost) + " likes lost" : m.conflicts ? "both versions kept, app merged them" : "merged automatically", w / 2, my + 38, { col: m.lost ? C.bad : C.ok, align: "center" });
      }
      label(ctx, w < 560 ? "Split, count on both sides, then heal" : 'Press "Split the network": each side keeps counting likes, then the link heals', pad, h - 4, { base: "bottom" });
    }
    $("#cv-split").addEventListener("click", function () { t.phase = "split"; t.t = 0; t.a = t.b = 0; ev.add(t.clock, "Split. Each region takes " + t.w + " likes a second for " + t.p + " s on its own."); });
    K.seg("cv-mode", function (v) { t.mode = v; t.phase = "sync"; show(); });
    K.range("cv-w", function (v) { return v + "/s"; }, function (v) { t.w = v; show(); }); K.range("cv-p", function (v) { return v + " s"; }, function (v) { t.p = v; show(); }); K.range("cv-skew", function (v) { return v + " ms"; }, function (v) { t.skew = v; show(); });
    show();
    return function (dt) { draw(dt); };
  };
})(window.Syslab);
