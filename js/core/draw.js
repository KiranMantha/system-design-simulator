/* Canvas drawing primitives shared by all simulations (2D only). */
(function (S) {
  var K = S.core, C = K.C;

  // Wrap a <canvas> so it tracks its CSS size and device pixel ratio.
  K.canvas = function (el) {
    var g = { el: el, ctx: el.getContext("2d"), w: 0, h: 0 };
    function fit() {
      var r = el.getBoundingClientRect(), d = window.devicePixelRatio || 1;
      g.w = r.width; g.h = r.height;
      el.width = Math.max(1, Math.round(r.width * d)); el.height = Math.max(1, Math.round(r.height * d));
      g.ctx.setTransform(d, 0, 0, d, 0, 0);
    }
    if (typeof ResizeObserver === "function") new ResizeObserver(fit).observe(el);
    window.addEventListener("resize", fit);
    fit();
    return g;
  };
  // The reference site offers a 3D view; this port is 2D only, so these are no-ops.
  K.viewbar = function () { return { on: false, set: function () {} }; };

  K.rrect = function (ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath(); ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  };

  K.background = function (g) {
    var ctx = g.ctx;
    ctx.fillStyle = C.panel; ctx.fillRect(0, 0, g.w, g.h);
    ctx.strokeStyle = C.grid; ctx.lineWidth = 1; ctx.beginPath();
    for (var x = 0.5; x < g.w; x += 20) { ctx.moveTo(x, 0); ctx.lineTo(x, g.h); }
    for (var y = 0.5; y < g.h; y += 20) { ctx.moveTo(0, y); ctx.lineTo(g.w, y); }
    ctx.stroke();
  };

  var stateColor = function (s) { return s === "bad" ? C.bad : s === "warn" ? C.signal : s === "off" ? C.muted : C.ok; };
  var loadColor = function (v) { return v >= 1 ? C.bad : v > 0.7 ? C.signal : C.ok; };

  // Small line icons drawn at (x, y); `size` is the icon box in px.
  K.icon = function (ctx, type, x, y, size, col) {
    ctx.save(); ctx.translate(x, y);
    var s = size / 24; ctx.scale(s, s);
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 1.8 / Math.max(s, 0.6); ctx.lineCap = "round"; ctx.lineJoin = "round";
    var P = function (d) { ctx.stroke(new Path2D(d)); };
    switch (type) {
      case "users": P("M-4 -5a3.2 3.2 0 1 0 0.01 0M-10 8c0-4 3-6.5 6-6.5s6 2.5 6 6.5M5 -6a2.8 2.8 0 1 0 .01 0M3 1.5c3-.5 7 1.5 7 6"); break;
      case "phone": P("M-5 -10h10a1.5 1.5 0 0 1 1.5 1.5v17a1.5 1.5 0 0 1-1.5 1.5h-10a1.5 1.5 0 0 1-1.5-1.5v-17a1.5 1.5 0 0 1 1.5-1.5M-1.5 6.5h3"); break;
      case "browser": P("M-10 -8h20v16h-20zM-10 -4h20"); break;
      case "lb": P("M-10 0h6M-4 0c4 0 4-6 8-6h4M-4 0h12M-4 0c4 0 4 6 8 6h4M5 -8.5l3 2.5-3 2.5M5 -2.5l3 2.5-3 2.5M5 3.5l3 2.5-3 2.5"); break;
      case "server": P("M-9 -10h18v6h-18zM-9 -3h18v6h-18zM-9 4h18v6h-18zM-6 -7h6M-6 0h6M-6 7h6"); break;
      case "db": P("M-8 -6.5a8 3 0 1 0 16 0a8 3 0 1 0 -16 0M-8 -6.5v13a8 3 0 0 0 16 0v-13M-8 0a8 3 0 0 0 16 0"); break;
      case "cache": P("M-8 -8h16v16h-16zM-11 -4h3M-11 4h3M8 -4h3M8 4h3M-4 -11v3M4 -11v3M-4 8v3M4 8v3"); ctx.fill(new Path2D("M1.5 -5.5l-4.5 6h3.5l-1.5 5 4.5-6h-3.5z")); break;
      case "queue": P("M-10 -6h20v12h-20zM-4 -6v12M2 -6v12"); break;
      case "log": P("M-10 -9h20v18h-20zM-6 -4h12M-6 0h12M-6 4h8"); break;
      case "cdn": P("M0 -10a10 10 0 1 0 .01 0M-10 0h20M0 -10c-4 3-4 17 0 20M0 -10c4 3 4 17 0 20"); break;
      case "api": P("M-4 -9c-3 0-3 2-3 4v2c0 2-2 3-3 3c1 0 3 1 3 3v2c0 2 0 4 3 4M4 -9c3 0 3 2 3 4v2c0 2 2 3 3 3c-1 0-3 1-3 3v2c0 2 0 4-3 4"); break;
      case "pool": P("M-10 -7h5M-10 0h5M-10 7h5M-5 -7c5 0 5 7 10 7M-5 7c5 0 5-7 10-7M-5 0h10M5 0h5"); break;
      case "shard": P("M0 -10a10 10 0 1 0 .01 0M0 0v-10M0 0l8.7 5M0 0l-8.7 5"); break;
      case "lock": P("M-7 -1h14v10h-14zM-4.5 -1v-4a4.5 4.5 0 0 1 9 0v4M0 3v2"); break;
      case "region": P("M-10 9h20M-8 9v-10l5-4v14M-3 9v-15l6 3v12M3 9v-9l5 2v7"); break;
      default: P("M-8 -8h16v16h-16z");
    }
    ctx.restore();
  };

  // A labelled box: icon, title, sub-line, state dot and an optional load meter.
  K.node = function (ctx, r, o) {
    var cw = ctx.canvas.clientWidth || 1e4;
    if (r.x - r.w / 2 < 3 || r.x + r.w / 2 > cw - 3) r = { x: Math.max(r.w / 2 + 3, Math.min(cw - r.w / 2 - 3, r.x)), y: r.y, w: r.w, h: r.h };
    var x = r.x, y = r.y, w = r.w, h = r.h, st = o.state || "ok", sc = stateColor(st), tint = o.tint || C.wire;
    var left = x - w / 2, top = y - h / 2;
    ctx.save();
    if (o.alpha != null) ctx.globalAlpha = o.alpha;
    if (st === "bad" || st === "warn") { ctx.shadowColor = sc; ctx.shadowBlur = st === "bad" ? 18 : 10; }
    K.rrect(ctx, left, top, w, h, 8);
    var gr = ctx.createLinearGradient(0, top, 0, top + h); gr.addColorStop(0, C.surface); gr.addColorStop(1, C.panel);
    ctx.fillStyle = gr; ctx.fill(); ctx.shadowBlur = 0;
    ctx.lineWidth = 1.5; ctx.strokeStyle = st === "ok" ? tint : sc;
    if (o.dashed) ctx.setLineDash([4, 3]);
    ctx.stroke(); ctx.setLineDash([]);
    var stacked = w < 88 && h >= 56, isz = stacked ? Math.min(h - 36, w - 20, 34) : Math.min(h - 12, 30);
    ctx.font = "600 12px " + K.FONT;
    var tw = Math.max(ctx.measureText(o.label).width, o.sub ? (ctx.font = "500 10.5px " + K.FONT, ctx.measureText(o.sub).width) : 0) + isz + 26;
    var showIcon = stacked || (isz >= 14 && tw <= w);
    var ix = stacked ? x : left + 8 + isz / 2, iy = stacked ? top + 6 + isz / 2 : y;
    var tone = st === "ok" ? tint : sc;
    if (showIcon) {
      K.rrect(ctx, ix - isz / 2, iy - isz / 2, isz, isz, 6);
      ctx.globalAlpha = (o.alpha == null ? 1 : o.alpha) * 0.16; ctx.fillStyle = tone; ctx.fill(); ctx.globalAlpha = o.alpha == null ? 1 : o.alpha;
      K.icon(ctx, o.type, ix, iy, isz * 0.62, tone);
    }
    ctx.textBaseline = "middle"; ctx.fillStyle = st === "off" ? C.muted : C.ink;
    if (!showIcon) {
      ctx.textAlign = "center"; ctx.font = "600 12px " + K.FONT; ctx.fillText(o.label, x, o.sub ? y - 7 : y);
      if (o.sub) { ctx.font = "500 10.5px " + K.FONT; ctx.fillStyle = o.subColor || C.muted; ctx.fillText(o.sub, x, y + 8); }
    } else if (stacked) {
      ctx.textAlign = "center"; ctx.font = "600 10.5px " + K.FONT; ctx.fillText(o.label, x, top + isz + 15);
      if (o.sub && h >= isz + 36) { ctx.font = "500 9.5px " + K.FONT; ctx.fillStyle = o.subColor || C.muted; ctx.fillText(o.sub, x, top + isz + 28); }
    } else {
      var tx = left + isz + 16;
      ctx.textAlign = "left"; ctx.font = "600 12px " + K.FONT; ctx.fillText(o.label, tx, o.sub ? y - 7 : y);
      if (o.sub) { ctx.font = "500 10.5px " + K.FONT; ctx.fillStyle = o.subColor || C.muted; ctx.fillText(o.sub, tx, y + 8); }
    }
    if (o.badge && !stacked) { ctx.textAlign = "right"; ctx.font = "700 12px " + K.FONT; ctx.fillStyle = o.badgeCol || C.ink; ctx.fillText(o.badge, left + w - 18, y); }
    if (showIcon || st !== "ok") {
      ctx.beginPath(); ctx.arc(left + w - 8, top + 8, 3.2, 0, 7); ctx.fillStyle = sc; ctx.fill();
      if (st === "bad") {
        ctx.globalAlpha = (o.alpha == null ? 1 : o.alpha) * (0.35 + 0.35 * Math.sin(performance.now() / 160));
        ctx.beginPath(); ctx.arc(left + w - 8, top + 8, 6, 0, 7); ctx.fill(); ctx.globalAlpha = o.alpha == null ? 1 : o.alpha;
      }
    }
    if (o.load != null && o.meter !== false) {
      var l = Math.max(0, o.load), mw = w - 16, my = top + h - 5;
      ctx.fillStyle = C.line; K.rrect(ctx, left + 8, my, mw, 3, 1.5); ctx.fill();
      K.rrect(ctx, left + 8, my, mw * Math.min(1, l), 3, 1.5); ctx.fillStyle = loadColor(l); ctx.fill();
    }
    ctx.restore();
  };

  // Guess an icon from the node's name, then draw it.
  var GUESS = [[/load balancer|^lb/i, "lb"], [/redis|cache|memcache/i, "cache"], [/kafka|queue|broker|topic|stream|log/i, "queue"],
    [/database|db|postgres|mysql|primary|replica|shard|ledger|store|disk|table|index/i, "db"], [/cdn|edge|resolver|root|\.com|ns|dns|internet/i, "cdn"],
    [/browser|client|user|phone|app$|customer|driver|rider/i, "users"], [/gateway|api|router|proxy|nginx/i, "api"], [/region|zone|data ?cent/i, "region"],
    [/server|service|worker|node|web|backend|instance|pod|container|host|consumer|producer|monitor|leader|follower/i, "server"]];
  K.guessType = function (name) { for (var i = 0; i < GUESS.length; i++) if (GUESS[i][0].test(name)) return GUESS[i][1]; return "server"; };
  K.nodeNamed = function (ctx, r, label, sub, o) {
    o = o || {};
    var bad = o.stroke === C.bad, warn = o.stroke === C.signal;
    K.node(ctx, r, { type: o.type || K.guessType(label), label: label, sub: sub, state: bad ? "bad" : warn ? "warn" : "ok",
      tint: !bad && !warn && o.stroke && o.stroke !== C.wire ? o.stroke : null, alpha: o.alpha, dashed: o.dash, subColor: o.subColor });
  };

  // A connector between two points; `flow` (0..1) sets thickness and dash speed.
  K.edge = function (ctx, a, b, o) {
    o = o || {};
    var f = Math.max(0, Math.min(1, o.flow == null ? 0.3 : o.flow));
    ctx.save();
    ctx.globalAlpha = o.alpha != null ? o.alpha : 0.25 + 0.45 * f;
    ctx.strokeStyle = o.col || C.wire; ctx.lineWidth = 1 + f * 3; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(a.x, a.y);
    if (o.bend) { var mx = (a.x + b.x) / 2; ctx.bezierCurveTo(mx, a.y, mx, b.y, b.x, b.y); } else ctx.lineTo(b.x, b.y);
    if (o.down) ctx.setLineDash([4, 5]);
    else if (f > 0) { ctx.setLineDash([6, 8]); ctx.lineDashOffset = -(performance.now() / 40) * (0.4 + f); }
    ctx.stroke(); ctx.restore();
  };

  // Quadratic curve sampled into points; bend=0 gives a straight segment.
  K.curve = function (a, b, bend, n) {
    if (!bend) return [{ x: a.x, y: a.y }, { x: b.x, y: b.y }];
    n = n || 20;
    var dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
    var cx = (a.x + b.x) / 2 - dy / d * bend * d, cy = (a.y + b.y) / 2 + dx / d * bend * d, pts = [];
    for (var i = 0; i <= n; i++) { var t = i / n, u = 1 - t; pts.push({ x: u * u * a.x + 2 * u * t * cx + t * t * b.x, y: u * u * a.y + 2 * u * t * cy + t * t * b.y }); }
    return pts;
  };
  // Position at fraction t (0..1) along a polyline.
  K.pathAt = function (pts, t) {
    var total = 0, segs = [], i;
    for (i = 1; i < pts.length; i++) { var d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); segs.push(d); total += d; }
    var rest = K.clamp(t, 0, 1) * total;
    for (i = 0; i < segs.length; i++) {
      if (rest <= segs[i] || i === segs.length - 1) {
        var f = segs[i] ? K.clamp(rest / segs[i], 0, 1) : 1;
        return { x: pts[i].x + (pts[i + 1].x - pts[i].x) * f, y: pts[i].y + (pts[i + 1].y - pts[i].y) * f };
      }
      rest -= segs[i];
    }
    return pts[pts.length - 1];
  };
  K.poly = function (ctx, pts) { ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y); ctx.stroke(); };

  K.dot = function (ctx, p, r, col, a) { ctx.globalAlpha = a == null ? 1 : a; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill(); ctx.globalAlpha = 1; };
  // A request particle: soft halo plus a solid core.
  K.glow = function (ctx, p, r, col, a) { a = a == null ? 1 : a; ctx.globalAlpha = a * 0.2; ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.4, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill(); K.dot(ctx, p, r, col, a); };
  K.ring = function (ctx, p, t, col, r) { r = r || 5; ctx.save(); ctx.globalAlpha = K.clamp(1 - t, 0, 1) * 0.9; ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x, p.y, r + t * 14, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); };
  K.trail = function (ctx, pts, t, len, col, r) {
    for (var i = 1; i <= 6; i++) { var u = t - len * i / 6; if (u < 0) break; K.dot(ctx, K.pathAt(pts, u), r * (1 - i / 8), col, 0.4 * (1 - i / 7)); }
  };
  K.xmark = function (ctx, p, t, col) {
    ctx.save(); ctx.globalAlpha = K.clamp(1 - t, 0, 1); ctx.strokeStyle = col; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(p.x, p.y, 4 + t * 10, 0, Math.PI * 2); ctx.stroke();
    var o = 2.5 + t * 2; ctx.beginPath(); ctx.moveTo(p.x - o, p.y - o); ctx.lineTo(p.x + o, p.y + o); ctx.moveTo(p.x + o, p.y - o); ctx.lineTo(p.x - o, p.y + o); ctx.stroke(); ctx.restore();
  };
  K.text = function (ctx, x, y, str, col, size, align) {
    ctx.save(); ctx.font = "600 " + (size || 11) + "px " + K.FONT; ctx.fillStyle = col || C.ink; ctx.textAlign = align || "center"; ctx.textBaseline = "middle"; ctx.fillText(str, x, y); ctx.restore();
  };
  K.caption = function (ctx, str, col, line) {
    ctx.save(); ctx.font = "600 11px " + K.FONT; ctx.fillStyle = col || C.muted; ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillText(str, 12, 14 + (line || 0) * 16); ctx.restore();
  };
  K.box3 = function (ctx, x, y, w, h, col, a) { /* flat stand-in for the reference site's 3D block */
    ctx.save(); if (a != null) ctx.globalAlpha = a; K.rrect(ctx, x - w / 2, y - w / 2, w, w, 3); ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = "rgba(255,255,255,.25)"; ctx.stroke(); ctx.restore();
  };

  // Rolling line chart. cfg: {lines:[{key,col}], bars:{key,col}, min, fmt, ref, refLabel}
  K.chart = function (g, hist, cfg) {
    var ctx = g.ctx, w = g.w, h = g.h;
    if (!w) return;
    ctx.fillStyle = C.surface; ctx.fillRect(0, 0, w, h);
    var L = 8, R = 8, T = 16, B = 10, pw = w - L - R, ph = h - T - B, N = 60, mx = cfg.min || 50, i;
    hist.forEach(function (d) { cfg.lines.forEach(function (l) { mx = Math.max(mx, d[l.key]); }); });
    mx *= 1.15;
    ctx.strokeStyle = C.grid; ctx.lineWidth = 1; ctx.beginPath();
    for (i = 0; i <= 2; i++) { var yy = Math.round(T + ph * i / 2) + 0.5; ctx.moveTo(L, yy); ctx.lineTo(w - R, yy); }
    ctx.stroke();
    ctx.fillStyle = C.muted; ctx.font = "500 10px " + K.FONT; ctx.textBaseline = "bottom"; ctx.textAlign = "left";
    ctx.fillText((cfg.fmt || K.ms)(mx), L, T - 2); ctx.textAlign = "right"; ctx.fillText("last 60 s", w - R, T - 2);
    var X = function (k) { return L + pw * (k + N - hist.length) / (N - 1); };
    if (cfg.bars) {
      var bm = 1; hist.forEach(function (d) { bm = Math.max(bm, d[cfg.bars.key]); });
      var bw = Math.max(2, pw / N - 2);
      ctx.fillStyle = C[cfg.bars.col || "bad"]; ctx.globalAlpha = 0.55;
      hist.forEach(function (d, k) { var v = d[cfg.bars.key]; if (!v) return; var bh = Math.max(2, ph * 0.6 * v / bm); ctx.fillRect(X(k) - bw / 2, T + ph - bh, bw, bh); });
      ctx.globalAlpha = 1;
    }
    if (cfg.ref != null) {
      var ry = T + ph - ph * K.clamp(cfg.ref / mx, 0, 1);
      ctx.strokeStyle = C.muted; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(L, ry); ctx.lineTo(w - R, ry); ctx.stroke(); ctx.setLineDash([]);
      if (cfg.refLabel) { ctx.fillStyle = C.muted; ctx.textAlign = "left"; ctx.textBaseline = "bottom"; ctx.fillText(cfg.refLabel, L + 2, ry - 2); }
    }
    cfg.lines.forEach(function (l) {
      if (hist.length < 2) return;
      ctx.strokeStyle = C[l.col]; ctx.lineWidth = 2; ctx.lineJoin = "round"; ctx.beginPath();
      hist.forEach(function (d, k) { var yv = T + ph - ph * K.clamp(d[l.key] / mx, 0, 1); k ? ctx.lineTo(X(k), yv) : ctx.moveTo(X(k), yv); });
      ctx.stroke();
    });
    if (hist.length < 2) { ctx.fillStyle = C.muted; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = "500 12px " + K.FONT; ctx.fillText("Collecting data…", w / 2, h / 2 + 4); }
  };
})(window.Syslab);

