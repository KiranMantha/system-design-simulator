/* Foundations: back-of-the-envelope capacity planning and the life of one HTTPS request. */
(function (S) {
  var K = S.core, C = K.C, $ = K.qs;
  var bytes = function (v) { var u = ["B", "KB", "MB", "GB", "TB", "PB", "EB"], i = 0; while (v >= 1e3 && i < u.length - 1) { v /= 1e3; i++; } return (v >= 100 || i === 0 ? Math.round(v) : v.toFixed(v >= 10 ? 1 : 2)) + " " + u[i]; };
  var count = function (v) { if (v < 1e3) return v >= 10 || v === Math.round(v) ? String(Math.round(v)) : v.toFixed(1); var u = ["k", "M", "B", "T"], i = -1; while (v >= 1e3 && i < u.length - 1) { v /= 1e3; i++; } return (v >= 100 ? Math.round(v) : v.toFixed(v >= 10 ? 1 : 2)) + u[i]; };
  function label(ctx, txt, x, y, o) { o = o || {}; ctx.fillStyle = o.col || C.muted; ctx.font = (o.w || 500) + " " + (o.size || 10.5) + "px " + K.FONT; ctx.textAlign = o.align || "left"; ctx.textBaseline = o.base || "middle"; ctx.fillText(txt, x, y); }

  // ---- Capacity: every number comes from a handful of inputs ----
  var CAP = {
    dau: [1e5, 1e6, 5e6, 1e7, 5e7, 1e8, 3e8, 5e8, 1e9], readsPerUser: [1, 2, 5, 10, 20, 30, 40, 50, 100, 200], writesPerUser: [0.1, 0.5, 1, 2, 5, 10, 20, 40],
    readBytes: [100, 300, 500, 1e3, 5e3, 2e4, 1e5, 3e5, 1e6], writeBytes: [100, 300, 500, 1e3, 2e3, 1e4, 1e5, 1e6, 2e6, 5e6], serverQps: [200, 500, 800, 1e3, 2e3, 3e3, 5e3, 1e4]
  };
  var PRESETS = {
    shortener: { dau: 1e8, readsPerUser: 10, writesPerUser: 1, readBytes: 500, writeBytes: 500, years: 5, replication: 3, peak: 3, cacheShare: 0.2, serverQps: 2e3 },
    social: { dau: 3e8, readsPerUser: 50, writesPerUser: 2, readBytes: 2e4, writeBytes: 2e3, years: 5, replication: 3, peak: 3, cacheShare: 0.2, serverQps: 1e3 },
    chat: { dau: 5e8, readsPerUser: 40, writesPerUser: 40, readBytes: 300, writeBytes: 300, years: 3, replication: 3, peak: 2, cacheShare: 0.1, serverQps: 3e3 },
    photos: { dau: 5e7, readsPerUser: 30, writesPerUser: 0.5, readBytes: 3e5, writeBytes: 2e6, years: 10, replication: 3, peak: 2.5, cacheShare: 0.2, serverQps: 800 }
  };
  var LATENCY = [["L1 cache reference", 1e-9], ["Main memory reference", 1e-7], ["Compress 1 KB (fast codec)", 2e-6], ["Read 1 MB from memory", 3e-6], ["SSD random read", 16e-6], ["Read 1 MB from SSD", 5e-5], ["Round trip in one data centre", 5e-4], ["Read 1 MB from spinning disk", 8e-4], ["Disk seek", 0.002], ["Round trip Europe ↔ US", 0.15]];
  function estimate(t) {
    var reads = t.dau * t.readsPerUser, writes = t.dau * t.writesPerUser, rq = reads / 86400, wq = writes / 86400, qps = rq + wq, peak = qps * t.peak;   // a day is ~10^5 s
    var perDay = writes * t.writeBytes, total = perDay * 365 * t.years * t.replication, cache = reads * t.readBytes * t.cacheShare;                     // cache = hot 20% of a day's reads
    return { readsDay: reads, writesDay: writes, readQps: rq, writeQps: wq, qps: qps, peakQps: peak, storageDay: perDay, storageTotal: total, ingress: wq * t.writeBytes, egress: rq * t.readBytes, cacheBytes: cache,
      appServers: Math.max(2, Math.ceil(peak / t.serverQps) + 1), dbNodes: Math.max(1, Math.ceil(total / 1e13)), cacheNodes: Math.max(1, Math.ceil(cache / 64e9)) };
  }

  S.sims.cap = function () {
    var canvas = K.canvas($("#capCanvas")), t = Object.assign({ cacheShare: 0.2 }, PRESETS.shortener), a = estimate(t), loading = false;
    function recalc() {
      a = estimate(t);
      K.stat("cap-qps", count(a.qps)); K.stat("cap-peak", count(a.peakQps), a.peakQps > 1e6 ? "bad" : a.peakQps > 1e5 ? "warn" : ""); K.stat("cap-store", bytes(a.storageTotal)); K.stat("cap-egress", bytes(a.egress) + "/s"); K.stat("cap-cache", bytes(a.cacheBytes));
      var b = function (s) { return "<b>" + s + "</b>"; };
      $("#cap-work").innerHTML = [
        "Reads per day = " + count(t.dau) + " users × " + t.readsPerUser + " = " + b(count(a.readsDay)),
        "Read QPS = " + count(a.readsDay) + " ÷ 86,400 s ≈ " + b(count(a.readQps) + "/s") + ' <span class="hint">(tip: a day is about 10⁵ s)</span>',
        "Write QPS = " + count(t.dau) + " × " + t.writesPerUser + " ÷ 86,400 ≈ " + b(count(a.writeQps) + "/s") + ", so reads : writes ≈ " + b(Math.max(1, Math.round(a.readQps / Math.max(a.writeQps, 1e-9))) + " : 1"),
        "Peak = (" + count(a.readQps) + " + " + count(a.writeQps) + ") × " + t.peak + " = " + b(count(a.peakQps) + "/s"),
        "New data per day = " + count(a.writesDay) + " writes × " + bytes(t.writeBytes) + " = " + b(bytes(a.storageDay)),
        "Total storage = " + bytes(a.storageDay) + " × 365 × " + t.years + " years × " + t.replication + " copies = " + b(bytes(a.storageTotal)),
        "Bandwidth: in " + b(bytes(a.ingress) + "/s") + ", out = " + count(a.readQps) + "/s × " + bytes(t.readBytes) + " = " + b(bytes(a.egress) + "/s"),
        "Cache (80/20 rule) = 20% of a day’s reads: " + count(a.readsDay) + " × " + bytes(t.readBytes) + " × " + t.cacheShare + " = " + b(bytes(a.cacheBytes)),
        "App servers = " + count(a.peakQps) + " ÷ " + count(t.serverQps) + " per server, + 1 spare = " + b(a.appServers) + "; database nodes at 10 TB each = " + b(a.dbNodes) + "; cache nodes at 64 GB = " + b(a.cacheNodes)
      ].map(function (s) { return "<li>" + s + "</li>"; }).join("");
    }
    var nearest = function (arr, v) { var r = 0; arr.forEach(function (d, i) { if (Math.abs(Math.log(d) - Math.log(v)) < Math.abs(Math.log(arr[r]) - Math.log(v))) r = i; }); return r; };
    Object.keys(CAP).forEach(function (k) {   // sliders step through hand-picked values, not a linear range
      K.range("cap-" + k, function (i) { var v = CAP[k][i]; return /Bytes$/.test(k) ? bytes(v) : count(v); }, function (i) { t[k] = CAP[k][i]; if (!loading) recalc(); });
    });
    K.range("cap-years", function (v) { return v + (v === 1 ? " year" : " years"); }, function (v) { t.years = v; if (!loading) recalc(); });
    K.range("cap-repl", function (v) { return v + (v === 1 ? " copy" : " copies"); }, function (v) { t.replication = v; if (!loading) recalc(); });
    K.range("cap-peak-f", function (v) { return "×" + v; }, function (v) { t.peak = v; if (!loading) recalc(); });
    function load(name) {
      var p = PRESETS[name]; loading = true; Object.assign(t, p);
      Object.keys(CAP).forEach(function (k) { K.setRange("cap-" + k, nearest(CAP[k], p[k])); });
      K.setRange("cap-years", p.years); K.setRange("cap-repl", p.replication); K.setRange("cap-peak-f", p.peak); Object.assign(t, p); loading = false; recalc();
    }
    K.seg("cap-preset", load);
    var lo = Math.log10(1e-9), hi = Math.log10(0.15), dur = function (v) { return v < 1e-6 ? Math.round(v * 1e9) + " ns" : v < 0.001 ? +(v * 1e6).toPrecision(2) + " µs" : v < 1 ? +(v * 1e3).toPrecision(3) + " ms" : v + " s"; };
    $("#cap-lat").innerHTML = LATENCY.map(function (r) { return "<div class=\"row\"><span>" + r[0] + '</span><div class="bar"><span style="width:' + (4 + 96 * (Math.log10(r[1]) - lo) / (hi - lo)).toFixed(1) + '%"></span></div><b>' + dur(r[1]) + "</b></div>"; }).join("");
    function group(ctx, x, y, w, title, n, col, kind) {   // one block of machines; capped at two rows, "+N more" for the rest
      label(ctx, title + ": " + count(n), x, y, { w: 600, size: 12, col: C.ink });
      var size = kind === "db" ? 16 : 12, gap = 4, perRow = Math.max(1, Math.floor((w - 40) / (size + gap))), shown = Math.min(n, perRow * 2);
      for (var i = 0; i < shown; i++) {
        var px = x + i % perRow * (size + gap), py = y + 12 + Math.floor(i / perRow) * (size + gap);
        if (kind === "db") { K.dot(ctx, { x: px + size / 2, y: py + size / 2 }, size / 2, C[col]); } else { K.rrect(ctx, px, py, size, size, 3); ctx.fillStyle = C[col]; ctx.fill(); }
      }
      if (n > shown) label(ctx, "+" + count(n - shown) + " more", x + w, y, { size: 11, w: 600, align: "right" });
    }
    load("shortener");   // sliders fire at index 0 on mount, so apply the default preset last
    return function () {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var us = { x: K.clamp(w * 0.09, 40, 70), y: h * 0.5, w: K.clamp(w * 0.13, 58, 90), h: 44 }, lb = { x: us.x + us.w / 2 + K.clamp(w * 0.1, 40, 80), y: h * 0.5, w: K.clamp(w * 0.12, 56, 84), h: 40 };
      var gx = lb.x + lb.w / 2 + 24, gw = w - gx - 12, rows = [h * 0.14, h * 0.44, h * 0.74];
      ctx.strokeStyle = C.wire; ctx.lineWidth = 1.5; ctx.globalAlpha = 0.35; K.poly(ctx, [us, lb]); rows.forEach(function (y) { K.poly(ctx, [lb, { x: gx - 4, y: y + 16 }]); }); ctx.globalAlpha = 1;
      group(ctx, gx, rows[0], gw, "App servers", a.appServers, "wire", "app"); group(ctx, gx, rows[1], gw, "Cache nodes", a.cacheNodes, "ok", "cache"); group(ctx, gx, rows[2], gw, "Database nodes", a.dbNodes, "c-http", "db");
      K.node(ctx, us, { label: "Users", sub: count(t.dau) + "/day", type: "users" }); K.node(ctx, lb, { label: "LB", sub: count(a.peakQps) + "/s" });
    };
  };

  // ---- Network: DNS, TCP, TLS and the HTTP request, timed hop by hop ----
  var HOPS = [["client", "resolver", 0], ["resolver", "root", 0], ["resolver", "tld", -0.45], ["resolver", "auth", -0.5], ["client", "server", 0]];
  var PHASE = { dns: "DNS", tcp: "TCP", tls: "TLS", http: "Request + response" };
  function curve(a, b, bend) {   // sampled quadratic curve between two nodes; bend pushes the middle sideways
    var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, cx = mx - dy / len * bend * len * 0.5, cy = my + dx / len * bend * len * 0.5, pts = [];
    for (var i = 0; i <= 14; i++) { var t = i / 14, u = 1 - t; pts.push({ x: u * u * a.x + 2 * u * t * cx + t * t * b.x, y: u * u * a.y + 2 * u * t * cy + t * t * b.y }); } return pts;
  }

  S.sims.net = function () {
    var canvas = K.canvas($("#netCanvas")), e = { rtt: 80, dns: "full", proto: "h2", reuse: false, srv: 50, plan: [], playing: false, done: false, vt: 0, total: 0, logI: -2, cur: null, land: null, clock: 0 };
    function build() {
      var half = e.rtt / 2, plan = [], step = function (phase, from, to, lab, ms, note) { plan.push({ phase: phase, from: from, to: to, label: lab, ms: ms, note: note }); };
      if (e.dns === "resolver") { step("dns", "client", "resolver", "DNS query", 10, "Not in the browser cache, so ask your ISP’s resolver"); step("dns", "resolver", "client", "Answer: 93.184.215.14", 10, "The resolver had it cached"); }
      if (e.dns === "full") {
        step("dns", "client", "resolver", "DNS query", 10, "Not in the browser cache, so ask the resolver"); step("dns", "resolver", "root", "Who runs .com?", 15, "Resolver cache is empty too, so start at a root server"); step("dns", "root", "resolver", "Try the .com servers", 15);
        step("dns", "resolver", "tld", "Who runs example.com?", 15); step("dns", "tld", "resolver", "Try its name server", 15); step("dns", "resolver", "auth", "IP of example.com?", 15, "The authoritative name server has the real answer");
        step("dns", "auth", "resolver", "93.184.215.14", 15); step("dns", "resolver", "client", "93.184.215.14", 10, "Browser and resolver both cache it for the record’s TTL");
      }
      var fresh = !e.reuse;
      if (fresh && e.proto !== "h3") { step("tcp", "client", "server", "SYN", half, "Browser asks to open a TCP connection"); step("tcp", "server", "client", "SYN-ACK", half, "Server agrees"); }
      if (fresh) {
        if (e.proto === "h11") { step("tls", "client", "server", "ACK + ClientHello", half, "ACK finishes TCP; ClientHello lists supported ciphers"); step("tls", "server", "client", "ServerHello + certificate", half, "Server proves who it is"); step("tls", "client", "server", "Key exchange + Finished", half, "Both sides derive the session key"); step("tls", "server", "client", "Finished", half, "Encrypted channel ready after two round trips"); }
        else if (e.proto === "h2") { step("tls", "client", "server", "ACK + ClientHello + key share", half, "TLS 1.3 sends its key share up front"); step("tls", "server", "client", "ServerHello + cert + Finished", half, "Encrypted after one round trip"); }
        else { step("tls", "client", "server", "QUIC Initial + ClientHello", half, "Runs over UDP, so there is no separate TCP handshake"); step("tls", "server", "client", "Handshake + certificate", half, "Transport and encryption ready together"); }
      }
      step("http", "client", "server", e.proto === "h11" ? "GET /" : "GET / (stream 1)", half, "The request you actually wanted to send"); step("http", "server", "server", "Server working", e.srv, "Database calls, business logic, rendering"); step("http", "server", "client", "200 OK + first bytes", half, "Time to first byte ends here");
      var at = 0; plan.forEach(function (p) { p.start = at; at += p.ms; }); e.total = at;
      var scale = K.clamp(6500 / Math.max(at, 1), 3, 40); plan.forEach(function (p) { p.vd = Math.max(p.from === p.to ? 600 : 420, p.ms * scale); });   // animation time per hop, stretched so short hops stay visible
      e.plan = plan; e.playing = false; e.done = false; e.vt = 0; e.logI = -2; e.cur = null; e.land = null; summary();
    }
    function summary() {
      var by = { dns: 0, tcp: 0, tls: 0, http: 0 }, trips = 0;
      e.plan.forEach(function (p) { by[p.phase] += p.ms; if (p.from !== p.to && (p.from === "client" && p.to === "server" || p.from === "server" && p.to === "client")) trips++; });
      K.stat("n-ttfb", K.ms(e.total)); K.stat("n-trips", String(trips / 2)); K.stat("n-dns", K.ms(by.dns)); K.stat("n-setup", K.ms(by.tcp + by.tls));
      var wf = $("#wf"); wf.style.width = K.clamp(e.total / 1500 * 100, 2, 100) + "%";
      wf.innerHTML = Object.keys(by).filter(function (k) { return by[k] > 0; }).map(function (k) { return '<span style="flex:' + by[k] + ' 1 0;background:var(--c-' + k + ')"></span>'; }).join("");
      $("#wf-legend").innerHTML = Object.keys(by).map(function (k) { return '<span><i style="background:var(--c-' + k + ')"></i>' + PHASE[k] + " " + K.ms(by[k]) + "</span>"; }).join("");
      var info = []; if (e.dns === "browser") info.push("DNS answered from the browser cache: no network trip."); if (e.reuse) info.push("Connection already open, so no TCP or TLS handshake.");
      var log = $("#n-log");
      log.innerHTML = info.map(function (t) { return '<li class="info">' + t + "</li>"; }).join("") + e.plan.map(function (p, i) {
        return '<li class="step" data-i="' + i + '"><span class="lbl"><i style="background:var(--c-' + p.phase + ')"></i>' + p.label + '</span><span class="ms">' + (p.from === p.to ? "+" : "") + K.ms(p.ms) + "</span>" + (p.note ? '<span class="note">' + p.note + "</span>" : "") + "</li>";
      }).join(""); log.classList.remove("playing");
    }
    function mark(i) {   // highlight the log line for the hop that is currently animating
      if (i === e.logI) return; e.logI = i; var log = $("#n-log"); log.classList.toggle("playing", i >= 0);
      [].forEach.call(log.querySelectorAll("li.step"), function (li) { var n = +li.dataset.i; li.classList.toggle("done", i >= 0 && n < i); li.classList.toggle("now", n === i); });
    }
    function layout(w, h) {
      var cw = K.clamp(w * 0.17, 66, 108), sw = K.clamp(w * 0.155, 56, 90), y1 = h * 0.25, y2 = h * 0.7, edge = Math.max(w * 0.13, cw / 2 + 8);
      return { client: { x: edge, y: y2, w: cw, h: 42 }, server: { x: w - edge, y: y2, w: cw, h: 42 }, resolver: { x: w * 0.3, y: y1, w: sw, h: 34 }, root: { x: w * 0.515, y: y1, w: sw, h: 34 }, tld: { x: w * 0.7, y: y1, w: sw, h: 34 }, auth: { x: w - Math.max(w * 0.115, sw / 2 + 6), y: y1, w: sw, h: 34 } };
    }
    var route = function (from, to, pos) { var h = HOPS.find(function (x) { return x[0] === from && x[1] === to || x[0] === to && x[1] === from; }), pts = curve(pos[h[0]], pos[h[1]], h[2]); return h[0] === from ? pts : pts.slice().reverse(); };
    function bubble(ctx, x, y, text, col, w, h) {
      ctx.font = "600 11px " + K.FONT; var tw = ctx.measureText(text).width + 16, bx = K.clamp(x - tw / 2, 4, w - tw - 4), by = K.clamp(y, 4, h - 24);
      K.rrect(ctx, bx, by, tw, 20, 10); ctx.fillStyle = C.surface; ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.stroke(); ctx.fillStyle = C.ink; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(text, bx + tw / 2, by + 10.5);
    }
    function draw(dt) {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas); var pos = layout(w, h); e.clock += dt;
      ctx.lineWidth = 1.5; ctx.strokeStyle = C.wire;
      HOPS.forEach(function (x) { var on = x[1] === "server" || (x[1] === "resolver" ? e.dns !== "browser" : e.dns === "full"); ctx.globalAlpha = on ? 0.4 : 0.12; if (!on) ctx.setLineDash([4, 4]); K.poly(ctx, curve(pos[x[0]], pos[x[1]], x[2])); ctx.setLineDash([]); }); ctx.globalAlpha = 1;
      var cur = null, frac = 0, ms = 0;
      if (e.playing) {
        e.vt += dt * 1e3; var acc = 0;
        for (var i = 0; i < e.plan.length; i++) { var p = e.plan[i]; if (e.vt < acc + p.vd) { cur = i; frac = (e.vt - acc) / p.vd; break; } acc += p.vd; }
        if (cur === null) { e.playing = false; e.done = true; mark(e.plan.length); $("#n-go").textContent = "Send again"; }
        else { ms = e.plan[cur].start + e.plan[cur].ms * frac; mark(cur); }
        if (cur !== e.cur) { var prev = e.cur == null ? null : e.plan[e.cur]; if (prev && prev.from !== prev.to) e.land = { from: prev.from, to: prev.to, col: C["c-" + prev.phase], t: e.clock }; e.cur = cur; }   // ring where the last packet landed
      }
      var dnsDim = e.dns === "browser" ? 0.4 : 1, fullDim = e.dns === "full" ? 1 : 0.4;
      K.node(ctx, pos.client, { label: "Browser", sub: "your laptop" }); K.node(ctx, pos.server, { label: "Web server", sub: "example.com" });
      K.node(ctx, pos.resolver, { label: "Resolver", sub: "", alpha: dnsDim, stroke: C["c-dns"] }); K.node(ctx, pos.root, { label: "Root", sub: "", alpha: fullDim, stroke: C["c-dns"] });
      K.node(ctx, pos.tld, { label: ".com", sub: "", alpha: fullDim, stroke: C["c-dns"] }); K.node(ctx, pos.auth, { label: "Auth NS", sub: "", alpha: fullDim, stroke: C["c-dns"] });
      if (cur !== null) {
        var s = e.plan[cur], col = C["c-" + s.phase], at;
        if (s.from === s.to) { var k = e.vt / 500 % 1, sv = pos.server; ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.globalAlpha = 1 - k; K.rrect(ctx, sv.x - sv.w / 2 - 6 - 8 * k, sv.y - sv.h / 2 - 8 * k, sv.w + 12 + 16 * k, sv.h + 16 * k, 10); ctx.stroke(); ctx.globalAlpha = 1; at = { x: sv.x, y: sv.y - sv.h / 2 }; }   // server "working" pulse
        else { var path = route(s.from, s.to, pos); at = K.pathAt(path, frac); K.glow(ctx, at, 5, col, 1); }
        bubble(ctx, at.x, at.y - 32, s.label, col, w, h);
      }
      if (e.land && !K.reduced) { var q = (e.clock - e.land.t) / 0.5; if (q < 1) K.ring(ctx, K.pathAt(route(e.land.from, e.land.to, pos), 1), q, e.land.col, 6); else e.land = null; }
      ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
      if (e.playing) { ctx.font = "600 22px " + K.FONT; ctx.fillStyle = C.ink; ctx.fillText(Math.round(ms) + " ms", w / 2, h - 18); }
      else { ctx.font = "500 13px " + K.FONT; ctx.fillStyle = C.muted; ctx.fillText(e.done ? "First byte arrived after " + K.ms(e.total) : "Press “Send request” to watch it happen", w / 2, h - 18); }
    }
    K.range("n-rtt", function (v) { return v + " ms"; }, function (v) { e.rtt = v; $("#n-rtt-hint").textContent = v <= 20 ? "Same city (a nearby CDN edge)" : v <= 60 ? "Same country" : v <= 160 ? "Another continent, e.g. Pune to Frankfurt" : "Other side of the world, e.g. Pune to California"; build(); });
    K.seg("n-dns-seg", function (v) { e.dns = v; build(); }); K.seg("n-proto-seg", function (v) { e.proto = v; build(); });
    $("#n-reuse").addEventListener("change", function (x) { e.reuse = x.target.checked; build(); });
    K.range("n-srv", function (v) { return v + " ms"; }, function (v) { e.srv = v; build(); });
    $("#n-go").addEventListener("click", function () { e.playing = true; e.done = false; e.vt = 0; e.logI = -2; e.cur = null; e.land = null; $("#n-go").textContent = "Replay"; });
    build();
    return function (dt) { draw(dt); };
  };
})(window.Syslab);
