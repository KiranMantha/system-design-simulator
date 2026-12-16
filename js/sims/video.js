/* Video topics: transcoding pipeline and adaptive bitrate streaming. */
(function (S) {
  var K = S.core, C = K.C, $ = K.qs;
  function label(ctx, txt, x, y, o) { o = o || {}; ctx.fillStyle = o.col || C.muted; ctx.font = (o.w || 500) + " " + (o.size || 10) + "px " + K.FONT; ctx.textAlign = o.align || "left"; ctx.textBaseline = o.base || "middle"; ctx.fillText(txt, x, y, o.max); }
  var pct = function (x) { return Math.round(x * 100) + "%"; };

  // ---- Transcoding: a pool of workers turns each upload into four qualities ----
  var QUALITY = ["240p", "480p", "720p", "1080p"], COST = [0.2, 0.4, 0.8, 1.6];            // worker-seconds per minute of video, per quality
  function makeTranscoder(o) {
    var t = { workers: Array.from({ length: o.workers }, function () { return null; }), split: o.split, early: o.early, rate: o.rate, now: 0, acc: 0, queue: [], videos: [], next: 1, busy: 0, time: 0 };
    t.upload = function () {
      var len = 2 + Math.floor(Math.random() * 14), v = { id: t.next++, len: len, t: t.now, segs: o.split ? len : 1, cells: [], live: null, full: null };            // splitting cuts a video into one-minute pieces that run in parallel
      for (var s = 0; s < v.segs; s++) for (var q = 0; q < 4; q++) { var cell = { v: v, s: s, q: q, state: "wait", work: COST[q] * (v.len / v.segs), t: t.now }; v.cells.push(cell); t.queue.push(cell); }
      t.videos.push(v); return v;
    };
    t.setWorkers = function (n) { while (t.workers.length < n) t.workers.push(null); while (t.workers.length > n) { var j = t.workers.pop(); if (j) { j.state = "wait"; j.done = 0; t.queue.unshift(j); } } };
    var ready = function (v, maxQ) { return v.cells.every(function (c) { return c.q > maxQ || c.state === "done"; }); };
    t.tick = function (dt) {
      t.now += dt; t.time += dt * t.workers.length; t.acc += t.rate * dt; while (t.acc >= 1) { t.acc -= 1; t.upload(); }
      if (t.early) t.queue.sort(function (a, b) { return a.q - b.q || a.t - b.t; });                                  // lowest quality first so the video goes live sooner
      t.workers.forEach(function (j, i) {
        if (!j && t.queue.length) { j = t.queue.shift(); j.state = "run"; j.done = 0; t.workers[i] = j; } if (!j) return;
        t.busy += dt; j.done += dt;
        if (j.done >= j.work) { j.state = "done"; t.workers[i] = null; var v = j.v; if (v.live == null && ready(v, t.early ? 0 : 3)) v.live = t.now; if (v.full == null && ready(v, 3)) v.full = t.now; }
      });
      if (t.videos.length > 60) t.videos.splice(0, t.videos.length - 60);
    };
    t.avgLive = function () { var d = t.videos.filter(function (v) { return v.live != null; }); return d.length ? d.reduce(function (s, v) { return s + v.live - v.t; }, 0) / d.length : 0; };
    t.util = function () { return t.time ? t.busy / t.time : 0; };
    return t;
  }
  S.sims.yt = function () {
    var canvas = K.canvas($("#tcCanvas")), n = { accum: 0, split: true, early: false, workers: 6, rate: 0.2 };
    var cols = function () { return [C["c-dns"], C.wire, C["c-tls"], C["c-job"]]; };
    function reset() { n.T = makeTranscoder({ workers: n.workers, split: n.split, early: n.early, rate: n.rate }); show(); }
    function show() {
      var e = n.T; if (!e) return; var live = e.videos.filter(function (v) { return v.live != null; }).length, avg = e.avgLive();
      K.stat("tc-live", live ? avg.toFixed(1) + " s" : "–", avg > 20 ? "bad" : avg > 8 ? "warn" : "good"); K.stat("tc-q", String(e.queue.length), e.queue.length > 60 ? "bad" : e.queue.length > 20 ? "warn" : "good"); K.stat("tc-util", pct(e.util()), e.util() > 0.95 ? "warn" : ""); K.stat("tc-done", String(live));
    }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var a = n.T, small = w < 520, cs = cols(), W = a.workers.length, per = small ? Math.min(W, 4) : Math.min(W, 8), rows = Math.ceil(W / per), cw = (w - 28 - (per - 1) * 6) / per, ch = small ? 26 : 28, top = 20;
      label(ctx, "workers", 14, top - 3, { base: "bottom" }); label(ctx, "queue: " + a.queue.length + " jobs", w - 14, top - 3, { align: "right", base: "bottom" });
      a.workers.forEach(function (j, i) {
        var x = 14 + i % per * (cw + 6), y = top + Math.floor(i / per) * (ch + 5); K.rrect(ctx, x, y, cw, ch, 5); ctx.fillStyle = C.surface; ctx.fill(); ctx.strokeStyle = C.line; ctx.stroke();
        if (!j) { label(ctx, "idle", x + cw / 2, y + ch / 2, { size: 9, align: "center" }); return; }
        ctx.fillStyle = cs[j.q]; ctx.globalAlpha = 0.3; ctx.fillRect(x + 1, y + 1, (cw - 2) * Math.min(1, j.done / j.work), ch - 2); ctx.globalAlpha = 1;
        var piece = j.v.segs > 1 ? " · min " + (j.s + 1) : "", opts = ["video " + j.v.id + piece + " · " + QUALITY[j.q], "v" + j.v.id + piece + " · " + QUALITY[j.q], "v" + j.v.id + " " + QUALITY[j.q], QUALITY[j.q]]; ctx.font = "600 9px " + K.FONT;
        label(ctx, opts.filter(function (t) { return ctx.measureText(t).width < cw - 8; })[0] || QUALITY[j.q], x + cw / 2, y + ch / 2, { w: 600, size: 9, col: C.ink, align: "center" });
      });
      var y = top + rows * (ch + 5) + 8, lx = 14; QUALITY.forEach(function (q, i) { ctx.fillStyle = cs[i]; ctx.fillRect(lx, y + 2, 8, 8); label(ctx, q, lx + 11, y, { size: 9, base: "top" }); ctx.font = "500 9px " + K.FONT; lx += ctx.measureText(q).width + 22; });
      label(ctx, small ? "· column = minute" : "· each column is one minute of video", lx, y, { size: 9, base: "top" }); y += 18;
      var rh = small ? 30 : 32, fit = Math.max(1, Math.floor((h - y - 4) / rh)), lab = small ? 40 : 58, right = small ? 78 : 120;
      a.videos.slice(-fit).reverse().forEach(function (v, i) {
        var cy = y + i * rh, x0 = 14 + lab, aw = w - 28 - lab - right, unit = Math.min(14, aw / 15), qh = (rh - 8) / 4;
        label(ctx, "video " + v.id, 14, cy + rh / 2 - 6, { w: 600, col: C.ink }); label(ctx, v.len + " min", 14, cy + rh / 2 + 7, { size: 9 });
        v.cells.forEach(function (c) { var cw2 = v.segs > 1 ? unit : unit * v.len; ctx.fillStyle = c.state === "done" ? cs[c.q] : c.state === "run" ? C.signal : C.line; ctx.globalAlpha = c.state === "wait" ? 0.35 : 0.85; ctx.fillRect(x0 + c.s * unit, cy + 2 + c.q * qh, cw2 - 1, qh - 1); ctx.globalAlpha = 1; });
        if (v.full != null) label(ctx, small ? "live " + (v.live - v.t).toFixed(1) + " s" : "live after " + (v.live - v.t).toFixed(1) + " s", w - 14, cy + rh / 2, { w: 600, col: C.ok, align: "right" });
        else if (v.live != null) label(ctx, small ? "240p " + (v.live - v.t).toFixed(1) + " s" : "live in 240p after " + (v.live - v.t).toFixed(1) + " s", w - 14, cy + rh / 2, { w: 600, col: C.ok, align: "right" });
        else label(ctx, "waiting " + (a.now - v.t).toFixed(0) + " s", w - 14, cy + rh / 2, { w: 600, col: C.signal, align: "right" });
      });
    }
    K.seg("tc-split", function (v) { n.split = v === "seg"; reset(); }); K.seg("tc-early", function (v) { n.early = v === "low"; if (n.T) n.T.early = n.early; });
    K.range("tc-w", String, function (v) { n.workers = v; if (n.T) n.T.setWorkers(v); }); K.range("tc-rate", String, function (v) { n.rate = v / 60; if (n.T) n.T.rate = n.rate; });
    reset();
    return function (dt) { K.step(n, function (d) { n.T.tick(d); show(); }, K.reduced ? dt * 0.6 : dt); draw(); };
  };

  // ---- Adaptive bitrate: pick each 4-second chunk's quality from speed or buffer ----
  var LADDER = [{ q: "240p", mbps: 0.4 }, { q: "480p", mbps: 1 }, { q: "720p", mbps: 2.5 }, { q: "1080p", mbps: 5 }, { q: "4K", mbps: 15 }], SEG = 4, BUF_MAX = 30, START_BUF = 4;
  function bandwidth(t, base, bumpy) { if (!bumpy) return base; var m = t % 25; return base * (m > 14 && m < 22 ? 0.18 : 1) * (0.85 + 0.3 * Math.abs(Math.sin(t * 1.7))); }          // a tunnel every 25 s plus ripples
  function makePlayer(o) {
    var e = { mode: o.mode, bw: o.bw, bumpy: o.bumpy, now: 0, buf: 0, started: false, startAt: null, stall: 0, dl: null, est: null, segs: [], switches: 0, last: null, hist: [], sampleAt: 0, played: 0, qSum: 0 };
    function choose() {
      if (e.mode === "fixed") return LADDER.length - 1;
      if (e.mode === "buffer") { var k = Math.floor((e.buf - 5) / (20 / (LADDER.length - 1))); return Math.max(0, Math.min(LADDER.length - 1, k + 1)); }       // the fuller the buffer, the higher the quality
      var est = e.est == null ? 1 : e.est, best = 0; LADDER.forEach(function (l, i) { if (l.mbps <= est * 0.8) best = i; }); return best;                  // pick the best that fits within 80% of measured speed
    }
    e.playingQ = function () { return e.segs.length ? e.segs[Math.max(0, e.segs.length - Math.max(1, Math.ceil(e.buf / SEG)))] : null; };
    e.avgQ = function () { return e.played ? e.qSum / e.played : 0; };
    e.tick = function (dt) {
      e.now += dt; var bw = bandwidth(e.now, e.bw, e.bumpy);
      if (!e.dl && e.buf + SEG <= BUF_MAX) { var q = choose(); if (e.last != null && q !== e.last) e.switches++; e.last = q; e.dl = { q: q, left: LADDER[q].mbps * SEG, t0: e.now }; }
      if (e.dl) { e.dl.left -= bw * dt; if (e.dl.left <= 0) { var took = e.now - e.dl.t0, meas = LADDER[e.dl.q].mbps * SEG / Math.max(took, 0.05); e.est = e.est == null ? meas : e.est * 0.6 + meas * 0.4; e.buf += SEG; e.segs.push(e.dl.q); e.dl = null; } }
      if (!e.started && e.buf >= START_BUF) { e.started = true; e.startAt = e.now; }
      if (e.started) { if (e.buf > 0) { var p = Math.min(dt, e.buf); e.qSum += p * (e.playingQ() == null ? 0 : e.playingQ()); e.buf -= p; e.played += p; } else e.stall += dt; }
      if (e.now >= e.sampleAt) { e.sampleAt += 0.5; e.hist.push({ t: e.now, bw: bw, q: e.last == null ? 0 : e.last, buf: e.buf, stall: e.started && e.buf <= 0 }); if (e.hist.length > 240) e.hist.shift(); }
    };
    return e;
  }
  S.sims.abr = function () {
    var canvas = K.canvas($("#abCanvas")), i = { accum: 0, mode: "throughput", bw: 8, bumpy: false };
    var cols = function () { return [C.bad, C.signal, C["c-dns"], C.wire, C["c-tls"]]; };
    function reset() { i.P = makePlayer({ mode: i.mode, bw: i.bw, bumpy: i.bumpy }); show(); }
    function show() {
      var t = i.P; if (!t) return; var l = t.avgQ(); K.stat("ab-q", t.played ? LADDER[Math.round(l)].q : "–", l >= 2.5 ? "good" : l >= 1.5 ? "warn" : "bad"); K.stat("ab-stall", t.stall.toFixed(1) + " s", t.stall > 1 ? "bad" : "good");
      K.stat("ab-sw", String(t.switches), t.switches > 10 ? "warn" : ""); K.stat("ab-start", t.startAt == null ? "…" : t.startAt.toFixed(1) + " s", t.startAt > 3 ? "warn" : "good");
    }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var s = i.P, small = w < 520, cs = cols(), x0 = 34, x1 = w - 14, top = 18, gb = h * 0.48, WIN = 60, tmax = Math.max(WIN, s.now), X = function (t) { return x0 + (x1 - x0) * (t - (tmax - WIN)) / WIN; }, hist = s.hist, scale = Math.max(16, i.bw * 1.25), Y = function (m) { return gb - (gb - top) * Math.min(1, m / scale); };
      ctx.fillStyle = C.bad; ctx.globalAlpha = 0.15; hist.forEach(function (p) { if (p.stall) ctx.fillRect(X(p.t) - 2, top, 4, gb - top); }); ctx.globalAlpha = 1;
      var lastY = 1e9; LADDER.forEach(function (l, k) { if (l.mbps > scale) return; ctx.strokeStyle = cs[k]; ctx.globalAlpha = 0.3; ctx.setLineDash([2, 4]); ctx.beginPath(); ctx.moveTo(x0, Y(l.mbps) + 0.5); ctx.lineTo(x1, Y(l.mbps) + 0.5); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1; if (lastY - Y(l.mbps) >= 10) { label(ctx, l.q, x0 - 3, Y(l.mbps), { size: 9, col: cs[k], align: "right" }); lastY = Y(l.mbps); } });
      if (hist.length > 1) {
        ctx.strokeStyle = C.ink; ctx.lineWidth = 1.5; ctx.beginPath(); hist.forEach(function (p, k) { if (k) ctx.lineTo(X(p.t), Y(p.bw)); else ctx.moveTo(X(p.t), Y(p.bw)); }); ctx.stroke(); ctx.lineWidth = 3;
        for (var k = 1; k < hist.length; k++) { ctx.strokeStyle = cs[hist[k - 1].q]; ctx.beginPath(); ctx.moveTo(X(hist[k - 1].t), Y(LADDER[hist[k - 1].q].mbps)); ctx.lineTo(X(hist[k].t), Y(LADDER[hist[k - 1].q].mbps)); ctx.stroke(); } ctx.lineWidth = 1;
      }
      label(ctx, small ? "white = speed · thick = quality" : "white line = connection speed · thick line = quality being downloaded · red = buffering", x0, 2, { base: "top" });
      var by = gb + 28, bh = 18, B = function (sec) { return x0 + (x1 - x0) * sec / BUF_MAX; };
      label(ctx, "buffer: " + s.buf.toFixed(1) + " s of video ahead", x0, by - 3, { base: "bottom" }); label(ctx, "max " + BUF_MAX + " s", x1, by - 3, { align: "right", base: "bottom" });
      K.rrect(ctx, x0, by, x1 - x0, bh, 4); ctx.fillStyle = C.surface; ctx.fill(); ctx.strokeStyle = C.line; ctx.stroke();
      var n = Math.ceil(s.buf / SEG), chunks = s.segs.slice(s.segs.length - n), pos = 0;
      chunks.forEach(function (q, k) { var len = k === 0 ? s.buf - (n - 1) * SEG : SEG; ctx.fillStyle = cs[q]; ctx.globalAlpha = 0.8; ctx.fillRect(B(pos) + 1, by + 2, Math.max(1, B(pos + len) - B(pos) - 2), bh - 4); pos += len; });
      if (s.dl) { var f = 1 - s.dl.left / (LADDER[s.dl.q].mbps * SEG); ctx.fillStyle = cs[s.dl.q]; ctx.globalAlpha = 0.3; ctx.fillRect(B(pos) + 1, by + 2, Math.max(1, (B(pos + SEG) - B(pos)) * Math.max(0, f) - 2), bh - 4); } ctx.globalAlpha = 1;
      var py = by + bh + 14, ph = Math.max(30, h - py - 10), pw = Math.min(x1 - x0, ph * 16 / 9), px = (w - pw) / 2; K.rrect(ctx, px, py, pw, ph, 8); ctx.fillStyle = "#05070c"; ctx.fill();
      var pq = s.playingQ(), stalled = s.started && s.buf <= 0;
      if (!s.started || stalled) { ctx.strokeStyle = C.bad; ctx.lineWidth = 3; var a = s.now * 5; ctx.beginPath(); ctx.arc(w / 2, py + ph / 2 - 6, 10, a, a + Math.PI * 1.4); ctx.stroke(); ctx.lineWidth = 1; label(ctx, s.started ? "buffering…" : "starting…", w / 2, py + ph / 2 + 16, { w: 600, col: "#e8ecf3", align: "center" }); }
      else { label(ctx, LADDER[pq].q, w / 2, py + ph / 2 - (ph >= 56 ? 4 : 0), { w: 700, size: Math.min(28, ph * 0.35), col: cs[pq], align: "center" }); if (ph >= 56) label(ctx, "playing", w / 2, py + ph - 10, { size: 9, col: "#e8ecf3", align: "center" }); }
    }
    K.seg("ab-mode", function (v) { i.mode = v; reset(); }); K.seg("ab-net", function (v) { i.bumpy = v === "bumpy"; reset(); }); K.range("ab-bw", function (v) { return v + " Mbps"; }, function (v) { i.bw = v; if (i.P) i.P.bw = v; });
    reset();
    return function (dt) { K.step(i, function (d) { i.P.tick(d); show(); }, K.reduced ? dt * 0.6 : dt); draw(); };
  };
})(window.Syslab);
