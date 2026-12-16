/* API gateway (Nginx): TLS, JWT auth, per-IP rate limit, response cache, routing, upstream failover. */
(function (S) {
  var K = S.core, C = K.C, $ = K.qs;
  var RATES = [5, 10, 20, 40, 80], STAGES = ["TLS termination", "Auth (JWT)", "Rate limit", "Cache", "Router"];
  var BASE = { attack: false, auth: false, rl: false, cache: false, retry: true, lb: "rr" };
  function st(over) { var o = {}; for (var k in BASE) o[k] = BASE[k]; for (k in over) o[k] = over[k]; return { set: o }; }
  var STEPS = [
    Object.assign({ t: "One front door", b: "Clients never talk to your services directly. They call one address, and Nginx, acting as a <b>reverse proxy</b>, forwards each request inside your private network. It also handles HTTPS here (<b>TLS termination</b>), so internal services can speak plain HTTP.", d: "Watch requests pass through each stage of the gateway. The live config on the right is what Nginx is running." }, st({})),
    Object.assign({ t: "Routing by path", b: "Each <code>location</code> block matches part of the URL. <code>/api/users/</code> goes to the users service, <code>/api/orders/</code> goes to orders, and <code>/static/</code> files are served straight from Nginx’s disk without touching any service (purple dots).", d: "Find the three <b>location</b> blocks in nginx.conf and match them to the dots.", focus: "#g-conf-box" }, st({})),
    Object.assign({ t: "Check identity at the edge", b: "A bot is now hammering your API, half the time without a valid token. With <code>auth_request</code>, Nginx asks an auth service before forwarding. Requests without a valid JWT get <b>401 Unauthorized</b> and never reach your services.", d: "Turn on <b>Require JWT</b> and watch amber 401s stop at the Auth stage.", focus: "#g-auth-row" }, st({ attack: true })),
    Object.assign({ t: "Rate limiting", b: "Half the bot’s requests carry a stolen but valid token, so auth lets them through. <code>limit_req</code> gives each IP address a budget per second; anything above it gets <b>429 Too Many Requests</b>. Real users, each on their own IP, never notice.", d: "Turn on <b>Rate limit per IP</b> and watch the bot traffic stop at that stage.", focus: "#g-rl-row" }, st({ attack: true, auth: true })),
    Object.assign({ t: "Caching responses", b: "Many users load the same profiles again and again. With <code>proxy_cache</code>, Nginx keeps a copy of each response for the cache time and answers repeats itself (teal dots). The users service does far less work.", d: "Turn on <b>Cache /api/users</b> and compare the req/s on users-1 and users-2.", focus: "#g-cache-row" }, st({ auth: true, rl: true })),
    Object.assign({ t: "Load balancing and failover", b: "Each <code>upstream</code> lists several servers. When one crashes, Nginx counts failures, and after 3 (<code>max_fails</code>) it skips that server for 10 s. With <code>proxy_next_upstream</code>, a failed request is retried on the other server, so users never see the error.", d: "Turn <b>Retry</b> off and tap <b>Crash orders-1</b>: red 502s appear. Then turn Retry back on.", focus: "#g-crash" }, st({ auth: true, rl: true, cache: true, retry: false })),
    { t: "Nginx or a full API gateway?", b: "Nginx covers routing, TLS, auth checks, rate limits, caching and load balancing. Dedicated gateways such as Kong (built on Nginx), AWS API Gateway or Envoy add API keys, usage plans, analytics and request transformation. In interviews, the gateway is where cross-cutting concerns live, so each service doesn’t re-implement them.", d: "Free play: change anything and watch nginx.conf update.", set: null }
  ];
  var hash = function (s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };

  S.sims.gw = function () {
    var canvas = K.canvas($("#gCanvas")), ev = K.events("g-events", "Nothing yet. Try the bot attack or crash a server."), conf = "";
    var e = { rate: 20, auth: false, rl: false, limit: 10, cache: false, ttl: 10, lb: "rr", attack: false, retry: true, silent: false };
    var inst = function (id, svc) { return { id: id, svc: svc, alive: true, fails: 0, down: 0, active: 0, cnt: 0, rate: 0 }; }, win = function () { return { n: 0, ok: 0, c401: 0, c429: 0, c5: 0, hit: 0, cacheable: 0 }; };
    function reset() {
      Object.assign(e, { t: 0, acc: 0, bacc: 0, accum: 0, inst: [inst("users-1", "users"), inst("users-2", "users"), inst("orders-1", "orders"), inst("orders-2", "orders")], rr: { users: -1, orders: -1 }, tokens: e.limit, store: new Map(), pending: [], parts: [], codes: [], winT: 0, w: win(), last: null });
      ev.items = []; ev.render(); $("#g-crash").textContent = "Crash orders-1"; show();
    }
    function hold(i, svc) { i.active++; i.cnt++; e.pending.push({ inst: i, until: e.t + (svc === "orders" ? 0.15 : 0.08) }); }
    function upstream(svc, who) {   // pick a server the way nginx would, then maybe retry on the other one
      var w = e.w, all = e.inst.filter(function (i) { return i.svc === svc; }), up = all.filter(function (i) { return !(i.down > e.t); });
      if (!up.length) { w.c5++; return { stop: 4, kind: "502" }; }
      var pick;
      if (e.lb === "rr") { e.rr[svc] = (e.rr[svc] + 1) % up.length; pick = up[e.rr[svc]]; }
      else if (e.lb === "lc") pick = up.reduce(function (a, b) { return b.active < a.active ? b : a; });
      else { pick = all[hash(who + "-ip") % all.length]; if (pick.down > e.t) pick = up[0]; }   // ip_hash sticks a client to one server
      if (pick.alive) { hold(pick, svc); w.ok++; return { stop: 4, kind: "ok", inst: pick }; }
      pick.fails++;
      if (pick.fails >= 3) { pick.fails = 0; pick.down = e.t + 10; ev.add(e.t, pick.id + " failed 3 times, so Nginx stops sending it traffic for 10 s (max_fails=3, fail_timeout=10s)"); }
      if (e.retry) { var other = up.find(function (i) { return i !== pick && i.alive; }); if (other) { hold(other, svc); w.ok++; return { stop: 4, kind: "retry", inst: pick, inst2: other }; } }
      w.c5++; return { stop: 4, kind: "502", inst: pick };
    }
    function request(who, token, keep) {
      var w = e.w; w.n++; var r = Math.random(), svc, res;
      svc = who === "bot" ? (r < 0.6 ? "users" : "orders") : (r < 0.3 ? "static" : r < 0.75 ? "users" : "orders");
      if (svc === "static") { res = { stop: 4, kind: "static" }; w.ok++; }
      else if (e.auth && !token) { res = { stop: 1, kind: "401" }; w.c401++; }
      else if (e.rl && who === "bot" && e.tokens < 1) { res = { stop: 2, kind: "429" }; w.c429++; }
      else {
        if (e.rl && who === "bot") e.tokens -= 1;
        var hit = false;
        if (e.cache && svc === "users") { w.cacheable++; var key = Math.floor(Math.random() * 40); if (e.store.get(key) > e.t) { hit = true; w.hit++; } else e.store.set(key, e.t + e.ttl); }
        res = hit ? (w.ok++, { stop: 3, kind: "hit" }) : upstream(svc, who);
      }
      if (Math.random() < keep) e.parts.push({ cl: who, res: res, t: 0 });
    }
    function tick(dt) {
      e.t += dt; e.tokens = Math.min(e.limit, e.tokens + e.limit * dt);
      e.pending = e.pending.filter(function (p) { if (e.t >= p.until) { p.inst.active--; return false; } return true; });
      e.inst.forEach(function (i) { if (i.down && e.t >= i.down && i.alive) i.down = 0; });
      var total = e.rate + (e.attack ? 60 : 0), keep = Math.min(1, (K.reduced ? 7 : 14) / Math.max(1, total));
      e.acc += e.rate * dt; var n = Math.floor(e.acc); e.acc -= n;
      for (var i = 0; i < n; i++) request(Math.random() < 0.6 ? "web" : "mobile", true, keep);
      if (e.attack) { e.bacc += 60 * dt; n = Math.floor(e.bacc); e.bacc -= n; for (i = 0; i < n; i++) request("bot", Math.random() < 0.5, keep * 1.4); }   // half the bot's calls carry a (stolen) valid token
      e.winT += dt;
      if (e.winT >= 1) {
        e.winT -= 1; var w = e.w; e.inst.forEach(function (x) { x.rate = x.cnt; x.cnt = 0; });
        e.last = { n: w.n, ok: w.n ? w.ok / w.n : 1, blk: w.c401 + w.c429, c401: w.c401, c429: w.c429, err: w.c5, hit: w.cacheable ? w.hit / w.cacheable : null }; e.w = win(); show();
      }
    }
    function show() {
      var s = e.last; if (!s) { ["g-n", "g-ok", "g-blk", "g-err", "g-hit"].forEach(function (id) { K.stat(id, "–"); }); return; }
      K.stat("g-n", String(s.n)); K.stat("g-ok", K.pct(s.ok), s.ok > 0.97 ? "good" : s.ok > 0.8 ? "warn" : "bad"); K.stat("g-blk", String(s.blk), s.blk ? "warn" : "");
      K.stat("g-err", String(s.err), s.err ? "bad" : "good"); K.stat("g-hit", e.cache && s.hit != null ? K.pct(s.hit) : "off", e.cache && s.hit > 0.6 ? "good" : "");
    }
    function config() {   // the nginx.conf shown on the right is generated from the current toggles
      var L = [], add = function (t, tag) { L.push([t, tag || ""]); };
      var lb = { lc: "    least_conn;              # fewest active connections", ip: "    ip_hash;                 # same client IP, same server" }[e.lb];
      ["users", "orders"].forEach(function (s) { add("upstream " + s + "_service {"); if (lb) add(lb, "lb"); [1, 2].forEach(function (n) { add("    server " + s + "-" + n + ":8080 max_fails=3 fail_timeout=10s;", s === "orders" ? "fail" : ""); }); add("}"); add(""); });
      if (e.rl) { add("limit_req_zone $binary_remote_addr zone=per_ip:10m rate=" + e.limit + "r/s;", "rl"); add("limit_req_status 429;        # the default would be 503", "rl"); }
      if (e.cache) add("proxy_cache_path /var/cache/nginx keys_zone=api:10m;", "cache");
      if (e.rl || e.cache) add("");
      add("server {"); add("    listen 443 ssl;"); add("    http2 on;"); add("    server_name api.example.com;"); add("    ssl_certificate     /etc/ssl/api.crt;    # TLS ends here"); add("    ssl_certificate_key /etc/ssl/api.key;"); add("");
      add("    location /static/ {           # served from disk"); add("        root /var/www;"); add("        expires 7d;"); add("    }"); add("");
      var guards = function () { if (e.auth) add("        auth_request /auth;       # check the JWT first", "auth"); if (e.rl) add("        limit_req zone=per_ip burst=" + e.limit + " nodelay;", "rl"); };
      add("    location /api/users/ {"); guards(); if (e.cache) { add("        proxy_cache api;", "cache"); add("        proxy_cache_valid 200 " + e.ttl + "s;", "cache"); } add("        proxy_pass http://users_service;"); add("    }"); add("");
      add("    location /api/orders/ {"); guards(); add(e.retry ? "        proxy_next_upstream error timeout;   # retry (default)" : "        proxy_next_upstream off;  # no retry", "retry"); add("        proxy_pass http://orders_service;"); add("    }");
      if (e.auth) { add(""); add("    location = /auth {", "auth"); add("        internal;", "auth"); add("        proxy_pass http://auth-service/verify;", "auth"); add("    }", "auth"); }
      add("}");
      conf = L.map(function (l) { return l[0]; }).join("\n");
      $("#g-conf").innerHTML = L.map(function (l) {
        var i = l[0].indexOf("#"), html = i >= 0 ? K.esc(l[0].slice(0, i)) + '<span class="cm">' + K.esc(l[0].slice(i)) + "</span>" : K.esc(l[0]);
        return '<span class="ln' + (l[1] && l[1] !== "fail" ? " hl" : "") + '">' + (html || " ") + "</span>";   // highlighted lines = what the last toggle added
      }).join("");
    }
    function draw(dt) {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var cw = K.clamp(w * 0.17, 56, 84), sw = K.clamp(w * 0.23, 72, 112);
      var cl = { web: { x: cw / 2 + 6, y: h * 0.26, w: cw, h: 40 }, mobile: { x: cw / 2 + 6, y: h * 0.5, w: cw, h: 40 }, bot: { x: cw / 2 + 6, y: h * 0.74, w: cw, h: 40 } };
      var gx0 = cw + 22, gx1 = w - sw - 26, gy0 = h * 0.04, gy1 = h * 0.96, sy0 = gy0 + 38, sh = gy1 - 14 - sy0, rh = Math.min(30, sh / 5 - 8);
      var stg = STAGES.map(function (_, i) { return { x: (gx0 + gx1) / 2, y: sy0 + rh / 2 + i * (sh - rh) / 4 }; }), ix = w - sw / 2 - 8;
      var iy = { "users-1": h * 0.2, "users-2": h * 0.37, "orders-1": h * 0.63, "orders-2": h * 0.8 }, ipt = function (id) { return { x: w - sw - 8, y: iy[id] }; };
      K.rrect(ctx, gx0, gy0, gx1 - gx0, gy1 - gy0, 12); ctx.fillStyle = C.surface; ctx.globalAlpha = 0.65; ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = C.wire; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = "700 13px " + K.FONT; ctx.fillStyle = C.ink; ctx.fillText("Nginx gateway", (gx0 + gx1) / 2, gy0 + 18);
      ctx.strokeStyle = C.wire; ctx.globalAlpha = 0.3; for (var c in cl) K.poly(ctx, [cl[c], { x: gx0, y: cl[c].y }]); for (var id in iy) K.poly(ctx, [{ x: gx1, y: stg[4].y }, ipt(id)]); ctx.globalAlpha = 1;
      var on = [true, e.auth, e.rl, e.cache, true], l = e.last;
      var info = [null, e.auth && l ? "401: " + l.c401 + "/s" : null, e.rl && l ? "429: " + l.c429 + "/s" : null, e.cache && l && l.hit != null ? "hits " + K.pct(l.hit) : null, null];
      stg.forEach(function (s, i) {
        var bw = gx1 - gx0 - 16; K.rrect(ctx, s.x - bw / 2, s.y - rh / 2, bw, rh, 7); ctx.fillStyle = on[i] ? C.panel : C.surface; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = on[i] ? C.wire : C.line; if (!on[i]) ctx.setLineDash([4, 3]); ctx.stroke(); ctx.setLineDash([]);
        ctx.font = "600 " + (bw < 120 ? 10.5 : 11.5) + "px " + K.FONT; ctx.fillStyle = on[i] ? C.ink : C.muted; var name = on[i] ? STAGES[i] : STAGES[i] + " (off)";
        if (info[i] && bw > 150) { ctx.textAlign = "left"; ctx.fillText(name, s.x - bw / 2 + 9, s.y); ctx.textAlign = "right"; ctx.fillStyle = C.signal; ctx.font = "600 10.5px " + K.FONT; ctx.fillText(info[i], s.x + bw / 2 - 8, s.y); }
        else if (info[i] && rh >= 26) { ctx.textAlign = "center"; ctx.fillText(name, s.x, s.y - 5); ctx.font = "600 9.5px " + K.FONT; ctx.fillStyle = C.signal; ctx.fillText(info[i], s.x, s.y + 7); }
        else { ctx.textAlign = "center"; ctx.fillText(name, s.x, s.y); }
      });
      var per = 0.32, col = { ok: C.ok, retry: C.ok, hit: C["c-dns"], static: C["c-tls"], "401": C.signal, "429": C.signal, "502": C.bad };
      e.parts = e.parts.filter(function (p) {
        var r = p.res, path = [cl[p.cl]]; for (var i = 0; i <= r.stop; i++) path.push(stg[i]);
        if (r.inst) path.push(ipt(r.inst.id)); if (r.inst2) path.push(ipt(r.inst2.id));
        var dur = per * (path.length - 1); p.t += dt;
        if (p.t >= dur) {   // a refusal leaves its status code floating where it stopped
          if (["401", "429", "502"].indexOf(r.kind) >= 0) {
            var last = path[path.length - 1], cx = r.inst ? last.x - 14 : last.x + (gx1 - gx0 - 16) / 2 - 18;
            if (!e.codes.some(function (c) { return c.txt === r.kind && Math.abs(c.y - last.y) < 2 && c.t < 0.5; })) e.codes.push({ x: cx, y: last.y, txt: r.kind, t: 0, col: col[r.kind] });
          }
          return false;
        }
        var k = p.t / dur, colr = r.kind === "retry" && k < (path.length - 2) / (path.length - 1) ? C.signal : col[r.kind];
        K.glow(ctx, K.pathAt(path, k), 4, colr, 1); return true;
      });
      e.codes = e.codes.filter(function (c) { c.t += dt; if (c.t > 1) return false; ctx.globalAlpha = 1 - c.t; ctx.fillStyle = c.col; ctx.font = "700 12px " + K.FONT; ctx.textAlign = "center"; ctx.fillText(c.txt, c.x, c.y - c.t * 14); ctx.globalAlpha = 1; return true; });
      K.node(ctx, cl.web, { label: "Web", sub: "users", type: "users" }); K.node(ctx, cl.mobile, { label: "Mobile", sub: "users", type: "users" });
      K.node(ctx, cl.bot, { label: "Bot", sub: e.attack ? "60 req/s" : "idle", type: "users", alpha: e.attack ? 1 : 0.4, stroke: e.attack ? C.bad : C.muted, subColor: e.attack ? C.bad : C.muted });
      e.inst.forEach(function (i) {
        var y = iy[i.id], ih = Math.min(40, h * 0.13), x = w - sw - 8, skipped = i.down > e.t, load = K.clamp(i.rate / 30, 0, 1);
        K.rrect(ctx, x, y - ih / 2, sw, ih, 7); ctx.fillStyle = C.surface; ctx.fill();
        if (i.alive && load > 0) { ctx.save(); K.rrect(ctx, x, y - ih / 2, sw, ih, 7); ctx.clip(); ctx.globalAlpha = 0.22; ctx.fillStyle = load > 0.8 ? C.signal : C.ok; ctx.fillRect(x, y - ih / 2, sw * load, ih); ctx.restore(); }
        K.rrect(ctx, x, y - ih / 2, sw, ih, 7); ctx.lineWidth = 1.5; ctx.strokeStyle = i.alive ? C.wire : C.bad; if (skipped) ctx.setLineDash([4, 3]); ctx.stroke(); ctx.setLineDash([]);
        ctx.textAlign = "center"; ctx.font = "700 11.5px " + K.FONT; ctx.fillStyle = i.alive ? C.ink : C.bad; ctx.fillText(i.id, x + sw / 2, y - 7);
        ctx.font = "500 10px " + K.FONT; ctx.fillStyle = i.alive ? C.muted : C.bad; ctx.fillText(skipped ? "skipped " + Math.ceil(i.down - e.t) + "s" : i.alive ? i.rate + " req/s" : "crashed", x + sw / 2, y + 8);
      });
      ctx.font = "500 10px " + K.FONT; ctx.fillStyle = C.muted; ctx.textAlign = "center";
      ctx.fillText("users service", ix, iy["users-1"] - Math.min(40, h * 0.13) / 2 - 9); ctx.fillText("orders service", ix, iy["orders-1"] - Math.min(40, h * 0.13) / 2 - 9);
    }
    K.range("g-rate", function (i) { return RATES[i] + " req/s"; }, function (i) { e.rate = RATES[i]; });
    K.range("g-limit", function (v) { return v + " req/s"; }, function (v) { e.limit = v; config(); });
    K.range("g-ttl", function (v) { return v + " s"; }, function (v) { e.ttl = v; if (e.store) e.store.clear(); config(); });
    [["g-attack", "attack", "A bot starts sending 60 requests a second from one IP, half with no token", "The bot stopped"], ["g-auth", "auth", "Auth on: Nginx checks every API call with the auth service first", "Auth off: any request reaches the services"],
     ["g-rl", "rl", "Rate limiting on: each IP gets a budget, extra requests get 429", "Rate limiting off"], ["g-cache", "cache", "Caching on: repeated /api/users responses are served by Nginx", "Caching off: every request hits the users service"],
     ["g-retry", "retry", "Retry on: a failed request is sent to the other orders server", "Retry off: a failed request returns 502 to the client"]].forEach(function (t) {
      $("#" + t[0]).addEventListener("change", function (x) { e[t[1]] = x.target.checked; config(); if (e.inst && !e.silent) ev.add(e.t, e[t[1]] ? t[2] : t[3]); show(); });
    });
    K.seg("g-lb", function (v) { e.lb = v; config(); if (e.inst && !e.silent) ev.add(e.t, { rr: "Round robin: servers take turns", lc: "least_conn: next request goes to the server with the fewest open requests", ip: "ip_hash: each client IP always lands on the same server (sticky sessions)" }[v]); });
    $("#g-crash").addEventListener("click", function (x) {
      var o = e.inst.find(function (i) { return i.id === "orders-1"; }); o.alive = !o.alive; o.fails = 0; if (o.alive) o.down = 0;
      x.target.textContent = o.alive ? "Crash orders-1" : "Restore orders-1"; ev.add(e.t, o.alive ? "orders-1 is back. Nginx starts sending it traffic again" : "orders-1 crashed. Nginx doesn’t know yet, so it keeps trying it");
    });
    $("#g-reset").addEventListener("click", reset);
    $("#g-copy").addEventListener("click", function (x) {
      var b = x.currentTarget, done = function (m) { b.textContent = m; setTimeout(function () { b.textContent = "Copy"; }, 1500); };
      try { navigator.clipboard.writeText(conf).then(function () { done("Copied"); }, function () { done("Copy failed"); }); } catch (err) { done("Copy failed"); }
    });
    var lesson = K.lesson("gw", STEPS, function (s) {
      if (!s.set) return; e.silent = true;
      ["attack", "auth", "rl", "cache", "retry"].forEach(function (k) { K.setToggle("g-" + k, s.set[k]); }); K.setSeg("g-lb", s.set.lb); e.silent = false; reset(); config();
    });
    reset(); config(); lesson.go(0);
    return function (dt) { K.step(e, tick, dt); draw(dt); };
  };
})(window.Syslab);
