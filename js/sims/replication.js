/* Replication and quorums: N replicas, write quorum W, read quorum R, stale reads, read repair. */
(function (S) {
  var K = S.core, C = K.C, $ = K.qs;
  var SKEW = [1, 1.3, 3.2, 0.8, 2.2, 1.6, 0.9];   // per-replica distance factor: far replicas answer later

  function makeCluster(n) { return { replicas: Array.from({ length: n }, function () { return { up: true, ver: 0 }; }), pending: [], commits: [], committed: 0, nextVer: 1 }; }
  function settle(c, t) {   // apply the replication messages and commits that have arrived by time t
    c.pending = c.pending.filter(function (p) { if (p.at > t) return true; var r = c.replicas[p.i]; if (r.up) r.ver = Math.max(r.ver, p.ver); return false; });
    c.commits = c.commits.filter(function (x) { if (x.at > t) return true; c.committed = Math.max(c.committed, x.ver); return false; });
  }
  function write(c, t, W, delays) {
    var up = []; c.replicas.forEach(function (r, i) { if (r.up) up.push(i); });
    if (up.length < W) return { ok: false };
    var ver = c.nextVer++; up.forEach(function (i) { c.pending.push({ i: i, ver: ver, at: t + delays[i] }); });
    var lat = up.map(function (i) { return delays[i]; }).sort(function (a, b) { return a - b; })[W - 1];   // commit when the W-th fastest ack arrives
    c.commits.push({ ver: ver, at: t + lat }); return { ok: true, latency: lat, targets: up };
  }
  function read(c, R, delays, repair) {
    var up = []; c.replicas.forEach(function (r, i) { if (r.up) up.push(i); });
    if (up.length < R) return { ok: false };
    var set = up.slice(); for (var i = set.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), x = set[i]; set[i] = set[j]; set[j] = x; } set = set.slice(0, R);
    var ver = Math.max.apply(null, set.map(function (i) { return c.replicas[i].ver; }));
    var lat = set.map(function (i) { return delays[i]; }).sort(function (a, b) { return a - b; })[R - 1];
    if (repair) set.forEach(function (i) { c.replicas[i].ver = Math.max(c.replicas[i].ver, ver); });   // read repair: fix old copies we just saw
    return { ok: true, stale: ver < c.committed, latency: lat, set: set };
  }

  S.sims.rep = function () {
    var canvas = K.canvas($("#repCanvas")), chart = K.canvas($("#repChart")), ev = K.events("rep-events", "Nothing yet. Try failing a replica."), e = { n: 3, w: 2, r: 2, delay: 0.3, repair: false };
    var fresh = function () { return { w: 0, wok: 0, r: 0, rok: 0, stale: 0, wl: [], rl: [] }; }, pct = K.pct;
    function reset() { Object.assign(e, { t: 0, accum: 0, acc: 0, c: makeCluster(e.n), winT: 0, win: fresh(), hist: [], parts: [], flash: [], last: null }); ev.clear(); stats(); math(); }
    function tick(dt) {
      var c = e.c; e.t += dt; settle(c, e.t); e.acc += 6 * dt; var ops = Math.floor(e.acc); e.acc -= ops;
      var keep = K.reduced ? 0.5 : 1;
      for (var k = 0; k < ops; k++) {
        if (Math.random() < 0.35) {
          e.win.w++;
          var d = c.replicas.map(function (_, i) { return e.delay * SKEW[i] * (0.5 + Math.random()); }), r = write(c, e.t, e.w, d);
          if (r.ok) { e.win.wok++; e.win.wl.push(r.latency * 1e3 + 4); if (Math.random() < keep) r.targets.forEach(function (i) { e.parts.push({ kind: "w", i: i, t: 0, dur: 0.3 + Math.min(1.6, d[i] * 1.2) }); }); }
          else if (Math.random() < keep) e.parts.push({ kind: "x", t: 0, dur: 0.6 });
        } else {
          e.win.r++;
          var rd = c.replicas.map(function (_, i) { return (0.004 + Math.random() * 0.012) * SKEW[i]; }), q = read(c, e.r, rd, e.repair);
          if (q.ok) { e.win.rok++; e.win.rl.push(q.latency * 1e3 + 2); if (q.stale) e.win.stale++; if (Math.random() < keep) q.set.forEach(function (i) { e.parts.push({ kind: q.stale ? "s" : "r", i: i, t: 0, dur: 0.7 }); }); if (q.stale) e.flash.push({ t: 0 }); }
          else if (Math.random() < keep) e.parts.push({ kind: "x", t: 0, dur: 0.6 });
        }
      }
      e.winT += dt;
      if (e.winT >= 1) {
        e.winT -= 1; var w = e.win;
        e.last = { wok: w.w ? w.wok / w.w : 1, rok: w.r ? w.rok / w.r : 1, stale: w.rok ? w.stale / w.rok : 0, wl: K.p95(w.wl), rl: K.p95(w.rl) };
        e.hist.push({ stale: e.last.stale * 100, rej: w.w - w.wok + (w.r - w.rok) }); if (e.hist.length > 60) e.hist.shift(); e.win = fresh(); stats();
      }
    }
    function stats() {
      var a = e.last; if (!a) { ["rep-wok", "rep-wl", "rep-rl", "rep-stale", "rep-rok"].forEach(function (id) { K.stat(id, "–"); }); return; }
      K.stat("rep-wok", pct(a.wok), a.wok < 0.99 ? "bad" : "good"); K.stat("rep-wl", K.ms(a.wl), a.wl > 800 ? "warn" : ""); K.stat("rep-rl", K.ms(a.rl));
      K.stat("rep-stale", pct(a.stale) + (a.stale > 0 && a.stale < 0.01 ? " (<1%)" : ""), a.stale > 0.05 ? "bad" : a.stale > 0 ? "warn" : "good"); K.stat("rep-rok", pct(a.rok), a.rok < 0.99 ? "bad" : "good");
    }
    function math() {
      var strong = e.r + e.w > e.n, up = e.c ? e.c.replicas.filter(function (p) { return p.up; }).length : e.n, fw = e.n - e.w, fr = e.n - e.r;
      $("#rep-math").innerHTML = '<div class="qm-eq ' + (strong ? "good" : "warn") + '">R + W = ' + (e.r + e.w) + (strong ? " &gt; " : " ≤ ") + "N = " + e.n + "</div><p>" +
        (strong ? "Every read overlaps the latest successful write in at least one replica, so reads are never stale." : "A read can miss every replica that has the latest write, so stale reads are possible.") +
        '</p><ul class="tips"><li>Writes survive <b>' + fw + "</b> failed replica" + (fw === 1 ? "" : "s") + "; reads survive <b>" + fr + "</b>.</li><li>Replicas up now: <b>" + up + " of " + e.n + "</b>.</li></ul>";
    }
    function draw(dt) {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var cl = { x: K.clamp(w * 0.12, 48, 90), y: h / 2, w: K.clamp(w * 0.17, 70, 104), h: 44 }, co = { x: w * 0.42, y: h / 2, w: K.clamp(w * 0.2, 84, 128), h: 48 };
      var n = e.c.replicas.length, rw = K.clamp(w * 0.3, 96, 180), rx = w - rw - 10, gap = n > 5 ? 5 : 8, rh = Math.min(42, (h - 24 - gap * (n - 1)) / n), top = (h - (n * rh + (n - 1) * gap)) / 2;
      var cy = function (i) { return top + i * (rh + gap) + rh / 2; }, pt = function (i) { return { x: rx, y: cy(i) }; };
      ctx.strokeStyle = C.wire; ctx.lineWidth = 1.5; ctx.globalAlpha = 0.35; K.poly(ctx, [cl, co]);
      for (var i = 0; i < n; i++) { ctx.globalAlpha = e.c.replicas[i].up ? 0.3 : 0.1; K.poly(ctx, [co, pt(i)]); } ctx.globalAlpha = 1;
      var col = { w: C.wire, r: C.ok, s: C.signal, x: C.bad };
      e.parts = e.parts.filter(function (p) {
        p.t += dt; if (p.t >= p.dur) return false; var u = p.t / p.dur;
        if (p.kind === "x") { var pos = K.pathAt([cl, co], Math.min(1, u * 1.5)); if (u > 0.7) K.xmark(ctx, pos, (u - 0.7) / 0.3, col.x); else K.glow(ctx, pos, 4, col.x, 1); return true; }
        if (p.i >= n) return false;
        K.glow(ctx, K.pathAt(p.kind === "w" ? [co, pt(p.i)] : [co, pt(p.i), co], u), 3.8, col[p.kind], 1); return true;
      });
      K.node(ctx, cl, { label: "Clients", sub: "reads + writes", type: "users" }); K.node(ctx, co, { label: "Coordinator", sub: "W=" + e.w + "  R=" + e.r, type: "api" });
      var latest = e.c.committed;
      e.c.replicas.forEach(function (r, i) {
        var y = cy(i) - rh / 2, behind = latest - r.ver;
        K.rrect(ctx, rx, y, rw, rh, 7); ctx.fillStyle = C.surface; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = r.up ? behind > 0 ? C.signal : C.ok : C.bad; if (!r.up) ctx.setLineDash([4, 3]); ctx.stroke(); ctx.setLineDash([]);
        var f = rh < 26 ? 10.5 : 12; ctx.font = "700 " + f + "px " + K.FONT; ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillStyle = r.up ? C.ink : C.bad; ctx.fillText("Replica " + (i + 1), rx + 8, cy(i));
        ctx.textAlign = "right"; ctx.font = "600 " + (f - 0.5) + "px " + K.FONT; ctx.fillStyle = r.up ? behind > 0 ? C.signal : C.muted : C.bad; ctx.fillText(r.up ? behind > 0 ? "v" + r.ver + " (" + behind + " behind)" : "v" + r.ver : "down", rx + rw - 8, cy(i));
      });
      e.flash = e.flash.filter(function (f) { return (f.t += dt) < 0.6; });
      ctx.textAlign = "center"; ctx.textBaseline = "top"; ctx.font = "600 12px " + K.FONT; ctx.fillStyle = C.ink; ctx.fillText("Latest committed: v" + latest, co.x, co.y + co.h / 2 + 10);
      if (e.flash.length) { ctx.fillStyle = C.signal; ctx.fillText("Stale read returned!", co.x, co.y + co.h / 2 + 28); }
      K.chart(chart, e.hist, { lines: [{ key: "stale", col: "signal" }], bars: { key: "rej" }, min: 10, fmt: function (v) { return Math.round(v) + "%"; } });
    }
    K.seg("rep-n", function (v) {
      e.n = +v; e.c = makeCluster(e.n);
      ["rep-w", "rep-r"].forEach(function (id) { var s = $("#" + id); s.max = e.n; if (+s.value > e.n) s.value = e.n; s.dispatchEvent(new Event("input")); });   // quorums cannot exceed N
      ev.add(e.t, "New cluster with " + e.n + " replicas");
    });
    K.range("rep-w", String, function (v) { e.w = v; if (e.c) math(); });
    K.range("rep-r", String, function (v) { e.r = v; if (e.c) math(); });
    K.range("rep-delay", function (v) { return v + " ms"; }, function (v) { e.delay = v / 1e3; });
    $("#rep-repair").addEventListener("change", function (x) { e.repair = x.target.checked; ev.add(e.t, e.repair ? "Read repair on: a read that sees an old copy fixes it on the spot" : "Read repair off"); });
    $("#rep-fail").addEventListener("click", function () {
      var up = []; e.c.replicas.forEach(function (r, i) { if (r.up) up.push(i); }); if (!up.length) return;
      var i = up[up.length - 1], left = up.length - 1; e.c.replicas[i].up = false;
      ev.add(e.t, "Replica " + (i + 1) + " failed. " + left + " of " + e.n + " up: " + (left < e.w ? "writes now rejected" : "writes still reach W") + ", " + (left < e.r ? "reads now rejected" : "reads still reach R")); math();
    });
    $("#rep-heal").addEventListener("click", function () {
      var n = 0; e.c.replicas.forEach(function (r, i) { if (!r.up) { r.up = true; e.c.pending.push({ i: i, ver: e.c.committed, at: e.t + 1.5 }); n++; } });   // anti-entropy catch-up
      if (n) { ev.add(e.t, n + " replica" + (n > 1 ? "s" : "") + " back. They catch up from the others (anti-entropy) in about 1.5 s"); math(); }
    });
    $("#rep-reset").addEventListener("click", reset);
    reset();
    return function (dt) { K.step(e, tick, dt); draw(dt); };
  };
})(window.Syslab);
