/* Fallback: the first-generation approximate models, used only for topics not yet ported to a detailed simulation. */
(function (NS) {
  var K = NS.core;
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  var ALL = [];  // the legacy code flags ported topics here; unused now
  // ---------- Simulator engine (canvas, 2D) ----------
  var COL = { ok: "#4ade80", warn: "#fbbf24", bad: "#f87171", acc: "#5eead4", pur: "#818cf8", blue: "#60a5fa" };
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var f0 = function (x) { return Math.round(x).toLocaleString(); };
  var pc = function (x) { return Math.round(x * 100) + "%"; };
  var msf = function (x) { return x >= 10000 ? ">10 s" : Math.round(x) + " ms"; };
  // Queueing delay: grows sharply as utilisation approaches 1.
  var qlat = function (base, util) { return base / (1 - clamp(util, 0, 0.97)); };
  var rnd = function (a, b) { return a + Math.random() * (b - a); };
  function N(id, l, s, x, y, load, st) { return { id: id, l: l, s: s, x: x, y: y, load: load, st: st }; }
  function E(a, b, p, c) { return { a: a, b: b, p: Array.isArray(p) ? p : [[p, c || COL.ok]] }; }
  function tog(k, label, val) { return { k: k, label: label, type: "toggle", val: val }; }
  function rng(k, label, min, max, step, val, unit, fmt) { return { k: k, label: label, min: min, max: max, step: step, val: val, unit: unit || "", fmt: fmt }; }
  function seg(k, label, val, opts) { return { k: k, label: label, type: "seg", val: val, opts: opts }; }
  var LEG_STD = [[COL.ok, "served"], [COL.warn, "slow path"], [COL.bad, "failed"]];

  var SIMS = {};

  SIMS["site-load-balancing"] = {
    title: "Spreading traffic across servers",
    intro: "A load balancer splits incoming requests across identical servers. Change the algorithm, crash a server and watch who takes the load.",
    short: { what: "A load balancer picks a healthy server for every request, using round robin, random or a sticky hash.",
      why: "One server has a ceiling. Many servers behind a balancer scale out and survive failures.",
      trade: "Sticky routing helps caches and sessions but can pile load on one server. The balancer itself must not become a single point of failure.",
      say: "Round robin or least-connections behind health checks, with N+1 capacity so one failure does not overload the rest." },
    controls: [rng("rps", "Traffic", 100, 3000, 50, 900, " req/s"), rng("servers", "Servers", 1, 5, 1, 3), seg("algo", "Algorithm", "rr", [["rr", "Round robin"], ["rand", "Random"], ["hash", "Sticky (hot client)"]])],
    actions: [{ label: "Traffic spike", fn: function (s) { s.spike = 8; } },
      { label: "Crash a server", fn: function (s) { for (var i = s.servers - 1; i >= 0; i--) if (!s.down[i]) { s.down[i] = true; return; } } },
      { label: "Recover all", fn: function (s) { s.down = []; } }],
    tips: ["Press <b>Crash a server</b> and watch the survivors' load bars climb. That is why you plan <b>N+1</b> capacity.",
      "Switch to <b>Sticky (hot client)</b>: one server gets three times the share and overloads while the others idle.",
      "Push traffic to <b>3000 req/s</b> with 3 servers, then add servers until the red particles stop.",
      "<b>Traffic spike</b> briefly multiplies load by 2.5. Do you survive it?"],
    legend: [[COL.ok, "served"], [COL.bad, "dropped"]],
    chart: [{ n: "Served", c: COL.acc }, { n: "Dropped", c: COL.bad }, { n: "Capacity", c: COL.pur }],
    init: function () { return { spike: 0, down: [], w: [] }; },
    step: function (s, dt) {
      var CAP = 500, n = s.servers, load = s.rps * (s.spike > 0 ? 2.5 : 1);
      if (s.spike > 0) s.spike -= dt;
      var up = [], i;
      for (i = 0; i < n; i++) if (!s.down[i]) up.push(i);
      var w = {}, tot = 0;
      up.forEach(function (idx, j) {
        w[idx] = s.algo === "hash" ? (j === 0 ? 3 : 1) : s.algo === "rand" ? 0.6 + Math.random() * 0.8 : 1;
        tot += w[idx];
      });
      var nodes = [N("u", "Users", f0(load) + " req/s", 0.1, 0.5, 0, "ok"), N("lb", "Load balancer", { rr: "round robin", rand: "random", hash: "sticky hash" }[s.algo], 0.42, 0.5, 0, "ok")];
      var edges = [E("u", "lb", load, COL.ok)], served = 0, drop = 0, lsum = 0, worst = 0;
      for (i = 0; i < n; i++) {
        var y = (i + 1) / (n + 1);
        if (s.down[i]) { nodes.push(N("s" + i, "web-" + (i + 1), "down", 0.86, y, 0, "down")); continue; }
        var li = load * w[i] / tot, sv = Math.min(li, CAP), u = li / CAP;
        served += sv; drop += li - sv; lsum += sv * qlat(20, u); worst = Math.max(worst, u);
        nodes.push(N("s" + i, "web-" + (i + 1), pc(u) + " busy", 0.86, y, u));
        edges.push(E("lb", "s" + i, [[sv, COL.ok], [li - sv, COL.bad]]));
      }
      if (!up.length) edges[0].p = [[load, COL.bad]];
      var lat = served ? lsum / served : 0;
      return { nodes: nodes, edges: edges,
        m: [[f0(served), "Served / s", "ok"], [f0(drop), "Dropped / s", drop > 1 ? "bad" : ""], [msf(lat), "Avg latency", lat > 100 ? "warn" : ""], [pc(worst), "Busiest server", worst > 1 ? "bad" : worst > 0.8 ? "warn" : ""], [up.length + " / " + n, "Healthy servers", up.length < n ? "warn" : ""]],
        chart: [served, drop, up.length * CAP],
        status: !up.length ? "No healthy servers. Everything fails." : drop > 1 ? "Overloaded: " + f0(drop) + " req/s dropped." : worst > 0.8 ? "Hot: a server is above 80%, latency is climbing." : "Healthy." };
    }
  };

  SIMS["site-caching"] = {
    title: "A cache in front of a database",
    intro: "Cache-aside pattern: the API checks Redis first and only queries the database on a miss, then stores the answer for a while (the TTL).",
    short: { what: "Cache-aside: read from the cache first, and on a miss read the database and store the answer with a time to live (TTL).",
      why: "Memory answers in under a millisecond and protects the database from repeated reads of the same data.",
      trade: "Cached data can be stale until the TTL ends, and when a hot key expires many requests can hit the database at once (stampede).",
      say: "Cache-aside with a TTL, plus request coalescing or a jittered TTL so a hot key expiring does not flood the database." },
    controls: [rng("rps", "Traffic", 20, 600, 10, 100, " req/s"), tog("cache", "Redis cache", true), rng("ttl", "Cache TTL", 1, 120, 1, 10, " s"),
      rng("items", "Distinct items requested", 100, 100000, 100, 1000, "", function (v) { return v >= 1000 ? (v / 1000) + "k" : v; }),
      seg("pattern", "Access pattern", "hot", [["hot", "A few hot items"], ["even", "Evenly spread"]]), rng("dbcap", "Database capacity", 50, 500, 10, 200, " queries/s")],
    actions: [{ label: "Flush cache", primary: true, fn: function (s) { s.warm = 0; } }],
    tips: ["Push traffic to <b>300 req/s</b>, then switch the cache off. The database queue explodes.",
      "<b>Flush cache</b> under load: every request misses at once (a cold start, or a cache stampede).",
      "Spread traffic evenly over <b>100k items</b>. The hit rate collapses even with the cache on.",
      "A longer TTL raises the hit rate, but users may see older data. That is the trade-off."],
    legend: [[COL.ok, "cache hit"], [COL.warn, "goes to database"], [COL.bad, "timed out"]],
    chart: [{ n: "Average", c: COL.blue }, { n: "p95", c: COL.warn }, { n: "Timeouts", c: COL.bad }], own: true,
    init: function () { return { warm: 1, q: 0, items_: 0 }; },
    step: function (s, dt) {
      var hit = 0, rps = s.rps;
      if (s.cache) {
        s.warm = Math.min(1, s.warm + dt / (s.ttl * 0.3 + 2));
        var hot = Math.max(1, Math.round(s.items * 0.01)), g = s.pattern === "hot" ? [[0.8, hot], [0.2, Math.max(1, s.items - hot)]] : [[1, s.items]];
        g.forEach(function (x) { var l = rps * x[0] / x[1] * s.ttl; hit += x[0] * l / (1 + l); });
        hit *= s.warm;
      } else s.warm = 0;
      var miss = rps * (1 - hit), cap = s.dbcap, maxq = cap * 1.5, to = 0;
      s.q = Math.max(0, s.q + (miss - cap) * dt);
      if (s.q >= maxq) { s.q = maxq; to = Math.max(0, miss - cap); }
      var dbu = Math.min(1, miss / cap), dbl = qlat(20, miss / cap) + s.q / cap * 1000;
      var avg = hit * 3 + (1 - hit) * dbl, p95 = (1 - hit) > 0.05 ? dbl : 3;
      if (to / rps > 0.05) p95 = 1500;
      var nodes = [N("c", "Clients", f0(rps) + " req/s", 0.1, 0.55, 0, "ok"), N("a", "API server", "cache-aside", 0.38, 0.55, 0, "ok"),
        N("d", "Database", f0(miss - to) + " / " + cap + " q/s", 0.8, 0.85, dbu)];
      var edges = [E("c", "a", rps, COL.blue)];
      if (s.cache) { nodes.push(N("r", "Redis cache", s.warm < 0.95 ? "warming up" : f0(s.items * Math.min(1, s.warm)) + " items · " + pc(hit) + " hits", 0.8, 0.22, 0, "ok")); edges.push(E("a", "r", [[rps * hit, COL.ok], [miss, COL.warn]])); }
      edges.push(E("a", "d", [[miss - to, COL.warn], [to, COL.bad]]));
      return { nodes: nodes, edges: edges,
        m: [[s.cache ? pc(hit) : "off", "Cache hit rate", s.cache && hit > 0.6 ? "ok" : "warn"], [msf(avg), "Avg response", avg > 200 ? "warn" : ""], [msf(p95), "p95 response", p95 > 300 ? "warn" : ""], [pc(dbu), "Database load", dbu > 0.9 ? "bad" : dbu > 0.6 ? "warn" : ""], [f0(to), "Timeouts / s", to > 0 ? "bad" : ""]],
        chart: [avg, p95, to],
        status: to > 0 ? "Database saturated: " + f0(to) + " requests/s are timing out." : s.cache && s.warm < 0.95 ? "Cache is warming up, so many requests still miss." : "Healthy." };
    }
  };

  SIMS["site-autoscaling"] = {
    title: "Autoscaling under a traffic spike",
    intro: "An autoscaler adds servers when load climbs, but new servers take time to boot. See what happens in that gap.",
    short: { what: "Autoscaling adds or removes instances automatically to keep utilisation near a target.",
      why: "You pay for capacity only when you need it, and traffic surges do not need a human.",
      trade: "New instances need time to start, so a sharp spike can still drop requests. Scale on a lower target, pre-warm, or keep headroom.",
      say: "Scale out on CPU or queue depth with a target around 60%, scale in slowly, and keep a minimum for instant headroom." },
    controls: [rng("rps", "Baseline traffic", 50, 1500, 10, 400, " req/s"), tog("auto", "Autoscaler", true), rng("target", "Target utilisation", 30, 90, 5, 60, "%"), rng("delay", "Instance start-up time", 0, 40, 1, 15, " s")],
    actions: [{ label: "Traffic spike", primary: true, fn: function (s) { s.spike = 25; } }],
    tips: ["Hit <b>Traffic spike</b> with a 15 s start-up time. Requests drop before new servers are ready.",
      "Set start-up time to <b>0 s</b>. The same spike is absorbed cleanly.",
      "Turn the autoscaler <b>off</b> and spike again. Two fixed servers cannot cope.",
      "Raise the target to <b>90%</b>: cheaper, but there is no headroom while scaling."],
    legend: [[COL.ok, "served"], [COL.bad, "dropped"], [COL.warn, "starting"]],
    chart: [{ n: "Load", c: COL.blue }, { n: "Capacity", c: COL.acc }, { n: "Dropped", c: COL.bad }],
    init: function () { return { ready: 2, pend: [], spike: 0, cool: 0 }; },
    step: function (s, dt) {
      var load = s.rps * (s.spike > 0 ? 4 : 1), I = 100;
      if (s.spike > 0) s.spike -= dt;
      s.pend = s.pend.filter(function (t) { if (t <= s.t) { s.ready++; return false; } return true; });
      if (s.auto) {
        var want = Math.min(40, Math.ceil(load / (I * s.target / 100))), have = s.ready + s.pend.length;
        for (; have < want; have++) s.pend.push(s.t + s.delay);
        s.cool -= dt;
        if (want < s.ready && s.cool <= 0) { s.ready = Math.max(2, s.ready - 1); s.cool = 5; }
      }
      var cap = s.ready * I, sv = Math.min(load, cap), dr = load - sv, u = load / cap;
      return { nodes: [N("u", "Users", f0(load) + " req/s", 0.1, 0.5, 0, "ok"), N("lb", "Load balancer", "", 0.38, 0.5, 0, "ok"),
        N("p", "Server pool", s.ready + " ready" + (s.pend.length ? " + " + s.pend.length + " starting" : ""), 0.8, 0.5, u), N("as", "Autoscaler", s.auto ? "target " + s.target + "%" : "off", 0.8, 0.12, 0, s.auto ? "ok" : "down")],
        edges: [E("u", "lb", load, COL.ok), E("lb", "p", [[sv, COL.ok], [dr, COL.bad]]), E("as", "p", s.pend.length ? [[s.pend.length * 2, COL.warn]] : [[0, COL.ok]])],
        m: [[f0(load), "Load / s", ""], [s.ready + (s.pend.length ? "+" + s.pend.length : ""), "Instances", s.pend.length ? "warn" : ""], [pc(u), "Utilisation", u > 1 ? "bad" : u > 0.8 ? "warn" : ""], [f0(dr), "Dropped / s", dr > 1 ? "bad" : ""], [msf(qlat(20, u)), "Latency", u > 0.8 ? "warn" : ""]],
        chart: [load, cap, dr], status: dr > 1 ? "Dropping " + f0(dr) + " req/s while capacity catches up." : s.pend.length ? "Scaling out: " + s.pend.length + " instance(s) booting." : "Healthy." };
    }
  };

  SIMS["site-resilience"] = {
    title: "Retries, timeouts and circuit breakers",
    intro: "Service A calls a struggling Service B. Retries can rescue a flaky call, or turn a small problem into a retry storm.",
    short: { what: "Resilience patterns: retry failed calls, time out slow ones, and open a circuit breaker to stop calling a service that is down.",
      why: "In a distributed system partial failure is normal. These patterns stop one sick service from taking down its callers.",
      trade: "Retries multiply load on an already struggling service. Breakers add state and need sensible thresholds and recovery probes.",
      say: "Timeouts everywhere, retries with backoff and jitter, and a circuit breaker so callers fail fast while the dependency recovers." },
    controls: [rng("rps", "Traffic", 20, 400, 10, 100, " req/s"), rng("fail", "Service B error rate", 0, 100, 5, 0, "%"), tog("retry", "Retry up to 3 times", true), tog("breaker", "Circuit breaker", false)],
    actions: [{ label: "Break Service B (12 s)", primary: true, fn: function (s) { s.out = 12; } }],
    tips: ["Press <b>Break Service B</b> with retries on and the breaker off. Load on B triples and it cannot recover.",
      "Turn the <b>circuit breaker</b> on and repeat. A fails fast, B gets room to recover, then the breaker closes.",
      "Set the error rate to <b>30%</b>. Retries hide it well, at a small latency cost.",
      "Set it to <b>100%</b> with retries and no breaker: every call is tried 3 times and still fails."],
    legend: [[COL.ok, "success"], [COL.bad, "failed"]],
    chart: [{ n: "Success %", c: COL.acc }, { n: "Load on B %", c: COL.warn }, { n: "Failed / s", c: COL.bad }], own: true,
    init: function () { return { out: 0, br: "closed", until: 0, e: 0, offered: 0 }; },
    step: function (s, dt) {
      var rps = s.rps, capB = 150, A = s.retry ? 3 : 1, base = s.out > 0 ? 1 : s.fail / 100;
      if (s.out > 0) s.out -= dt;
      if (s.br === "open" && s.t >= s.until) s.br = "half";
      var frac = s.br === "open" ? 0 : s.br === "half" ? 0.05 : 1, e = base, off = 0, ov = 0;
      for (var i = 0; i < 5; i++) { off = rps * frac * (s.retry ? 1 + e + e * e : 1); ov = off > capB ? 1 - capB / off : 0; e = 1 - (1 - base) * (1 - ov); }
      if (s.br === "closed" && s.breaker && e > 0.5) { s.br = "open"; s.until = s.t + 6; }
      else if (s.br === "half") { if (base < 0.5) s.br = "closed"; else { s.br = "open"; s.until = s.t + 6; } }
      if (!s.breaker && s.br !== "closed") s.br = "closed";
      var succ = s.br === "open" ? 0 : 1 - Math.pow(e, A), lat = s.br === "open" ? 2 : 30 * (s.retry ? 1 + e + e * e : 1) + ov * 800;
      return { nodes: [N("c", "Clients", f0(rps) + " req/s", 0.1, 0.5, 0, "ok"), N("a", "Service A", s.breaker ? "breaker: " + s.br : "no breaker", 0.45, 0.5, 0, s.br === "open" ? "bad" : s.br === "half" ? "warn" : "ok"),
        N("b", "Service B", base >= 1 ? "down" : pc(off / capB) + " of capacity", 0.85, 0.5, off / capB, base >= 1 ? "bad" : undefined)],
        edges: [E("c", "a", [[rps * succ, COL.ok], [rps * (1 - succ), COL.bad]]), E("a", "b", [[off * (1 - e), COL.ok], [off * e, COL.bad]])],
        m: [[pc(succ), "Success rate", succ < 0.9 ? "bad" : succ < 0.99 ? "warn" : "ok"], [pc(off / capB), "Load on B", off > capB ? "bad" : off > capB * 0.7 ? "warn" : ""], [s.br, "Breaker", s.br === "open" ? "bad" : s.br === "half" ? "warn" : ""], [msf(lat), "Avg latency", lat > 200 ? "warn" : ""], [f0(rps * (1 - succ)), "Failed / s", succ < 0.99 ? "bad" : ""]],
        chart: [succ * 100, Math.min(300, off / capB * 100), rps * (1 - succ)],
        status: s.br === "open" ? "Breaker open: A fails fast and B gets time to recover." : off > capB ? "Retry storm: B receives " + f0(off) + " req/s but can only handle " + capB + "." : "Healthy." };
    }
  };

  SIMS["site-rate-limiting"] = {
    title: "Rate limiting with a token bucket",
    intro: "A limiter in front of an API lets steady traffic through, allows short bursts, and rejects the rest with HTTP 429.",
    short: { what: "A rate limiter caps how many requests a client may make. A token bucket refills at a steady rate and spends one token per request.",
      why: "It protects the API from abuse and from overload, and keeps one noisy client from starving everyone else.",
      trade: "A big bucket allows big bursts; a small one rejects legitimate spikes. A fixed window is cheap but lets double the rate through at window edges.",
      say: "Token bucket per API key, stored in Redis, returning 429 with a Retry-After header." },
    controls: [rng("rps", "Incoming traffic", 10, 600, 10, 120, " req/s"), rng("limit", "Allowed rate", 20, 300, 10, 100, " req/s"), rng("bucket", "Burst size (bucket)", 1, 400, 1, 50, " tokens"),
      seg("algo", "Algorithm", "tb", [["tb", "Token bucket"], ["fw", "Fixed window"], ["off", "No limit"]])],
    actions: [{ label: "Send a burst of 300", primary: true, fn: function (s) { s.burst += 300; } }],
    tips: ["Set traffic to <b>200 req/s</b> with a limit of 100. Half the requests get a 429.",
      "Send a <b>burst of 300</b> with a bucket of 50, then with 400. A bigger bucket absorbs the burst.",
      "Choose <b>No limit</b> and push traffic above 250. The API itself overloads.",
      "Compare <b>Fixed window</b> against the bucket: it resets every second, so bursts at the edge pass."],
    legend: [[COL.ok, "allowed"], [COL.bad, "rejected (429)"]],
    chart: [{ n: "Incoming", c: COL.blue }, { n: "Allowed", c: COL.acc }, { n: "Rejected", c: COL.bad }],
    init: function () { return { tok: 50, win: 0, used: 0, burst: 0, ra: 0, rr: 0, ri: 0 }; },
    step: function (s, dt) {
      var arr = s.rps * dt + s.burst, al; s.burst = 0;
      if (s.algo === "tb") { s.tok = Math.min(s.bucket, s.tok + s.limit * dt); al = Math.min(arr, s.tok); s.tok -= al; }
      else if (s.algo === "fw") { if (Math.floor(s.t) !== s.win) { s.win = Math.floor(s.t); s.used = 0; } al = Math.min(arr, Math.max(0, s.limit - s.used)); s.used += al; }
      else al = arr;
      var API = 250, ai = Math.min(al, API * dt), apiFail = al - ai, rej = arr - al;
      var k = 0.5; s.ri += (arr / dt - s.ri) * k; s.ra += (ai / dt - s.ra) * k; s.rr += ((rej + apiFail) / dt - s.rr) * k;
      var apiLoad = al / dt / API;
      return { nodes: [N("c", "Clients", f0(s.ri) + " req/s", 0.1, 0.5, 0, "ok"), N("l", "Rate limiter", s.algo === "tb" ? Math.floor(s.tok) + " tokens" : s.algo === "fw" ? Math.floor(s.used) + " / " + s.limit + " used" : "disabled", 0.45, 0.5, s.algo === "tb" ? 1 - s.tok / s.bucket : 0, s.algo === "off" ? "down" : "ok"),
        N("a", "API", pc(Math.min(apiLoad, 9.99)) + " load", 0.85, 0.5, apiLoad)],
        edges: [E("c", "l", s.ri, COL.blue), E("l", "a", [[s.ra, COL.ok], [apiFail / dt, COL.bad]]), E("l", "c", s.ri > 0 && rej > 0 ? [[s.rr, COL.bad]] : [[0, COL.bad]])],
        m: [[f0(s.ri), "Incoming / s", ""], [f0(s.ra), "Allowed / s", "ok"], [f0(s.rr), "Rejected / s", s.rr > 1 ? "warn" : ""], [s.algo === "tb" ? f0(s.tok) : "n/a", "Tokens left", s.algo === "tb" && s.tok < 1 ? "warn" : ""], [pc(Math.min(apiLoad, 9.99)), "API load", apiLoad > 1 ? "bad" : apiLoad > 0.8 ? "warn" : ""]],
        chart: [s.ri, s.ra, s.rr], status: s.rr > 1 ? "Rejecting " + f0(s.rr) + " req/s." : "All traffic allowed." };
    }
  };

  SIMS["site-queues"] = {
    title: "A queue between producers and workers",
    intro: "A queue absorbs bursts so workers can process at their own pace. Watch depth, wait time and what happens when the queue is full.",
    short: { what: "A message queue stores work until a worker is ready, decoupling the producer from the consumer.",
      why: "It smooths bursts, lets you scale workers independently, and keeps accepting work when consumers are slow or down.",
      trade: "A queue hides overload by turning it into delay. An unbounded queue means every message gets slower and memory runs out.",
      say: "A bounded queue with back-pressure, autoscaled workers on queue depth, and a dead-letter queue for poison messages." },
    controls: [rng("rate", "Messages produced", 10, 400, 10, 120, " /s"), rng("workers", "Workers", 1, 8, 1, 2), rng("qmax", "Queue limit", 100, 5000, 100, 1000, " msgs")],
    actions: [{ label: "Burst +1500 messages", primary: true, fn: function (s) { s.depth += 1500; } }, { label: "Kill a worker", fn: function (s) { if (s.dead < s.workers) s.dead++; } }, { label: "Revive workers", fn: function (s) { s.dead = 0; } }],
    tips: ["Each worker handles <b>50 msg/s</b>. With 2 workers and 120 /s produced, the queue grows forever.",
      "Add workers until depth drains, or press <b>Burst</b> to see a spike absorbed and then cleared.",
      "Lower the <b>queue limit</b> and overload it: producers get rejected instead of waiting forever.",
      "<b>Kill a worker</b> under load and watch wait time climb."],
    legend: [[COL.ok, "processed"], [COL.warn, "waiting"], [COL.bad, "rejected"]],
    chart: [{ n: "Depth", c: COL.warn }, { n: "Processed / s", c: COL.acc }, { n: "Rejected / s", c: COL.bad }], own: true,
    init: function () { return { depth: 0, dead: 0 }; },
    step: function (s, dt) {
      var W = Math.max(0, s.workers - s.dead), cap = W * 50, rej = 0;
      s.depth += s.rate * dt;
      if (s.depth > s.qmax) { rej = (s.depth - s.qmax) / dt; s.depth = s.qmax; }
      var out = Math.min(cap, s.depth / dt); s.depth -= out * dt;
      var wait = cap ? s.depth / cap : Infinity, nodes = [N("p", "Producers", f0(s.rate) + " msg/s", 0.1, 0.5, 0, "ok"), N("q", "Queue", f0(s.depth) + " / " + s.qmax, 0.42, 0.5, s.depth / s.qmax)], edges = [E("p", "q", [[s.rate - rej, COL.warn], [rej, COL.bad]])];
      for (var i = 0; i < s.workers; i++) {
        var dead = i >= W, y = (i + 1) / (s.workers + 1);
        nodes.push(N("w" + i, "worker-" + (i + 1), dead ? "down" : "50 msg/s", 0.86, y, dead ? 0 : out / Math.max(1, cap), dead ? "down" : "ok"));
        if (!dead) edges.push(E("q", "w" + i, [[out / Math.max(1, W), COL.ok]]));
      }
      return { nodes: nodes, edges: edges,
        m: [[f0(s.depth), "Queue depth", s.depth / s.qmax > 0.8 ? "bad" : s.depth > 50 ? "warn" : ""], [isFinite(wait) ? (wait < 10 ? wait.toFixed(1) : f0(wait)) + " s" : "∞", "Wait time", wait > 5 ? "bad" : wait > 1 ? "warn" : ""], [f0(out), "Processed / s", "ok"], [f0(rej), "Rejected / s", rej > 0 ? "bad" : ""], [W + " / " + s.workers, "Workers alive", W < s.workers ? "warn" : ""]],
        chart: [s.depth, out, rej], status: rej > 0 ? "Queue full: rejecting " + f0(rej) + " msg/s (back-pressure)." : s.rate > cap ? "Arrival rate exceeds capacity: the queue keeps growing." : "Keeping up." };
    }
  };

  SIMS["site-kafka"] = {
    title: "Kafka partitions and consumer groups",
    intro: "A topic is split into partitions. Each partition is read by one consumer in the group, so parallelism is capped by the partition count.",
    short: { what: "Kafka stores events in partitioned, append-only logs. A consumer group splits the partitions among its consumers.",
      why: "Partitions give horizontal scale and ordering per key. Consumers can lag and catch up without losing data.",
      trade: "More consumers than partitions sit idle. A hot key overloads one partition, and a rebalance pauses consumption briefly.",
      say: "Pick a key with even spread, size partitions for peak throughput, and alert on consumer lag." },
    controls: [rng("rate", "Events produced", 50, 1000, 10, 300, " /s"), rng("parts", "Partitions", 1, 8, 1, 4), rng("cons", "Consumers in group", 1, 10, 1, 2), tog("skew", "Hot key (60% on one partition)", false)],
    actions: [{ label: "Kill a consumer (rebalance)", primary: true, fn: function (s) { if (s.dead < s.cons) { s.dead++; s.pause = 3; } } }, { label: "Revive consumers", fn: function (s) { s.dead = 0; s.pause = 3; } }],
    tips: ["Each consumer handles <b>100 events/s</b>. With 2 consumers and 300 /s, lag builds. Add consumers.",
      "Raise consumers above the partition count. The extras sit <b>idle</b>: partitions cap parallelism.",
      "Turn on the <b>hot key</b>: one partition's lag grows while others stay empty, even with many consumers.",
      "<b>Kill a consumer</b> and watch the 3 s rebalance pause where nobody consumes."],
    legend: [[COL.ok, "consumed"], [COL.warn, "produced"], [COL.bad, "lag building"]],
    chart: [{ n: "Total lag", c: COL.warn }, { n: "Consumed / s", c: COL.acc }, { n: "Produced / s", c: COL.blue }], own: true,
    init: function () { return { lag: [], dead: 0, pause: 0 }; },
    step: function (s, dt) {
      var P = s.parts, C = Math.max(0, s.cons - s.dead), nodes = [N("pr", "Producers", f0(s.rate) + " ev/s", 0.08, 0.5, 0, "ok")], edges = [], tot = 0, cons = 0, worst = 0, i;
      var own = []; for (i = 0; i < s.cons; i++) own.push([]);
      if (C) for (i = 0; i < P; i++) own[i % C].push(i);
      if (s.pause > 0) s.pause -= dt;
      var cr = [];
      for (i = 0; i < P; i++) {
        var w = s.skew && P > 1 ? (i === 0 ? 0.6 : 0.4 / (P - 1)) : 1 / P, inf = s.rate * w, lag = (s.lag[i] || 0) + inf * dt, c = 0;
        var o = C ? own[i % C] : [];
        if (C && s.pause <= 0) c = Math.min(lag / dt, 100 / o.length);
        s.lag[i] = lag - c * dt; cr[i] = c; tot += s.lag[i]; cons += c; worst = Math.max(worst, s.lag[i]);
        var y = (i + 1) / (P + 1);
        nodes.push(N("p" + i, "partition-" + i, "lag " + f0(s.lag[i]), 0.46, y, s.lag[i] / 1500)); edges.push(E("pr", "p" + i, [[inf, COL.warn]]));
      }
      var idle = 0;
      for (i = 0; i < s.cons; i++) {
        var y2 = (i + 1) / (s.cons + 1), dead = i >= C, mine = !dead ? own[i] : [], r = 0;
        mine.forEach(function (p) { r += cr[p]; });
        if (!dead && !mine.length) idle++;
        nodes.push(N("c" + i, "consumer-" + i, dead ? "down" : mine.length ? mine.length + " partition(s)" : "idle", 0.88, y2, dead ? 0 : r / 100, dead ? "down" : mine.length ? "ok" : "warn"));
        mine.forEach(function (p) { edges.push(E("p" + p, "c" + i, [[cr[p], COL.ok]])); });
      }
      return { nodes: nodes, edges: edges,
        m: [[f0(tot), "Total lag", tot > 3000 ? "bad" : tot > 300 ? "warn" : "ok"], [f0(cons), "Consumed / s", ""], [s.pause > 0 ? "paused" : idle + "", s.pause > 0 ? "Rebalancing" : "Idle consumers", s.pause > 0 || idle ? "warn" : ""], [f0(worst), "Worst partition lag", worst > 1500 ? "bad" : ""], [f0(s.rate), "Produced / s", ""]],
        chart: [tot, cons, s.rate], status: s.pause > 0 ? "Rebalancing: the group pauses while partitions are reassigned." : idle ? idle + " consumer(s) idle: more consumers than partitions." : tot > 3000 ? "Consumers cannot keep up: lag is growing." : "Keeping up." };
    }
  };

  SIMS["site-sharding"] = {
    title: "Sharding a database",
    intro: "Split data across shards so no single database holds everything. The shard key decides whether the load spreads evenly or piles onto one shard.",
    short: { what: "Sharding splits a large dataset across several databases, using a shard key to decide where each row lives.",
      why: "One database has limits on storage and write throughput. Shards scale both horizontally.",
      trade: "A poor key creates hot shards. Cross-shard queries and transactions are hard, and resharding moves data.",
      say: "Hash a high-cardinality key for even spread, use consistent hashing so adding a shard moves few keys, and watch for hot keys." },
    controls: [rng("rps", "Traffic", 100, 2000, 50, 600, " req/s"), rng("shards", "Shards", 1, 6, 1, 3), seg("key", "Shard key", "hash", [["hash", "Hash of user id"], ["range", "Range (by time)"], ["hot", "Celebrity key"]]), tog("cons", "Consistent hashing", true)],
    actions: [{ label: "Traffic spike", fn: function (s) { s.spike = 8; } }],
    tips: ["Choose <b>Range (by time)</b>: the newest shard takes most writes while the others idle.",
      "Choose <b>Celebrity key</b>: one huge key makes one shard hot, and adding shards does not fix it.",
      "Change the shard count with <b>consistent hashing off</b>, then on. Look at \"keys moved\".",
      "Hash keys spread evenly, so adding shards is a clean way to raise capacity."],
    legend: [[COL.ok, "served"], [COL.bad, "shard overloaded"]],
    chart: [{ n: "Served", c: COL.acc }, { n: "Dropped", c: COL.bad }, { n: "Busiest shard %", c: COL.warn }], own: true,
    init: function () { return { spike: 0, prev: 3, moved: 0 }; },
    step: function (s, dt) {
      var n = s.shards, load = s.rps * (s.spike > 0 ? 2 : 1), CAP = 400, i;
      if (s.spike > 0) s.spike -= dt;
      if (n !== s.prev) { var a = Math.min(n, s.prev), b = Math.max(n, s.prev); s.moved = s.cons ? (b - a) / b : 1 - a / lcm(n, s.prev); s.prev = n; }
      var nodes = [N("c", "Clients", f0(load) + " req/s", 0.1, 0.5, 0, "ok"), N("r", "Router", s.key === "hash" ? "hash(key) → shard" : s.key === "range" ? "range by time" : "celebrity key", 0.42, 0.5, 0, "ok")];
      var edges = [E("c", "r", load, COL.ok)], sv = 0, dr = 0, worst = 0;
      for (i = 0; i < n; i++) {
        var sh = n === 1 ? 1 : s.key === "range" ? (i === n - 1 ? 0.6 : 0.4 / (n - 1)) : s.key === "hot" ? (i === 0 ? 0.5 + 0.5 / n : 0.5 / n) : 1 / n;
        var li = load * sh, v = Math.min(li, CAP), u = li / CAP; sv += v; dr += li - v; worst = Math.max(worst, u);
        nodes.push(N("s" + i, "shard-" + (i + 1), pc(u) + " load", 0.86, (i + 1) / (n + 1), u)); edges.push(E("r", "s" + i, [[v, COL.ok], [li - v, COL.bad]]));
      }
      var avg = load / n / CAP;
      return { nodes: nodes, edges: edges,
        m: [[pc(worst), "Busiest shard", worst > 1 ? "bad" : worst > 0.8 ? "warn" : ""], [(worst / Math.max(avg, 0.001)).toFixed(1) + "×", "Imbalance (max/avg)", worst / avg > 1.5 ? "warn" : "ok"], [f0(sv), "Served / s", "ok"], [f0(dr), "Dropped / s", dr > 1 ? "bad" : ""], [pc(s.moved), "Keys moved on resize", s.moved > 0.5 ? "warn" : ""]],
        chart: [sv, dr, worst * 100], status: dr > 1 ? "A hot shard is overloaded: " + f0(dr) + " req/s dropped." : "Load is within capacity." };
    }
  };
  function lcm(a, b) { var g = function (x, y) { return y ? g(y, x % y) : x; }; return a * b / g(a, b); }

  SIMS["site-replication"] = {
    title: "Replication lag and stale reads",
    intro: "Writes go to the primary and are copied to replicas. The delay in between decides how stale a replica read can be and what a failover can lose.",
    short: { what: "Replication copies data from a primary database to replicas, either asynchronously or synchronously.",
      why: "Replicas add read capacity and a standby if the primary dies.",
      trade: "Async replication is fast but replicas lag, so reads can be stale and a failover can lose recent writes. Sync is safe but every write waits for replicas.",
      say: "Async replicas for read scaling, read-your-writes via the primary for recent data, and sync or semi-sync where losing a write is unacceptable." },
    controls: [rng("writes", "Writes", 10, 500, 10, 100, " /s"), rng("lag", "Network replication delay", 0, 3000, 50, 200, " ms"), seg("reads", "Read from", "replica", [["primary", "Primary"], ["replica", "Replicas"]]), tog("sync", "Synchronous replication", false)],
    actions: [{ label: "Crash the primary", primary: true, fn: function (s) { s.fo = 5; s.lost = s.sync ? 0 : s.writes * s.lag / 1000; } }],
    tips: ["Read from <b>Replicas</b> with 1000 ms delay: a user may not see their own write.",
      "Press <b>Crash the primary</b> with async replication: the last second of writes is lost.",
      "Turn on <b>synchronous</b> replication: no loss and no stale reads, but write latency now includes the delay.",
      "Read from <b>Primary</b> for freshness, at the cost of no read scaling."],
    legend: [[COL.ok, "writes"], [COL.pur, "replication stream"], [COL.warn, "reads"]],
    chart: [{ n: "Replica lag ms", c: COL.pur }, { n: "Stale reads %", c: COL.warn }, { n: "Write latency ms", c: COL.bad }], own: true,
    init: function () { return { fo: 0, lost: 0 }; },
    step: function (s, dt) {
      var rd = s.writes * 3, stale = s.sync || s.reads === "primary" ? 0 : 1 - Math.exp(-s.lag / 400), wl = s.sync ? 8 + s.lag : 8, fo = s.fo > 0;
      if (fo) s.fo -= dt;
      var rr = s.reads === "replica" ? rd : 0;
      return { nodes: [N("a", "App", f0(s.writes) + " writes/s", 0.1, 0.5, 0, "ok"), N("p", fo ? "Primary (crashed)" : "Primary", fo ? "promoting replica…" : s.sync ? "sync commit" : "async commit", 0.46, 0.2, 0, fo ? "bad" : "ok"),
        N("r1", "Replica 1", fo ? "promoted" : "lag " + f0(s.lag) + " ms", 0.86, 0.5, 0, "ok"), N("r2", "Replica 2", "lag " + f0(s.lag) + " ms", 0.86, 0.85, 0, "ok")],
        edges: [E("a", "p", fo ? [[s.writes, COL.bad]] : [[s.writes, COL.ok]]), E("p", "r1", fo ? [[0, 0]] : [[s.writes, COL.pur]]), E("p", "r2", fo ? [[0, 0]] : [[s.writes, COL.pur]]), E("a", "r1", [[rr / 2, COL.warn]]), E("a", "r2", [[rr / 2, COL.warn]])].concat(s.reads === "primary" ? [] : []),
        m: [[f0(s.lag) + " ms", "Replica lag", s.lag > 1000 ? "warn" : ""], [pc(stale), "Stale reads", stale > 0.3 ? "bad" : stale > 0.05 ? "warn" : "ok"], [f0(wl) + " ms", "Write latency", wl > 200 ? "warn" : ""], [f0(s.lost), "Writes lost (last failover)", s.lost > 0 ? "bad" : ""], [fo ? "failover" : "up", "Primary", fo ? "bad" : "ok"]],
        chart: [s.lag, stale * 100, wl], status: fo ? "Primary crashed. " + (s.lost ? "About " + f0(s.lost) + " unreplicated writes are lost." : "No writes lost: replicas were in sync.") : stale > 0.3 ? "Replica reads are often stale." : "Healthy." };
    }
  };

  SIMS["site-connection-pooling"] = {
    title: "Connection pooling",
    intro: "Opening a database connection is expensive and the database only allows so many. A pool reuses a small set of connections across requests.",
    short: { what: "A connection pool keeps a fixed set of open database connections and lends them to requests.",
      why: "Skipping the handshake cuts latency, and the pool keeps the database from being overwhelmed by thousands of connections.",
      trade: "Too small a pool queues requests; too big floods the database. Connections held during slow queries starve everyone else.",
      say: "A pool sized to what the database can run in parallel, with timeouts, and a proxy like PgBouncer when many app servers share one database." },
    controls: [rng("rps", "Requests", 20, 1500, 10, 300, " req/s"), tog("pool", "Connection pool", true), rng("size", "Pool size", 1, 60, 1, 20), rng("q", "Query time", 5, 200, 5, 40, " ms")],
    actions: [],
    tips: ["Switch the pool <b>off</b>: every request pays a 60 ms handshake and the database hits its 100-connection cap.",
      "With the pool on, shrink it to <b>2</b>. Requests queue and latency climbs.",
      "Raise the query time to <b>150 ms</b>: Little's law says you need more connections for the same throughput.",
      "Throughput ≈ pool size ÷ query time. A bigger pool only helps until the database is the limit."],
    legend: [[COL.ok, "served"], [COL.warn, "waiting for a connection"], [COL.bad, "rejected"]],
    chart: [{ n: "Latency ms", c: COL.warn }, { n: "Throughput", c: COL.acc }, { n: "Errors / s", c: COL.bad }], own: true,
    init: function () { return {}; },
    step: function (s, dt) {
      var rps = s.rps, MAXC = 100, tp, lat, used, err;
      if (s.pool) { var mx = s.size * 1000 / s.q; tp = Math.min(rps, mx); err = Math.max(0, rps - mx); lat = qlat(s.q, rps / mx); used = Math.min(s.size, rps * s.q / 1000); }
      else { var per = 60 + s.q, mx2 = MAXC * 1000 / per; tp = Math.min(rps, mx2); err = Math.max(0, rps - mx2); lat = per * (1 + Math.min(1, rps / mx2) * 0.6); used = Math.min(MAXC, rps * per / 1000); }
      var dbl = used / MAXC;
      return { nodes: [N("a", "App servers", f0(rps) + " req/s", 0.1, 0.5, 0, "ok"), N("p", s.pool ? "Pool" : "No pool", s.pool ? Math.round(used) + " / " + s.size + " in use" : "new conn per request", 0.46, 0.5, s.pool ? used / s.size : 0, s.pool ? undefined : "warn"),
        N("d", "Database", Math.round(used) + " / " + MAXC + " conns", 0.86, 0.5, dbl)],
        edges: [E("a", "p", [[tp, COL.ok], [err, COL.bad]]), E("p", "d", [[tp, s.pool ? COL.ok : COL.warn]])],
        m: [[Math.round(used) + "", "Connections in use", dbl > 0.9 ? "bad" : ""], [msf(lat), "Avg latency", lat > 150 ? "warn" : ""], [f0(tp), "Throughput / s", "ok"], [f0(err), "Errors / s", err > 0 ? "bad" : ""], [pc(dbl), "DB connection limit", dbl > 0.9 ? "bad" : dbl > 0.6 ? "warn" : ""]],
        chart: [lat, tp, err], status: err > 0 ? "Out of connections: " + f0(err) + " req/s fail." : "Healthy." };
    }
  };

  SIMS["site-cdn-caching"] = {
    title: "CDN edge caching",
    intro: "A CDN keeps copies of content on servers close to users. Static files are served from the edge; personalised responses still go to the origin.",
    short: { what: "A content delivery network caches responses at edge locations near users and only fetches from the origin on a miss.",
      why: "Users get answers from nearby (tens of ms instead of hundreds), and the origin sees a fraction of the traffic.",
      trade: "Cached content can be stale until the TTL ends or you purge. Personalised or private responses cannot be shared across users.",
      say: "Long TTLs with versioned file names for static assets, short TTL or no-store for personalised data, and purge on deploy." },
    controls: [rng("rps", "Traffic", 100, 3000, 50, 800, " req/s"), tog("cdn", "CDN", true), rng("ttl", "Cache TTL", 10, 3600, 10, 300, " s"), seg("kind", "Content", "static", [["static", "Static files"], ["mixed", "Mixed"], ["pers", "Personalised"]])],
    actions: [{ label: "Purge cache", primary: true, fn: function (s) { s.warm = 0; } }],
    tips: ["Switch the CDN <b>off</b> at 2000 req/s: the origin collapses.",
      "Press <b>Purge cache</b>: for a moment every request goes to the origin.",
      "Choose <b>Personalised</b> content: the CDN barely helps, since each response is unique.",
      "Shorten the TTL to <b>10 s</b>: fresher content, more origin traffic."],
    legend: [[COL.ok, "served from edge"], [COL.warn, "goes to origin"], [COL.bad, "failed"]],
    chart: [{ n: "Avg latency ms", c: COL.blue }, { n: "Origin req/s", c: COL.warn }, { n: "Errors / s", c: COL.bad }], own: true,
    init: function () { return { warm: 1 }; },
    step: function (s, dt) {
      var rps = s.rps, hit = 0, OC = 300;
      if (s.cdn) { s.warm = Math.min(1, s.warm + dt / 6); var base = { static: 0.97, mixed: 0.7, pers: 0.05 }[s.kind], tf = s.ttl / (s.ttl + 30); hit = base * (0.3 + 0.7 * tf) * s.warm; } else s.warm = 0;
      var og = rps * (1 - hit), ou = og / OC, ok = Math.min(og, OC), er = og - ok, ol = qlat(180, ou);
      var avg = hit * 25 + (1 - hit) * ol;
      return { nodes: [N("u", "Users", f0(rps) + " req/s", 0.1, 0.5, 0, "ok")].concat(s.cdn ? [N("e", "CDN edge", s.warm < 0.9 ? "warming up" : pc(hit) + " hits", 0.45, 0.5, 0, "ok")] : []).concat([N("o", "Origin", f0(og) + " / " + OC + " req/s", 0.86, 0.5, ou)]),
        edges: (s.cdn ? [E("u", "e", [[rps * hit, COL.ok], [og, COL.warn]]), E("e", "o", [[ok, COL.warn], [er, COL.bad]])] : [E("u", "o", [[ok, COL.warn], [er, COL.bad]])]),
        m: [[s.cdn ? pc(hit) : "off", "Edge hit rate", hit > 0.8 ? "ok" : "warn"], [msf(avg), "Avg latency", avg > 150 ? "warn" : ""], [f0(og), "Origin req / s", ou > 1 ? "bad" : ""], [pc(Math.min(ou, 9.99)), "Origin load", ou > 1 ? "bad" : ou > 0.8 ? "warn" : ""], [f0(er), "Errors / s", er > 0 ? "bad" : ""]],
        chart: [avg, og, er], status: er > 0 ? "Origin overloaded: " + f0(er) + " req/s failing." : s.cdn && s.warm < 0.9 ? "Cache is cold, so the origin is taking the traffic." : "Healthy." };
    }
  };

  SIMS["site-idempotency"] = {
    title: "Idempotent payment requests",
    intro: "A network timeout hides whether a payment went through. Retrying is only safe if the server can recognise the same request twice.",
    short: { what: "An idempotent operation gives the same result no matter how many times it runs. Payment APIs achieve that with an idempotency key per request.",
      why: "Networks lose responses. The client must retry, and the customer must not be charged twice.",
      trade: "The server must store keys and results for a while, and decide what to do with a retry that arrives while the first is still running.",
      say: "The client sends a unique Idempotency-Key; the server stores key and response, and returns the stored result for any repeat." },
    controls: [rng("rate", "Payments", 2, 50, 1, 10, " /s"), rng("loss", "Responses lost", 0, 60, 5, 20, "%"), tog("retry", "Client retries on timeout", true), tog("key", "Idempotency key", false)],
    actions: [{ label: "Reset counters", fn: function (s) { s.sent = 0; s.charges = 0; } }],
    tips: ["With retries on and keys <b>off</b>, duplicate charges pile up. Each lost response causes another charge.",
      "Turn the <b>idempotency key</b> on: the retries are recognised and duplicates stay at zero.",
      "Turn retries <b>off</b>: no duplicates, but the customer gets an unknown outcome and may pay again by hand.",
      "Raise <b>Responses lost</b> to 50%: without keys the double charges explode."],
    legend: [[COL.ok, "charged once"], [COL.warn, "response lost"], [COL.bad, "duplicate charge"]],
    chart: [{ n: "Payments / s", c: COL.blue }, { n: "Charges / s", c: COL.acc }, { n: "Duplicates / s", c: COL.bad }],
    init: function () { return { sent: 0, charges: 0 }; },
    step: function (s, dt) {
      var p = s.loss / 100, n = s.rate, att = s.retry ? (1 - Math.pow(p, 4)) / (1 - p || 1) : 1; if (p === 0) att = 1;
      var charges = s.key ? n : n * att, dup = charges - n;
      s.sent += n * dt; s.charges += charges * dt;
      var dups = s.charges - s.sent, unknown = s.retry ? 0 : n * p;
      return { nodes: [N("c", "Client", f0(n) + " pay/s", 0.1, 0.5, 0, "ok"), N("a", "Payment API", s.key ? "key: on" : "key: off", 0.46, 0.5, 0, "ok"), N("b", "Bank", f0(charges) + " charges/s", 0.86, 0.5, 0, dup > 0.01 ? "warn" : "ok")],
        edges: [E("c", "a", [[n * att * (1 - p), COL.ok], [n * att * p, COL.warn]]), E("a", "b", [[n, COL.ok], [dup, COL.bad]])],
        m: [[f0(s.sent), "Payments requested", ""], [f0(s.charges), "Charges made", ""], [f0(Math.max(0, dups)), "Duplicate charges", dups >= 1 ? "bad" : "ok"], ["$" + f0(Math.max(0, dups) * 49), "Double-charged", dups >= 1 ? "bad" : ""], [s.retry ? "0" : f0(unknown * 1) + " /s", "Unknown outcomes", unknown > 0 ? "warn" : ""]],
        chart: [n, charges, dup], status: dups >= 1 ? "Customers are being charged twice." : s.key ? "Retries are safe: the server dedupes them." : "No duplicates yet." };
    }
  };

  SIMS["site-semantic-caching"] = {
    title: "Semantic caching for LLM calls",
    intro: "Instead of matching identical text, a semantic cache reuses answers for similar questions. It saves money and time, but a loose match returns wrong answers.",
    short: { what: "A semantic cache embeds each prompt and returns a stored answer when a similar earlier prompt is close enough.",
      why: "LLM calls are slow and expensive. Repeated or paraphrased questions can be answered in milliseconds for almost nothing.",
      trade: "A low similarity threshold raises hits but returns answers to a different question. A high one is safe but saves little.",
      say: "A semantic cache with a tuned threshold per use case, tenant-isolated, with a TTL and a way to bypass it." },
    controls: [rng("rps", "Prompts", 5, 200, 5, 40, " /s"), tog("cache", "Semantic cache", true), rng("thr", "Similarity threshold", 70, 99, 1, 90, "%"), seg("mix", "Prompts are", "faq", [["faq", "Repetitive (support bot)"], ["var", "Varied (open chat)"]])],
    actions: [{ label: "Flush cache", fn: function (s) { s.warm = 0; } }],
    tips: ["Lower the threshold to <b>75%</b>: hit rate soars, but so do wrong answers.",
      "Raise it to <b>98%</b>: answers are right, but you barely save anything.",
      "Switch to <b>Varied</b> prompts: even a perfect cache has little to reuse.",
      "Push traffic to <b>150 /s</b> with the cache off: the LLM hits its rate limit."],
    legend: [[COL.ok, "cache hit"], [COL.warn, "goes to the LLM"], [COL.bad, "rate limited"]],
    chart: [{ n: "Hit rate %", c: COL.acc }, { n: "Wrong answers %", c: COL.bad }, { n: "Cost / hour", c: COL.warn }], own: true,
    init: function () { return { warm: 1 }; },
    step: function (s, dt) {
      var P = s.mix === "faq" ? 0.75 : 0.2, thr = s.thr / 100, hit = 0, wrong = 0, rps = s.rps, LC = 25;
      if (s.cache) { s.warm = Math.min(1, s.warm + dt / 8); hit = P * (1 - 0.85 * Math.pow((thr - 0.7) / 0.3, 1.5)) * s.warm; wrong = clamp((0.93 - thr) * 8, 0, 0.6); } else s.warm = 0;
      var miss = rps * (1 - hit), ok = Math.min(miss, LC), lim = miss - ok, cost = (ok * 0.012 + (s.cache ? rps * 0.0001 : 0)) * 3600, lat = hit * 40 + (1 - hit) * qlat(1800, miss / LC * 0.6);
      return { nodes: [N("u", "Users", f0(rps) + " prompts/s", 0.1, 0.55, 0, "ok")].concat(s.cache ? [N("c", "Semantic cache", s.warm < 0.9 ? "warming up" : "match ≥ " + s.thr + "%", 0.45, 0.2, 0, "ok")] : []).concat([N("l", "LLM", f0(ok) + " / " + LC + " req/s", 0.82, 0.7, miss / LC)]),
        edges: [E("u", s.cache ? "c" : "l", s.cache ? [[rps * hit, COL.ok], [miss, COL.warn]] : [[ok, COL.warn], [lim, COL.bad]])].concat(s.cache ? [E("c", "l", [[ok, COL.warn], [lim, COL.bad]])] : []),
        m: [[s.cache ? pc(hit) : "off", "Cache hit rate", s.cache && hit > 0.4 ? "ok" : ""], [s.cache ? pc(hit * wrong) : "0%", "Wrong answers", hit * wrong > 0.05 ? "bad" : hit * wrong > 0.01 ? "warn" : ""], ["$" + f0(cost), "Cost / hour", ""], [msf(lat), "Avg latency", lat > 1500 ? "warn" : ""], [pc(Math.min(miss / LC, 9.99)), "LLM rate limit used", miss > LC ? "bad" : miss > LC * 0.8 ? "warn" : ""]],
        chart: [hit * 100, hit * wrong * 100, cost], status: lim > 0.5 ? "LLM rate limit hit: " + f0(lim) + " prompts/s fail." : hit * wrong > 0.05 ? "Threshold too loose: users receive answers to other questions." : "Healthy." };
    }
  };

  SIMS["site-raft-consensus"] = {
    title: "Raft leader election",
    intro: "Five nodes agree on a single leader. Crash it or cut the network and watch a new election, higher terms and who can still commit writes.",
    short: { what: "Raft keeps a replicated log consistent. One leader accepts writes and replicates them; followers vote for a new leader when heartbeats stop.",
      why: "It gives a cluster one agreed order of events, so it survives node failures without split-brain.",
      trade: "Writes need a majority. With fewer than 3 of 5 nodes reachable the cluster stops accepting writes rather than risk inconsistency.",
      say: "Leader-based consensus: commit once a majority has the entry, elect a new leader with a higher term after a timeout." },
    controls: [rng("writes", "Client writes", 1, 100, 1, 20, " /s")],
    actions: [{ label: "Crash the leader", primary: true, fn: function (s) { s.n.forEach(function (x) { if (x.alive && x.role === "L") x.alive = false; }); } },
      { label: "Crash a follower", fn: function (s) { var f = s.n.filter(function (x) { return x.alive && x.role !== "L"; }); if (f.length) f[0].alive = false; } },
      { label: "Isolate 2 nodes", fn: function (s) { s.n[3].grp = 1; s.n[4].grp = 1; } },
      { label: "Heal & restart all", fn: function (s) { s.n.forEach(function (x) { x.alive = true; x.grp = 0; x.role = x.role === "L" ? "L" : "F"; x.to = rnd(1.5, 3.2); }); } }],
    tips: ["<b>Crash the leader</b>: after the election timeout a follower becomes candidate and wins with a higher term.",
      "<b>Crash a follower</b> twice: with only 2 of 5 alive there is no majority, so writes stop.",
      "<b>Isolate 2 nodes</b>: the majority side keeps writing. The isolated pair cannot elect anyone.",
      "Isolate the leader's side, then <b>heal</b>: the old leader sees a higher term and steps down."],
    legend: [[COL.ok, "heartbeat / replication"], [COL.warn, "vote request"], [COL.bad, "no quorum"]],
    chart: [{ n: "Commits / s", c: COL.acc }, { n: "Term", c: COL.pur }, { n: "Alive nodes", c: COL.blue }], own: true,
    init: function () {
      var n = []; for (var i = 0; i < 5; i++) n.push({ alive: true, role: "F", term: 0, voted: -1, to: rnd(1.5, 3.2), grp: 0 });
      return { n: n, elections: 0 };
    },
    step: function (s, dt) {
      var n = s.n, i, j;
      n.forEach(function (x, idx) { x.i = idx; });
      n.forEach(function (L) {
        if (!L.alive || L.role !== "L") return;
        n.forEach(function (x) { if (x !== L && x.alive && x.grp === L.grp) { if (x.term > L.term) { L.role = "F"; L.term = x.term; L.to = rnd(1.5, 3.2); } } });
        if (L.role !== "L") return;
        n.forEach(function (x) { if (x !== L && x.alive && x.grp === L.grp && x.term <= L.term) { x.term = L.term; x.role = "F"; x.to = rnd(1.5, 3.2); } });
      });
      n.forEach(function (c) {
        if (!c.alive || c.role === "L") return;
        c.to -= dt;
        if (c.to > 0) return;
        c.term++; c.role = "C"; c.to = rnd(1.5, 3.2); s.elections++;
        var votes = 1;
        n.forEach(function (x) { if (x !== c && x.alive && x.grp === c.grp && c.term > x.term) { x.term = c.term; x.role = "F"; x.to = rnd(1.5, 3.2); votes++; } });
        if (votes >= 3) { c.role = "L"; n.forEach(function (x) { if (x !== c && x.role === "L" && x.grp !== c.grp) { /* old leader keeps role until it sees the new term */ } }); }
      });
      var alive = n.filter(function (x) { return x.alive; }).length, L = null;
      n.forEach(function (x) { if (x.alive && x.role === "L" && (!L || x.term > L.term)) L = x; });
      var quorum = L ? n.filter(function (x) { return x.alive && x.grp === L.grp; }).length >= 3 : false, commit = L && quorum ? s.writes : 0;
      var nodes = [N("cl", "Clients", f0(s.writes) + " writes/s", 0.07, 0.5, 0, "ok")], edges = [];
      n.forEach(function (x, idx) {
        var a = -Math.PI / 2 + idx * 2 * Math.PI / 5, role = !x.alive ? "down" : x.role === "L" ? "Leader" : x.role === "C" ? "Candidate" : "Follower";
        nodes.push(N("n" + idx, "node-" + (idx + 1), (x.alive ? role + " · term " + x.term : "crashed") + (x.grp ? " ⚡" : ""), 0.56 + 0.27 * Math.cos(a), 0.5 + 0.34 * Math.sin(a), 0, !x.alive ? "down" : x.role === "L" ? (quorum || x !== L ? "ok" : "bad") : x.role === "C" ? "warn" : undefined));
        x.s = x;
      });
      n.forEach(function (x, idx) {
        if (!x.alive) return;
        n.forEach(function (y, jdx) {
          if (x === y || !y.alive || y.grp !== x.grp) return;
          if (x.role === "L") edges.push(E("n" + idx, "n" + jdx, [[2, x === L && !quorum ? COL.bad : COL.ok]]));
          else if (x.role === "C") edges.push(E("n" + idx, "n" + jdx, [[3, COL.warn]]));
        });
      });
      if (L) edges.push(E("cl", "n" + L.i, [[s.writes, quorum ? COL.ok : COL.bad]]));
      return { nodes: nodes, edges: edges,
        m: [[L ? "node-" + (L.i + 1) : "none", "Leader", L ? "ok" : "bad"], [L ? L.term + "" : Math.max.apply(null, n.map(function (x) { return x.term; })) + "", "Term", ""], [alive + " / 5", "Nodes alive", alive < 5 ? "warn" : "ok"], [f0(commit), "Commits / s", commit ? "ok" : "bad"], [s.elections + "", "Elections held", ""]],
        chart: [commit, L ? L.term : 0, alive], status: !L ? "No leader: election in progress." : !quorum ? "Leader has no majority: writes are refused." : "Healthy: writes are committed by a majority." };
    }
  };

  // ---------- Parametrised simulations for the remaining topics ----------
  // Each row: title, "front|bottleneck|downstream", fix toggle, friction knob, outage button, what, why, trade-off, interview line.
  var ARCH = [
    ["Capacity planning", "Load balancer|App servers|Database", "Headroom (N+1)", "Peak-to-average ratio", "an app server", "Capacity planning estimates peak traffic and sizes servers, storage and bandwidth to carry it with headroom.", "Under-provisioning drops requests at peak; over-provisioning wastes money.", "Peaks are hard to predict, so you trade cost against the risk of running hot.", "Estimate QPS from users and actions, multiply for peak, then add N+1 headroom."],
    ["Networking", "DNS|Load balancer|Web server", "Keep-alive connections", "Network latency", "a network link", "A request crosses DNS, TCP, TLS and routing before any code runs; each hop adds latency.", "Knowing where time goes lets you cut round trips with keep-alive, caching and nearby servers.", "Reusing connections saves handshakes but holds server resources.", "Reduce round trips: keep-alive, HTTP/2, CDN, and place servers near users."],
    ["3D architecture", "Edge / CDN|Application tier|Data tier", "Cache layer", "Cross-tier chatter", "the application tier", "A typical web system layers edge, application and data tiers, each scaled independently.", "Layers let you scale, secure and replace parts without rewriting the whole.", "More layers mean more hops, more latency and more things that can fail.", "Stateless app tier behind a balancer, a cache in front of the data tier, and a CDN at the edge."],
    ["Cache eviction", "App|Cache (limited memory)|Database", "LRU eviction", "Working set vs memory", "the cache node", "When a cache is full it must evict something. LRU drops the least recently used; others drop by age or frequency.", "A good policy keeps the hot items in memory so most reads still hit.", "Smart eviction costs bookkeeping, and a scan of cold data can flush the whole cache.", "LRU or LFU, sized so the hot working set fits, and watch the hit rate."],
    ["SQL vs NoSQL", "API|Query layer|Storage engine", "Schema fits the access pattern", "Join complexity", "the primary store", "SQL gives joins, transactions and a rigid schema; NoSQL trades those for easy horizontal scale and flexible data.", "Choosing by access pattern avoids rewrites later.", "SQL scales writes harder; NoSQL pushes joins and consistency into your code.", "Start with SQL for relational data and transactions; use NoSQL for huge key-value or document workloads."],
    ["CAP theorem", "Client|Replica A (partitioned)|Replica B", "Quorum reads", "Partition severity", "the network between replicas", "During a network partition a system must choose between staying consistent and staying available.", "It frames every replicated-database decision: which failure do you tolerate?", "CP systems refuse requests during a partition; AP systems answer but may return stale data.", "Partitions will happen, so choose consistency or availability per operation, not both."],
    ["Query plans", "App|Query planner|Table scan / index", "Index on the filter column", "Table size", "the database", "A query planner chooses how to read data: scan the whole table or follow an index.", "A missing index turns a millisecond lookup into a full scan that grows with the table.", "Indexes speed reads but slow writes and use storage.", "Index the columns you filter and sort on, and read EXPLAIN before guessing."],
    ["Elasticsearch", "API|Search cluster|Source database", "Inverted index", "Index size", "a search node", "Elasticsearch builds an inverted index from words to documents, so full-text search skips scanning every row.", "It answers search, filter and aggregation queries fast at scale.", "It is eventually consistent with the source of truth and costs memory and reindex effort.", "Keep the database as the source of truth and index into Elasticsearch asynchronously."],
    ["Database deadlock", "App|Transaction manager|Row locks", "Consistent lock ordering", "Lock contention", "a lock holder", "A deadlock happens when two transactions each wait for a lock the other holds.", "The database must detect it and abort one, so your code must retry safely.", "Taking locks in a fixed order prevents it but needs discipline; short transactions help but limit atomicity.", "Lock rows in the same order everywhere, keep transactions short and retry on deadlock."],
    ["Transactions", "App|Transaction engine|Storage", "ACID transactions", "Concurrent writers", "the transaction log", "A transaction groups operations so they all happen or none do (atomicity), keeping data consistent.", "Without it a crash mid-update leaves half-applied state, like money debited but not credited.", "Stronger isolation means more locking and lower throughput.", "Wrap related writes in a transaction and pick the weakest isolation that is still correct."],
    ["Real-time updates", "Server events|Push gateway|Browser clients", "WebSocket push", "Connected clients", "the push gateway", "Instead of polling, the server pushes updates to clients over WebSockets or server-sent events.", "Users see changes instantly and the server avoids thousands of pointless poll requests.", "Persistent connections use memory and complicate load balancing and reconnects.", "WebSockets or SSE behind a gateway, with a pub/sub bus to fan out events."],
    ["Real-time analytics", "Event stream|Stream processor|Dashboard store", "Pre-aggregation", "Event cardinality", "the stream processor", "Events are aggregated as they arrive so dashboards update in seconds, not hours.", "Decisions like fraud checks or alerts cannot wait for a nightly batch.", "Stream processing is harder to get right than batch and handles late data with trade-offs.", "Pre-aggregate in windows in a stream processor and serve results from a fast store."],
    ["API gateway", "Clients|API gateway|Backend services", "Auth and caching at the edge", "Routes and plugins", "the gateway", "An API gateway is the single front door: auth, routing, rate limits and caching before requests reach services.", "Cross-cutting concerns live in one place instead of every service.", "It is a critical path component and can become a bottleneck or single point of failure.", "Run the gateway redundantly and keep it thin: auth, routing, throttling."],
    ["Region failover", "Global DNS|Primary region|Standby region", "Warm standby region", "Replication lag", "the primary region", "If a whole region fails, traffic is redirected to a standby region.", "A regional outage should not take the product offline.", "Hot standbys cost double; cold ones recover slowly and may lose recent data.", "Replicate data across regions, health-check DNS, and rehearse the failover."],
    ["Distributed lock", "Workers|Lock service|Shared resource", "Fencing tokens", "Clock drift", "the lock holder", "A distributed lock lets only one worker at a time touch a shared resource.", "It prevents double processing and corrupted updates across machines.", "Locks can expire while the holder is paused, so two workers think they hold it.", "Use a lease with a fencing token, and prefer idempotent operations over locks."],
    ["Service discovery", "Client|Registry|Service instances", "Health-checked registry", "Instance churn", "a service instance", "Services register their addresses in a registry so callers can find healthy instances as they come and go.", "Instances change constantly in the cloud; hard-coded addresses break.", "A registry is another system to run, and stale entries send traffic to dead instances.", "Register with TTL heartbeats, let clients cache results, and remove unhealthy nodes quickly."],
    ["REST vs GraphQL vs gRPC", "Client|API layer|Services", "Batching / one round trip", "Payload size", "the API layer", "REST uses resources over HTTP, GraphQL lets clients ask for exact fields, and gRPC uses compact binary calls.", "Each fits a different client mix: public APIs, flexible UIs, internal services.", "GraphQL risks expensive queries; gRPC is awkward for browsers; REST can over- or under-fetch.", "REST for public APIs, GraphQL for varied UIs, gRPC between internal services."],
    ["API pagination", "Client|API|Database", "Cursor pagination", "Page depth", "the database", "Pagination returns results in pages. Offset pagination slows down deep pages; cursors stay fast.", "Returning a million rows at once would crash clients and servers.", "Cursors cannot jump to page 500 and need a stable sort key.", "Cursor-based pagination on an indexed, unique sort key."],
    ["HTTP caching", "Browser|CDN / proxy|Origin", "ETag / Cache-Control", "Content change rate", "the origin", "HTTP caching headers tell browsers and proxies how long to reuse a response and how to revalidate it.", "The fastest request is the one never sent.", "Long caching risks stale content unless you version URLs or revalidate with ETags.", "Cache-Control with long TTLs for versioned assets, ETag revalidation for the rest."],
    ["Webhooks", "Provider|Delivery queue|Your endpoint", "Retries with backoff", "Endpoint slowness", "your endpoint", "A webhook is the provider calling your URL when something happens, instead of you polling.", "It delivers events promptly with little wasted traffic.", "Your endpoint can be down or slow, so delivery needs retries and idempotent handling.", "Verify signatures, acknowledge fast, process asynchronously and dedupe by event id."],
    ["GeoDNS vs anycast", "User|DNS / anycast routing|Regional servers", "Nearest-region routing", "Distance to the region", "a regional server", "GeoDNS answers with a nearby IP; anycast advertises the same IP from many places and the network picks the closest.", "Sending users to a nearby region cuts latency and spreads load.", "DNS answers are cached so failover is slow; anycast is fast to fail over but needs network control.", "Anycast or GeoDNS to the nearest healthy region, with health checks."],
    ["Test pyramid", "Developer|Test suite|Release", "Many unit tests", "UI test share", "the test suite", "Many fast unit tests, fewer integration tests and a handful of slow end-to-end tests.", "Fast feedback catches most bugs cheaply; slow tests are flaky and expensive.", "Too few unit tests let bugs through; too many end-to-end tests make the pipeline slow.", "A wide base of unit tests, a middle of integration tests, a thin top of end-to-end."],
    ["Load testing", "Load generator|System under test|Database", "Gradual ramp-up", "Test realism", "the system under test", "Load testing pushes simulated traffic at a system to find its limits before users do.", "You find the saturation point and failure mode on your schedule, not during a launch.", "Unrealistic traffic gives false confidence; testing production risks real users.", "Ramp traffic, watch latency and errors, and find the knee before the cliff."],
    ["Chaos engineering", "Experiment|Service mesh|Dependencies", "Fallbacks in place", "Blast radius", "a dependency", "Chaos engineering injects failures on purpose to check the system copes.", "You learn about hidden weaknesses in a controlled way instead of at 3 a.m.", "Experiments carry risk; start small and have an abort switch.", "Define steady state, inject one failure, limit the blast radius, and fix what breaks."],
    ["Contract testing", "Consumer|Contract broker|Provider", "Consumer-driven contracts", "API change rate", "the provider", "Consumer and provider each test against a shared contract, so API changes are caught without a full integration environment.", "Teams can ship independently without breaking each other.", "Contracts need maintenance and do not cover behaviour beyond what they specify.", "Consumer-driven contracts verified in each provider's CI."],
    ["Testing in production", "Users|Feature flags / canary|Production", "Canary rollout", "Exposure percentage", "the canary", "Release to a small slice of real traffic, watch metrics and roll back quickly.", "Staging never matches production; real traffic reveals real problems.", "A bad release still reaches some users, so you need flags, monitoring and fast rollback.", "Feature flags, canary releases and automated rollback on error-rate alarms."],
    ["How LLMs work", "Prompt|Model (GPU)|Generated tokens", "KV cache", "Prompt length", "the GPU", "An LLM reads tokens and predicts the next one, repeatedly. Cost grows with prompt and output length.", "Understanding tokens, context and decoding explains latency, cost and quirks.", "Longer context gives better answers but costs more and runs slower.", "Latency is time-to-first-token plus tokens times per-token speed."],
    ["Vector search", "Query|Vector index|Source documents", "Approximate index (ANN)", "Dataset size", "the index node", "Vector search finds items whose embeddings are close to the query's embedding.", "It matches meaning, not keywords, which powers semantic search and RAG.", "Approximate indexes trade a little recall for big speed; embeddings must be recomputed on model change.", "Embed documents, store in an ANN index like HNSW, and filter by metadata."],
    ["RAG", "Question|Retriever|LLM", "Retrieval before generation", "Chunks retrieved", "the retriever", "Retrieval-augmented generation fetches relevant documents and gives them to the model with the question.", "The model answers from your up-to-date data and can cite sources.", "Bad retrieval gives bad answers, and more context adds cost and latency.", "Chunk, embed, retrieve top-k, rerank, then generate with the context."],
    ["LLM serving", "Requests|Batching scheduler|GPU", "Continuous batching", "Output length", "a GPU", "LLM servers batch many requests together on a GPU to use it efficiently.", "A GPU is expensive; batching multiplies throughput.", "Bigger batches raise latency for each request and the KV cache limits concurrency.", "Continuous batching with a KV cache, autoscale on queue depth."],
    ["AI cost and limits", "App|Token budget / limiter|LLM API", "Prompt caching and limits", "Tokens per request", "the LLM provider", "LLM APIs bill per token and enforce rate limits on tokens and requests per minute.", "Costs scale with usage; one runaway loop can burn a month's budget.", "Cheaper models and shorter prompts reduce quality or capability.", "Budgets and quotas per user, cache repeated prompts, route easy tasks to cheaper models."],
    ["AI agents", "User goal|Agent loop|Tools", "Step limit and guardrails", "Steps per task", "a tool", "An agent loops: the model decides, calls a tool, reads the result and decides again.", "It can complete multi-step tasks no single prompt could.", "Every step adds latency, cost and chance of error; loops can run away.", "Cap steps, validate tool outputs, log every call and keep a human in the loop for risky actions."],
    ["Guardrails", "User input|Guardrail checks|LLM", "Input and output filters", "Attack aggressiveness", "the guardrail service", "Guardrails screen prompts and responses for injection, leaks and policy violations.", "Models can be tricked; checks keep harmful or private content in or out.", "Filters add latency and can block legitimate requests.", "Layer input checks, output checks and least-privilege tools; never trust model output."],
    ["LLM evals", "Test set|Eval runner|Model", "Automated eval suite", "Test set size", "the model endpoint", "Evals run a model against a fixed set of examples and score the answers.", "Without evals you cannot tell if a prompt or model change helped.", "Automatic graders are imperfect and test sets can go stale.", "A versioned eval set run on every change, with human review of edge cases."],
    ["Fine-tune vs RAG", "Request|Knowledge strategy|Model", "RAG for fresh facts", "Data change rate", "the vector store", "RAG injects knowledge at query time; fine-tuning bakes style and behaviour into the model weights.", "Facts that change belong in retrieval; behaviour and format belong in tuning.", "Fine-tuning is costly to update; RAG adds retrieval latency.", "RAG for knowledge, fine-tune for tone and structure, prompting first."],
    ["Deployment strategies", "Router|New version rollout|Old version", "Canary rollout", "Bug severity", "the new version", "Rolling, blue-green and canary releases move users to a new version with different risk.", "A bad deploy should hurt few users and roll back fast.", "Blue-green needs double capacity; canary needs good metrics.", "Canary with automated rollback on errors, blue-green for instant cutover."],
    ["CI/CD pipeline", "Commit|Build and test|Deploy", "Parallel test stages", "Test duration", "the build agent", "CI builds and tests every change; CD ships it automatically.", "Small, frequent, tested releases are safer than big rare ones.", "A slow or flaky pipeline blocks everyone.", "Fast pipeline, trunk-based development, automated deploy with rollback."],
    ["Docker layers", "Dockerfile|Layer cache|Image registry", "Layer caching", "Changed layer position", "the build host", "Each Dockerfile instruction creates a layer; unchanged layers are reused from cache.", "Ordering instructions well makes builds and pulls much faster.", "Changing an early layer invalidates everything after it.", "Copy dependency files first, install, then copy source, so code edits do not reinstall dependencies."],
    ["Kubernetes", "Scheduler|Nodes|Pods", "Resource requests set", "Pod density", "a node", "Kubernetes schedules containers onto nodes, restarts failures and scales replicas.", "It automates placement and self-healing across a fleet.", "It adds operational complexity and mis-set requests waste or starve nodes.", "Set requests and limits, use health probes, and spread replicas across nodes."],
    ["SLOs and alerting", "Service|Error budget|On-call", "Burn-rate alerts", "Alert noise", "the service", "An SLO is a reliability target, such as 99.9% success. The error budget is how much failure you can afford.", "It turns reliability into a number and tells you when to ship or stabilise.", "Tighter SLOs cost more and slow feature work; noisy alerts burn out teams.", "Alert on burn rate of the error budget, not on every blip."],
    ["Infrastructure as code", "Git|Plan and apply|Cloud resources", "Reviewed plan before apply", "Manual drift", "the cloud account", "Infrastructure is declared in code and applied by tools like Terraform.", "Environments become reproducible, reviewable and recoverable.", "State files and drift need care; a bad apply can delete real resources.", "Review the plan in CI, keep state remote and locked, and avoid manual changes."],
    ["Metrics, logs, traces", "Application|Telemetry pipeline|Storage", "Sampling and retention", "Telemetry volume", "the telemetry pipeline", "Metrics show trends, logs show events and traces show one request across services.", "Together they let you find what broke, where and why.", "Storing everything is expensive; sampling loses detail.", "Metrics for alerting, traces for latency, logs for detail, with sensible retention."],
    ["Distributed tracing", "Request|Trace collector|Trace store", "Context propagation", "Services per request", "the collector", "A trace follows one request through every service as a tree of timed spans.", "It shows which service made a request slow.", "Every service must propagate context; tracing everything is costly.", "Propagate trace ids everywhere and sample so the common case is cheap."],
    ["Trace sampling", "Services|Sampler|Trace store", "Tail-based sampling", "Traffic volume", "the trace store", "Sampling keeps only some traces. Head sampling decides at the start; tail sampling decides after seeing the result.", "Keeping errors and slow requests while dropping routine ones controls cost.", "Tail sampling needs buffering memory; head sampling may miss rare failures.", "Keep all errors and slow traces, sample the healthy rest."],
    ["Metric cardinality", "App|Metrics database|Dashboards", "Bounded label values", "Unique label values", "the metrics database", "Cardinality is the number of unique label combinations. A user id label can explode it.", "High cardinality makes metric stores slow and expensive.", "Fewer labels lose detail; high-detail data belongs in logs or traces.", "Never label by user id or URL; keep labels bounded."],
    ["Batch vs stream", "Source data|Processing engine|Output tables", "Streaming for fresh data", "Data volume", "the processing job", "Batch processes data in big scheduled chunks; streaming processes events as they arrive.", "Freshness needs differ: nightly reports versus fraud alerts.", "Streaming is more complex; batch is simpler but stale.", "Batch for cheap and simple, streaming when minutes matter."],
    ["Change data capture", "Source database|CDC connector|Downstream systems", "Log-based CDC", "Write rate", "the connector", "CDC reads the database's change log and emits each insert, update and delete as an event.", "Keeps search, caches and warehouses in sync without dual writes.", "Connectors must handle schema changes and falling behind the log.", "Log-based CDC into Kafka, with consumers updating derived stores."],
    ["Lake vs warehouse", "Sources|Storage layer|Analysts", "Curated warehouse tables", "Data messiness", "the storage layer", "A data lake stores raw files cheaply; a warehouse stores structured, modelled tables for fast SQL.", "Lakes keep everything for later; warehouses give reliable, fast analytics.", "Lakes can become swamps; warehouses are costlier and rigid.", "Land raw data in a lake, model curated tables in a warehouse or lakehouse."],
    ["Exactly-once", "Producer|Stream processor|Sink", "Idempotent sink + transactions", "Failure rate", "the processor", "Exactly-once processing means each event has an effect once even with retries and crashes.", "Double counts and lost events corrupt financial and analytic results.", "True exactly-once is expensive; usually it is at-least-once plus idempotent writes.", "At-least-once delivery plus idempotent or transactional writes."],
    ["Backfills", "Historical data|Backfill job|Live tables", "Throttled backfill", "Backfill size", "the backfill job", "A backfill reprocesses historical data, for example after fixing a bug or adding a field.", "Old data needs the same correctness as new data.", "It competes with live traffic for resources and can overwrite good data.", "Throttle, run idempotently in partitions, and verify before swapping in."],
    ["B-tree vs LSM", "Writes|Storage engine|Disk", "LSM tree (write optimised)", "Write volume", "the disk", "B-trees update pages in place; LSM trees buffer writes in memory and merge sorted files in the background.", "LSM engines handle heavy writes; B-trees give steady, fast reads.", "LSM adds read and space amplification and compaction spikes; B-trees pay random writes.", "LSM for write-heavy workloads, B-tree for balanced or read-heavy ones."],
    ["Write-ahead log", "Transaction|WAL|Data files", "Write-ahead logging", "Commit rate", "the database process", "A write-ahead log records changes before applying them, so a crash can replay the log.", "It gives durability without writing every data page on each commit.", "Every commit waits for a log flush and logs must be archived and truncated.", "Log first, fsync on commit, replay after crash, and checkpoint regularly."],
    ["MVCC", "Readers and writers|Version store|Storage", "Multi-version concurrency", "Long-running transactions", "the version store", "MVCC keeps multiple versions of a row so readers do not block writers.", "Reads stay fast under heavy writes.", "Old versions pile up and need vacuuming; long transactions bloat storage.", "Snapshot reads without locks, with vacuum and short transactions."],
    ["Row vs column store", "Query|Storage format|Disk", "Columnar storage", "Columns per query", "the disk", "Row stores keep whole records together; column stores keep each column together.", "Analytics read a few columns over many rows, which columns serve far better.", "Row stores are better for single-record lookups and inserts.", "Row store for OLTP, column store for analytics."],
    ["Event sourcing", "Commands|Event log|Read models", "Event log as truth", "Event volume", "the projection", "Instead of storing the current state, store every change as an event and derive state by replaying them.", "You get a full audit trail and can rebuild any view.", "Replays get slow, schemas must evolve, and reads need separate projections.", "Append-only events, snapshots for speed, and projections for queries."],
    ["Outbox pattern", "Service|Outbox table|Message broker", "Transactional outbox", "Relay delay", "the relay", "Write the event to an outbox table in the same transaction as the data, then a relay publishes it.", "It avoids the dual-write problem: a saved record with a lost event, or the reverse.", "Delivery is at-least-once, so consumers must dedupe, and the relay adds delay.", "Outbox plus relay or CDC, with idempotent consumers."],
    ["Gossip protocol", "Node|Peer nodes|Cluster state", "Random peer gossip", "Cluster size", "a node", "Each node regularly tells a few random peers what it knows, so information spreads like a rumour.", "It scales to large clusters with no central coordinator.", "Information is eventually consistent and takes rounds to converge.", "Gossip membership and failure detection, as Cassandra and Consul do."],
    ["CRDTs and conflicts", "Replica A|Merge layer|Replica B", "CRDT merge", "Concurrent edits", "the merge layer", "CRDTs are data types designed so concurrent edits on different replicas merge automatically.", "Offline and multi-region editing converge without a central lock.", "They add metadata overhead and limit which operations are expressible.", "CRDTs for collaborative and offline data, last-write-wins only where loss is acceptable."],
    ["OAuth and OIDC", "App|Authorization server|Resource API", "Short-lived tokens + PKCE", "Token lifetime", "the auth server", "OAuth delegates access with tokens; OIDC adds a standard identity layer on top.", "Apps never see the user's password and access can be scoped and revoked.", "Token handling is easy to get wrong, and a stolen token acts as the user until it expires.", "Authorization code flow with PKCE, short access tokens and refresh rotation."],
    ["JWT vs sessions", "Client|Auth check|Session store", "Stateless JWT", "Revocation need", "the session store", "Sessions keep state on the server; JWTs carry signed claims the client presents on each request.", "JWTs avoid a lookup per request; sessions allow instant revocation.", "JWTs are hard to revoke before expiry; sessions need shared storage.", "Short-lived JWTs with refresh tokens, or server sessions when instant revocation matters."],
    ["TLS handshake", "Client|TLS handshake|Server", "Session resumption", "Round-trip time", "the server", "A TLS handshake agrees on keys and verifies the server before any data flows.", "It protects data in transit from eavesdropping and tampering.", "The handshake costs round trips and CPU, reduced by resumption and TLS 1.3.", "TLS 1.3 with session resumption and certificates from a trusted CA."],
    ["Password hashing", "Login|Hash function|User database", "Slow salted hash (bcrypt)", "Hash cost", "the auth service", "Passwords are stored as slow, salted hashes, never as plain text.", "A stolen database should not reveal passwords.", "Slower hashes protect better but use more CPU on every login.", "bcrypt, scrypt or Argon2 with a per-user salt and a tuned cost."],
    ["Secrets rotation", "Application|Secrets manager|Database", "Automatic rotation", "Rotation interval", "the secrets manager", "Secrets such as database passwords are replaced regularly so a leak has a short life.", "A leaked credential becomes useless once rotated.", "Rotation can break running apps if they cache the old secret.", "Store secrets in a manager, fetch at runtime and rotate with overlap."],
    ["DDoS and WAF", "Internet|WAF / DDoS shield|Application", "WAF rules and scrubbing", "Attack traffic", "the application", "A WAF filters malicious requests; DDoS protection absorbs floods of traffic before they reach you.", "A flood can knock a service offline even if each request looks valid.", "Aggressive filtering blocks real users; capacity at the edge costs money.", "CDN and WAF in front, rate limits, and autoscaling behind."],
    ["Payment gateway", "Checkout|Payment gateway|Bank network", "Idempotent charges", "Bank latency", "the bank", "A payment gateway authorises and captures card payments by talking to banks and card networks.", "Merchants get one API instead of integrating every bank.", "Bank calls are slow and can fail ambiguously, so retries must not double charge.", "Idempotency keys, async confirmation via webhooks, and reconciliation."],
    ["Digital wallet", "App|Wallet ledger|Bank account", "Double-entry ledger", "Concurrent transactions", "the ledger", "A wallet keeps a balance in an internal ledger and moves money between accounts.", "Internal transfers are instant and cheap.", "The ledger must be exactly right: debits equal credits, and balances never go negative.", "Double-entry ledger, serialised per account, with immutable entries."],
    ["UPI payments", "Payer app|UPI switch|Payee bank", "Instant confirmation", "Bank response time", "the payee bank", "UPI routes instant bank-to-bank payments through a central switch using a virtual payment address.", "Users pay with a phone and no card details, settled in seconds.", "Success depends on two banks and the switch; pending states need status checks.", "Treat pending as unknown: poll status, never assume failure."],
    ["Reconciliation", "Our ledger|Matching job|Bank statements", "Daily automated matching", "Mismatch rate", "the matching job", "Reconciliation compares your records with the bank's to find missing, duplicate or mismatched payments.", "Systems drift; reconciliation is how money gets corrected.", "Matching depends on reliable ids and timing, and exceptions need people.", "Match by stable ids, auto-resolve the simple cases, queue the rest."],
    ["Saga pattern", "Orchestrator|Service steps|Compensations", "Compensating actions", "Step failure rate", "a saga step", "A saga splits a distributed transaction into steps, each with an undo action if a later step fails.", "Services cannot share one database transaction, but must still stay consistent.", "Intermediate states are visible, and compensations must be reliable and idempotent.", "Orchestrate steps with compensations, and make each one idempotent."],
    ["Inventory holds", "Cart|Inventory service|Stock", "Time-limited holds", "Abandoned carts", "the inventory service", "A hold reserves stock for a short time while the customer pays, then releases it if they do not.", "It stops overselling without locking stock forever.", "Holds make stock look unavailable to others, and expiry timing needs care.", "Atomic decrement with a TTL hold, released by expiry or payment failure."],
    ["Offline payments", "Device|Local store|Sync service", "Offline spend limit", "Offline duration", "the sync service", "Payments made without a connection are recorded locally and settled when the device reconnects.", "Payments should work in a basement or on a train.", "Offline means risk: double spending, and the merchant may not be paid.", "Cap offline amounts, sign records on the device, and reconcile on reconnect."],
    ["Fraud detection", "Transaction|Risk scoring|Decision", "Real-time risk scoring", "Fraud rate", "the scoring service", "Fraud systems score each transaction in real time from features and rules, then allow, challenge or block.", "Fraud losses grow fast if unchecked, but false blocks lose real customers.", "Tighter rules stop more fraud but cause more false declines.", "Rules plus a model, with step-up authentication for medium-risk cases."],
    ["URL shortener", "Client|Short-link service|Key-value store", "Cache hot links", "Link popularity skew", "the key-value store", "A URL shortener maps short codes to long URLs and redirects, so reads vastly outnumber writes.", "It is the classic exercise in estimates, ID generation and caching.", "Short ids must be unique and unguessable if private; analytics add write load.", "Base62 ids from a counter, a cache in front of the store, and a 301 or 302 redirect."],
    ["Job scheduler", "Scheduler|Job queue|Workers", "Leased job claims", "Jobs due at once", "a worker", "A job scheduler runs tasks at set times and retries failures.", "Reliable cron across many machines without running a job twice.", "Exactly-once is hard, so jobs must be idempotent and workers must lease jobs.", "Persist jobs, lease with a timeout, and make jobs idempotent."],
    ["Notifications", "Event|Notification service|Push / email provider", "Batching and queueing", "Fan-out size", "the push provider", "A notification service fans an event out to push, email and SMS across many users.", "Users expect timely, deduplicated alerts without overloading providers.", "Fan-out spikes can overwhelm providers, and users hate duplicates.", "Queue per channel, rate limit per provider, dedupe, and respect preferences."],
    ["WhatsApp", "Sender|Chat servers|Receiver", "Message queue for offline users", "Group size", "a chat server", "A chat system routes messages between persistent connections, storing them until the recipient is online.", "Messages must arrive once, in order, and quickly.", "Delivery guarantees, ordering and group fan-out multiply complexity.", "WebSockets, per-conversation ordering, ack-based delivery and store-and-forward."],
    ["Instagram", "Uploader|Media pipeline|Feed store", "Precomputed feeds", "Followers per user", "the media pipeline", "A photo app uploads media, makes several sizes and distributes them through feeds and a CDN.", "Feeds must be fast to open, and media must load worldwide.", "Fan-out on write is fast to read but heavy for celebrities.", "Object storage plus CDN for media, and a hybrid fan-out for feeds."],
    ["YouTube", "Uploader|Transcoding pipeline|CDN", "Adaptive bitrate + CDN", "Video length", "the transcoder", "Uploaded video is transcoded into many resolutions and served in chunks from a CDN.", "Viewers on any device and network get smooth playback.", "Transcoding is compute heavy, and storage and bandwidth dominate the cost.", "Chunked adaptive streaming from a CDN, transcoding queued and parallel."],
    ["Netflix", "Player|CDN appliances|Origin storage", "Pre-positioned content", "Catalogue popularity spread", "a CDN appliance", "Popular titles are pre-placed on servers inside ISPs, so streams rarely cross the internet.", "Streaming is bandwidth-heavy; serving locally saves cost and improves quality.", "Cache fill must happen off-peak, and long-tail titles still hit the origin.", "Push content to edge caches overnight based on predicted demand."],
    ["Uber", "Rider app|Dispatch service|Driver locations", "Geospatial index", "Location update rate", "the dispatch service", "Drivers stream locations into a geospatial index, and dispatch matches each rider to a nearby driver.", "Matching must be fast and fair while locations constantly change.", "Frequent updates are a huge write load; stale locations cause bad matches.", "Geohash or S2 cells in memory, partitioned by area, with short-lived location data."],
    ["Google Maps", "Client|Routing service|Map tile store", "Precomputed tiles and hierarchies", "Route length", "the routing service", "Maps serve pre-rendered tiles and compute routes over a road graph using hierarchical shortcuts.", "Raw shortest-path on a continent-wide graph is far too slow per request.", "Precomputation is fast to query but must be refreshed with traffic and road changes.", "Tile CDN for rendering and contraction hierarchies for routing."],
    ["Twitter/X", "Poster|Fan-out service|Timelines", "Fan-out on write", "Follower count", "the fan-out service", "A tweet is written to every follower's timeline (fan-out on write), except for huge accounts.", "Opening a timeline must be one fast read.", "Celebrities have millions of followers, so hybrid fan-out is used for them.", "Push to normal users' timelines, pull celebrity tweets at read time."],
    ["Dropbox", "Client|Sync service|Block store", "Block-level dedupe", "File change size", "the block store", "Files are split into blocks, hashed and uploaded only if not stored, then synced across devices.", "Large files sync fast, and unchanged blocks are never re-sent.", "Metadata consistency and conflicts between devices are the hard parts.", "Chunk and hash blocks, store metadata separately, and resolve conflicts explicitly."],
    ["News feed ranking", "Candidates|Ranking model|Feed", "Two-stage ranking", "Candidate count", "the ranking service", "A feed retrieves many candidate posts, scores them with a model and shows the best.", "Chronological feeds bury what users care about.", "Heavy models are slow, so a cheap retrieval stage must narrow candidates first.", "Retrieve candidates, rank with a model under a latency budget, then re-rank for diversity."],
    ["Search autocomplete", "Keystroke|Suggest service|Trie / index", "Precomputed top suggestions", "Queries per second", "the suggest service", "Autocomplete returns likely completions as the user types, from a prefix index of popular queries.", "It needs answers in tens of milliseconds on every keystroke.", "Freshness versus precomputation: trending queries need updates without rebuilding everything.", "A trie or prefix index with top-k cached per prefix, plus debouncing on the client."],
    ["Chat presence", "Clients|Presence service|Heartbeat store", "Heartbeat with TTL", "Number of friends", "the presence service", "Presence shows who is online using heartbeats; a missing heartbeat means offline.", "Users want to know who is available without the system being flooded.", "Broadcasting every change to every friend is a fan-out explosion.", "Heartbeats with TTL, push status only to active viewers, batch updates."],
    ["Web crawler", "URL frontier|Fetchers|Page store", "Politeness and dedupe", "Pages per site", "the fetcher fleet", "A crawler repeatedly takes URLs from a frontier, fetches pages and extracts new links.", "Search engines and datasets need fresh coverage of the web.", "Crawling too fast harms sites; duplicates and traps waste resources.", "Priority frontier, per-host politeness, URL dedupe, and robots.txt."],
    ["Distributed cache", "Clients|Cache cluster|Database", "Consistent hashing", "Hot key skew", "a cache node", "A distributed cache spreads keys across many nodes, using consistent hashing to place them.", "One machine cannot hold or serve everything.", "Node loss drops part of the cache, and hot keys overload one node.", "Consistent hashing with replicas, and local caching for very hot keys."],
    ["Shopping cart", "Client|Cart service|Cart store", "Persistent cart store", "Concurrent edits", "the cart store", "A cart service stores items per user or session, and must survive failures and merge guest and logged-in carts.", "A lost cart is a lost sale.", "Strong consistency is slow; eventual consistency can briefly show stale carts.", "Key-value store by user id, availability first, merge on login."],
    ["Ticket booking", "Buyer|Booking service|Seat inventory", "Seat holds with expiry", "Demand spike", "the seat inventory", "When thousands race for the same seats, bookings need holds and transactions to avoid double selling.", "Selling a seat twice is a trust and legal problem.", "Strong consistency limits throughput, so queues and waiting rooms protect the database.", "Waiting room, seat holds with expiry, and an atomic compare-and-set on each seat."],
    ["Logging system", "Services|Log shippers / queue|Index and storage", "Buffered ingestion", "Log volume", "the log indexer", "Services ship logs to a pipeline that buffers, parses, indexes and stores them for search.", "When something breaks, logs are often all you have.", "Indexing everything is costly; sampling or tiering storage loses or delays detail.", "Buffer through a queue, index recent logs, archive the rest cheaply."]
  ];
  function archSim(d) {
    var st = d[1].split("|"), B = st[1];
    return {
      title: d[0], intro: d[5], short: { what: d[5], why: d[6], trade: d[7], say: d[8] },
      controls: [rng("rps", "Traffic", 50, 1500, 50, 400, " req/s"), tog("fix", d[2], true), rng("knob", d[3], 0, 100, 5, 30, "%"), rng("cap", B + " capacity", 50, 800, 10, 300, " req/s")],
      actions: [{ label: "Break " + d[4] + " (10 s)", primary: true, fn: function (s) { s.out = 10; } }],
      tips: ["Turn <b>" + d[2] + "</b> off and raise traffic: <b>" + B + "</b> saturates and requests start failing.",
        "Press <b>Break " + d[4] + "</b>: errors spike while it is down, then recover after about 10 seconds.",
        "Raise <b>" + d[3] + "</b> to 100%: effective capacity halves and latency climbs.",
        "Raise <b>" + B + " capacity</b> to fix an overload, and compare that cost with the <b>" + d[2] + "</b> toggle."],
      legend: LEG_STD,
      chart: [{ n: "Throughput", c: COL.acc }, { n: "Latency ms", c: COL.warn }, { n: "Errors / s", c: COL.bad }], own: true,
      init: function () { return { out: 0 }; },
      step: function (s, dt) {
        var ab = s.fix ? 0.6 : 0, l1 = s.rps * (1 - ab), cap = s.out > 0 ? 0 : s.cap * (1 - s.knob / 200);
        if (s.out > 0) s.out -= dt;
        var sv = Math.min(l1, cap), dr = l1 - sv, u = cap > 0 ? l1 / cap : 9.99, lat = ab * 8 + (1 - ab) * (sv / Math.max(l1, 1)) * qlat(40 * (1 + s.knob / 50), Math.min(u, 0.97));
        var thr = s.rps * ab + sv;
        return { nodes: [N("c", "Clients", f0(s.rps) + " req/s", 0.1, 0.5, 0, "ok"), N("a", st[0], s.fix ? "absorbs " + f0(s.rps * ab) + " req/s" : "pass-through", 0.36, 0.5, 0, "ok"),
          N("b", B, s.out > 0 ? "down" : f0(sv) + " / " + f0(cap) + " req/s", 0.64, 0.5, Math.min(u, 1), s.out > 0 ? "bad" : undefined), N("d", st[2], f0(sv) + " req/s", 0.9, 0.5, Math.min(1, sv / (s.cap * 1.2)), "ok")],
          edges: [E("c", "a", s.rps, COL.blue), E("a", "b", [[sv, COL.ok], [dr, COL.bad]]), E("b", "d", [[sv, COL.ok]])],
          m: [[f0(thr), "Throughput / s", "ok"], [msf(lat), "Avg latency", lat > 150 ? "warn" : ""], [pc(dr / s.rps), "Error rate", dr > 1 ? "bad" : "ok"], [pc(Math.min(u, 9.99)), B + " load", u > 1 ? "bad" : u > 0.8 ? "warn" : ""], [s.knob + "%", d[3], s.knob > 70 ? "warn" : ""]],
          chart: [thr, lat, dr], status: s.out > 0 ? d[4] + " is down: " + f0(dr) + " req/s fail." : dr > 1 ? B + " is overloaded: " + f0(dr) + " req/s fail." : u > 0.8 ? B + " is running hot." : "Healthy." };
      }
    };
  }
  ARCH.forEach(function (d) { var id = "site-" + d[0].toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); if (!SIMS[id]) SIMS[id] = archSim(d); });

  // ---------- Runtime ----------
  var sim = null, S = null, parts = [], accs = {}, last = null, view = null, simAcc = 0, speed = 1, chartAcc = 0;
  var stage, chart;
  var state = { paused: false };

  function loadSim(id) {
    sim = SIMS[id]; if (!sim) return;
    S = { t: 0, hist: [] };
    sim.controls.forEach(function (c) { S[c.k] = c.val; });
    var ini = sim.init ? sim.init() : {};
    Object.keys(ini).forEach(function (k) { S[k] = ini[k]; });
    parts = []; accs = {}; simAcc = 0; chartAcc = 0; view = null;
    buildControls(); buildText();
    for (var i = 0; i < 4; i++) tickSim();
  }

  function buildControls() {
    var box = $("simControls"); box.innerHTML = "";
    sim.controls.forEach(function (c) {
      var wrap = el("div", "ctl");
      if (c.type === "toggle") {
        var lab = el("label", "tg"); lab.appendChild(el("span", null, c.label));
        var inp = document.createElement("input"); inp.type = "checkbox"; inp.checked = S[c.k]; inp.className = "sw";
        inp.addEventListener("change", function () { S[c.k] = inp.checked; });
        lab.appendChild(inp); wrap.appendChild(lab);
      } else if (c.type === "seg") {
        wrap.appendChild(el("div", "cl", c.label));
        var sg = el("div", "seg");
        c.opts.forEach(function (o) {
          var b = el("button", S[c.k] === o[0] ? "on" : "", o[1]); b.type = "button";
          b.addEventListener("click", function () { S[c.k] = o[0]; [].forEach.call(sg.children, function (x) { x.classList.toggle("on", x === b); }); });
          sg.appendChild(b);
        });
        wrap.appendChild(sg);
      } else {
        var head = el("div", "cl"); head.appendChild(el("span", null, c.label));
        var out = el("output", null, ""); head.appendChild(out); wrap.appendChild(head);
        var r = document.createElement("input"); r.type = "range"; r.min = c.min; r.max = c.max; r.step = c.step; r.value = S[c.k];
        var show = function () { out.textContent = c.fmt ? c.fmt(+r.value) + c.unit : (+r.value).toLocaleString() + c.unit; };
        r.addEventListener("input", function () { S[c.k] = +r.value; show(); }); show();
        wrap.appendChild(r);
      }
      box.appendChild(wrap);
    });
    var ac = $("simActions"); ac.innerHTML = "";
    (sim.actions || []).forEach(function (a) {
      var b = el("button", "btn" + (a.primary ? " primary" : ""), a.label); b.type = "button";
      b.addEventListener("click", function () { a.fn(S); tickSim(); }); ac.appendChild(b);
    });
    var rs = el("button", "btn", "Reset"); rs.type = "button"; rs.addEventListener("click", function () { loadSim(currentSimId); }); ac.appendChild(rs);
    var lg = $("legend"); lg.innerHTML = "";
    (sim.legend || LEG_STD).forEach(function (l) { var sp = el("span", "lg", l[1]); sp.style.setProperty("--c", l[0]); lg.appendChild(sp); });
  }

  function buildText() {
    var ul = $("tips"); ul.innerHTML = "";
    sim.tips.forEach(function (t) { var li = document.createElement("li"); li.innerHTML = t; ul.appendChild(li); });
    var sh = $("short"); sh.innerHTML = "";
    sh.appendChild(el("h3", null, "In short"));
    [["What", sim.short.what], ["Why", sim.short.why], ["Trade-off", sim.short.trade]].forEach(function (r) {
      var p = el("p"); p.appendChild(el("b", null, r[0] + ": ")); p.appendChild(document.createTextNode(r[1])); sh.appendChild(p);
    });
    var q = el("blockquote"); q.appendChild(el("b", null, "Say in the interview: ")); q.appendChild(document.createTextNode("“" + sim.short.say + "”")); sh.appendChild(q);
    var ch = $("chartLegend"); ch.innerHTML = "";
    sim.chart.forEach(function (c) { var sp = el("span", "lg line", c.n); sp.style.setProperty("--c", c.c); ch.appendChild(sp); });
  }

  function tickSim() {
    S.t += 0.25;
    view = sim.step(S, 0.25);
    chartAcc += 0.25;
    if (chartAcc >= 1 || !S.hist.length) { chartAcc = 0; S.hist.push(view.chart); if (S.hist.length > 60) S.hist.shift(); }
    var mt = $("metrics");
    if (mt.children.length !== view.m.length) { mt.innerHTML = ""; view.m.forEach(function () { var d = el("div", "metric"); d.appendChild(el("b")); d.appendChild(el("small")); mt.appendChild(d); }); }
    view.m.forEach(function (m, i) { var d = mt.children[i]; d.className = "metric " + (m[2] || ""); d.firstChild.textContent = m[0]; d.lastChild.textContent = m[1]; });
    setStatus(view.status, /Overload|drop|fail|lost|stale|twice|no majority|No healthy|Dropping|full|saturated|exhaust|refused|storm|Out of/i.test(view.status));
  }

  function setStatus(text, bad) { var s = $("status"); s.textContent = text; s.style.color = bad ? "var(--bad)" : "var(--muted)"; }

  function fit(c, h) {
    var dpr = window.devicePixelRatio || 1, w = c.clientWidth, hh = h || c.clientHeight;
    if (!w || !hh) return null;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(hh * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(hh * dpr); }
    var ctx = c.getContext("2d"); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); return { ctx: ctx, w: w, h: hh };
  }
  function css(n) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim(); }
  function rrect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

  function drawStage(dt) {
    var f = fit(stage); if (!f || !view) return;
    var ctx = f.ctx, w = f.w, h = f.h, nodes = view.nodes, pos = {}, i, ln = css("--line"), tx = css("--text"), mu = css("--muted");
    var nw = clamp(w * 0.19, 96, 148), nh = 42;
    for (i = 0; i < nodes.length; i++) for (var j = i + 1; j < nodes.length; j++) if (Math.abs(nodes[i].x - nodes[j].x) < 0.1) nh = Math.min(nh, Math.abs(nodes[i].y - nodes[j].y) * (h - 20) * 0.88);
    nh = Math.max(26, nh);
    nodes.forEach(function (n) { pos[n.id] = { x: 12 + nw / 2 + n.x * (w - 24 - nw) , y: 12 + nh / 2 + n.y * (h - 24 - nh) }; });
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = ln; ctx.globalAlpha = 0.35; ctx.lineWidth = 1;
    for (var gx = 0; gx < w; gx += 28) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke(); }
    for (var gy = 0; gy < h; gy += 28) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke(); }
    ctx.globalAlpha = 1;
    var off = (S.t * 12) % 14;
    view.edges.forEach(function (e) {
      var A = pos[e.a], B = pos[e.b]; if (!A || !B) return;
      var act = e.p.some(function (p) { return p[0] > 0.01; });
      ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y);
      ctx.setLineDash([5, 5]); ctx.lineDashOffset = -off; ctx.strokeStyle = act ? "rgba(96,165,250,.55)" : ln; ctx.lineWidth = 1.3; ctx.stroke(); ctx.setLineDash([]);
      if (!dt) return;
      e.p.forEach(function (p, k) {
        var key = e.a + ">" + e.b + "|" + k, rate = p[0];
        if (!(rate > 0.01)) return;
        accs[key] = (accs[key] || 0) + Math.min(12, Math.pow(rate, 0.55) * 0.6) * dt;
        while (accs[key] >= 1 && parts.length < 400) { accs[key] -= 1; parts.push({ a: e.a, b: e.b, t: 0, c: p[1] }); }
        if (accs[key] > 3) accs[key] = 0;
      });
    });
    parts = parts.filter(function (p) { return p.t < 1 && pos[p.a] && pos[p.b]; });
    parts.forEach(function (p) {
      p.t += dt / 1.3; var A = pos[p.a], B = pos[p.b], x = A.x + (B.x - A.x) * p.t, y = A.y + (B.y - A.y) * p.t;
      ctx.globalAlpha = 0.25; ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(x, y, 7, 0, 7); ctx.fill();
      ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(x, y, 3.6, 0, 7); ctx.fill();
    });
    nodes.forEach(function (n) {
      var P = pos[n.id], x = P.x - nw / 2, y = P.y - nh / 2, load = n.load || 0;
      var st = n.st || (load >= 0.95 ? "bad" : load >= 0.8 ? "warn" : "ok"), col = st === "bad" ? COL.bad : st === "warn" ? COL.warn : st === "down" ? "#64748b" : COL.blue;
      rrect(ctx, x, y, nw, nh, 9); ctx.fillStyle = css("--panel"); ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.globalAlpha = st === "down" ? 0.6 : 1; ctx.stroke();
      if (load > 0) { ctx.save(); rrect(ctx, x, y, nw, nh, 9); ctx.clip(); ctx.fillStyle = col; ctx.globalAlpha = 0.9; ctx.fillRect(x, y + nh - 3, nw * clamp(load, 0, 1), 3); ctx.restore(); }
      ctx.globalAlpha = st === "down" ? 0.6 : 1;
      ctx.textAlign = "left"; ctx.fillStyle = tx; ctx.font = "600 12px system-ui, sans-serif"; ctx.fillText(clip(ctx, n.l, nw - 24), x + 10, y + (n.s ? nh / 2 - 3 : nh / 2 + 4));
      if (n.s && nh >= 30) { ctx.fillStyle = mu; ctx.font = "11px system-ui, sans-serif"; ctx.fillText(clip(ctx, n.s, nw - 20), x + 10, y + nh / 2 + 11); }
      ctx.beginPath(); ctx.arc(x + nw - 9, y + 9, 3, 0, 7); ctx.fillStyle = st === "down" ? "#64748b" : st === "bad" ? COL.bad : st === "warn" ? COL.warn : COL.ok; ctx.fill();
      ctx.globalAlpha = 1;
    });
  }
  function clip(ctx, t, max) { t = String(t); if (ctx.measureText(t).width <= max) return t; while (t.length > 1 && ctx.measureText(t + "…").width > max) t = t.slice(0, -1); return t + "…"; }

  function drawChart() {
    var f = fit(chart); if (!f || !S) return;
    var ctx = f.ctx, w = f.w, h = f.h, hist = S.hist, mu = css("--muted"), ln = css("--line");
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = ln; ctx.lineWidth = 1;
    for (var g = 1; g < 4; g++) { ctx.beginPath(); ctx.moveTo(0, h * g / 4); ctx.lineTo(w, h * g / 4); ctx.stroke(); }
    ctx.font = "11px system-ui, sans-serif"; ctx.fillStyle = mu; ctx.textAlign = "right"; ctx.fillText("last 60 s", w - 6, h - 6); ctx.textAlign = "left";
    if (hist.length < 2) { ctx.textAlign = "center"; ctx.fillText("Collecting data…", w / 2, h / 2); return; }
    var k = sim.chart.length, mx = [], i;
    for (i = 0; i < k; i++) mx[i] = 1e-9;
    hist.forEach(function (v) { for (i = 0; i < k; i++) mx[i] = Math.max(mx[i], v[i]); });
    if (!sim.own) { var all = Math.max.apply(null, mx); for (i = 0; i < k; i++) mx[i] = all; }
    var pad = 10, off = 60 - hist.length;
    sim.chart.forEach(function (c, si) {
      ctx.beginPath();
      hist.forEach(function (v, j) { var x = pad + (j + off) / 59 * (w - 2 * pad), y = h - pad - clamp(v[si] / (mx[si] * 1.1), 0, 1) * (h - 2 * pad - 6); j ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
      ctx.strokeStyle = c.c; ctx.lineWidth = 2; ctx.stroke();
    });
  }


  // Called by the lab runtime with an already speed-scaled dt.
  function legacyFrame(dt) {
    if (!sim) return;
    simAcc += dt;
    while (simAcc >= 0.25) { simAcc -= 0.25; tickSim(); }
    drawStage(dt); drawChart();
  }
  var MARKUP = '<div class="legacy"><div class="intro"><h2 id="simTitle"></h2><p id="simIntro"></p><p class="approx">Approximate model: this topic has not been ported to the detailed simulation yet.</p></div>' +
    '<div class="sim"><div class="simmain"><div class="card stagecard"><canvas id="stage" role="img" aria-label="Live system simulation"></canvas><div class="legend" id="legend"></div><div class="metrics" id="metrics"></div></div>' +
    '<div class="card chartcard"><div class="legend" id="chartLegend"></div><canvas id="chart" role="img" aria-label="Metrics over the last 60 seconds"></canvas></div></div>' +
    '<div class="simside"><div class="card controls"><div id="simControls"></div><div class="row" id="simActions"></div><div class="status" id="status" role="status"></div></div>' +
    '<div class="card tips"><h3>Try this</h3><ul id="tips"></ul></div></div></div><div class="card short" id="short"></div></div>';
  NS.legacy = {
    has: function (key) { var t = NS.TOPICS.filter(function (x) { return x.key === key; })[0]; return !!(t && SIMS[t.id]); },
    mount: function (key) {
      var t = NS.TOPICS.filter(function (x) { return x.key === key; })[0];
      K.qs("#simRoot").innerHTML = MARKUP;
      stage = $("stage"); chart = $("chart");
      currentSimId = t.id; loadSim(t.id);
      $("simTitle").textContent = sim.title; $("simIntro").textContent = sim.intro;
      return legacyFrame;
    }
  };
  var currentSimId = null;

})(window.Syslab);
