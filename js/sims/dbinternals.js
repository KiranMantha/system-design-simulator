/* Database internals: regional failover, B-tree vs LSM, WAL fsync, MVCC vs locks, row vs column store. */
(function (S) {
  var K = S.core, C = K.C, $ = K.qs, num = K.num;
  function label(ctx, txt, x, y, o) {
    o = o || {}; ctx.fillStyle = o.col || C.muted; ctx.font = (o.w || 500) + " " + (o.size || 10) + "px " + K.FONT;
    ctx.textAlign = o.align || "left"; ctx.textBaseline = o.base || "middle"; ctx.fillText(txt, x, y);
  }
  var bez = function (a, b, c, t) { var u = 1 - t; return { x: u * u * a.x + 2 * u * t * b.x + t * t * c.x, y: u * u * a.y + 2 * u * t * b.y + t * t * c.y }; };

  // ---- Failover: detection, promotion, DNS cache expiry, and the writes lost to async replication ----
  var REGIONS = ["Mumbai", "Singapore", "Frankfurt"], SYNC_MS = 70;
  function makeCluster(o) {
    var t = { interval: o.interval, misses: 3, promote: 3, ttl: o.ttl, mode: o.mode, lag: 1, rate: 20, now: 0, acc: 0, nextCheck: o.interval, fails: 0, primary: 0, old: 0, up: [true, true, true], phase: "ok", tFail: null, tDetect: null, tPromote: null, tDone: null, pending: [], ok: 0, failed: 0, lost: 0, hist: [], sec: { ok: 0, fail: 0, t: 0 } };
    t.moved = function () { return t.phase === "dns" ? Math.min(1, (t.now - t.tPromote) / Math.max(0.001, t.ttl)) : t.phase === "ok" ? 1 : 0; };   // share of users whose cached DNS already points at the new primary
    t.writeMs = function () { return 30 + (t.mode === "sync" ? SYNC_MS : 0); };
    t.fail = function () { if (t.phase !== "ok" || !t.up[t.primary]) return; t.up[t.primary] = false; t.old = t.primary; t.phase = "down"; t.tFail = t.now; t.tDetect = t.tPromote = t.tDone = null; t.fails = 0; };
    t.recover = function () { t.up = [true, true, true]; };
    t.outage = function () { return t.tFail == null ? 0 : (t.tDone != null ? t.tDone : t.now) - t.tFail; };
    function write() {
      var target = t.phase === "ok" || Math.random() < t.moved() ? t.primary : t.old;   // users on a stale DNS cache still hit the dead primary
      if (t.up[target] && target === t.primary) { t.ok++; t.sec.ok++; if (t.mode === "async") t.pending.push(t.now + t.lag); return true; }
      t.failed++; t.sec.fail++; return false;
    }
    t.tick = function (dt) {
      t.now += dt;
      if (t.up[t.primary]) t.pending = t.pending.filter(function (p) { return p > t.now; });   // replicated by now
      if (t.now >= t.nextCheck) { t.nextCheck += t.interval; t.fails = t.up[t.primary] ? 0 : t.fails + 1; if (t.phase === "down" && t.fails >= t.misses) { t.phase = "promoting"; t.tDetect = t.now; } }
      if (t.phase === "promoting" && t.now >= t.tDetect + t.promote) {
        var p = -1; t.up.forEach(function (u, i) { if (p < 0 && u && i !== t.old) p = i; });
        if (p >= 0) { t.lost += t.pending.length; t.pending = []; t.primary = p; t.phase = "dns"; t.tPromote = t.now; }   // writes the new primary never received are gone
      }
      if (t.phase === "dns" && t.moved() >= 1) { t.phase = "ok"; t.tDone = t.now; }
      t.acc += t.rate * dt; var res = [];
      while (t.acc >= 1) { t.acc -= 1; res.push(write()); }
      if (t.now - t.sec.t >= 1) { t.hist.push({ t: t.sec.t, ok: t.sec.ok, fail: t.sec.fail }); if (t.hist.length > 120) t.hist.shift(); t.sec = { ok: 0, fail: 0, t: t.now }; }
      return res;
    };
    return t;
  }

  S.sims.fover = function () {
    var canvas = K.canvas($("#foCanvas")), e = { check: 5, ttl: 60, mode: "async" };
    function reset() { Object.assign(e, { accum: 0, F: makeCluster({ interval: e.check, ttl: e.ttl, mode: e.mode }), dots: [], reps: [] }); show(); }
    function tick(dt) {
      var f = e.F;
      f.tick(dt).forEach(function (ok) { if (Math.random() < 0.25) e.dots.push({ to: ok ? f.primary : f.old, ok: ok, t: 0, x: 0.15 + Math.random() * 0.7 }); });
      if (f.mode === "async" && f.up[f.primary] && Math.random() < dt * 4) f.up.forEach(function (u, i) { if (i !== f.primary && u) e.reps.push({ from: f.primary, to: i, t: 0 }); });
      e.dots.forEach(function (d) { d.t += dt * 1.6; }); e.reps.forEach(function (r) { r.t += dt / Math.max(0.3, f.lag); });
      e.dots = e.dots.filter(function (d) { return d.t < 1.4; }); e.reps = e.reps.filter(function (r) { return r.t < 1 && f.up[r.from]; });
      show();
    }
    function show() {
      var f = e.F; if (!f) return;
      K.stat("fo-out", f.tFail == null ? "–" : f.outage().toFixed(0) + " s" + (f.tDone == null ? "…" : ""), f.tFail == null ? "" : f.outage() > 20 ? "bad" : "warn");
      K.stat("fo-failed", String(f.failed), f.failed ? "bad" : "good"); K.stat("fo-lost", String(f.lost), f.lost ? "bad" : "good");
      K.stat("fo-ms", f.writeMs() + " ms", f.mode === "sync" ? "warn" : "good");
      $("#fo-fail").disabled = f.phase !== "ok" || f.up.filter(Boolean).length < 2; $("#fo-recover").disabled = f.up.every(Boolean);
    }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var f = e.F, small = w < 520, y0 = 22, py = h * 0.3, nh = small ? 50 : 56, gap = small ? 8 : 16, cw = (w - 28 - 2 * gap) / 3;
      var cx = function (i) { return 14 + i * (cw + gap) + cw / 2; }, moved = f.moved();
      label(ctx, f.phase === "ok" ? "users → " + REGIONS[f.primary] : "users: " + Math.round(moved * 100) + "% now go to " + (f.phase === "dns" ? REGIONS[f.primary] : "the new primary"), w / 2, y0 - 10, { align: "center" });
      for (var i = 0; i < 14; i++) K.dot(ctx, { x: w * (0.15 + 0.7 * i / 13), y: y0 + 4 }, 3, C.muted, 0.7);
      e.dots.forEach(function (d) {
        var a = { x: w * d.x, y: y0 + 8 }, b = { x: cx(d.to) + (d.x - 0.5) * cw * 0.5, y: py }, k = Math.min(1, d.t), p = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
        if (d.ok) K.dot(ctx, p, 2.4, C.ok, 1 - Math.max(0, d.t - 1) * 2.5); else if (d.t < 1) K.dot(ctx, p, 2.4, C.bad, 0.9); else K.xmark(ctx, b, (d.t - 1) / 0.4, C.bad);
      });
      e.reps.forEach(function (r) { var a = { x: cx(r.from), y: py + nh }, b = { x: cx(r.to), y: py + nh }; K.dot(ctx, bez(a, { x: (a.x + b.x) / 2, y: py + nh + 28 }, b, r.t), 2.2, C.signal, 0.9); });
      var promoting = -1; f.up.forEach(function (u, i) { if (promoting < 0 && u && i !== f.old) promoting = i; });
      REGIONS.forEach(function (name, i) {
        var up = f.up[i], prim = i === f.primary && up;
        var sub = !up ? "DOWN" : prim ? (small ? "primary" : "primary DB · writes") : i === f.old && f.phase !== "ok" ? "" : f.phase === "promoting" && i === promoting ? "promoting…" : "replica";
        K.node(ctx, { x: cx(i), y: py + nh / 2, w: cw, h: nh }, { type: "region", label: name, sub: sub, state: up ? "ok" : "bad", tint: prim ? C.ok : C.wire, subColor: up ? prim ? C.ok : C.muted : C.bad });
      });
      label(ctx, f.mode === "async" ? "async copies (" + f.pending.length + " writes not on a replica yet)" : "sync: a write is confirmed only after a replica has it", 14, py + nh + 32, { size: 9, base: "top", col: f.mode === "async" ? C.signal : C.muted });
      var ty = py + nh + 66, x0 = 14, x1 = w - 14;
      if (f.tFail != null) {   // timeline: nobody knows → promote → DNS caches expire
        var end = Math.max(f.now, f.tDone != null ? f.tDone : f.now), span = Math.max(10, end - f.tFail), X = function (t) { return x0 + (x1 - x0) * (t - f.tFail) / span; };
        var seg = function (a, b, col, txt) {
          if (a == null) return; var z = b != null ? b : f.now;
          ctx.fillStyle = col; ctx.globalAlpha = 0.75; ctx.fillRect(X(a), ty, Math.max(1, X(z) - X(a)), 10); ctx.globalAlpha = 1;
          if (X(z) - X(a) > 40) label(ctx, txt + " " + (z - a).toFixed(0) + " s", (X(a) + X(z)) / 2, ty + 13, { align: "center", base: "top", col: C.ink, size: 9 });
        };
        seg(f.tFail, f.tDetect, C.bad, small ? "unnoticed" : "nobody knows"); seg(f.tDetect, f.tPromote, C.signal, "promote"); seg(f.tPromote, f.tDone, C.ok, small ? "DNS" : "DNS caches expire");
        label(ctx, f.tDone != null ? "failover took " + (f.tDone - f.tFail).toFixed(0) + " s" : "failover in progress…", x0, ty - 3, { base: "bottom", size: 9 });
      } else label(ctx, "Fail the primary region to time a failover.", x0, ty, { base: "top" });
      var cTop = ty + 44, cBot = h - 8; if (cBot - cTop < 24) return;
      var hist = f.hist.slice(-60), bw = (x1 - x0) / 60, max = Math.max(1, f.rate * 1.1);
      label(ctx, "requests per second: ok / failed", x1, cTop - 12, { align: "right", base: "top", size: 9 });
      hist.forEach(function (s, i) { var x = x0 + i * bw, a = (cBot - cTop) * s.ok / max, b = (cBot - cTop) * s.fail / max; ctx.globalAlpha = 0.7; ctx.fillStyle = C.ok; ctx.fillRect(x, cBot - a, bw - 1, a); ctx.fillStyle = C.bad; ctx.fillRect(x, cBot - a - b, bw - 1, b); ctx.globalAlpha = 1; });
    }
    $("#fo-fail").addEventListener("click", function () { e.F.fail(); show(); });
    $("#fo-recover").addEventListener("click", function () { e.F.recover(); show(); });
    K.seg("fo-mode", function (v) { e.mode = v; if (e.F) { e.F.mode = v; if (v === "sync") e.F.pending = []; } show(); });
    K.range("fo-check", function (v) { return v + " s"; }, function (v) { e.check = v; if (e.F) { e.F.interval = v; e.F.nextCheck = Math.min(e.F.nextCheck, e.F.now + v); } });
    K.range("fo-ttl", function (v) { return v + " s"; }, function (v) { e.ttl = v; if (e.F) e.F.ttl = v; });
    reset();
    return function (dt) { K.step(e, tick, dt); draw(); };
  };

  // ---- B-tree vs LSM tree: per-operation IO cost model, split by read/write mix ----
  function storage(kind, writeShare, bloom, levels) {   // Per-op disk work. Write ms and read ms are weighted by the mix.
    var wMs, rIO, rMs, amp;
    if (kind === "btree") { rIO = 1; wMs = 0.2; rMs = 0.1; amp = 4096 / 200; }   // random 4 KB page rewrite per write
    else { rIO = bloom ? 1.05 : levels; wMs = 0.01 + levels * 10 * 5e-4 * 0.02; rMs = rIO * 0.1; amp = levels * 10 / 2; }   // append-only writes, compaction pays later
    return { rIO: rIO, writeAmp: amp, opsPerSec: 1e3 / (writeShare * wMs + (1 - writeShare) * rMs) };
  }

  S.sims.lsm = function () {
    var canvas = K.canvas($("#lsCanvas")), ev = K.events("ls-events", "Half reads, half writes."), e = { w: 0.5, bloom: true, lv: 5, clock: 0, last: "" };
    function model() { return { bt: storage("btree", e.w), lsm: storage("lsm", e.w, e.bloom, e.lv) }; }
    function show() {
      var m = model();
      K.stat("ls-bt", num(m.bt.opsPerSec), m.bt.opsPerSec >= m.lsm.opsPerSec ? "good" : ""); K.stat("ls-lsm", num(m.lsm.opsPerSec), m.lsm.opsPerSec > m.bt.opsPerSec ? "good" : "");
      K.stat("ls-read", m.lsm.rIO.toFixed(m.lsm.rIO < 2 ? 2 : 0), m.lsm.rIO > 2 ? "bad" : "good"); K.stat("ls-amp", Math.round(m.lsm.writeAmp) + "×", "");
      var win = m.lsm.opsPerSec > m.bt.opsPerSec * 1.15 ? "lsm" : m.bt.opsPerSec > m.lsm.opsPerSec * 1.15 ? "btree" : "tie";
      if (win !== e.last) {
        e.last = win; var pct = Math.round(e.w * 100);
        ev.add(e.clock, win === "lsm" ? "At " + pct + "% writes the LSM tree handles " + (m.lsm.opsPerSec / m.bt.opsPerSec).toFixed(1) + "× more operations." : win === "btree" ? "At " + pct + "% writes the B-tree handles " + (m.bt.opsPerSec / m.lsm.opsPerSec).toFixed(1) + "× more operations." : "About even.");
      }
    }
    function draw(dt) {
      e.clock += dt; var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var m = model(), pad = 12, stack = w < 560, half = stack ? w : w / 2, step = Math.floor(e.clock * 1.5), isWrite = step % 10 < e.w * 10, hot = isWrite ? C.signal : C["c-tcp"] || C.wire;
      label(ctx, "B-tree", pad, 8, { w: 600, size: 11, col: C.ink, base: "top" });
      var treeH = stack ? (h - 60) / 2 : h - 60, ys = [30, 30 + treeH * 0.33, 30 + treeH * 0.66], cx0 = pad + (half - 2 * pad) / 2, leafW = (half - 2 * pad) / 9 - 4, leaf = step % 9, branch = Math.floor(leaf / 3);
      var node = function (x, y, ww, hh, on) { K.rrect(ctx, x, y, ww, hh, 4); ctx.fillStyle = on ? hot : (C["c-tcp"] || C.wire); ctx.globalAlpha = on ? 0.85 : 0.18; ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = on ? hot : (C["c-tcp"] || C.wire); ctx.lineWidth = on ? 2 : 1; ctx.stroke(); ctx.lineWidth = 1; };
      var bx = function (a) { return pad + (a + 0.5) * (half - 2 * pad) / 3; }, lx = function (a) { return pad + a * (leafW + 4) + 2 + leafW / 2; };
      for (var a = 0; a < 3; a++) {
        ctx.strokeStyle = a === branch ? hot : C.line; ctx.lineWidth = a === branch ? 2 : 1; ctx.beginPath(); ctx.moveTo(cx0, ys[0] + 18); ctx.lineTo(bx(a), ys[1]); ctx.stroke();
        for (var b = 0; b < 3; b++) { var on = a * 3 + b === leaf; ctx.strokeStyle = on ? hot : C.line; ctx.lineWidth = on ? 2 : 1; ctx.beginPath(); ctx.moveTo(bx(a), ys[1] + 18); ctx.lineTo(lx(a * 3 + b), ys[2]); ctx.stroke(); }
      }
      ctx.lineWidth = 1; node(cx0 - 24, ys[0], 48, 18, false); for (a = 0; a < 3; a++) node(bx(a) - 20, ys[1], 40, 18, false); for (a = 0; a < 9; a++) node(pad + a * (leafW + 4) + 2, ys[2], leafW, 22, a === leaf);
      label(ctx, "root (RAM)", cx0 + 30, ys[0] + 9, { size: 9 }); label(ctx, "inner pages (RAM)", pad, ys[1] - 3, { size: 9, base: "bottom" }); label(ctx, "leaf pages on disk", pad, ys[2] - 13, { size: 9, base: "top" });
      label(ctx, isWrite ? "write: rewrite one 4 KB page in place (random IO)" : "read: one page (upper levels cached)", pad, ys[2] + 30, { size: 9, base: "top" });
      var x = stack ? pad : half + pad, t = stack ? treeH + 40 : 8, rw = (stack ? w : half) - 2 * pad;
      label(ctx, "LSM tree", x, t, { w: 600, size: 11, col: C.ink, base: "top" });
      var rh = Math.min(22, ((stack ? h - t - 30 : h - 60) - 24) / (e.lv + 1)), isRead = !isWrite;
      K.rrect(ctx, x, t + 20, rw * 0.3, rh - 4, 4); ctx.fillStyle = isWrite ? C.signal : C.surface; ctx.globalAlpha = isWrite ? 0.8 : 1; ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = C["c-tls"] || C.wire; ctx.stroke();
      label(ctx, "memtable (RAM)", x + 4, t + 20 + (rh - 4) / 2, { size: 9, col: C.ink });
      var probe = step % e.lv;   // the level a read ends up in
      for (var l = 0; l < e.lv; l++) {
        var y = t + 20 + (l + 1) * rh, files = Math.min(12, 2 + l * 2), fw = rw / files;
        for (var f = 0; f < files; f++) {
          K.rrect(ctx, x + f * fw, y, fw - 3, rh - 5, 3);
          var col = C.surface;   // blue = read, dim = a Bloom filter skipped this level
          if (isRead && f === 0) { if (e.bloom ? l === probe : l <= probe) col = C["c-tcp"] || C.wire; else if (e.bloom && l < probe) col = C.panel; }
          var idle = col === C.surface; ctx.fillStyle = idle ? (C["c-tls"] || C.wire) : col; ctx.globalAlpha = idle ? 0.2 : col === C.panel ? 0.5 : 0.9; ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = idle ? (C["c-tls"] || C.wire) : col; ctx.stroke();
        }
        label(ctx, "L" + l, x - 2, y + (rh - 5) / 2, { size: 9, align: "right" });
      }
      label(ctx, isWrite ? "write: append to memory, flush as a new sorted file" : e.bloom ? "read: Bloom filters skip levels, about one disk read" : "read: check level after level (" + e.lv + " reads)", x, t + 20 + (e.lv + 1) * rh + 4, { size: 9, base: "top" });
      var by = h - 22, top = Math.max(m.bt.opsPerSec, m.lsm.opsPerSec), bw = w - 2 * pad - 110;
      [[m.bt.opsPerSec, "B-tree", C["c-tcp"] || C.wire], [m.lsm.opsPerSec, "LSM", C["c-tls"] || C.ok]].forEach(function (r, i) {
        var bxp = pad + i * (bw / 2 + 55), len = (bw / 2 - 60) * r[0] / top;
        label(ctx, r[1], bxp, by + 5, { size: 9 }); ctx.fillStyle = r[2]; ctx.fillRect(bxp + 40, by, len, 10); label(ctx, num(r[0]) + " ops/s", bxp + 46 + len, by + 5, { w: 600, col: C.ink });
      });
    }
    K.range("ls-w", function (v) { return v + "%"; }, function (v) { e.w = v / 100; show(); });
    K.range("ls-lv", function (v) { return String(v); }, function (v) { e.lv = v; show(); });
    $("#ls-bloom").addEventListener("change", function (ev2) { e.bloom = ev2.target.checked; ev.add(e.clock, e.bloom ? "Bloom filters on: most levels are ruled out in memory." : "Bloom filters off: a lookup may read all " + e.lv + " levels."); show(); });
    show();
    return function (dt) { draw(dt); };
  };

  // ---- WAL: durability vs throughput, fsync per commit / group commit / async ----
  function walModel(o) {
    var max, lat, lost = 0;
    if (o.mode === "every") { max = 1e3 / o.fsyncMs; lat = o.fsyncMs; }
    else if (o.mode === "group") { max = 1e3 / o.fsyncMs * 200; lat = o.fsyncMs + 2.5; }   // 200 commits share each fsync
    else { max = 8e4; lat = 0.05; lost = Math.min(o.load, max); }                           // async: up to ~1 s of acknowledged commits sit only in memory
    var queued = o.load > max;
    return { maxTps: max, latency: queued ? lat * Math.min(50, o.load / max * 5) : lat, queued: queued, lostOnCrash: lost };
  }

  S.sims.wal = function () {
    var canvas = K.canvas($("#waCanvas")), ev = K.events("wa-events", "Each commit waits for its own fsync."), e = { mode: "every", load: 2000, fs: 2, clock: 0, crashAt: null, dots: [], acc: 0, lastSync: 0, syncs: [] };
    var P = function () { return walModel({ mode: e.mode, load: e.load, fsyncMs: e.fs }); };
    function show() {
      var m = P();
      K.stat("wa-tps", num(m.maxTps), ""); K.stat("wa-lat", m.latency < 1 ? m.latency.toFixed(2) + " ms" : Math.round(m.latency) + " ms", m.latency > 20 ? "bad" : m.latency > 5 ? "warn" : "good");
      K.stat("wa-q", m.queued ? "no, queueing" : "yes", m.queued ? "bad" : "good"); K.stat("wa-lost", m.lostOnCrash ? num(m.lostOnCrash) + " commits" : "none", m.lostOnCrash ? "bad" : "good");
    }
    function draw(dt) {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var pad = 14, m = P();
      if (e.crashAt == null) {
        e.clock += dt; e.acc += dt * Math.min(30, e.load / 80);
        while (e.acc >= 1) { e.acc--; e.dots.push({ t: e.clock, y: 0.15 + Math.random() * 0.6, synced: e.mode !== "async" }); }   // a commit arrives; async mode says "committed" before the disk has it
        var every = e.mode === "every" ? 0.12 : e.mode === "group" ? 0.35 : 1.6;
        if (e.clock - e.lastSync > every) { e.lastSync = e.clock; e.dots.forEach(function (d) { d.synced = true; }); e.syncs = e.syncs.concat(e.clock).slice(-40); }
      }
      var span = 6, X = function (t) { return pad + (w - 2 * pad) * (1 - (e.clock - t) / span); };
      e.dots = e.dots.filter(function (d) { return X(d.t) > pad - 4; });
      e.syncs.forEach(function (s) { var x = X(s); if (x < pad) return; ctx.fillStyle = C["c-tls"] || C.wire; ctx.globalAlpha = 0.5; ctx.fillRect(x - 1, 20, 3, h - 70); ctx.globalAlpha = 1; });
      e.dots.forEach(function (d) { var lostDot = e.crashAt != null && !d.synced; K.dot(ctx, { x: X(d.t), y: 20 + (h - 70) * d.y }, lostDot ? 4 : 3, lostDot ? C.bad : d.synced ? C.ok : C.signal); });
      label(ctx, 'commits over the last few seconds · green = on disk · amber = told "committed", not on disk yet · purple = fsync', pad, 4, { base: "top" });
      if (e.crashAt != null) label(ctx, "POWER LOST", w / 2, h / 2 - 40, { w: 700, size: 14, col: C.bad, align: "center" });
      var by = h - 36;
      label(ctx, "wanted " + num(e.load) + "/s · disk can confirm " + num(m.maxTps) + "/s", pad, by - 2, { base: "bottom" });
      ctx.fillStyle = C.line; ctx.fillRect(pad, by, w - 2 * pad, 10); ctx.fillStyle = m.queued ? C.bad : C.ok; ctx.fillRect(pad, by, (w - 2 * pad) * Math.min(1, e.load / Math.max(e.load, m.maxTps)), 10);
      var mx = pad + (w - 2 * pad) * Math.min(1, m.maxTps / Math.max(e.load, m.maxTps)); ctx.strokeStyle = C.ink; ctx.beginPath(); ctx.moveTo(mx, by - 3); ctx.lineTo(mx, by + 13); ctx.stroke();
    }
    $("#wa-crash").addEventListener("click", function () {
      var btn = $("#wa-crash");
      if (e.crashAt != null) { e.crashAt = null; e.dots = []; btn.textContent = "Pull the power cord"; return; }
      e.crashAt = e.clock; btn.textContent = "Restart the database";
      var unsynced = e.dots.filter(function (d) { return !d.synced; }).length, m = P();
      ev.add(e.clock, unsynced || m.lostOnCrash ? "Crash. Replaying the log restores every fsynced commit; " + num(m.lostOnCrash) + " acknowledged commits from the last second are gone." : "Crash. Every acknowledged commit was in the fsynced log, so replay restores them all.");
    });
    K.seg("wa-mode", function (v) {
      e.mode = v; e.crashAt = null; e.dots = []; e.syncs = []; e.lastSync = e.clock; $("#wa-crash").textContent = "Pull the power cord";
      ev.add(e.clock, { every: "One fsync per commit: safest, slowest.", group: "Commits that arrive together share one fsync.", async: "Commits return at once; the log is fsynced every second." }[v] + " Up to " + num(P().maxTps) + " commits/s."); show();
    });
    K.range("wa-load", function (v) { return num(v) + "/s"; }, function (v) { e.load = v; show(); });
    K.range("wa-fs", function (v) { return v + " ms"; }, function (v) { e.fs = v; show(); });
    show();
    return function (dt) { draw(dt); };
  };

  // ---- MVCC vs locks: a long report next to a stream of order writes ----
  function mvccModel(o) {
    if (o.mode === "locks") return { blockedWrites: o.writesPerS * o.reportS, maxWaitS: o.reportS, deadVersions: 0, bloatPct: 0 };
    var dead = o.writesPerS * o.reportS;
    return { blockedWrites: 0, maxWaitS: 0, deadVersions: dead, bloatPct: (o.vacuum ? 0 : dead) / 1e6 * 100 };
  }

  S.sims.mvcc = function () {
    var canvas = K.canvas($("#mcCanvas")), ev = K.events("mc-events", "Press Run to start the report."), e = { mode: "mvcc", len: 60, wps: 200, vac: true, clock: 0, t: -1, writes: [], ended: false };
    var P = function () { return mvccModel({ mode: e.mode, reportS: e.len, writesPerS: e.wps, vacuum: e.vac }); };
    function show() {
      var m = P();
      K.stat("mc-block", num(m.blockedWrites), m.blockedWrites ? "bad" : "good"); K.stat("mc-wait", m.maxWaitS ? m.maxWaitS + " s" : "none", m.maxWaitS ? "bad" : "good");
      K.stat("mc-dead", num(m.deadVersions), m.deadVersions > 5e4 ? "warn" : ""); K.stat("mc-bloat", m.bloatPct ? m.bloatPct.toFixed(1) + "%" : "0%", m.bloatPct > 1 ? "bad" : "good");
      $("#mc-run").textContent = "Run the " + e.len + " s report";
    }
    function draw(dt) {
      e.clock += dt; var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var pad = 12, small = w < 560; if (e.t >= 0) e.t += dt / 6;
      var running = e.t >= 0 && e.t < 1, done = e.t >= 1;
      if (running && Math.random() < dt * Math.min(20, e.wps / 20)) e.writes.push({ t: e.t, y: Math.random() });
      if (done && !e.ended) {
        e.ended = true; var m = P();
        ev.add(e.clock, e.mode === "locks" ? "Report done. " + num(m.blockedWrites) + " orders waited up to " + e.len + " s." : "Report done. No order waited; " + num(m.deadVersions) + " old row versions were kept for it" + (e.vac ? " and vacuum removed them." : " and are still there."));
      }
      var cols = small ? 16 : 24, rows = 6, cell = Math.min((w - 2 * pad) / cols, (h * 0.5 - 20) / rows), touched = e.t < 0 ? 0 : Math.min(cols * rows, Math.floor(Math.min(e.t, 1) * cols * rows * 0.6));
      label(ctx, "orders table", pad, 4, { base: "top" });
      for (var r = 0; r < cols * rows; r++) {
        var n = r * 37 % (cols * rows), cx = pad + n % cols * cell, cy = 20 + Math.floor(n / cols) * cell, upd = r < touched && e.mode === "mvcc", cleared = done && e.vac;
        if (upd && !cleared) { ctx.fillStyle = C.muted; ctx.globalAlpha = 0.6; ctx.fillRect(cx + 4, cy + 4, cell - 4, cell - 4); ctx.globalAlpha = 1; }   // the old version, kept for the report
        K.rrect(ctx, cx + 1, cy + 1, cell - 4, cell - 4, 2); ctx.fillStyle = upd ? C.ok : C.surface; ctx.fill(); ctx.strokeStyle = C.line; ctx.stroke();
      }
      var wy = 20 + rows * cell + 30, uw = w - 2 * pad, area = h - wy - 26;
      label(ctx, "report (" + e.len + " s) and incoming orders", pad, wy - 16, { base: "top" });
      if (e.t >= 0) { K.rrect(ctx, pad, wy, uw * Math.min(1, e.t), 14, 4); ctx.fillStyle = C["c-tcp"] || C.wire; ctx.fill(); }
      e.writes.forEach(function (wr) {
        var waiting = e.mode === "locks" && !done, x = waiting ? pad + uw * Math.min(1, e.t) + 6 + wr.y * 20 : pad + uw * wr.t;   // locks: orders pile up behind the report
        K.dot(ctx, { x: x, y: wy + 24 + (area - 24) * wr.y }, 3, waiting ? C.bad : C.ok);
      });
      label(ctx, e.mode === "locks" ? "red = waiting for the report's lock" : "green = written at once; grey shadows = old versions kept for the report", pad, h - 4, { base: "bottom" });
    }
    $("#mc-run").addEventListener("click", function () { e.t = 0; e.ended = false; e.writes = []; ev.add(e.clock, "Report started: reading every order."); });
    K.seg("mc-mode", function (v) { e.mode = v; e.t = -1; e.writes = []; show(); });
    K.range("mc-len", function (v) { return v + " s"; }, function (v) { e.len = v; show(); });
    K.range("mc-wps", function (v) { return num(v) + "/s"; }, function (v) { e.wps = v; show(); });
    $("#mc-vac").addEventListener("change", function (x) { e.vac = x.target.checked; show(); });
    show();
    return function (dt) { draw(dt); };
  };

  // ---- Row store vs column store: bytes scanned for the same query ----
  function scan(store, o) {
    if (o.query === "point") return store === "row" ? { mb: 0.004, ms: 0.2 } : { mb: o.cols * 0.004, ms: o.cols * 0.15 };   // a point lookup has to touch every column file
    var mb = store === "row" ? o.rows * 200 / 1e6 : o.rows * 200 / o.cols * o.usedCols / o.compress / 1e6;                   // aggregates read only the needed, compressed columns
    return { mb: mb, ms: mb / 500 * 1e3 };
  }
  function dur(v) { return v < 1 ? v.toFixed(2) + " ms" : v < 1e3 ? Math.round(v) + " ms" : v < 6e4 ? (v / 1e3).toFixed(1) + " s" : (v / 6e4).toFixed(1) + " min"; }

  S.sims.colstore = function () {
    var canvas = K.canvas($("#csCanvas")), ev = K.events("cs-events", "Revenue per month over 100 million orders."), e = { q: "agg", rows: 100, used: 2, cmp: 5, clock: 0 };
    var P = function (store) { return scan(store, { query: e.q, rows: e.rows * 1e6, cols: 20, usedCols: e.used, compress: e.cmp }); };
    function show(log) {
      var r = P("row"), c = P("col"), x = r.ms / c.ms;
      K.stat("cs-row", dur(r.ms), r.ms > c.ms ? "bad" : "good"); K.stat("cs-col", dur(c.ms), c.ms > r.ms ? "bad" : "good");
      K.stat("cs-x", x >= 1 ? x.toFixed(x < 10 ? 1 : 0) + "× faster" : (1 / x).toFixed(1) + "× slower", x >= 1 ? "good" : "bad");
      K.stat("cs-mb", r.mb >= 1e3 ? (r.mb / 1e3).toFixed(1) + " GB" : r.mb < 1 ? Math.round(r.mb * 1e3) + " KB" : Math.round(r.mb) + " MB", "");
      if (log) ev.add(e.clock, "Row store " + dur(r.ms) + ", column store " + dur(c.ms) + ".");
      $("#cs-used").disabled = e.q === "point";
    }
    function draw(dt) {
      e.clock += dt; var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var pad = 12, stack = w < 560, gw = stack ? w - 2 * pad : (w - 3 * pad) / 2, cols = 20, rows = 8, cell = Math.min(gw / cols, stack ? ((h - 80) / 2 - 24) / rows : (h - 90) / rows), pulse = (Math.sin(e.clock * 4) + 1) / 2;
      [["row", "Row store: each row stored together"], ["col", "Column store: each column stored together"]].forEach(function (g, gi) {
        var gx = stack ? pad : pad + gi * (gw + pad), gy = stack ? 20 + gi * (rows * cell + 30) : 20;
        label(ctx, g[1], gx, gy - 4, { w: 600, col: C.ink, base: "bottom" });
        for (var y = 0; y < rows; y++) for (var x = 0; x < cols; x++) {
          var need = e.q === "point" ? y === 3 : x < e.used;   // cell the query actually wants
          var read = g[0] === "row" ? (e.q === "point" ? y === 3 : true) : (e.q === "point" ? true : x < e.used);   // cell the engine must read
          ctx.fillStyle = read ? need ? (C["c-tcp"] || C.wire) : C.signal : C.surface; ctx.globalAlpha = read ? 0.45 + 0.4 * pulse * (need ? 1 : 0.4) : 1;
          ctx.fillRect(gx + x * cell + 0.5, gy + y * cell + 0.5, cell - 1.5, cell - 1.5); ctx.globalAlpha = 1;
        }
      });
      var r = P("row"), c = P("col"), by = h - 34, top = Math.max(r.ms, c.ms), bw = w - 2 * pad - 90;
      [["row", r, C["c-tcp"] || C.wire], ["column", c, C["c-tls"] || C.ok]].forEach(function (b, i) {
        var y = by + i * 14; label(ctx, b[0], pad, y + 5); ctx.fillStyle = b[2]; ctx.fillRect(pad + 50, y, Math.max(2, bw * b[1].ms / top), 9);
      });
      label(ctx, "blue = needed · amber = read anyway", w - pad, h - 14, { align: "right", base: "top" });
    }
    K.seg("cs-q", function (v) { e.q = v; show(true); });
    K.range("cs-rows", function (v) { return v + "M"; }, function (v) { e.rows = v; show(); });
    K.range("cs-used", function (v) { return String(v); }, function (v) { e.used = v; show(); });
    K.range("cs-cmp", function (v) { return v + "×"; }, function (v) { e.cmp = v; show(); });
    show();
    return function (dt) { draw(dt); };
  };
})(window.Syslab);