/* Small shared drawing helpers added on top of the primitives above. */
(function (S) {
  var K = S.core, C = K.C;
  // Bottom-left colour key: items = [[colour, label], ...]
  K.legend = function (g, items) {
    var ctx = g.ctx, step = Math.min(110, (g.w - 20) / items.length), y = g.h - 10;
    ctx.save(); ctx.font = "500 10.5px " + K.FONT; ctx.textBaseline = "bottom"; ctx.textAlign = "left";
    items.forEach(function (it, i) { var x = 10 + i * step; K.dot(ctx, { x: x + 4, y: y - 5 }, 4, it[0]); ctx.fillStyle = C.muted; ctx.fillText(it[1], x + 12, y); });
    ctx.restore();
  };
  // Run a request particle along node centres; returns false once it has finished.
  K.runParticle = function (ctx, p, nodes, dt, colors) {
    p.t += dt;
    if (p.t >= p.dur) return false;
    var pts = p.path.map(function (n) { return nodes[n]; }), o = p.t / p.dur, pos = K.pathAt(pts, o);
    if (p.kind === "err" && o > 0.75) K.xmark(ctx, pos, (o - 0.75) / 0.25, C.bad);
    else K.glow(ctx, pos, 4, colors[p.kind], 0.95);
    return true;
  };
})(window.Syslab);
