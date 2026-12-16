/* Scaling data: load balancing, caching, pooling, eviction, sharding, replication, consensus, databases. */
(function (S) {
  var K = S.core, C = K.C, $ = K.qs, fmt = K.ms;

  // ---- Caching: cache-aside with a real key store, TTLs and a database backlog ----
  S.sims.be = function () {
    var canvas = K.canvas($("#beCanvas")), chart = K.canvas($("#beChart"));
    var RPS = [10, 25, 50, 100, 200, 300, 500, 750, 1000], KEYS = [100, 1000, 10000, 100000];
    var a = { rps: 100, cache: true, ttl: 10, keys: 1000, hot: true, dbCap: 200 };
    var newWindow = function () { return { hit: 0, miss: 0, err: 0, lat: [], db: 0 }; };

    function reset() {
      Object.assign(a, { t: 0, acc: 0, accum: 0, store: new Map(), backlog: 0, rho: 0, winT: 0, w: newWindow(), hist: [], parts: [], last: null });
      showStats();
    }
    // One simulated slice: draw the requests that arrive, serve each from cache or database.
    function tick(dt) {
      a.t += dt;
      a.backlog = Math.max(0, a.backlog - a.dbCap * dt);
      a.acc += a.rps * dt;
      var n = Math.floor(a.acc); a.acc -= n;
      var sample = Math.min(1, (K.reduced ? 10 : 22) / a.rps), dbThisTick = 0;
      for (var i = 0; i < n; i++) {
        var key = a.hot ? Math.floor(a.keys * Math.pow(Math.random(), 4)) : Math.floor(Math.random() * a.keys);
        var kind = null, ms = 0;
        if (a.cache && a.store.get(key) > a.t) { kind = "hit"; ms = 2 + Math.random() * 3; a.w.hit++; }
        if (!kind) {
          if (a.backlog >= a.dbCap * 1.5) { kind = "err"; a.w.err++; }
          else {
            a.backlog += 1; dbThisTick++; a.w.db++; a.w.miss++;
            kind = a.cache ? "miss" : "db";
            ms = 6 + Math.random() * 8 + 12 * (1 / (1 - Math.min(a.rho, 0.95)) - 1) + a.backlog / a.dbCap * 1000;
            if (a.cache) a.store.set(key, a.t + a.ttl);
          }
        }
        if (kind !== "err") a.w.lat.push(ms);
        if (Math.random() < sample) a.parts.push({ kind: kind, t: 0, dur: kind === "hit" ? 1.1 : kind === "err" ? 1.2 : 1.7 + Math.min(ms, 2000) / 1000, path: PATH[kind] });
      }
      a.rho = a.rho * 0.9 + 0.1 * (dbThisTick / (a.dbCap * dt));
      a.winT += dt;
      if (a.winT >= 1) { a.winT -= 1; closeWindow(); }
    }
    function closeWindow() {
      var w = a.w, total = w.hit + w.miss + w.err, cached = 0;
      a.store.forEach(function (exp, k) { if (exp > a.t) cached++; else a.store.delete(k); });
      a.last = { hr: a.cache && total ? w.hit / total : 0, avg: K.mean(w.lat), p95: K.p95(w.lat), db: w.db, err: w.err, cached: cached };
      a.hist.push({ avg: a.last.avg, p95: a.last.p95, err: w.err });
      if (a.hist.length > 60) a.hist.shift();
      a.w = newWindow(); showStats();
    }
    function showStats() {
      var l = a.last;
      if (!l) { ["b-hit", "b-avg", "b-p95", "b-db", "b-err"].forEach(function (id) { K.stat(id, "–"); }); return; }
      K.stat("b-hit", a.cache ? K.pct(l.hr) : "off", a.cache ? (l.hr > 0.8 ? "good" : l.hr < 0.4 ? "warn" : "") : "");
      K.stat("b-avg", fmt(l.avg), l.avg > 500 ? "bad" : l.avg > 150 ? "warn" : "");
      K.stat("b-p95", fmt(l.p95), l.p95 > 1000 ? "bad" : l.p95 > 300 ? "warn" : "");
      var d = l.db / a.dbCap;
      K.stat("b-db", K.pct(d), d >= 1 ? "bad" : d > 0.75 ? "warn" : "");
      K.stat("b-err", String(l.err), l.err ? "bad" : "");
    }

    var PATH = { hit: ["clients", "api", "cache", "api", "clients"], miss: ["clients", "api", "cache", "api", "db", "api", "clients"], db: ["clients", "api", "db", "api", "clients"], err: ["clients", "api", "db"] };
    var COLORS = { hit: C.ok, miss: C.signal, db: C.signal, err: C.bad };
    function layout(w, h) {
      var nw = K.clamp(w * 0.2, 72, 140), nh = w < 560 ? 74 : 52, right = w - Math.max(w * 0.17, nw / 2 + 10);
      return { clients: { x: Math.max(w * 0.1, nw / 2 + 8), y: h * 0.5, w: nw, h: nh }, api: { x: w * 0.4, y: h * 0.5, w: nw, h: nh },
        cache: { x: right, y: h * 0.22, w: nw, h: nh }, db: { x: right, y: h * 0.76, w: nw, h: nh } };
    }

    function draw(dt) {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h;
      if (!w) return;
      K.background(canvas);
      var L = layout(w, h), last = a.last, hr = last ? last.hr : 0, dbLoad = last ? last.db / a.dbCap : 0;
      K.edge(ctx, L.clients, L.api, { flow: 0.6 });
      K.edge(ctx, L.api, L.cache, { flow: a.cache ? 0.3 + 0.7 * hr : 0, down: !a.cache, col: C.ok, alpha: a.cache ? undefined : 0.2 });
      K.edge(ctx, L.api, L.db, { flow: Math.min(1, dbLoad), col: dbLoad >= 1 ? C.bad : C.wire });
      a.parts = a.parts.filter(function (p) { return K.runParticle(ctx, p, L, dt, COLORS); });
      K.node(ctx, L.clients, { type: "users", label: "Clients", sub: K.num(a.rps) + " req/s" });
      K.node(ctx, L.api, { type: "server", label: w < 560 ? "API" : "API server", sub: "cache-aside" });
      K.node(ctx, L.cache, { type: "cache", label: w < 560 ? "Redis" : "Redis cache", state: a.cache ? "ok" : "off", alpha: a.cache ? 1 : 0.5, dashed: !a.cache,
        sub: a.cache ? (last ? (w < 560 ? K.pct(hr) + " hits" : K.num(last.cached) + " items · " + K.pct(hr) + " hits") : "warming up") : "turned off" });
      K.node(ctx, L.db, { type: "db", label: "Database", sub: (last ? last.db : 0) + " / " + a.dbCap + " q/s", state: dbLoad >= 1 ? "bad" : dbLoad > 0.75 ? "warn" : "ok", load: dbLoad, subColor: dbLoad >= 1 ? C.bad : C.muted });
      if (a.backlog > a.dbCap * 0.25) {
        ctx.fillStyle = C.bad; ctx.font = "600 11px " + K.FONT; ctx.textAlign = "center"; ctx.textBaseline = "top";
        ctx.fillText(Math.round(a.backlog) + " queries waiting", L.db.x, L.db.y + L.db.h / 2 + 12);
      }
      K.legend(canvas, [[C.ok, "cache hit"], [C.signal, "goes to database"], [C.bad, "timed out"]]);
      K.chart(chart, a.hist, { lines: [{ key: "avg", col: "wire" }, { key: "p95", col: "signal" }], bars: { key: "err" } });
    }

    K.range("b-rps", function (i) { return RPS[i] + " req/s"; }, function (i) { a.rps = RPS[i]; });
    $("#b-cache").addEventListener("change", function (e) { a.cache = e.target.checked; if (!a.cache) a.store.clear(); });
    K.range("b-ttl", function (v) { return v + " s"; }, function (v) { a.ttl = v; });
    K.range("b-keys", function (i) { return K.num(KEYS[i]); }, function (i) { a.keys = KEYS[i]; });
    K.seg("b-pattern", function (v) { a.hot = v === "hot"; });
    K.range("b-dbcap", function (v) { return v + " queries/s"; }, function (v) { a.dbCap = v; });
    $("#b-flush").addEventListener("click", function () { a.store.clear(); });   // every next request misses
    $("#b-reset").addEventListener("click", reset);
    reset();
    return function (dt) { K.step(a, tick, dt); draw(dt); };
  };


  // ---- Load balancing: servers of different speeds, three algorithms, health checks, auto-scaling ----
  S.sims.sc = function () {
    var canvas = K.canvas($("#scCanvas")), chart = K.canvas($("#scChart"));
    var RPS = [50, 100, 200, 300, 400, 600, 800, 1000, 1500, 2000, 3000, 4000, 5000];
    var SPEED = [1, 0.6, 1.25, 0.9, 1.1, 0.7, 1, 1.3, 0.8, 1.15, 0.9, 1.2];
    var ALGO = { rr: "round robin", lc: "least connections", random: "random" };
    var a = { rps: 600, cap: 250, algo: "rr", auto: false }, events = K.events("s-events", "Nothing yet. Try a spike or crash a server.");
    var newWindow = function () { return { inn: 0, ok: 0, err: 0, lat: [] }; };

    function reset() {
      Object.assign(a, { t: 0, acc: 0, accum: 0, rr: -1, servers: [], nextId: 1, spikeUntil: 0, winT: 0, w: newWindow(), hist: [], hot: 0, cold: 0, parts: [], last: null });
      events.clear();
      for (var i = 0; i < 3; i++) addServer(false);
      showStats();
    }
    function addServer(booting) {
      var id = a.nextId++, sv = { id: id, name: "web-" + id, speed: SPEED[(id - 1) % SPEED.length], q: 0, alive: true, inRot: !booting, boot: booting ? a.t + 4 : 0, dead: 0, drain: false, ta: 0, rho: 0, gone: 0 };
      a.servers.push(sv); return sv;
    }
    function pick(pool) {
      if (!pool.length) return null;
      if (a.algo === "rr") { a.rr = (a.rr + 1) % pool.length; return pool[a.rr]; }
      if (a.algo === "lc") { var b = pool[0]; pool.forEach(function (s) { if (s.q < b.q) b = s; }); return b; }
      return pool[Math.floor(Math.random() * pool.length)];
    }
    function tick(dt) {
      a.t += dt;
      var mult = a.t < a.spikeUntil ? 3 : 1;
      a.servers.forEach(function (s) { if (s.boot && a.t >= s.boot) { s.boot = 0; s.inRot = true; events.add(a.t, s.name + " finished starting and joined the pool"); } });
      var pool = a.servers.filter(function (s) { return s.inRot; });
      a.acc += a.rps * mult * dt;
      var n = Math.floor(a.acc); a.acc -= n;
      var sample = Math.min(1, (K.reduced ? 12 : 28) / (a.rps * mult));
      for (var i = 0; i < n; i++) {
        var s = pick(pool), kind;
        a.w.inn++;
        if (!s) { kind = "none"; a.w.err++; }
        else {
          s.ta++;
          if (!s.alive) { kind = "dead"; a.w.err++; }
          else {
            var cap = a.cap * s.speed;
            if (s.q >= cap * 0.8) { kind = "drop"; a.w.err++; }
            else {
              var ms = 15 + Math.random() * 10 + 15 * (1 / (1 - Math.min(s.rho, 0.95)) - 1) + s.q / cap * 1000;
              s.q += 1; a.w.ok++; a.w.lat.push(ms); kind = "ok";
            }
          }
        }
        if (Math.random() < sample) a.parts.push({ s: s, kind: kind, t: 0, dur: kind === "ok" ? 0.9 : 1.1 });
      }
      a.servers.forEach(function (s) {
        var cap = a.cap * s.speed;
        if (s.alive) s.q = Math.max(0, s.q - cap * dt);
        s.rho = s.rho * 0.92 + 0.08 * (s.ta / (cap * dt)); s.ta = 0;
      });
      a.winT += dt;
      if (a.winT >= 1) { a.winT -= 1; closeWindow(); }
    }
    function closeWindow() {
      a.servers.forEach(function (s) {
        if (!s.alive && s.inRot && a.t - s.dead >= 2) { s.inRot = false; s.gone = a.t + 2; events.add(a.t, "Health checks failed for " + s.name + ", so the load balancer took it out of rotation"); }
      });
      a.servers = a.servers.filter(function (s) {
        if (s.gone && a.t >= s.gone) return false;
        if (s.drain && s.q < 0.5) { events.add(a.t, s.name + " finished its last requests and shut down"); return false; }
        return true;
      });
      var live = a.servers.filter(function (s) { return s.inRot && s.alive; });
      var capacity = live.reduce(function (t, s) { return t + a.cap * s.speed; }, 0), load = capacity ? a.w.inn / capacity : 9;
      if (a.auto) {
        var active = a.servers.filter(function (s) { return s.alive && !s.drain; }).length, booting = a.servers.some(function (s) { return s.boot; });
        if (load > 0.75) { a.hot++; a.cold = 0; } else if (load < 0.3) { a.cold++; a.hot = 0; } else { a.hot = 0; a.cold = 0; }
        if (a.hot >= 2 && active < 12) {
          var add = Math.min(4, 12 - active, Math.ceil(a.w.inn / (a.cap * 0.65)) - active);
          if (add > 0) { var names = []; for (var i = 0; i < add; i++) names.push(addServer(true).name); events.add(a.t, "Pool at " + K.pct(Math.min(load, 9.99)) + " of capacity, so the auto-scaler is starting " + names.join(", ")); }
          a.hot = 0;
        }
        if (a.cold >= 5 && live.length > 1 && !booting) {
          var last = live[live.length - 1]; last.inRot = false; last.drain = true; a.cold = 0;
          events.add(a.t, "Pool only at " + K.pct(load) + " of capacity, so the auto-scaler is draining " + last.name);
        }
      }
      var w = a.w;
      a.last = { inn: w.inn, ok: w.ok, err: w.err, errPct: w.inn ? w.err / w.inn : 0, avg: K.mean(w.lat), p95: K.p95(w.lat), live: live.length };
      a.hist.push({ avg: a.last.avg, p95: a.last.p95, err: w.err }); if (a.hist.length > 60) a.hist.shift();
      a.w = newWindow(); showStats();
    }
    function showStats() {
      var count = a.servers.filter(function (s) { return s.alive && !s.drain; }).length;
      $("#s-count").textContent = count; $("#s-plus").disabled = count >= 12;
      var l = a.last;
      if (!l) { ["s-in", "s-ok", "s-err", "s-p95", "s-live"].forEach(function (id) { K.stat(id, "–"); }); return; }
      K.stat("s-in", K.num(l.inn)); K.stat("s-ok", K.num(l.ok));
      K.stat("s-err", l.err ? K.pct(l.errPct) + (l.errPct < 0.01 ? " (<1%)" : "") : "0%", l.errPct > 0.05 ? "bad" : l.err ? "warn" : "good");
      K.stat("s-p95", fmt(l.p95), l.p95 > 600 ? "bad" : l.p95 > 200 ? "warn" : ""); K.stat("s-live", String(l.live));
    }

    function draw(dt) {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h;
      if (!w) return;
      K.background(canvas);
      var mult = a.t < a.spikeUntil ? 3 : 1, sv = a.servers;
      var users = { x: Math.max(w * 0.09, K.clamp(w * 0.16, 64, 118) / 2 + 8), y: h / 2, w: K.clamp(w * 0.16, 64, 118), h: w < 560 ? 74 : 52 };
      var lb = { x: w * 0.34, y: h / 2, w: K.clamp(w * 0.2, 74, 142), h: w < 560 ? 74 : 52 };
      var colX = Math.max(w * 0.56, lb.x + lb.w / 2 + 30), colW = w - colX - 10;
      var rows = Math.max(sv.length, 4), gap = sv.length > 8 ? 4 : 6, rh = Math.min(36, (h - 24 - gap * (rows - 1)) / rows), total = sv.length * rh + (sv.length - 1) * gap, y0 = (h - total) / 2;
      sv.forEach(function (s, i) { s._y = y0 + i * (rh + gap) + rh / 2; });
      K.edge(ctx, users, lb, { flow: 0.3 + 0.7 * Math.min(1, a.rps * mult / Math.max(1, a.cap * Math.max(1, sv.length))), col: mult > 1 ? C.signal : C.wire });
      sv.forEach(function (s) { K.edge(ctx, lb, { x: colX, y: s._y }, { flow: s.inRot ? Math.min(1, s.rho || 0) : 0, down: !s.inRot, col: s.alive ? (s.rho >= 1 ? C.bad : C.wire) : C.bad, alpha: s.inRot ? undefined : 0.25 }); });
      a.parts = a.parts.filter(function (p) {
        p.t += dt;
        if (p.t >= p.dur || (p.s && sv.indexOf(p.s) < 0)) return false;
        var pts = p.kind === "none" ? [users, lb] : [users, lb, { x: colX, y: p.s._y }], o = p.t / p.dur, col = p.kind === "ok" ? C.ok : C.bad, fade = p.kind !== "ok" && o > 0.8 ? 1 - (o - 0.8) / 0.2 : 1;
        var pos = K.pathAt(pts, Math.min(o / 0.85, 1));
        if (p.kind !== "ok" && o > 0.8) K.xmark(ctx, pos, (o - 0.8) / 0.2, col); else K.glow(ctx, pos, 3.6, col, fade);
        return true;
      });
      K.node(ctx, users, { type: "users", label: "Users", sub: K.num(a.rps * mult) + " req/s", state: mult > 1 ? "warn" : "ok", subColor: mult > 1 ? C.signal : C.muted });
      K.node(ctx, lb, { type: "lb", label: w < 560 ? "LB" : "Load balancer", sub: { rr: "round robin", lc: "least conn.", random: "random" }[a.algo] });
      sv.forEach(function (s) {
        var rho = s.rho, state = s.alive ? (s.boot || s.drain ? "off" : rho >= 1 ? "bad" : rho > 0.7 ? "warn" : "ok") : "bad";
        var badge = s.alive ? (s.boot ? "starting " + Math.max(0, Math.ceil(s.boot - a.t)) + "s" : s.drain ? "draining" : K.pct(Math.min(rho, 9.99))) : "down";
        K.node(ctx, { x: colX + colW / 2, y: s._y, w: colW, h: rh }, { type: "server", label: s.name, sub: colW > 150 && rh >= 34 ? "×" + s.speed + " speed" : null, state: state, load: s.alive && !s.boot ? rho : null, dashed: s.boot || s.drain, badge: badge, badgeCol: !s.alive || rho >= 1 ? C.bad : s.boot || s.drain ? C.muted : rho > 0.7 ? C.signal : C.ink });
      });
      if (!sv.length) K.text(ctx, colX + colW / 2, h / 2, "No servers left", C.bad, 12);
      K.chart(chart, a.hist, { lines: [{ key: "avg", col: "wire" }, { key: "p95", col: "signal" }], bars: { key: "err" } });
    }

    K.range("s-rps", function (i) { return K.num(RPS[i]) + " req/s"; }, function (i) { a.rps = RPS[i]; });
    K.range("s-cap", function (v) { return v + " req/s"; }, function (v) { a.cap = v; });
    K.seg("s-algo", function (v) { a.algo = v; events.add(a.t, "Switched to " + ALGO[v]); });
    $("#s-auto").addEventListener("change", function (e) {
      a.auto = e.target.checked; a.hot = a.cold = 0;
      events.add(a.t, a.auto ? "Auto-scaling on: adds servers above 75% load, removes below 30%" : "Auto-scaling off");
    });
    $("#s-plus").addEventListener("click", function () {
      if (a.servers.filter(function (s) { return s.alive && !s.drain; }).length >= 12) return;
      var s = addServer(true); events.add(a.t, "Starting " + s.name + " (×" + s.speed + " speed)"); showStats();
    });
    $("#s-minus").addEventListener("click", function () {
      var live = a.servers.filter(function (s) { return s.inRot && s.alive; });
      if (live.length <= 1) return;
      var s = live[live.length - 1]; s.inRot = false; s.drain = true;
      events.add(a.t, "Draining " + s.name + ": no new requests, finishing current ones"); showStats();
    });
    $("#s-spike").addEventListener("click", function () { a.spikeUntil = a.t + 10; events.add(a.t, "Traffic spike: 3× normal traffic for 10 seconds"); });
    $("#s-crash").addEventListener("click", function () {
      var live = a.servers.filter(function (s) { return s.alive && s.inRot; });
      if (!live.length) return;
      var s = live[Math.floor(Math.random() * live.length)];
      s.alive = false; s.dead = a.t; a.w.err += Math.round(s.q); a.w.inn += Math.round(s.q); s.q = 0;   // queued requests are lost
      events.add(a.t, s.name + " crashed. Requests sent to it fail until health checks notice"); showStats();
    });
    $("#s-reset").addEventListener("click", reset);
    reset();
    return function (dt) { K.step(a, tick, dt); draw(dt); };
  };

})(window.Syslab);
