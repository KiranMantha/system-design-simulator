/* Background work and messaging patterns: job leases, notifications, event sourcing, outbox. */
(function (S) {
  var K = S.core, C = K.C, $ = K.qs, num = K.num;
  function label(ctx, txt, x, y, o) { o = o || {}; ctx.fillStyle = o.col || C.muted; ctx.font = (o.w || 500) + " " + (o.size || 10) + "px " + K.FONT; ctx.textAlign = o.align || "left"; ctx.textBaseline = o.base || "middle"; ctx.fillText(txt, x, y); }

  // ---- Background jobs: workers take a lease; a lost lease means the job is retried (maybe twice) ----
  function makeQueue(o) {
    var q = { lease: o.lease, maxAttempts: o.maxAttempts, backoff: o.backoff, jobs: [], workers: [], done: [], dead: [], dupes: 0, nextId: 1 };
    for (var i = 0; i < o.workers; i++) q.workers.push({ id: i, up: true, job: null, until: 0 });
    q.add = function (due, work) { var j = { id: q.nextId++, due: due, work: work, attempts: 0, state: "waiting", ran: 0 }; q.jobs.push(j); return j; };
    q.tick = function (t) {
      q.workers.forEach(function (w) {
        var j = w.job; if (!j || !w.up || t < w.until) return;
        w.job = null; j.ran++; if (j.ran > 1) q.dupes++;               // finished a job that already ran elsewhere: a duplicate
        if (w.stale) { w.stale = false; return; }                         // lease was lost: the result is ignored by the queue
        j.state = "done"; q.done.push(j); q.jobs = q.jobs.filter(function (x) { return x !== j; });
        q.workers.forEach(function (o) { if (o.job === j && o !== w) o.stale = true; });
      });
      q.jobs.forEach(function (j) {
        if (j.state === "running" && t >= j.leaseEnd) {   // lease expired: assume the worker died and put the job back (or dead-letter it)
          var w = q.workers.find(function (x) { return x.job === j && !x.stale; }); if (w) { if (w.up) w.stale = true; else w.job = null; }
          if (j.attempts >= q.maxAttempts) { j.state = "dead"; q.dead.push(j); } else { j.state = "waiting"; j.due = t + q.backoff * Math.pow(2, j.attempts - 1); }
        }
      });
      q.jobs = q.jobs.filter(function (j) { return j.state !== "dead"; });
      for (var i = 0; i < q.workers.length; i++) {
        var w = q.workers[i]; if (!w.up || w.job) continue;
        var next = q.jobs.filter(function (j) { return j.state === "waiting" && j.due <= t; }).sort(function (a, b) { return a.due - b.due; })[0]; if (!next) break;
        next.state = "running"; next.attempts++; next.leaseEnd = t + q.lease; w.job = next; w.until = t + next.work;
      }
    };
    q.crash = function (i) { q.workers[i].up = false; };
    q.restart = function (i) { var w = q.workers[i]; w.up = true; if (w.job && w.job.state !== "running") w.job = null; };
    return q;
  }

  S.sims.jobs = function () {
    var canvas = K.canvas($("#jsCanvas")), e = { lease: 3, work: 1.5, rate: 1.5 }, WORKERS = 3;
    function reset() { Object.assign(e, { t: 0, accum: 0, acc: 0, s: makeQueue({ workers: WORKERS, lease: e.lease, maxAttempts: 3, backoff: 0.8 }) }); show(); }
    function tick(dt) {
      var s = e.s; e.t += dt; s.lease = e.lease; e.acc += e.rate * dt;
      while (e.acc >= 1) { e.acc -= 1; s.add(e.t, e.work * (0.7 + Math.random() * 0.6)); }
      s.tick(e.t); if (s.done.length > 500) s.done.splice(0, 250); show();
    }
    function show() {
      var s = e.s; if (!s) return; K.stat("js-done", String(s.done.length));
      var wait = s.jobs.filter(function (j) { return j.state === "waiting"; }).length; K.stat("js-wait", String(wait), wait > 10 ? "bad" : wait > 3 ? "warn" : "good");
      K.stat("js-dup", String(s.dupes), s.dupes ? "bad" : "good"); K.stat("js-dead", String(s.dead.length), s.dead.length ? "bad" : "good");
    }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var s = e.s, small = w < 520, now = e.t, pad = 12, tw = small ? w * 0.42 : w * 0.36, top = 26, rh = small ? 15 : 16;
      label(ctx, "Jobs table", pad, top - 12, { w: 600, size: 10.5 });
      var rows = Math.max(1, Math.floor((h - top - 8) / rh));
      s.jobs.slice().sort(function (a, b) { return (a.state === "running" ? -1 : 0) - (b.state === "running" ? -1 : 0) || a.due - b.due; }).slice(0, rows).forEach(function (j, i) {
        var y = top + i * rh, retry = j.attempts > 0 && j.state === "waiting";
        K.rrect(ctx, pad, y, tw, rh - 3, 4); ctx.fillStyle = j.state === "running" ? C.wire : retry ? C.signal : C.surface; ctx.globalAlpha = j.state === "running" ? 0.35 : retry ? 0.55 : 1; ctx.fill(); ctx.globalAlpha = 1;
        label(ctx, "job " + j.id, pad + 6, y + (rh - 3) / 2, { col: C.ink }); label(ctx, j.state === "running" ? "running · try " + j.attempts : j.due > now ? "retry in " + (j.due - now).toFixed(1) + " s" : retry ? "try " + (j.attempts + 1) + " due" : "due", pad + tw - 6, y + (rh - 3) / 2, { align: "right" });
      });
      if (s.jobs.length > rows) label(ctx, "+" + (s.jobs.length - rows) + " more", pad, h - 6);
      var px = pad + tw + (small ? 12 : 28), pw = w - px - 12, wh = small ? 40 : Math.max(44, Math.min(56, h * 0.62 / WORKERS));
      label(ctx, "Workers and their leases", px, top - 12, { w: 600, size: 10.5 });
      s.workers.forEach(function (wk, i) {
        var y = top + i * (wh + (small ? 6 : 8)); K.rrect(ctx, px, y, pw, wh, 8); ctx.fillStyle = C.surface; ctx.fill(); ctx.lineWidth = wk.up ? 1.5 : 2; ctx.strokeStyle = wk.up ? wk.stale ? C.signal : wk.job ? C.ok : C.wire : C.bad; if (!wk.up) ctx.setLineDash([4, 3]); ctx.stroke(); ctx.setLineDash([]);
        label(ctx, "Worker " + (i + 1), px + 8, y + (small ? 4 : 6), { w: 600, size: 11, col: C.ink, base: "top" });
        var st = wk.up ? wk.stale ? (small ? "job " + wk.job.id + ", lease lost" : "still on job " + wk.job.id + ", lease lost") : wk.job ? "job " + wk.job.id : "idle" : wk.job ? (small ? "crashed, job " + wk.job.id : "crashed holding job " + wk.job.id) : "crashed";
        label(ctx, st, small ? px + 8 : px + pw - 8, small ? y + 18 : y + 6, { col: wk.up ? wk.stale ? C.signal : C.muted : C.bad, align: small ? "left" : "right", base: "top" });
        if (wk.job) {
          var bx = px + 8, bw = pw - 16, by = y + wh - (small ? 9 : 16), prog = wk.up ? K.clamp(1 - (wk.until - now) / wk.job.work, 0, 1) : 0;
          if (!small) { K.rrect(ctx, bx, by - 9, bw, 5, 2); ctx.fillStyle = C.panel; ctx.fill(); K.rrect(ctx, bx, by - 9, bw * prog, 5, 2); ctx.fillStyle = C.wire; ctx.fill(); }
          var lease = wk.stale ? 0 : K.clamp((wk.job.leaseEnd - now) / s.lease, 0, 1);
          K.rrect(ctx, bx, by, bw, small ? 4 : 6, 2); ctx.fillStyle = C.panel; ctx.fill(); K.rrect(ctx, bx, by, bw * lease, small ? 4 : 6, 2); ctx.fillStyle = lease < 0.25 ? C.bad : C.signal; ctx.fill();
          if (!small) { label(ctx, "work", bx, by - 10, { size: 9.5, base: "bottom" }); label(ctx, "lease", bx + 34, by - 10, { size: 9.5, base: "bottom" }); }
        }
      });
      var dy = top + WORKERS * (wh + (small ? 6 : 8)) + 6;
      if (dy < h - 14) label(ctx, s.dead.length ? "Dead letters: " + s.dead.slice(-6).map(function (j) { return "job " + j.id; }).join(", ") + (s.dead.length > 6 ? "…" : "") : "Dead letters: none", px, dy, { w: 600, size: 10.5, col: s.dead.length ? C.bad : C.muted, base: "top" });
    }
    $("#js-crash").addEventListener("click", function () { var s = e.s, w = s.workers.find(function (x) { return x.up && x.job; }) || s.workers.find(function (x) { return x.up; }); if (w) s.crash(w.id); });
    $("#js-heal").addEventListener("click", function () { e.s.workers.forEach(function (w) { if (!w.up) e.s.restart(w.id); }); });
    K.range("js-lease", function (v) { return v + " s"; }, function (v) { e.lease = v; }); K.range("js-work", function (v) { return v + " s"; }, function (v) { e.work = v; }); K.range("js-rate", function (v) { return v + " /s"; }, function (v) { e.rate = v; });
    reset();
    return function (dt) { K.step(e, tick, dt); draw(); };
  };

  // ---- Notifications: per-user cap, one queue per channel, fall back from push to SMS ----
  var CHANNELS = ["push", "sms", "email"], PREFS = ["push", "push", "push", "push", "push", "email", "email", "email", "sms", "sms"];
  function makeNotifier(o) {
    var n = { cap: o.cap, window: 10, fallback: o.fallback, patience: 2, q: { push: [], sms: [], email: [] }, up: { push: true, sms: true, email: true }, rates: { push: 40, sms: 10, email: 25 }, carry: { push: 0, sms: 0, email: 0 }, sentBy: { push: 0, sms: 0, email: 0 }, capped: 0, fellBack: 0, recent: new Map() };
    n.send = function (user, channel, t) {
      var seen = (n.recent.get(user) || []).filter(function (x) { return x > t - n.window; });   // sliding 10 s window per user
      if (seen.length >= n.cap) { n.recent.set(user, seen); n.capped++; return "capped"; }
      seen.push(t); n.recent.set(user, seen); n.q[channel].push({ user: user, t: t }); return channel;
    };
    n.tick = function (dt, t) {
      CHANNELS.forEach(function (c) {
        if (!n.up[c]) { n.carry[c] = 0; return; }
        n.carry[c] += n.rates[c] * dt;
        while (n.carry[c] >= 1 && n.q[c].length) { n.carry[c] -= 1; n.q[c].shift(); n.sentBy[c]++; }
        if (!n.q[c].length) n.carry[c] = Math.min(n.carry[c], 1);
      });
      if (n.fallback && !n.up.push) while (n.q.push.length && t - n.q.push[0].t > n.patience) { n.q.sms.push(n.q.push.shift()); n.fellBack++; }   // push is down and the wait is too long: send an SMS instead
    };
    n.queued = function () { return CHANNELS.reduce(function (a, c) { return a + n.q[c].length; }, 0); };
    n.sent = function () { return CHANNELS.reduce(function (a, c) { return a + n.sentBy[c]; }, 0); };
    return n;
  }

  S.sims.notif = function () {
    var canvas = K.canvas($("#ntCanvas")), e = { rate: 25, cap: 3, fallback: true, pushUp: true }, USERS = 200, LIFE = 0.5;
    function reset() { Object.assign(e, { t: 0, accum: 0, acc: 0, n: makeNotifier({ cap: e.cap, fallback: e.fallback }), parts: [], prefs: Array.from({ length: USERS }, function () { return PREFS[Math.floor(Math.random() * PREFS.length)]; }) }); e.n.up.push = e.pushUp; show(); }
    function event() { var u = Math.floor(Math.random() * USERS), r = e.n.send(u, e.prefs[u], e.t); if (Math.random() < 0.35) e.parts.push({ k: r, t: 0 }); }
    function tick(dt) {
      var n = e.n; e.t += dt; n.cap = e.cap; n.fallback = e.fallback; n.up.push = e.pushUp; e.acc += e.rate * dt; while (e.acc >= 1) { e.acc -= 1; event(); }
      var before = {}; CHANNELS.forEach(function (c) { before[c] = n.sentBy[c]; }); n.tick(dt, e.t);
      CHANNELS.forEach(function (c) { if (n.sentBy[c] > before[c] && Math.random() < 0.5) e.parts.push({ k: "out-" + c, t: 0 }); });
      e.parts = e.parts.filter(function (p) { return (p.t += dt) < LIFE; }); show();
    }
    function show() {
      var n = e.n; if (!n) return; K.stat("nt-sent", String(n.sent())); var q = n.queued(); K.stat("nt-q", String(q), q > 100 ? "bad" : q > 20 ? "warn" : "good");
      K.stat("nt-cap", String(n.capped), n.capped ? "warn" : ""); K.stat("nt-fb", String(n.fellBack), n.fellBack ? "warn" : "");
    }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var n = e.n, small = w < 520, nw = K.clamp(w * 0.17, 60, 100), nh = small ? 34 : 40;
      var ev = { x: Math.max(w * 0.08, nw / 2 + 6), y: h * 0.5, w: nw, h: nh }, no = { x: w * 0.3, y: h * 0.5, w: nw, h: nh }, ys = [h * 0.2, h * 0.5, h * 0.8], qx = w * 0.5, qw = w * 0.2;
      var outs = CHANNELS.map(function (c, i) { return { c: c, x: w - Math.max(w * 0.09, nw / 2 + 6), y: ys[i], w: nw, h: nh }; });
      ctx.strokeStyle = C.wire; ctx.globalAlpha = 0.3; ctx.lineWidth = 1.5; K.poly(ctx, [ev, no]); outs.forEach(function (o) { K.poly(ctx, [no, { x: qx, y: o.y }]); K.poly(ctx, [{ x: qx + qw, y: o.y }, o]); }); ctx.globalAlpha = 1;
      e.parts.forEach(function (p) {
        var f = p.t / LIFE;
        if (p.k === "capped") K.dot(ctx, K.pathAt([ev, no], f), 3, C.muted, 1 - f);   // dropped by the per-user cap: fades out
        else if (p.k.indexOf("out-") === 0) { var o = outs[CHANNELS.indexOf(p.k.slice(4))]; K.glow(ctx, K.pathAt([{ x: qx + qw, y: o.y }, o], f), 3.5, C.ok, 1); }
        else { var d = outs[CHANNELS.indexOf(p.k)]; K.glow(ctx, K.pathAt([ev, no, { x: qx, y: d.y }], f), 3.5, C.wire, 1); }
      });
      K.node(ctx, ev, { label: "Events", sub: e.rate + "/s" }); K.node(ctx, no, { label: small ? "Notify" : "Notifier", sub: "cap " + e.cap + "/10 s" });
      outs.forEach(function (o) {
        var len = n.q[o.c].length, load = Math.min(1, len / 150);
        K.rrect(ctx, qx, o.y - 9, qw, 18, 5); ctx.fillStyle = C.panel; ctx.fill(); ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.stroke();
        if (len) { K.rrect(ctx, qx, o.y - 9, Math.max(4, qw * load), 18, 5); ctx.fillStyle = load > 0.6 ? C.bad : load > 0.15 ? C.signal : C.wire; ctx.fill(); }
        label(ctx, len + " queued", qx + qw / 2, o.y, { w: 600, col: C.ink, align: "center" });
        var down = o.c === "push" && !e.pushUp;
        K.node(ctx, o, { label: { push: "Push", sms: "SMS", email: "Email" }[o.c], sub: down ? small ? "down" : "provider down" : n.rates[o.c] + "/s", stroke: down ? C.bad : C.wire, dashed: down, subColor: down ? C.bad : undefined });
      });
      label(ctx, "one queue per channel", qx + qw / 2, ys[0] - 14, { align: "center", base: "bottom" });
      if (!e.pushUp && e.fallback) { ctx.strokeStyle = C.signal; ctx.setLineDash([4, 4]); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(qx - 6, ys[0]); ctx.quadraticCurveTo(qx - 26, (ys[0] + ys[1]) / 2, qx - 6, ys[1]); ctx.stroke(); ctx.setLineDash([]); }   // push → SMS fallback path
    }
    K.seg("nt-push", function (v) { e.pushUp = v === "up"; }); K.seg("nt-fb-seg", function (v) { e.fallback = v === "on"; });
    K.range("nt-cap-r", String, function (v) { e.cap = v; }); K.range("nt-rate", function (v) { return v + " /s"; }, function (v) { e.rate = v; });
    $("#nt-burst").addEventListener("click", function () { for (var i = 0; i < 300; i++) event(); });
    reset();
    return function (dt) { K.step(e, tick, dt); draw(); };
  };
})(window.Syslab);
