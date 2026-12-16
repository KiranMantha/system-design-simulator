/* API design: REST vs GraphQL vs gRPC cost, and offset vs cursor pagination. */
(function (S) {
  var K = S.core, C = K.C, $ = K.qs, num = K.num, ms = K.ms;
  function label(ctx, txt, x, y, o) { o = o || {}; ctx.fillStyle = o.col || C.muted; ctx.font = (o.w || 500) + " " + (o.size || 10) + "px " + K.FONT; ctx.textAlign = o.align || "left"; ctx.textBaseline = o.base || "middle"; ctx.fillText(txt, x, y); }
  var dot = function (ctx, x, y, r, col) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = col; ctx.fill(); };

  // ---- REST vs GraphQL vs gRPC: one profile screen, three ways to fetch it ----
  function apiCost(o) {
    var kb = 2 + o.items * 1.5 + o.items * 2, needed = kb * 0.3, r, g, q;           // REST returns every field of every object; the screen needs ~30%
    if (o.style === "rest") return build(2 + o.items, 3, kb, kb - needed, 2 + o.items, true);
    if (o.style === "graphql") return build(1, 1, needed, 0, o.dataloader ? 3 : 2 + o.items, false);   // N+1 resolvers unless DataLoader batches them
    return build(1, 1, needed / 3, 0, 3, false);                                                    // gRPC: binary protobuf, only the fields asked for
    function build(req, trips, size, over, db, cache) { return { requests: req, roundTrips: trips, kb: size, overfetchKB: o.style === "rest" ? kb - needed : 0, dbQueries: db, cacheable: cache, ms: trips * o.rttMs + size * 8 / 2000 * 1e3 }; }
  }
  S.sims.apis = function () {
    var canvas = K.canvas($("#ayCanvas")), ev = K.events("ay-events", "REST: one URL per resource."), s = { style: "rest", n: 20, rtt: 120, dl: false, clock: 0, t: 0 };
    var P = function (st) { return apiCost({ style: st || s.style, items: s.n, rttMs: s.rtt, dataloader: s.dl }); };
    var NAMES = { rest: "REST", graphql: "GraphQL", grpc: "gRPC" };
    function show(msg) {
      var e = P();
      K.stat("ay-ms", ms(e.ms), e.ms > 600 ? "bad" : e.ms > 300 ? "warn" : "good"); K.stat("ay-req", e.requests + " (" + e.roundTrips + " wave" + (e.roundTrips > 1 ? "s" : "") + ")", e.requests > 5 ? "bad" : "good");
      K.stat("ay-kb", e.kb.toFixed(e.kb < 10 ? 1 : 0) + " KB", e.kb > 50 ? "bad" : e.kb > 15 ? "warn" : "good"); K.stat("ay-db", String(e.dbQueries), e.dbQueries > 5 ? "bad" : "good"); if (msg) ev.add(s.clock, msg);
    }
    function draw(dt) {
      s.clock += dt; s.t = (s.t + dt * 0.6) % 1.4; var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var r = P(), pad = 14, cy = h / 2 - 4, xp = pad + 34, xa = w * 0.5, xd = w - pad - 44, nw = w < 560 ? 78 : 126, nh = w < 560 ? 74 : 56;
      var reqs = Math.min(r.requests, 24);
      for (var i = 0; i < reqs; i++) {                                              // requests leave in waves: REST needs the user first, then the lists
        var wave = r.roundTrips === 1 || i === 0 ? 0 : i === 1 ? 1 : 2, p = s.t - wave * 0.35; if (p < 0 || p > 1) continue;
        dot(ctx, xp + 36 + (xa - 36 - xp - 36) * Math.min(1, p), cy + (i - (reqs - 1) / 2) * Math.min(4, 40 / reqs), 2.6, wave === 0 ? C["c-http"] : wave === 1 ? C["c-tls"] : C.signal);
      }
      var qs = Math.min(r.dbQueries, 24);
      for (var j = 0; j < qs; j++) { var p2 = s.t - 0.2 - j % 3 * 0.05; if (p2 < 0 || p2 > 1) continue; dot(ctx, xa + 36 + (xd - 36 - xa - 36) * p2, cy + (j - (qs - 1) / 2) * Math.min(4, 40 / qs), 2.4, r.dbQueries > 5 ? C.bad : C.ok); }
      K.node(ctx, { x: xp, y: cy, w: nw, h: nh }, { type: "phone", label: "Phone", sub: r.requests + " request" + (r.requests > 1 ? "s" : ""), tint: C["c-http"] });
      K.node(ctx, { x: xa, y: cy, w: nw, h: nh }, { type: "api", label: "API", sub: NAMES[s.style], tint: C["c-tcp"] });
      K.node(ctx, { x: xd, y: cy, w: nw, h: nh }, { type: "db", label: "Database", sub: r.dbQueries + " quer" + (r.dbQueries > 1 ? "ies" : "y"), state: r.dbQueries > 5 ? "bad" : "ok", tint: r.dbQueries > 5 ? C.bad : C.ok });
      var by = h - 26, bw = w - 2 * pad, rest = P("rest").kb, used = r.kb - r.overfetchKB;
      ctx.fillStyle = C.line; ctx.fillRect(pad, by, bw, 10); ctx.fillStyle = C.ok; ctx.fillRect(pad, by, bw * used / rest, 10); ctx.fillStyle = C.signal; ctx.fillRect(pad + bw * used / rest, by, bw * r.overfetchKB / rest, 10);
      label(ctx, w < 560 ? "download " + r.kb.toFixed(0) + " KB · amber = unused fields" : "download: " + r.kb.toFixed(1) + " KB · green = fields the screen shows · amber = fields fetched and thrown away" + (s.style === "grpc" ? " · binary protobuf" : ""), pad, by - 3, { base: "bottom" });
    }
    K.seg("ay-style", function (v) {
      s.style = v; var e = P();
      show(v === "rest" ? "REST: " + e.requests + " requests in 3 waves, every field of every object." : v === "graphql" ? "GraphQL: one request with only the needed fields; the server runs " + e.dbQueries + " queries." : "gRPC: one GetProfileScreen call, binary protobuf over HTTP/2.");
    });
    K.range("ay-n", String, function (v) { s.n = v; show(); }); K.range("ay-rtt", function (v) { return v + " ms"; }, function (v) { s.rtt = v; show(); });
    $("#ay-dl").addEventListener("change", function (x) { s.dl = x.target.checked; show(s.dl ? "DataLoader collects the author ids and loads them in one query." : "Each author resolver queries the database on its own again."); });
    show();
    return function (dt) { draw(dt); };
  };

  // ---- Pagination: OFFSET gets slower and drifts; a cursor seeks straight to the spot ----
  function pageCost(o) {
    var ROWS = 1e7;
    if (o.mode === "cursor") return { rowsRead: o.pageSize, ms: 2 + Math.log2(ROWS) * 0.05, duplicates: 0, skipped: 0 };
    var read = Math.min(o.page * o.pageSize, ROWS);                                 // OFFSET reads and discards every earlier row
    return { rowsRead: read, ms: 2 + read * 0.5 / 1000, duplicates: Math.min(o.inserts, o.pageSize), skipped: Math.min(o.deletes, o.pageSize) };
  }
  S.sims.pagin = function () {
    var canvas = K.canvas($("#pnCanvas")), ev = K.events("pn-events", "Offset pagination, page 1."), a = { mode: "offset", page: 1, ins: 0, del: 0, clock: 0, band: null };
    var P = function () { return pageCost({ mode: a.mode, page: a.page, pageSize: 20, inserts: a.ins, deletes: a.del }); };
    function show(msg) {
      var e = P(); K.stat("pn-rows", num(e.rowsRead), e.rowsRead > 1e5 ? "bad" : e.rowsRead > 2e3 ? "warn" : "good"); K.stat("pn-ms", ms(Math.max(1, e.ms)), e.ms > 200 ? "bad" : e.ms > 20 ? "warn" : "good");
      K.stat("pn-dup", String(e.duplicates), e.duplicates ? "bad" : "good"); K.stat("pn-skip", String(e.skipped), e.skipped ? "bad" : "good");
      var band = e.ms > 200 ? "slow" : e.ms > 20 ? "meh" : "fast";
      if (msg) ev.add(a.clock, msg); else if (band !== a.band && a.band !== null) ev.add(a.clock, "Page " + num(a.page) + ": the database reads " + num(e.rowsRead) + " rows, " + ms(Math.max(1, e.ms)) + ".");
      a.band = band;
    }
    function draw(dt) {
      a.clock += dt; var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var d = P(), pad = 14, top = 30, gh = h - top - 60, cols = Math.max(20, Math.floor((w - 2 * pad) / 9)), rows = Math.max(6, Math.floor(gh / 9)), total = cols * rows, ROWS = 1e7;
      var pos = Math.log10(1 + (a.page - 1) * 20) / Math.log10(1 + ROWS) * total, end = pos + Math.min(cols, 20);      // log scale so page 1 and page 500,000 both show
      for (var i = 0; i < total; i++) {
        var col = C.line; if (i >= pos && i < end) col = C.ok; else if (a.mode === "offset" && i < pos) col = C.signal;
        ctx.fillStyle = col; ctx.globalAlpha = col === C.line ? 0.5 : 1; ctx.fillRect(pad + i % cols * 9, top + Math.floor(i / cols) * 9, 7, 7);
      }
      ctx.globalAlpha = 1;
      label(ctx, a.mode === "offset" ? (w < 560 ? "LIMIT 20 OFFSET " + num((a.page - 1) * 20) : "SELECT … ORDER BY id DESC LIMIT 20 OFFSET " + num((a.page - 1) * 20)) : (w < 560 ? "WHERE id < :last_id LIMIT 20" : "SELECT … WHERE id < :last_id ORDER BY id DESC LIMIT 20"), pad, top - 8, { w: 600, size: 11, col: C.ink, base: "bottom" });
      var y = h - 26, cw = Math.min(16, (w - 2 * pad) / 22);
      label(ctx, w < 560 ? "next page:" : "next page the user sees:", pad, y - 3, { base: "bottom" });
      for (var k = 0; k < 20; k++) { K.rrect(ctx, pad + k * cw, y, cw - 3, 12, 3); ctx.fillStyle = k < d.duplicates ? C.bad : C.ok; ctx.fill(); }
      if (d.skipped) label(ctx, d.skipped + " item" + (d.skipped > 1 ? "s" : "") + " never shown", w - pad, y - 3, { col: C.bad, align: "right", base: "bottom" });
      if (w >= 820) label(ctx, "amber = rows read and thrown away · green = 20 rows returned (log scale)", w - pad, top - 8, { align: "right", base: "bottom" });
    }
    K.seg("pn-mode", function (v) { a.mode = v; show(v === "offset" ? "Offset: the database counts past every earlier row." : "Cursor: seek straight to the last id seen in the index."); });
    K.range("pn-page", num, function (v) { a.page = v; show(); });
    K.range("pn-ins", String, function (v) { a.ins = v; show(v && a.mode === "offset" ? v + " new rows pushed old ones down: page 2 repeats " + Math.min(v, 20) + " items." : null); });
    K.range("pn-del", String, function (v) { a.del = v; show(v && a.mode === "offset" ? v + " rows deleted pulled others up: " + Math.min(v, 20) + " items are never shown." : null); });
    show();
    return function (dt) { draw(dt); };
  };

  // ---- Webhooks: retries, duplicates and forged requests ----
  var SCHEDULES = { none: [], fixed: [60, 120, 180, 240, 300], backoff: Array.from({ length: 15 }, function (_, n) { return 30 * Math.pow(2, n); }) };   // seconds after the first failure
  function webhook(o) {
    var plan = SCHEDULES[o.retries] || [], last = plan.length ? plan[plan.length - 1] : 0, outage = o.downMin * 60, events = o.eventsPerMin * o.downMin, lost;
    if (!plan.length) lost = events; else if (last >= outage) lost = 0; else lost = Math.round(events * (1 - last / outage));      // events whose last retry fires before you are back
    var delivered = events - lost, peak = delivered === 0 ? o.eventsPerMin / 60 : o.retries === "fixed" ? o.eventsPerMin / 60 + delivered / 60 : o.eventsPerMin / 60 + delivered / Math.max(60, outage);
    var dups = o.slowReceiver ? Math.round(o.eventsPerMin * 60 * 0.2) : 0;     // a slow answer looks like a failure, so the sender sends again
    return { events: events, lost: lost, delivered: delivered, peakPerS: peak, duplicatesPerHour: dups, doubleEffects: o.idempotent ? 0 : dups, forgedAccepted: o.signed ? 0 : o.forged };
  }
  S.sims.hooks = function () {
    var canvas = K.canvas($("#wkCanvas")), ev = K.events("wk-events", "Exponential backoff with jitter, signatures checked."), e = { ret: "backoff", down: 30, slow: false, idem: false, sig: true, forged: 0, clock: 0, dots: [], acc: 0, phase: 0 };
    var P = function () { return webhook({ retries: e.ret, downMin: e.down, eventsPerMin: 100, slowReceiver: e.slow, idempotent: e.idem, signed: e.sig, forged: e.forged }); };
    var span = function (t) { return t < 60 ? t + " min" : (t / 60).toFixed(t % 60 ? 1 : 0) + " h"; };
    function show(msg) {
      var r = P(); K.stat("wk-lost", num(r.lost) + " of " + num(r.events), r.lost ? "bad" : "good"); K.stat("wk-peak", num(r.peakPerS) + "/s", r.peakPerS > 20 ? "bad" : r.peakPerS > 4 ? "warn" : "good");
      K.stat("wk-dup", num(r.doubleEffects), r.doubleEffects ? "bad" : "good"); K.stat("wk-forge", String(r.forgedAccepted), r.forgedAccepted ? "bad" : "good"); if (msg) ev.add(e.clock, msg);
    }
    function draw(dt) {
      e.clock += dt; e.phase = (e.phase + dt / 8) % 1; var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var r = P(), pad = 14, down = e.phase < 0.5, xs = pad + 44, xr = w - pad - 50, cy = h / 2 - 8;
      e.acc += dt * 8;
      while (e.acc >= 1) { e.acc--; e.dots.push({ t: 0, y: (Math.random() - 0.5) * 50, down: down, lose: down && r.lost > 0 && Math.random() < r.lost / r.events, fake: false }); }
      if (e.forged > 0 && Math.random() < dt * 3) e.dots.push({ t: 0, y: (Math.random() - 0.5) * 50, fake: true });
      e.dots.forEach(function (d) { d.t += dt * 0.7; }); e.dots = e.dots.filter(function (d) { return d.t < (d.down ? 2 : 1.05); });
      var span2 = xr - 40 - (xs + 40);
      e.dots.forEach(function (d) {
        var x, y = cy + d.y * 0.5, col;
        if (d.fake) { x = xr - 40 - span2 * 0.35 * (1 - d.t); y = cy - 50 + d.t * 45; col = C["c-tls"]; }
        else if (d.down) { if (d.t < 1) { x = xs + 40 + span2 * d.t; col = C.signal; } else { x = xr - 40 - span2 * (d.t - 1); col = d.lose ? C.bad : C.signal; } }       // bounces back, then retries later
        else { x = xs + 40 + span2 * d.t; col = C.ok; }
        dot(ctx, x, y, 3, col);
      });
      var nw = w < 560 ? 82 : 112, nh = w < 560 ? 74 : 60;
      K.node(ctx, { x: xs, y: cy, w: nw, h: nh }, { type: "server", label: "Sender", sub: "retries: " + e.ret, tint: C["c-tcp"] });
      K.node(ctx, { x: xr, y: cy, w: nw, h: nh }, { type: "server", label: "Your app", sub: down ? "DOWN (503)" : "up", state: down ? "bad" : "ok", tint: down ? C.bad : C.ok });
      label(ctx, w < 560 ? "amber retry · red lost · purple fake" : "green delivered · amber bounced, will retry · red lost (out of retries) · purple forged request" + (e.sig ? " (rejected: bad signature)" : " (accepted!)"), pad, h - 8, { base: "bottom" });
    }
    K.seg("wk-ret", function (v) { e.ret = v; var r = P(); show(v === "none" ? "No retries: anything sent while you are down is dropped." : v === "fixed" ? "Fixed retries stop after 5 minutes; this outage loses " + num(r.lost) + " events." : "Backoff doubles the wait each time (30 s, 1 min, 2 min…) with random jitter, for about 4 days."); });
    K.range("wk-down", span, function (v) { e.down = v; show(); });
    [["wk-slow", "slow", "Answers slower than the sender's timeout count as failures, so those events are sent again.", null], ["wk-idem", "idem", "The handler stores each event id and ignores repeats.", "Repeats are processed again."], ["wk-sig", "sig", "Requests without a valid HMAC of the body and timestamp are rejected.", "Signatures are no longer checked: anyone who finds the URL can post events."]]
      .forEach(function (c) { $("#" + c[0]).addEventListener("change", function (x) { e[c[1]] = x.target.checked; show(e[c[1]] ? c[2] : c[3]); }); });
    $("#wk-attack").addEventListener("click", function () { e.forged = 50; show(e.sig ? "50 fake events arrived. None had a valid signature, so all were rejected." : '50 fake "payment succeeded" events were accepted. Those orders ship without payment.'); });
    show();
    return function (dt) { draw(dt); };
  };

  // ---- Geo routing: single region vs GeoDNS vs anycast, and what an outage looks like ----
  var RTT = { in: { mum: 30, fra: 130, vir: 220 }, eu: { mum: 130, fra: 25, vir: 90 }, us: { mum: 220, fra: 90, vir: 30 } }, SHARE = { in: 0.5, eu: 0.3, us: 0.2 };
  function geo(o) {
    var all = ["mum", "fra", "vir"], live = o.down ? all.filter(function (r) { return r !== "mum"; }) : all;
    var best = function (u, rs) { return Math.min.apply(null, rs.map(function (r) { return RTT[u][r]; })); }, avg = function (rs) { return Object.keys(SHARE).reduce(function (a, u) { return a + SHARE[u] * best(u, rs); }, 0); };
    if (o.mode === "single") return { rttMs: avg(["mum"]), failoverS: o.down ? Infinity : 0, stuckAfter5min: o.down ? 1 : 0 };
    var rtt = avg(live); if (!o.down) return { rttMs: rtt, failoverS: 0, stuckAfter5min: 0 };
    if (o.mode === "anycast") return { rttMs: rtt, failoverS: o.healthS / 3 + 20, stuckAfter5min: 0 };      // BGP withdraws the route: no caches in the way
    var fo = o.healthS + o.ttlS, stuck = SHARE.in * (300 < fo ? 1 : o.stickyShare * (300 < o.healthS + o.ttlS * 10 ? 1 : 0));   // resolvers that ignore the TTL keep sending users to the dead region
    return { rttMs: rtt, failoverS: fo, stuckAfter5min: stuck };
  }
  S.sims.geo = function () {
    var canvas = K.canvas($("#grCanvas")), ev = K.events("gr-events", "GeoDNS: each user gets the IP of the nearest region."), t = { mode: "geodns", ttl: 300, hc: 30, down: false, clock: 0, t: 0 };
    var P = function () { return geo({ mode: t.mode, ttlS: t.ttl, healthS: t.hc, down: t.down, stickyShare: 0.1 }); };
    var fmt = function (n) { return isFinite(n) ? n < 60 ? Math.round(n) + " s" : n < 3600 ? (n / 60).toFixed(n % 60 ? 1 : 0) + " min" : (n / 3600).toFixed(1) + " h" : "never"; };
    var USERS = [["in", "India", 0.18], ["eu", "Europe", 0.5], ["us", "US", 0.82]], REGIONS = [["mum", "Mumbai", 0.18], ["fra", "Frankfurt", 0.5], ["vir", "Virginia", 0.82]], NEAR = { in: "mum", eu: "fra", us: "vir" };
    function show(msg) {
      var e = P(); K.stat("gr-rtt", Math.round(e.rttMs) + " ms", e.rttMs > 100 ? "bad" : e.rttMs > 50 ? "warn" : "good"); K.stat("gr-fo", t.down ? fmt(e.failoverS) : "no outage", t.down ? e.failoverS > 120 ? "bad" : e.failoverS > 40 ? "warn" : "good" : "");
      K.stat("gr-stuck", t.down ? Math.round(e.stuckAfter5min * 100) + "%" : "–", e.stuckAfter5min > 0 ? "bad" : "good"); K.stat("gr-n", String(t.mode === "single" ? 1 : t.down ? 2 : 3), t.mode === "single" ? "warn" : "good"); if (msg) ev.add(t.clock, msg);
    }
    function draw(dt) {
      t.clock += dt; t.t = (t.t + dt * 0.8) % 1; var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var e = P(), pad = 14, yu = 34, yr = h - 70, X = function (f) { return pad + (w - 2 * pad) * f; };
      var target = function (u) { return t.mode === "single" ? "mum" : t.down && u === "in" ? (t.mode === "anycast" ? "fra" : e.stuckAfter5min > 0 ? "mum" : "fra") : NEAR[u]; };
      USERS.forEach(function (u) {
        var x0 = X(u[2]), to = target(u[0]), reg = REGIONS.filter(function (r) { return r[0] === to; })[0], x1 = X(reg[2]), dead = t.down && to === "mum";
        ctx.strokeStyle = dead ? C.bad : C.wire; ctx.setLineDash(dead ? [5, 4] : []); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x0, yu + 34); ctx.lineTo(x1, yr - 24); ctx.stroke(); ctx.setLineDash([]); ctx.lineWidth = 1;
        dot(ctx, x0 + (x1 - x0) * t.t, yu + 34 + (yr - 24 - yu - 16) * t.t, 3.2, dead ? C.bad : C["c-http"]);
        var mx = (x0 + x1) / 2, my = (yu + 34 + yr - 24) / 2, txt = dead ? "no answer" : RTT[u[0]][to] + " ms", tw;
        ctx.font = "600 10px " + K.FONT; tw = ctx.measureText(txt).width + 10; K.rrect(ctx, mx - tw / 2, my - 8, tw, 16, 6); ctx.fillStyle = C.surface; ctx.fill(); ctx.strokeStyle = dead ? C.bad : RTT[u[0]][to] > 100 ? C.signal : C.ok; ctx.stroke();
        label(ctx, txt, mx, my + 0.5, { w: 600, col: dead ? C.bad : C.ink, align: "center" });
        K.icon && K.icon(ctx, "users", x0, yu + 24, 16, C.ink); label(ctx, w < 560 ? u[1] + " " + Math.round(SHARE[u[0]] * 100) + "%" : u[1] + " users (" + Math.round(SHARE[u[0]] * 100) + "%)", x0, yu + 10, { w: 600, size: 11, col: C.ink, align: "center", base: "bottom" });
      });
      REGIONS.forEach(function (r) {
        var x = X(r[2]), dead = t.down && r[0] === "mum", unused = t.mode === "single" && r[0] !== "mum";
        K.rrect(ctx, x - 44, yr - 22, 88, 44, 8); ctx.fillStyle = C.surface; ctx.globalAlpha = unused ? 0.4 : 1; ctx.fill(); ctx.strokeStyle = dead ? C.bad : C.ok; ctx.lineWidth = 2; ctx.stroke(); ctx.lineWidth = 1;
        label(ctx, r[1], x, yr - 5, { w: 600, size: 11, col: C.ink, align: "center" }); label(ctx, dead ? "DOWN" : unused ? "not used" : "healthy", x, yr + 10, { size: 9, col: dead ? C.bad : C.muted, align: "center" }); ctx.globalAlpha = 1;
      });
      label(ctx, t.mode === "anycast" ? (w < 560 ? "one IP everywhere · BGP routes" : "one IP announced from every region · BGP picks the nearest") : t.mode === "geodns" ? (w < 560 ? "DNS answer cached " + fmt(t.ttl) : "DNS answers the nearest region's IP · resolvers cache it for " + fmt(t.ttl)) : "one region serves the world", pad, h - 6, { base: "bottom" });
    }
    $("#gr-kill").addEventListener("click", function () {
      t.down = !t.down; $("#gr-kill").textContent = t.down ? "Bring Mumbai back" : "Take Mumbai down"; var e = P();
      show(t.down ? t.mode === "single" ? "Mumbai was the only region: the site is down for everyone." : t.mode === "anycast" ? "Mumbai withdrew its route; BGP moved India's users to Frankfurt in about " + Math.round(e.failoverS) + " s." : "DNS now answers with Frankfurt, but cached answers keep India's users on Mumbai for up to " + fmt(e.failoverS) + "." : "Mumbai is healthy again.");
    });
    K.seg("gr-mode", function (v) { t.mode = v; show(v === "single" ? "Everyone goes to Mumbai." : v === "geodns" ? "GeoDNS: the DNS answer depends on where the user is." : "Anycast: the same IP is announced from all three regions."); });
    K.range("gr-ttl", fmt, function (v) { t.ttl = v; show(); }); K.range("gr-hc", function (v) { return v + " s"; }, function (v) { t.hc = v; show(); });
    show();
    return function (dt) { draw(dt); };
  };
})(window.Syslab);
