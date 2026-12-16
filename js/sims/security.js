/* Security: OAuth 2 / OpenID Connect sequence diagram with attackers. */
(function (S) {
  var K = S.core, C = K.C, $ = K.qs;

  // ---- OAuth 2 + OIDC: builds the full message list for the chosen flow, checks and attacker ----
  var LANES = ["Browser", "App", "Identity provider", "API", "Attacker"], SHORT = ["Browser", "App", "IdP", "API", "Attacker"];
  var ICONS = ["browser", "server", "lock", "api", "users"];
  var ATTACK = { none: "No attacker", steal: "Steals the code", csrf: "Login CSRF", leak: "URL leak" };

  function buildFlow(o) {
    var msgs = [], st = { loggedIn: false, victimAccount: true, attackerToken: false, blockedBy: null, tokenInUrl: false };
    function m(from, to, label, detail, x) { var r = { from: from, to: to, label: label, detail: detail }; for (var k in x) r[k] = x[k]; msgs.push(r); }
    function done(loggedIn) { st.msgs = msgs; if (loggedIn != null) st.loggedIn = loggedIn; return st; }
    var scope = o.oidc ? "openid profile email" : "profile";
    m(0, 1, 'Click "Sign in with Google"', "The app starts a login.");
    m(1, 0, "Redirect to the provider", "/authorize?response_type=" + (o.flow === "code" ? "code" : "token") + "&scope=" + scope + (o.state ? "&state=x7f2" : "") + (o.pkce && o.flow === "code" ? "&code_challenge=SHA256(verifier)" : ""), { secret: o.pkce && o.flow === "code" ? "verifier kept by the app" : null });
    m(0, 2, "User signs in and consents", "Password and 2FA go only to the provider, never to the app.");
    if (o.flow === "implicit") {
      st.tokenInUrl = true;
      m(2, 0, "Redirect back with the token", "/callback#access_token=eyJ...  The token sits in the URL.", { leak: true });
      if (o.attack === "leak") { m(0, 4, "Token copied from history / Referer", "Anyone who reads the URL can call the API as the user.", { attack: true }); st.attackerToken = true; }
      m(0, 1, "App reads the token from the URL", "No back channel, no client check.");
      st.loggedIn = true;
    } else {
      if (o.attack === "csrf") {
        m(0, 1, "Victim opens the attacker's callback link", "/callback?code=ATTACKER_CODE" + (o.state ? "&state=forged" : ""), { attack: true });
        if (o.state) { m(1, 1, "state does not match the session", "The app rejects the callback. CSRF blocked.", { blocked: true }); st.blockedBy = "state"; return done(false); }
        m(1, 2, "App swaps the attacker's code", "The provider sees a valid code and returns tokens.");
        m(2, 1, "Tokens for the attacker's account", "The victim is now signed in as the attacker and may save private data there.", { attack: true });
        st.victimAccount = false; return done(true);
      }
      m(2, 0, "Redirect back with a code", "/callback?code=SplxlOB" + (o.state ? "&state=x7f2" : "") + "  The code lives about a minute.");
      if (o.attack === "steal") {
        m(0, 4, "Malicious app grabs the code", "It registered the same redirect link and catches the code first.", { attack: true });
        if (o.pkce) { m(4, 2, "Attacker swaps the code", "No code_verifier: the provider refuses. PKCE blocked it.", { attack: true, blocked: true }); st.blockedBy = "pkce"; }
        else { m(4, 2, "Attacker swaps the code", "No PKCE: the code alone is enough.", { attack: true }); m(2, 4, "Tokens for the victim", "The attacker now holds the victim's access token.", { attack: true }); st.attackerToken = true; }
      }
      m(0, 1, o.state ? "Callback with code + state" : "Callback with code", o.state ? "state matches the session cookie, so this login was started here." : "No state check: the app cannot tell who started this login.");
      m(1, 2, "Back channel: swap code for tokens", "POST /token code=SplxlOB" + (o.pkce ? " code_verifier=…" : ""), { secret: o.pkce ? "verifier proves it is the same app" : null });
      m(2, 1, o.oidc ? "Access token + ID token" : "Access token", o.oidc ? "ID token (JWT): sub, email, name, aud, exp. The app learns who signed in." : "The token says what the app may do, not who the user is.");
    }
    m(1, 3, "Call the API with the access token", "Authorization: Bearer eyJ...");
    m(3, 1, "200 OK", "The API checks the token signature, audience and expiry.");
    return done(true);
  }
  function verdict(r) {
    if (r.blockedBy === "state") return { ok: true, text: "CSRF blocked by state" };
    if (!r.victimAccount) return { ok: false, text: "Victim signed in to the attacker's account" };
    if (r.blockedBy === "pkce") return { ok: true, text: "Stolen code useless: PKCE" };
    if (r.attackerToken) return { ok: false, text: "Attacker holds a valid token" };
    if (r.tokenInUrl) return { ok: false, text: "Works, but the token was in the URL" };
    return { ok: true, text: "Signed in safely" };
  }
  function clipText(ctx, s, w) { if (ctx.measureText(s).width <= w) return s; while (s.length > 1 && ctx.measureText(s + "…").width > w) s = s.slice(0, -1); return s + "…"; }

  S.sims.oauth = function () {
    var canvas = K.canvas($("#oaCanvas")), events = K.events("oa-events", "Nothing yet. Press Next message.", 8);
    var a = { opts: { flow: "code", pkce: true, state: true, oidc: true, attack: "none" }, shown: 0, anim: 1, playing: false, wait: 0, clock: 0, P: null };

    function reset() { a.P = buildFlow(a.opts); a.shown = 0; a.anim = 1; a.playing = false; events.clear(); showStats(); }
    function next() {
      if (a.shown >= a.P.msgs.length) { a.playing = false; return; }
      var m = a.P.msgs[a.shown++]; a.anim = 0;
      events.add(a.clock, (m.attack ? "⚠ " : "") + m.label + ". " + m.detail);
      if (a.shown >= a.P.msgs.length) { a.playing = false; var v = verdict(a.P); events.add(a.clock, (v.ok ? "Result: " : "Problem: ") + v.text + "."); }
      showStats();
    }
    function showStats() {
      var P = a.P, end = a.shown >= P.msgs.length, v = verdict(P);
      K.stat("oa-n", a.shown + " of " + P.msgs.length, "");
      K.stat("oa-res", end ? v.text : "…", end ? (v.ok ? "good" : "bad") : "");
      K.stat("oa-url", P.tokenInUrl ? "Yes" : "No", P.tokenInUrl ? "bad" : "good");
      K.stat("oa-who", end ? (P.loggedIn ? (P.victimAccount ? "You" : "The attacker") : "Nobody (blocked)") : "…", "");
      $("#oa-step").disabled = end;
    }
    function draw(dt) {
      a.clock += dt;
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h;
      if (!w) return;
      K.background(canvas);
      var P = a.P, pad = 14, top = 44, small = w < 560, lanes = a.opts.attack === "none" ? 4 : 5;
      if (a.playing) { a.wait -= dt; if (a.anim >= 1 && a.wait <= 0) { next(); a.wait = K.reduced ? 0.9 : 0.55; } }
      a.anim = Math.min(1, a.anim + dt * (K.reduced ? 6 : 2.6));
      var lx = function (i) { return pad + (w - 2 * pad) * (i + 0.5) / lanes; };
      ctx.font = "600 " + (small ? 10 : 11) + "px " + K.FONT; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      for (var i = 0; i < lanes; i++) {
        var x = lx(i), bw = Math.min(130, (w - 2 * pad) / lanes - 8), col = i === 4 ? C.bad : C.ink;
        K.rrect(ctx, x - bw / 2, 8, bw, 24, 6); ctx.fillStyle = C.surface; ctx.fill(); ctx.strokeStyle = i === 4 ? C.bad : C.line; ctx.stroke();
        var name = small ? SHORT[i] : LANES[i]; ctx.fillStyle = col;
        if (bw >= 96) { var tw = ctx.measureText(name).width; ctx.fillText(name, x + 8, 20); K.icon(ctx, ICONS[i], x - tw / 2 - 4, 20, 13, i === 4 ? C.bad : C.wire); }
        else ctx.fillText(name, x, 20);
        ctx.strokeStyle = C.line; ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.moveTo(x, 34); ctx.lineTo(x, h - 8); ctx.stroke(); ctx.setLineDash([]);
      }
      var rows = Math.max(P.msgs.length, 9), rh = Math.min(34, (h - top - 10) / rows);
      for (var d = 0; d < a.shown; d++) {
        var s = P.msgs[d], y = top + d * rh + rh * 0.55, k = d === a.shown - 1 ? a.anim : 1, x1 = lx(s.from), x2 = lx(s.to);
        var col2 = s.blocked ? C.ok : s.attack ? C.bad : s.secret ? (C["c-tls"] || C.ok) : s.leak ? C.signal : C.wire;
        ctx.strokeStyle = col2; ctx.fillStyle = col2; ctx.lineWidth = s.attack ? 2 : 1.6;
        if (s.from === s.to) { ctx.beginPath(); ctx.moveTo(x1, y - 6); ctx.lineTo(x1 + 24 * k, y - 6); ctx.lineTo(x1 + 24 * k, y + 4); ctx.lineTo(x1 + 4, y + 4); ctx.stroke(); }
        else {
          var xe = x1 + (x2 - x1) * k; ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(xe, y); ctx.stroke();
          if (k > 0.95) { var sg = Math.sign(x2 - x1); ctx.beginPath(); ctx.moveTo(x2, y); ctx.lineTo(x2 - 7 * sg, y - 4); ctx.lineTo(x2 - 7 * sg, y + 4); ctx.closePath(); ctx.fill(); }
        }
        ctx.lineWidth = 1;
        if (k > 0.3) {
          ctx.globalAlpha = Math.min(1, (k - 0.3) / 0.4); ctx.font = "500 " + (small ? 9 : 10) + "px " + K.FONT; ctx.textBaseline = "bottom"; ctx.textAlign = "left";
          var tx = s.from === s.to ? x1 + 30 : Math.min(x1, x2) + 6;
          ctx.fillStyle = s.attack || s.blocked ? col2 : C.ink;
          ctx.fillText(clipText(ctx, (s.attack ? "⚠ " : s.blocked ? "✓ " : "") + s.label, w - pad - tx), tx, y - 3); ctx.globalAlpha = 1;
        }
      }
      if (!a.shown) { ctx.textAlign = "left"; ctx.textBaseline = "alphabetic"; ctx.font = "500 10px " + K.FONT; ctx.fillStyle = C.muted; ctx.fillText('Press "Next message" or "Play all".', pad, top + rh); }
    }

    $("#oa-step").addEventListener("click", function () { a.playing = false; next(); });
    $("#oa-play").addEventListener("click", function () { if (a.shown >= a.P.msgs.length) reset(); a.playing = true; a.wait = 0; });
    $("#oa-reset").addEventListener("click", reset);
    K.seg("oa-flow", function (v) { a.opts.flow = v; reset(); });
    K.seg("oa-attack", function (v) { a.opts.attack = v; reset(); });
    ["pkce", "state", "oidc"].forEach(function (o) { $("#oa-" + o).addEventListener("change", function (e) { a.opts[o] = e.target.checked; reset(); }); });
    reset();
    return function (dt) { draw(dt); };
  };
  // ---- JWT vs sessions: how fast does banning a user take effect, and what does the store cost? ----
  function makeAuth(o) {
    var STORE_CAP = 3000, t = { mode: o.mode, ttl: o.ttl, denylist: o.denylist, rps: o.rps, storeDown: o.storeDown, now: 0, issuedAt: 0, revokedAt: null, served: 0, rejected: 0, stale: 0, errors: 0, lookups: 0, latSum: 0, n: 0, hist: [], refreshes: 0, log: [] };
    var useStore = function () { return t.mode === "session" || t.denylist; };
    t.storeLoad = function () { return (useStore() ? t.rps : 0) / STORE_CAP; };
    t.tokenValid = function () { return t.revokedAt == null ? true : useStore() ? false : t.now < t.issuedAt + t.ttl; };
    t.revoke = function () { if (t.revokedAt == null) { t.revokedAt = t.now; t.log.push({ t: t.now, kind: "revoke" }); } };
    t.closeWindow = function () { return t.revokedAt == null ? null : useStore() ? 0 : Math.max(0, t.issuedAt + t.ttl - t.revokedAt); };
    t.tick = function (m) {
      t.now += m;
      if (t.mode === "jwt" && t.now >= t.issuedAt + t.ttl && t.revokedAt == null) { t.issuedAt = t.now; t.refreshes++; t.log.push({ t: t.now, kind: "refresh" }); }
      var e = t.rps * m / 60, n = useStore(), over = n && (t.storeDown || t.storeLoad() > 1), lat = n ? 2.1 : 0.1;
      if (n && !t.storeDown && t.storeLoad() > 0.8) lat += 2 * 8 * (t.storeLoad() - 0.8) / 0.2;
      if (over) { var d = t.storeDown ? e : e * (1 - 1 / t.storeLoad()); t.errors += d; t.served += e - d; } else t.served += e;
      if (n) t.lookups += e;
      t.latSum += lat * e; t.n += e;
      if (t.revokedAt != null) { if (t.tokenValid()) t.stale += m; else t.rejected += m; }
      t.hist.push({ t: t.now, valid: t.tokenValid(), revoked: t.revokedAt != null, lat: lat, over: over }); if (t.hist.length > 240) t.hist.shift();
    };
    t.errorShare = function () { return t.served + t.errors ? t.errors / (t.served + t.errors) : 0; };
    return t;
  }

  S.sims.jwt = function () {
    var canvas = K.canvas($("#jwCanvas")), events = K.events("jw-events", "Nothing yet. Ban the user to see how fast it takes effect.");
    var s = { mode: "jwt", ttl: 15, denylist: false, rps: 1500, down: false, accum: 0, line: [], sample: 0, pulse: 0 };
    function reset() { s.A = makeAuth({ mode: s.mode, ttl: s.ttl, denylist: s.denylist, rps: s.rps, storeDown: s.down }); s.line = []; s.sample = 0; s.seen = 0; s.wasValid = true; events.clear(); show(); }
    function sync() { var e = s.A; e.mode = s.mode; e.ttl = s.ttl; e.denylist = s.mode === "jwt" && s.denylist; e.rps = s.rps; e.storeDown = s.down; }
    function tick(dt) {
      var n = s.A; n.tick(dt); s.sample += dt; s.pulse += dt;
      if (s.sample >= 0.5) { s.sample = 0; s.line.push({ valid: n.tokenValid(), revoked: n.revokedAt != null, refresh: false }); if (s.line.length > 160) s.line.shift(); }
      while (s.seen < n.log.length) if (n.log[s.seen++].kind === "refresh" && s.line.length) s.line[s.line.length - 1].refresh = true;
      var ok = n.tokenValid();
      if (n.revokedAt != null && s.wasValid && !ok && n.mode === "jwt" && !n.denylist) events.add(n.now * 60, "The banned user's token expired after " + Math.round(n.now - n.revokedAt) + " more minutes. Only now are they locked out (the refresh is refused).");
      s.wasValid = ok;
    }
    function show() {
      var e = s.A, st = e.mode === "session" || e.denylist, load = e.storeLoad(), last = e.hist.length ? e.hist[e.hist.length - 1].lat : 2.1;
      K.stat("jw-lat", st ? (e.storeDown ? "fails" : last.toFixed(1) + " ms") + " (store)" : "0.1 ms (local)", st && (e.storeDown || load > 0.8) ? "bad" : "good");
      K.stat("jw-store", st ? Math.round(load * 100) + "%" : "not used", st ? (load > 1 ? "bad" : load > 0.8 ? "warn" : "good") : "good");
      var es = e.errorShare(); K.stat("jw-err", (es * 100).toFixed(es && es < 0.1 ? 1 : 0) + "%", es > 0.01 ? "bad" : "good");
      var cw = e.closeWindow();
      K.stat("jw-win", e.revokedAt == null ? (st ? "at once" : "up to " + e.ttl + " min") : cw === 0 ? "at once" : Math.round(cw) + " min", e.revokedAt == null ? "" : cw === 0 ? "good" : cw > 10 ? "bad" : "warn");
      $("#jw-deny-row").style.opacity = s.mode === "jwt" ? 1 : 0.45; $("#jw-deny").disabled = s.mode !== "jwt"; $("#jw-ttl").disabled = s.mode !== "jwt"; $("#jw-ban").disabled = e.revokedAt != null;
    }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h;
      if (!w) return;
      K.background(canvas);
      var o = s.A, pad = 14, small = w < 560, st = o.mode === "session" || o.denylist, bot = h * 0.66, ux = pad + (small ? 36 : 60), sx = w * (small ? 0.5 : 0.48), dx = w - pad - (small ? 60 : 90);
      var L = 4, top = 26, gap = 8, rh = Math.min(36, (bot - top - 10 - gap * (L - 1)) / L), cy = (top + bot) / 2;
      K.node(ctx, { x: ux, y: cy, w: small ? 64 : 112, h: small ? 74 : 56 }, { type: "users", label: o.revokedAt != null ? (small ? "banned" : "banned user") : "user", state: o.revokedAt != null ? "bad" : "ok", sub: o.mode === "jwt" ? (small ? "JWT" : "JWT exp +" + Math.max(0, Math.ceil(o.issuedAt + o.ttl - o.now)) + "m") : "sid=9f3a…" });
      for (var i = 0; i < L; i++) {
        var y = top + i * (rh + gap), sw = small ? 62 : 140;
        K.node(ctx, { x: sx, y: y + rh / 2, w: sw, h: rh }, { type: "server", label: "api-" + (i + 1), sub: small || rh < 32 ? null : st ? "asks the store" : "checks signature" });
        var r = (s.pulse * 1.3 + i * 0.25) % 1, x0 = ux + (small ? 30 : 52), px = x0 + (sx - sw / 2 - x0) * r;
        K.dot(ctx, { x: px, y: cy + (y + rh / 2 - cy) * r }, 3, o.tokenValid() ? C.ok : C.bad);
        if (st) { ctx.strokeStyle = o.storeDown ? C.bad : C.line; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(sx + sw / 2, y + rh / 2); ctx.lineTo(dx - (small ? 28 : 44), cy); ctx.stroke(); ctx.setLineDash([]); }
      }
      var load = Math.min(1.2, o.storeLoad());
      K.node(ctx, { x: dx, y: cy, w: small ? 64 : 120, h: small ? 74 : 60 }, { type: "db", label: o.storeDown ? (small ? "DOWN" : "store DOWN") : o.denylist && o.mode === "jwt" ? "denylist" : "sessions", sub: st ? Math.round(o.rps) + "/3000 per s" : "not needed", state: o.storeDown || (st && load > 1) ? "bad" : st && load > 0.8 ? "warn" : "ok", load: st ? load : null, alpha: st ? 1 : 0.35 });
      var gy = bot + 30, bh = Math.min(30, h - gy - 30), bw = (w - 2 * pad) / 160;
      ctx.textAlign = "left"; ctx.textBaseline = "bottom"; ctx.font = "500 10px " + K.FONT; ctx.fillStyle = C.muted;
      ctx.fillText(small ? "this user · green ok · amber after ban · red refused" : "this user's requests, last 80 minutes · green ok · amber still accepted after the ban · red refused", pad, gy - 6);
      s.line.forEach(function (l, j) {
        var x = w - pad - (s.line.length - j) * bw; ctx.fillStyle = l.revoked ? (l.valid ? C.signal : C.bad) : C.ok; ctx.globalAlpha = 0.8; ctx.fillRect(x, gy, Math.max(1, bw - 1), bh); ctx.globalAlpha = 1;
        if (l.refresh) { ctx.fillStyle = C["c-tls"] || C.wire; ctx.fillRect(x, gy + bh + 2, Math.max(2, bw - 1), 5); }
      });
      ctx.textBaseline = "top"; ctx.fillStyle = C.muted; ctx.fillText(o.mode === "jwt" ? "purple ticks = token refreshed" : "every request looked up in the store", pad, gy + bh + 10);
    }
    $("#jw-ban").addEventListener("click", function () {
      var e = s.A; e.revoke(); var cw = e.closeWindow();
      events.add(e.now * 60, e.mode === "session" ? "User banned: their session was deleted from the store. The next request is refused." : e.denylist ? "User banned: the token id went on the denylist. Every server refuses it from now on." : "User banned, but their JWT is signed and still valid for " + Math.round(cw) + " more minutes. Servers cannot tell.");
      show();
    });
    $("#jw-reset").addEventListener("click", reset);
    K.seg("jw-mode", function (v) { s.mode = v; reset(); });
    K.range("jw-ttl", function (v) { return v + " min"; }, function (v) { s.ttl = v; if (s.A) sync(); });
    K.range("jw-rps", function (v) { return v + "/s"; }, function (v) { s.rps = v; if (s.A) sync(); });
    $("#jw-deny").addEventListener("change", function (e) { s.denylist = e.target.checked; sync(); show(); });
    $("#jw-down").addEventListener("change", function (e) { s.down = e.target.checked; sync(); if (s.A) events.add(s.A.now * 60, s.down ? "The session store went down." : "The session store is back."); show(); });
    reset();
    return function (dt) { K.step(s, tick, dt * 4); show(); draw(); };
  };

  // ---- TLS handshake: round trips before the first byte for TLS 1.2 / 1.3 / QUIC / resumption ----
  var CERT = { ok: { label: "Valid chain", why: "" }, expired: { label: "Expired", why: "The certificate's notAfter date has passed." }, host: { label: "Wrong host name", why: "The certificate is for another domain, so it does not prove who this server is." }, self: { label: "Self-signed", why: "No trusted certificate authority signed it, so anyone could have made it." } };
  function handshake(o) {
    var r = [], rtt = o.rtt == null ? 100 : o.rtt, cert = o.cert || "ok", e = function (dir, label, trip, note) { r.push({ dir: dir, label: label, trip: trip, note: note || "" }); }, trips = 0;
    if (o.quic) { e("c2s", "QUIC Initial + ClientHello", 0, "transport and TLS 1.3 together, over UDP"); e("s2c", "ServerHello + certificate + Finished", 0); trips = 1; }
    else {
      e("c2s", "TCP SYN", 0); e("s2c", "SYN-ACK", 0); trips = 1;
      if (o.version === "1.2") { e("c2s", "ClientHello", 1); e("s2c", "ServerHello + certificate", 1); e("c2s", "Key exchange + Finished", 2); e("s2c", "Finished", 2); trips = 3; }
      else if (o.resume && o.zeroRtt) { e("c2s", "ClientHello + PSK + early data (GET /)", 1, "request sent with the first TLS flight"); trips = 1; }
      else { e("c2s", "ClientHello + key share", 1); e("s2c", "ServerHello + certificate + Finished", 1); trips = 2; }
    }
    if (o.quic && o.resume && o.zeroRtt) { r.length = 0; e("c2s", "QUIC Initial + PSK + early data (GET /)", 0); trips = 0; }
    var full = !o.resume, bad = full && cert !== "ok";
    if (bad) e("c2s", "Alert: bad certificate", trips, CERT[cert].why);
    else { if (!(o.resume && o.zeroRtt)) e("c2s", "GET /", trips); e("s2c", "200 OK (first byte)", trips); }
    return { msgs: r, trips: trips, ttfb: bad ? null : (trips + 1) * rtt + (o.server == null ? 20 : o.server), blocked: bad, replayRisk: !!(o.resume && o.zeroRtt), cert: full ? cert : "resumed" };
  }
  var TL_BARS = [["TLS 1.2", { version: "1.2" }], ["TLS 1.3", { version: "1.3" }], ["QUIC (HTTP/3)", { quic: true }], ["TLS 1.3 + 0-RTT", { resume: true, zeroRtt: true }], ["QUIC + 0-RTT", { quic: true, resume: true, zeroRtt: true }]];

  S.sims.tls = function () {
    var canvas = K.canvas($("#tlCanvas")), events = K.events("tl-events", "Nothing yet.");
    var t = { ver: "1.3", resume: false, zero: false, rtt: 100, cert: "ok", t: 0, clock: 0, H: null };
    var opts = function () { return { version: t.ver === "quic" ? "1.3" : t.ver, quic: t.ver === "quic", resume: t.resume, zeroRtt: t.resume && t.zero, rtt: t.rtt, cert: t.cert }; };
    function connect() {
      t.H = handshake(opts()); t.t = 0; var r = t.H;
      events.add(t.clock, r.blocked ? "Connection refused: " + CERT[t.cert].why : (t.ver === "quic" ? "QUIC" : "TLS " + t.ver) + (t.resume ? t.zero ? " resumed with 0-RTT" : " resumed" : "") + ": " + r.trips + " round trip" + (r.trips === 1 ? "" : "s") + " before the request, first byte after " + Math.round(r.ttfb) + " ms.");
      show();
    }
    function show() {
      var r = t.H;
      K.stat("tl-trips", String(r.trips), r.trips >= 3 ? "bad" : r.trips === 2 ? "warn" : "good");
      K.stat("tl-ttfb", r.blocked ? "never" : Math.round(r.ttfb) + " ms", r.blocked || r.ttfb > 600 ? "bad" : r.ttfb > 300 ? "warn" : "good");
      K.stat("tl-cert", r.cert === "resumed" ? "skipped (resumed)" : CERT[r.cert].label, r.blocked ? "bad" : "good");
      K.stat("tl-replay", r.replayRisk ? "Yes: early data" : "No", r.replayRisk ? "warn" : "good");
      $("#tl-zero-row").style.opacity = t.resume ? 1 : 0.45; $("#tl-zero").disabled = !t.resume;
    }
    function draw(dt) {
      t.clock += dt;
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h;
      if (!w) return;
      K.background(canvas);
      var p = t.H, pad = 14, small = w < 620; t.t += dt * (K.reduced ? 3 : 1.4);
      var P = small ? w - 2 * pad : w * 0.6, top = 42, bot = small ? h * 0.62 : h - 18, cx = pad + P * 0.18, sx = pad + P * 0.82;
      var rows = Math.max(p.trips + 1, 2), rh = (bot - top) / rows;
      ctx.font = "600 11px " + K.FONT; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      [[cx, "Browser"], [sx, "Server"]].forEach(function (b) {
        K.rrect(ctx, b[0] - 46, 8, 92, 24, 6); ctx.fillStyle = C.surface; ctx.fill(); ctx.strokeStyle = C.line; ctx.stroke(); ctx.fillStyle = C.ink; ctx.fillText(b[1], b[0], 20);
        ctx.strokeStyle = C.line; ctx.beginPath(); ctx.moveTo(b[0], 34); ctx.lineTo(b[0], bot); ctx.stroke();
      });
      ctx.font = "500 9px " + K.FONT; ctx.textAlign = "left";
      for (var i = 0; i < rows; i++) { var ly = top + i * rh; ctx.fillStyle = C.muted; ctx.fillText(i * t.rtt + " ms", pad, ly + 6); ctx.strokeStyle = C.grid; ctx.beginPath(); ctx.moveTo(cx, ly); ctx.lineTo(sx, ly); ctx.stroke(); }
      var byTrip = {}; p.msgs.forEach(function (m) { (byTrip[m.trip] = byTrip[m.trip] || []).push(m); });
      p.msgs.forEach(function (m) {
        var same = byTrip[m.trip].filter(function (q) { return q.dir === m.dir; }), idx = same.indexOf(m);
        var y1 = top + m.trip * rh + (m.dir === "c2s" ? 0 : rh / 2) + idx * 4, y2 = y1 + rh / 2 - 6, x1 = m.dir === "c2s" ? cx : sx, x2 = m.dir === "c2s" ? sx : cx;
        var k = K.clamp((t.t - (m.trip + (m.dir === "c2s" ? 0 : 0.5))) * 2, 0, 1); if (k <= 0) return;
        var alert = /Alert/.test(m.label), col = alert ? C.bad : /early data/.test(m.label) ? C.signal : /GET|200/.test(m.label) ? C.ok : m.dir === "c2s" ? C.wire : (C["c-tls"] || C.ok);
        ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 + (x2 - x1) * k, y1 + (y2 - y1) * k); ctx.stroke(); ctx.lineWidth = 1;
        if (k >= 1) { var an = Math.atan2(y2 - y1, x2 - x1); ctx.beginPath(); ctx.moveTo(x2, y2); ctx.lineTo(x2 - 8 * Math.cos(an - 0.4), y2 - 8 * Math.sin(an - 0.4)); ctx.lineTo(x2 - 8 * Math.cos(an + 0.4), y2 - 8 * Math.sin(an + 0.4)); ctx.closePath(); ctx.fill(); }
        if (k > 0.4) { ctx.font = "500 " + (small ? 9 : 10) + "px " + K.FONT; ctx.textAlign = "center"; ctx.textBaseline = "bottom"; ctx.fillStyle = alert ? C.bad : C.ink; ctx.fillText(clipText(ctx, m.label, sx - cx - 16), (cx + sx) / 2, (y1 + y2) / 2 - 4); }
      });
      var bx = small ? pad : pad + P + 18, bwid = small ? w - 2 * pad : w - bx - pad, by = small ? bot + 26 : 46;
      var vals = TL_BARS.map(function (b) { var o = opts(); var q = {}; for (var k in b[1]) q[k] = b[1][k]; q.rtt = t.rtt; return [b[0], handshake(q).ttfb]; }), mx = Math.max.apply(null, vals.map(function (v) { return v[1]; }));
      ctx.textAlign = "left"; ctx.textBaseline = "bottom"; ctx.font = "600 10px " + K.FONT; ctx.fillStyle = C.muted; ctx.fillText("time to first byte at " + t.rtt + " ms round trip", bx, by - 6);
      var bh = small ? Math.min(16, (h - by - 8) / vals.length - 4) : Math.min(26, (h - by - 20) / vals.length - 8);
      vals.forEach(function (v, i) {
        var y = by + i * (bh + (small ? 4 : 8)), lw = small ? 100 : Math.min(110, bwid * 0.42), bl = (bwid - lw - 50) * v[1] / mx;
        ctx.font = "500 " + (small ? 9 : 10) + "px " + K.FONT; ctx.textBaseline = "middle"; ctx.fillStyle = C.ink; ctx.fillText(v[0], bx, y + bh / 2);
        ctx.fillStyle = i === 0 ? C.bad : i >= 3 ? C.signal : C.ok; ctx.globalAlpha = 0.7; ctx.fillRect(bx + lw, y, Math.max(2, bl), bh); ctx.globalAlpha = 1;
        ctx.fillStyle = C.muted; ctx.fillText(Math.round(v[1]) + " ms", bx + lw + bl + 6, y + bh / 2);
      });
    }
    $("#tl-go").addEventListener("click", connect);
    K.seg("tl-ver", function (v) { t.ver = v; connect(); });
    K.seg("tl-cert", function (v) { t.cert = v; connect(); });
    $("#tl-resume").addEventListener("change", function (e) { t.resume = e.target.checked; connect(); });
    $("#tl-zero").addEventListener("change", function (e) { t.zero = e.target.checked; connect(); });
    K.range("tl-rtt", function (v) { return v + " ms"; }, function (v) { t.rtt = v; if (t.H) { t.H = handshake(opts()); show(); } });
    connect();
    return function (dt) { draw(dt); };
  };

  // ---- Password hashing: how fast a leaked table falls to offline cracking ----
  var ALGO = { plain: { label: "Plain text", rate: Infinity, loginMs: 0 }, md5: { label: "MD5", rate: 5e10, loginMs: 0.001 }, sha256: { label: "SHA-256", rate: 1e10, loginMs: 0.001 }, bcrypt: { label: "bcrypt", rate: 2e5, loginMs: 60, cost: true }, argon2: { label: "Argon2id", rate: 2e4, loginMs: 120, cost: true } };
  var PCLASS = [{ k: "common", label: "Top-10k common", share: 0.25, space: 1e4 }, { k: "dict", label: "Word + digits", share: 0.4, space: 3e8 }, { k: "rand8", label: "8 random chars", share: 0.25, space: 22e13 }, { k: "phrase", label: "Passphrase", share: 0.1, space: 1e24 }];
  var BASE_COST = 10;
  function guessRate(algo, cost, gpus) { var u = ALGO[algo]; return u.rate === Infinity ? Infinity : u.rate * (gpus || 1) * (u.cost ? Math.pow(2, BASE_COST - cost) : 1); }
  function loginMs(algo, cost) { var u = ALGO[algo]; return u.cost ? u.loginMs * Math.pow(2, cost - BASE_COST) : u.loginMs; }
  function crack(o) {
    var rate = guessRate(o.algo, o.cost, o.gpus), cl = PCLASS.map(function (e) { return { k: e.k, label: e.label, space: e.space, share: o.policy && e.k === "common" ? 0 : e.share }; });
    var tot = cl.reduce(function (t, e) { return t + e.share; }, 0), by = {}; cl.forEach(function (e) { e.share /= tot; });
    if (rate === Infinity) { cl.forEach(function (e) { by[e.k] = 1; }); return { byClass: by, total: 1 }; }
    if (o.salt) {   // every user is a separate job: spend the time budget on the weakest class first
      var left = o.secs;
      cl.forEach(function (e) { var users = e.share * o.users, cost = users * (e.space / 2 / rate); if (left >= cost) { by[e.k] = 1; left -= cost; } else { by[e.k] = Math.max(0, left / cost); left = 0; } });
    } else {   // no salt: one guess tests every user, and fast unsalted hashes have precomputed tables
      var fast = o.algo === "md5" || o.algo === "sha256";
      cl.forEach(function (e) { by[e.k] = fast && e.k === "common" ? 1 : Math.min(1, o.secs * rate / e.space); });
    }
    return { byClass: by, total: cl.reduce(function (t, e) { return t + e.share * by[e.k]; }, 0) };
  }
  function halfTime(o) {
    var lo = 0, hi = 3e16, q = {}; for (var k in o) q[k] = o[k];
    q.secs = hi; if (crack(q).total < 0.5) return Infinity;
    for (var i = 0; i < 200; i++) { var mid = (lo + hi) / 2; q.secs = mid; if (crack(q).total >= 0.5) hi = mid; else lo = mid; }
    return hi;
  }
  function human(v) {
    if (v === Infinity) return "never (>10⁹ years)"; if (v < 1) return "instantly"; if (v < 120) return Math.round(v) + " s"; if (v < 7200) return Math.round(v / 60) + " min";
    if (v < 172800) return Math.round(v / 3600) + " h"; if (v < 63072000) return Math.round(v / 86400) + " days";
    var y = v / 31536000; return y < 1e6 ? Math.round(y).toLocaleString("en-IN") + " years" : y.toExponential(0).replace("e+", "×10^") + " years";
  }
  var PW_COL = function (k) { return { common: C.signal, dict: C.ok, rand8: C["c-tcp"] || C.wire, phrase: C["c-tls"] || C.accent }[k]; };

  S.sims.pwd = function () {
    var canvas = K.canvas($("#pwCanvas")), events = K.events("pw-events", "Nothing yet.");
    var a = { algo: "md5", cost: 10, salt: true, policy: false, gpus: 1, t: 0, clock: 0, logged: {}, accum: 0 }, N = 200, LOGMAX = Math.log10(32e9), dots = [];
    var MARKS = [[1, "1 s"], [3600, "1 h"], [86400, "1 day"], [2592000, "1 month"], [31536000, "1 year"], [3153600000, "100 years"]];
    var opts = function () { return { algo: a.algo, cost: a.cost, salt: a.salt, policy: a.policy, gpus: a.gpus, users: 1e4 }; };
    function build() {
      var cl = PCLASS.map(function (e) { return { k: e.k, share: a.policy && e.k === "common" ? 0 : e.share }; }), tot = cl.reduce(function (t, e) { return t + e.share; }, 0);
      dots = [];
      cl.forEach(function (e) { var n = Math.round(e.share / tot * N); for (var r = 0; r < n; r++) dots.push({ k: e.k, rank: r, of: n }); });
      while (dots.length > N) dots.pop(); while (dots.length < N) dots.push({ k: "dict", rank: 0, of: 1 });
      for (var i = dots.length - 1; i > 0; i--) { var j = i * 7919 % (i + 1), x = dots[i]; dots[i] = dots[j]; dots[j] = x; }   // fixed shuffle so the grid does not jump
    }
    function run() {
      a.t = 0; a.logged = {}; build();
      var half = halfTime(opts()), day = crack(Object.assign(opts(), { secs: 86400 })).total;
      events.add(a.clock, ALGO[a.algo].label + (ALGO[a.algo].cost ? " cost " + a.cost : "") + (a.salt ? ", salted" : ", no salt") + ": " + Math.round(day * 100) + "% cracked after a day; half the users fall in " + human(half) + ".");
      show();
    }
    function show() {
      var o = opts(), day = crack(Object.assign({}, o, { secs: 86400 })).total, half = halfTime(o), r = guessRate(a.algo, a.cost, a.gpus), lm = loginMs(a.algo, a.cost);
      K.stat("pw-day", Math.round(day * 100) + "%", day > 0.5 ? "bad" : day > 0.1 ? "warn" : "good");
      K.stat("pw-half", human(half), half < 86400 * 30 ? "bad" : half < 31536000 * 10 ? "warn" : "good");
      K.stat("pw-rate", r === Infinity ? "no guessing needed" : r >= 1e9 ? (r / 1e9).toFixed(0) + " billion" : r >= 1e6 ? (r / 1e6).toFixed(1) + " million" : Math.round(r).toLocaleString("en-IN"), "");
      K.stat("pw-login", lm < 1 ? "under 1 ms" : Math.round(lm) + " ms", lm > 500 ? "warn" : "");
      $("#pw-cost").disabled = !ALGO[a.algo].cost;
    }
    function draw(dt) {
      a.clock += dt;
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h;
      if (!w) return;
      K.background(canvas);
      var pad = 14, small = w < 560; a.t = Math.min(1, a.t + dt / (K.reduced ? 4 : 10));
      var W = Math.pow(10, a.t * LOGMAX), P = crack(Object.assign(opts(), { secs: W }));
      MARKS.forEach(function (m) { if (W >= m[0] && !a.logged[m[1]]) { a.logged[m[1]] = 1; if (m[0] >= 3600) events.add(a.clock, "After " + m[1] + ": " + Math.round(P.total * 100) + "% of users cracked."); } });
      var cols = small ? 20 : 25, rows = Math.ceil(N / cols), R = small ? w - 2 * pad : w * 0.48, cell = Math.min(R / cols, (h - 70) / rows), rad = cell * 0.32, gy = 34;
      ctx.font = "600 10px " + K.FONT; ctx.textAlign = "left"; ctx.textBaseline = "bottom"; ctx.fillStyle = C.muted;
      ctx.fillText("10,000 users · attack time " + human(W).replace("instantly", "0 s"), pad, gy - 8);
      dots.forEach(function (d, i) {
        var x = pad + (i % cols) * cell + cell / 2, y = gy + Math.floor(i / cols) * cell + cell / 2, hit = P.byClass[d.k] >= (d.rank + 0.5) / d.of;
        ctx.beginPath(); ctx.arc(x, y, rad, 0, 7); ctx.fillStyle = hit ? C.bad : PW_COL(d.k); ctx.globalAlpha = hit ? 1 : 0.55; ctx.fill(); ctx.globalAlpha = 1;
      });
      var ly = gy + rows * cell + 12, half = (small ? w - 2 * pad : R) / 2;
      ctx.font = "500 " + (small ? 9 : 10) + "px " + K.FONT; ctx.textBaseline = "middle";
      PCLASS.forEach(function (c, i) { var x = pad + (i % 2) * half, y = ly + Math.floor(i / 2) * 15; ctx.fillStyle = PW_COL(c.k); ctx.beginPath(); ctx.arc(x + 4, y, 4, 0, 7); ctx.fill(); ctx.fillStyle = C.muted; ctx.fillText(c.label + (a.policy && c.k === "common" ? " (blocked)" : ""), x + 12, y); });
      ctx.fillStyle = C.bad; ctx.beginPath(); ctx.arc(pad + 4, ly + 30, 4, 0, 7); ctx.fill(); ctx.fillStyle = C.muted; ctx.fillText("cracked", pad + 12, ly + 30);
      var cx = small ? pad : pad + R + 24, cw = small ? w - 2 * pad : w - cx - pad, cy = small ? ly + 46 : gy, cb = small ? h - 24 : h - 34;
      if (cb - cy < 40) return;
      ctx.strokeStyle = C.line; ctx.strokeRect(cx + 0.5, cy + 0.5, cw, cb - cy); ctx.font = "500 9px " + K.FONT; ctx.fillStyle = C.muted; ctx.textAlign = "center"; ctx.textBaseline = "top";
      MARKS.forEach(function (m) { var x = cx + cw * Math.log10(Math.max(1, m[0])) / LOGMAX; ctx.strokeStyle = C.grid; ctx.beginPath(); ctx.moveTo(x, cy); ctx.lineTo(x, cb); ctx.stroke(); if (m[0] !== 2592000) ctx.fillText(m[1], Math.min(cx + cw - 14, Math.max(cx + 10, x)), cb + 4); });
      ctx.textAlign = "left"; ctx.textBaseline = "bottom"; ctx.fillText("share of users cracked", cx + 4, cy + 14);
      ctx.strokeStyle = C.bad; ctx.lineWidth = 2; ctx.beginPath();
      for (var n = 0; n <= 80; n++) { var sec = Math.pow(10, n / 80 * LOGMAX), g = crack(Object.assign(opts(), { secs: sec })).total, X = cx + cw * n / 80, Y = cb - (cb - cy - 18) * g; if (n) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); }
      ctx.stroke(); ctx.lineWidth = 1;
      var nx = cx + cw * a.t; ctx.strokeStyle = C.ink; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(nx, cy); ctx.lineTo(nx, cb); ctx.stroke(); ctx.setLineDash([]);
    }
    $("#pw-run").addEventListener("click", run);
    K.seg("pw-algo", function (v) { a.algo = v; run(); });
    $("#pw-salt").addEventListener("change", function (e) { a.salt = e.target.checked; run(); });
    $("#pw-policy").addEventListener("change", function (e) { a.policy = e.target.checked; run(); });
    K.range("pw-cost", String, function (v) { a.cost = v; if (dots.length) show(); });
    K.range("pw-gpu", function (v) { return v + (v === 1 ? " GPU" : " GPUs"); }, function (v) { a.gpus = v; if (dots.length) show(); });
    run();
    return function (dt) { draw(dt); };
  };

  // ---- Secrets rotation: manual vs dual-password rolling vs dynamic short-lived leases ----
  function makeSecrets(o) {
    var ROLL = 3, t = { strategy: o.strategy, apps: [], ttl: o.ttl, detect: o.detect, rpm: 100, now: 0, valid: new Map(), version: 1, seq: 0, failed: 0, ok: 0, leak: null, rotating: null, log: [], rotations: 0, hist: [], detectAt: null };
    function issue(kind, app) { var id = ++t.seq; t.valid.set(id, { id: id, kind: kind, app: app, born: t.now, expires: t.strategy === "dynamic" ? t.now + t.ttl : Infinity, version: t.version }); return id; }
    var n = 4, i;
    if (t.strategy === "dynamic") for (i = 0; i < n; i++) t.apps.push({ i: i, cred: issue("lease", i) });
    else { var sh = issue("shared"); for (i = 0; i < n; i++) t.apps.push({ i: i, cred: sh }); }
    t.isValid = function (id) { var c = t.valid.get(id); return !!c && t.now < c.expires; };
    t.say = function (m) { t.log.push({ t: t.now, msg: m }); };
    t.leakOne = function () {
      if (t.leak && t.isValid(t.leak.id)) return;
      var ids = t.apps.map(function (x) { return x.cred; }).filter(t.isValid), id = ids.length ? ids[0] : Array.from(t.valid.keys()).pop();
      if (id != null) { t.leak = { id: id, at: t.now, until: null }; t.say("A credential leaked. The attacker can log in to the database with it."); if (t.detect != null) t.detectAt = t.now + t.detect; }
    };
    t.revokeLeak = function () {
      if (!t.leak) return;
      t.valid.delete(t.leak.id);
      if (t.strategy === "dynamic") { var ap = t.apps.find(function (x) { return x.cred === t.leak.id; }); if (ap) ap.cred = issue("lease", ap.i); }
      t.say("The leaked credential was revoked.");
    };
    t.rotate = function () {
      if (t.strategy === "dynamic") { t.revokeLeak(); return; }
      if (t.rotating) return;
      t.rotations++; t.version++;
      var old = Array.from(t.valid.keys()), nid = issue("shared");
      if (t.strategy === "manual") { old.forEach(function (x) { t.valid.delete(x); }); t.say("Password changed in the database. Apps still use the old one until they restart."); }
      else t.say("New password added next to the old one. Rolling the apps.");
      t.rotating = { nid: nid, old: old, next: 0, at: t.now };
    };
    t.exposure = function () { return t.leak ? (t.leak.until == null ? t.now : t.leak.until) - t.leak.at : 0; };
    t.tick = function (dt) {
      t.now += dt;
      if (t.detectAt != null && t.now >= t.detectAt) { t.detectAt = null; t.say("The leak was noticed."); if (t.strategy === "dynamic") t.revokeLeak(); else t.rotate(); }
      var r = t.rotating;
      if (r) {
        var el = t.now - r.at;
        while (r.next < t.apps.length && el >= (r.next + 1) * ROLL) { t.apps[r.next].cred = r.nid; r.next++; }
        if (r.next >= t.apps.length) { if (t.strategy === "dual") { r.old.forEach(function (x) { t.valid.delete(x); }); t.say("All apps on the new password. Old password removed."); } else t.say("All apps restarted with the new password."); t.rotating = null; }
      }
      if (t.strategy === "dynamic") t.apps.forEach(function (ap) { var c = t.valid.get(ap.cred); if (!c || c.expires - t.now < t.ttl * 0.25) ap.cred = issue("lease", ap.i); });
      t.valid.forEach(function (c, id) { if (t.now >= c.expires) t.valid.delete(id); });
      var per = t.rpm * dt / t.apps.length, bad = 0;
      t.apps.forEach(function (ap) { if (t.isValid(ap.cred)) t.ok += per; else { t.failed += per; bad++; } });
      if (t.leak && t.leak.until == null && !t.isValid(t.leak.id)) t.leak.until = t.now;
      t.hist.push({ t: t.now, bad: bad, leak: !!t.leak && t.leak.until == null }); if (t.hist.length > 300) t.hist.shift();
    };
    return t;
  }

  S.sims.sec = function () {
    var canvas = K.canvas($("#scCanvas")), events = K.events("sc-events", "Nothing yet. Rotate or leak a credential.");
    var s = { mode: "manual", ttl: 30, detect: null, accum: 0, line: [], sample: 0 };
    function reset() { s.S = makeSecrets({ strategy: s.mode, ttl: s.ttl, detect: s.detect }); s.seen = 0; s.line = []; s.sample = 0; s.lastFail = 0; s.leakLogged = false; events.clear(); show(); }
    function tick(dt) {
      var a = s.S; a.tick(dt); s.sample += dt;
      while (s.seen < a.log.length) { var l = a.log[s.seen++]; events.add(l.t * 60, l.msg); }
      if (s.sample >= 0.5) {
        s.sample = 0; var bad = a.apps.filter(function (x) { return !a.isValid(x.cred); }).length;
        s.line.push({ bad: bad, leak: !!a.leak && a.leak.until == null }); if (s.line.length > 160) s.line.shift();
        if (bad && !s.lastFail) events.add(a.now * 60, bad + " app" + (bad > 1 ? "s" : "") + " cannot log in to the database: requests fail.");
        s.lastFail = bad;
      }
      if (a.leak && a.leak.until != null && !s.leakLogged) { s.leakLogged = true; events.add(a.now * 60, "The leaked credential stopped working after " + Math.round(a.exposure()) + " minutes."); }
    }
    function show() {
      var e = s.S, valid = Array.from(e.valid.keys()).filter(function (x) { return e.isValid(x); }).length;
      K.stat("sc-fail", Math.round(e.failed).toLocaleString("en-IN"), e.failed > 0 ? "bad" : "good");
      K.stat("sc-exp", e.leak ? Math.round(e.exposure()) + " min" + (e.leak.until == null ? " and counting" : "") : "no leak yet", e.leak ? e.leak.until == null ? "bad" : e.exposure() > 30 ? "warn" : "good" : "");
      K.stat("sc-valid", String(valid), ""); K.stat("sc-rot", s.mode === "dynamic" ? "automatic" : String(e.rotations), "");
      $("#sc-rotate").disabled = !!e.rotating; $("#sc-rotate").textContent = s.mode === "dynamic" ? "Revoke the leaked lease" : "Rotate the password"; $("#sc-ttl").disabled = s.mode !== "dynamic";
    }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h;
      if (!w) return;
      K.background(canvas);
      var l = s.S, pad = 14, small = w < 560, aw = small ? (w - 2 * pad) * 0.42 : 150, top = 30, ah = Math.min(40, (h * 0.6 - top) / 4 - 8), dbx = w - pad - (small ? (w - 2 * pad) * 0.42 : 200), dbw = w - pad - dbx;
      var name = function (id) { var c = l.valid.get(id); return c ? (c.kind === "lease" ? "lease #" + id : "password v" + c.version) : "old #" + id; };
      ctx.font = "600 10px " + K.FONT; ctx.textBaseline = "bottom"; ctx.textAlign = "left"; ctx.fillStyle = C.muted; ctx.fillText("app servers", pad, top - 6); ctx.fillText("database accepts", dbx, top - 6);
      l.apps.forEach(function (ap, i) {
        var y = top + i * (ah + 8), ok = l.isValid(ap.cred), pend = l.rotating && i >= l.rotating.next, c = l.valid.get(ap.cred), life = c && c.expires !== Infinity ? Math.max(0, (c.expires - l.now) / l.ttl) : null;
        K.node(ctx, { x: pad + aw / 2, y: y + ah / 2, w: aw, h: ah }, { type: "server", label: "app-" + (i + 1), sub: ok ? name(ap.cred) : "login fails", subColor: ok ? C.muted : C.bad, state: ok ? (pend ? "warn" : "ok") : "bad", badge: pend && !small ? "restart" : null, badgeCol: C.signal, load: life });
        ctx.strokeStyle = ok ? C.ok : C.bad; ctx.setLineDash(ok ? [] : [4, 3]); ctx.beginPath(); ctx.moveTo(pad + aw, y + ah / 2); ctx.lineTo(dbx, top + 20 + i * 6); ctx.stroke(); ctx.setLineDash([]);
      });
      var vs = Array.from(l.valid.keys()).filter(function (x) { return l.isValid(x); }), bh = Math.max(60, 20 + vs.length * 16);
      K.rrect(ctx, dbx, top, dbw, bh, 8); ctx.fillStyle = C.surface; ctx.fill(); ctx.strokeStyle = C["c-job"] || C.line; ctx.stroke();
      if (!small) K.icon(ctx, "db", dbx + dbw - 18, top + 16, 16, C["c-job"] || C.wire);
      ctx.font = "500 " + (small ? 9 : 10) + "px ui-monospace, monospace"; ctx.textBaseline = "middle";
      vs.forEach(function (id, i) { var lk = l.leak && l.leak.id === id; ctx.fillStyle = lk ? C.bad : C.ink; ctx.fillText((lk ? "⚠ " : "") + name(id), dbx + 10, top + 16 + i * 16); });
      if (l.leak) {
        var ay = top + bh + 16, live = l.leak.until == null;
        K.rrect(ctx, dbx, ay, dbw, 34, 6); ctx.fillStyle = live ? C.bad : C.surface; ctx.globalAlpha = live ? 0.25 : 1; ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = live ? C.bad : C.line; ctx.stroke();
        ctx.font = "600 10px " + K.FONT; ctx.fillStyle = live ? C.bad : C.muted; ctx.fillText(live ? "attacker: still has access" : "attacker: locked out", dbx + 10, ay + 17);
      }
      var gy = Math.max(top + 4 * (ah + 8) + 20, h - 60), gh = Math.min(26, h - gy - 22), q = s.line, bw = (w - 2 * pad) / 160;
      ctx.textBaseline = "bottom"; ctx.font = "500 10px " + K.FONT; ctx.fillStyle = C.muted; ctx.fillText("last 80 minutes · red = apps failing · amber = leak still usable", pad, gy - 4);
      q.forEach(function (r, i) {
        var x = w - pad - (q.length - i) * bw;
        if (r.leak) { ctx.fillStyle = C.signal; ctx.globalAlpha = 0.35; ctx.fillRect(x, gy, bw, gh); ctx.globalAlpha = 1; }
        if (r.bad) { var bh2 = gh * r.bad / 4; ctx.fillStyle = C.bad; ctx.fillRect(x, gy + gh - bh2, Math.max(1, bw - 1), bh2); }
      });
      ctx.strokeStyle = C.line; ctx.strokeRect(pad + 0.5, gy + 0.5, w - 2 * pad, gh);
    }
    $("#sc-rotate").addEventListener("click", function () { s.S.rotate(); show(); });
    $("#sc-leak").addEventListener("click", function () { s.leakLogged = false; s.S.leakOne(); show(); });
    $("#sc-reset").addEventListener("click", reset);
    K.seg("sc-mode", function (v) { s.mode = v; reset(); });
    K.seg("sc-detect", function (v) { s.detect = v === "never" ? null : +v; reset(); });
    K.range("sc-ttl", function (v) { return v + " min"; }, function (v) { s.ttl = v; if (s.S) reset(); });
    reset();
    return function (dt) { K.step(s, tick, dt * 2); show(); draw(); };
  };

  // ---- WAF / DDoS: requests per second through CDN, rate limit, WAF and bot challenge to a 2,000 req/s origin ----
  var ORIGIN_CAP = 2000, LINK_GBPS = 10;
  var ATK = { none: { label: "No attack" }, volume: { label: "UDP / SYN flood (L3/L4)", gbps: 80, rps: 0 }, http: { label: "HTTP flood from a few IPs (L7)", rps: 2e4, ips: 50 }, botnet: { label: "HTTP flood from a botnet (L7)", rps: 2e4, ips: 2e4 }, sqli: { label: "SQL injection probes", rps: 200, ips: 20, payload: true } };
  function defend(o) {
    var f = ATK[o.attack], legit = 800, cacheHit = 0.6, natShare = 0.05, st = [], add = function (name, l, b, note) { st.push({ name: name, legit: l, bad: b, note: note }); };
    var gb = f.gbps || 0, atk = f.rps || 0, L = legit, B = atk, blocked = 0, breaches = 0;
    add("Internet", L, B + (gb ? gb * 1e3 : 0), gb ? gb + " Gbps flood" : "");
    var down = false; if (gb) { if (o.cdn) gb = 0; else if (gb > LINK_GBPS) down = true; }
    var cached = o.cdn ? L * cacheHit : 0;
    if (o.cdn) { L *= 1 - cacheHit; if (o.attack !== "sqli") B *= o.attack === "http" || o.attack === "botnet" ? 0.85 : 1 - cacheHit; }
    add("CDN edge", L, B, o.cdn ? (f.gbps ? "flood absorbed at the edge" : Math.round(cacheHit * 100) + "% served from cache") : "off");
    if (o.rateLimit && B && B / (f.ips || 1) > o.limit) B = (f.ips || 1) * o.limit;
    if (o.rateLimit) { var fp = L * natShare * Math.min(1, Math.max(0, 1 - o.limit / 150)); blocked += fp; L -= fp; }
    add("Rate limit", L, B, o.rateLimit ? o.limit + " req/s per IP" : "off");
    if (o.waf && f.payload) B = 0;
    if (o.challenge && (o.attack === "http" || o.attack === "botnet")) B *= 0.05;
    if (o.challenge) { var c2 = L * 0.02; blocked += c2; L -= c2; }
    add("WAF", L, B, o.waf ? (o.challenge ? "rules + bot challenge" : "managed rules") : o.challenge ? "bot challenge" : "off");
    if (f.payload && B > 0) breaches = B;
    var total = L + B, served = down ? 0 : total <= ORIGIN_CAP ? L : L * ORIGIN_CAP / total;
    add("Origin", served, down ? 0 : Math.min(B, ORIGIN_CAP), down ? "network link full" : total > ORIGIN_CAP ? "overloaded" : "ok");
    return { stages: st, served: (cached + served) / legit, blockedLegit: blocked / legit, originLoad: down ? Infinity : total / ORIGIN_CAP, linkDown: down, breaches: breaches };
  }

  S.sims.waf = function () {
    var canvas = K.canvas($("#wfCanvas")), events = K.events("wf-events", "Nothing yet. Pick an attack.");
    var a = { attack: "none", cdn: false, rateLimit: false, limit: 100, waf: false, challenge: false, clock: 0, R: null };
    function recompute(why) {
      a.R = defend(a); var e = a.R;
      if (why) events.add(a.clock, why + ": real users served " + Math.round(e.served * 100) + "%" + (e.linkDown ? ", network link full" : e.originLoad > 1 ? ", origin overloaded (" + Math.round(e.originLoad * 100) + "%)" : "") + (e.breaches ? ", " + Math.round(e.breaches) + " injection probes/s reach the app" : "") + ".");
      show();
    }
    function show() {
      var t = a.R;
      K.stat("wf-ok", Math.round(t.served * 100) + "%", t.served > 0.97 ? "good" : t.served > 0.7 ? "warn" : "bad");
      K.stat("wf-fp", (t.blockedLegit * 100).toFixed(t.blockedLegit && t.blockedLegit < 0.1 ? 1 : 0) + "%", t.blockedLegit > 0.03 ? "warn" : "good");
      K.stat("wf-load", t.linkDown ? "link full" : Math.round(t.originLoad * 100) + "%", t.linkDown || t.originLoad > 1 ? "bad" : t.originLoad > 0.8 ? "warn" : "good");
      K.stat("wf-hit", Math.round(t.breaches) + "/s", t.breaches ? "bad" : "good");
      $("#wf-limit").disabled = !a.rateLimit;
    }
    function draw(dt) {
      a.clock += dt;
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h;
      if (!w) return;
      K.background(canvas);
      var k = a.R, st = k.stages, pad = 14, small = w < 560, n = st.length, top = small ? 30 : 40, ph = small ? h - top - 70 : h - top - 80, cw = (w - 2 * pad) / n, LM = Math.log10(25000);
      var sc = function (v) { return v <= 0 ? 0 : Math.min(1, Math.log10(1 + v) / LM); };
      var fmtN = function (u) { return u >= 1e6 ? (u / 1e6).toFixed(0) + "M" : u >= 1e3 ? (u / 1e3).toFixed(u >= 1e4 ? 0 : 1) + "k" : Math.round(u) + ""; };
      st.forEach(function (s, i) {
        var lx = pad + i * cw, bw = Math.min(54, cw * 0.32), cx = lx + cw / 2;
        ctx.font = "600 " + (small ? 9 : 11) + "px " + K.FONT; ctx.textAlign = "center"; ctx.textBaseline = "bottom"; ctx.fillStyle = C.ink;
        ctx.fillText(small ? s.name.replace("Rate limit", "Limit").replace("CDN edge", "CDN") : s.name, cx, top - 6);
        var off = s.note === "off"; ctx.globalAlpha = off ? 0.35 : 1;
        K.rrect(ctx, lx + 4, top, cw - 8, ph, 8); ctx.fillStyle = C.surface; ctx.fill(); ctx.strokeStyle = i === n - 1 && (k.linkDown || k.originLoad > 1) ? C.bad : C.line; ctx.stroke();
        var base = top + ph - 22, D = ph - 46, lh = sc(s.legit) * D, bh = sc(s.bad) * D;
        ctx.fillStyle = C.ok; ctx.fillRect(cx - bw - 2, base - lh, bw, lh); ctx.fillStyle = C.bad; ctx.fillRect(cx + 2, base - bh, bw, bh);
        ctx.font = "500 " + (small ? 8 : 9) + "px " + K.FONT; ctx.textBaseline = "top"; ctx.fillStyle = C.muted;
        ctx.fillText(fmtN(s.legit), cx - bw / 2 - 2, base + 3); ctx.fillText(i === 0 && ATK[a.attack].gbps ? ATK[a.attack].gbps + "G" : fmtN(s.bad), cx + bw / 2 + 2, base + 3);
        ctx.globalAlpha = 1; ctx.fillStyle = s.note === "overloaded" || s.note === "network link full" ? C.bad : C.muted;
        var words = (s.note || "").split(" "), line = "", y = top + ph + 6;
        words.forEach(function (wd) { if (ctx.measureText(line + " " + wd).width > cw - 6 && line) { ctx.fillText(line, cx, y); y += 11; line = wd; } else line = line ? line + " " + wd : wd; });
        if (line) ctx.fillText(line, cx, y);
        if (i < n - 1) { ctx.strokeStyle = C.line; ctx.beginPath(); ctx.moveTo(lx + cw - 4, top + ph / 2); ctx.lineTo(lx + cw + 4, top + ph / 2); ctx.stroke(); }
      });
      ctx.textAlign = "left"; ctx.textBaseline = "bottom"; ctx.font = "500 10px " + K.FONT; ctx.fillStyle = C.muted;
      ctx.fillText("requests per second (log scale) · green = real users · red = attack", pad, h - 6);
    }
    K.seg("wf-attack", function (v) { a.attack = v; recompute(v === "none" ? "Attack stopped" : ATK[v].label); });
    [["wf-cdn", "cdn", "CDN"], ["wf-rl", "rateLimit", "Rate limit"], ["wf-waf", "waf", "WAF rules"], ["wf-chal", "challenge", "Bot challenge"]].forEach(function (r) {
      $("#" + r[0]).addEventListener("change", function (e) { a[r[1]] = e.target.checked; recompute(r[2] + " " + (e.target.checked ? "on" : "off")); });
    });
    K.range("wf-limit", function (v) { return v + "/s per IP"; }, function (v) { a.limit = v; if (a.R) { a.R = defend(a); show(); } });
    recompute("");
    return function (dt) { draw(dt); };
  };

})(window.Syslab);
