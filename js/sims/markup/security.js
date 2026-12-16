/* Generated panel markup for the "security" topics (controls, stats, tips). */
window.Syslab = window.Syslab || {};
Syslab.markup = Syslab.markup || {};
Syslab.markup["oauth"] = `
  <div class="intro"><h2>OAuth 2 and OpenID Connect: "Sign in with Google", step by step</h2><p>When you press <b>Sign in with Google</b>, the app never sees your password. The browser goes to the identity provider, you sign in there, and the provider sends back a short-lived <b>code</b>. The app swaps that code for tokens over a back channel. <b>PKCE</b> and <b>state</b> are two small checks that stop real attacks. Step through the flow, then turn on an attacker and switch the checks off.</p></div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="oaCanvas" aria-label="Sequence diagram with four lanes: browser, app, identity provider and API. Each message appears as an arrow; attacker messages are red"></canvas>
        <div class="stats"><div class="stat"><b id="oa-n">–</b><span>Messages so far</span></div><div class="stat"><b id="oa-res">–</b><span>Result</span></div><div class="stat"><b id="oa-url">–</b><span>Token in the URL</span></div><div class="stat"><b id="oa-who">–</b><span>Signed in as</span></div></div>
      </div>
      <div class="box"><h3>What just happened</h3><ul class="events" id="oa-events"></ul></div>
    </div>
    <div class="col">
      <div class="box controls">
        <div class="btns"><button class="btn" id="oa-step">Next message</button><button class="btn ghost" id="oa-play">Play all</button><button class="btn ghost" id="oa-reset">Start over</button></div>
        <div><div class="ctl-head"><span>Flow</span></div><div class="seg" id="oa-flow"><button data-v="code" aria-pressed="true">Authorization code</button><button data-v="implicit" aria-pressed="false">Implicit (old)</button></div></div>
        <div><div class="ctl-head"><span>Attacker</span></div><div class="seg" id="oa-attack"><button data-v="none" aria-pressed="true">No attacker</button><button data-v="steal" aria-pressed="false">Steals the code</button><button data-v="csrf" aria-pressed="false">Login CSRF</button><button data-v="leak" aria-pressed="false">URL leak</button></div></div>
        <label class="toggle">PKCE (code_verifier)<input type="checkbox" id="oa-pkce" checked></label>
        <label class="toggle">state parameter check<input type="checkbox" id="oa-state" checked></label>
        <label class="toggle">OpenID Connect (ID token)<input type="checkbox" id="oa-oidc" checked></label>
      </div>
      <div class="box"><h3>Try this</h3><ul class="tips"><li>Press <b>Play all</b>. Your password goes only to the provider, and the token never appears in the URL.</li><li>Pick <b>Steals the code</b>. With PKCE the stolen code is useless. Turn PKCE off and the attacker gets your token.</li><li>Pick <b>Login CSRF</b> and turn off <b>state</b>. You end up signed in to the attacker's account without noticing.</li><li>Switch to <b>Implicit (old)</b>. The token comes back in the URL, where history and logs keep it. That is why OAuth 2.1 drops it.</li></ul></div>
    </div>
  </div>`;

Syslab.markup["jwt"] = `
  <div class="intro"><h2>Sessions vs JWTs: who is logged in, and how fast can you log them out?</h2><p>After you sign in, every request must prove who you are. A <b>session</b> is a random id in a cookie, and every request looks it up in a shared store. A <b>JWT</b> is a signed token, and any server can check the signature without asking anyone. That makes JWTs fast and lets them work when the store is down. The catch: you cannot take a JWT back. Ban a user and watch how long their token keeps working.</p></div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="jwCanvas" aria-label="A client sends requests to four API servers. In session mode each request is checked in a shared session store. A timeline shows the banned user's requests: green accepted, amber still accepted after the ban, red rejected"></canvas>
        <div class="stats"><div class="stat"><b id="jw-lat">–</b><span>Check per request</span></div><div class="stat"><b id="jw-store">–</b><span>Session store load</span></div><div class="stat"><b id="jw-err">–</b><span>Requests failing</span></div><div class="stat"><b id="jw-win">–</b><span>Ban works after</span></div></div>
      </div>
      <div class="box"><h3>What just happened</h3><ul class="events" id="jw-events"></ul></div>
    </div>
    <div class="col">
      <div class="box controls">
        <div class="btns"><button class="btn" id="jw-ban">Ban this user now</button><button class="btn ghost" id="jw-reset">Start over</button></div>
        <div><div class="ctl-head"><span>How requests prove who you are</span></div><div class="seg" id="jw-mode"><button data-v="jwt" aria-pressed="true">JWT (signed token)</button><button data-v="session" aria-pressed="false">Session id + store</button></div></div>
        <div><div class="ctl-head"><label for="jw-ttl">Access token lifetime</label><output id="jw-ttl-out"></output></div><input type="range" id="jw-ttl" min="1" max="60" step="1" value="15"><div class="hint">Short tokens are refreshed often with a refresh token, which the server can refuse.</div></div>
        <label class="toggle" id="jw-deny-row">Denylist of banned token ids (checked on every request)<input type="checkbox" id="jw-deny"></label>
        <div><div class="ctl-head"><label for="jw-rps">Traffic (requests per second)</label><output id="jw-rps-out"></output></div><input type="range" id="jw-rps" min="200" max="4000" step="100" value="1500"></div>
        <label class="toggle">Session store is down<input type="checkbox" id="jw-down"></label>
      </div>
      <div class="box"><h3>Try this</h3><ul class="tips"><li>In JWT mode press <b>Ban this user now</b>. Their requests stay green (amber) until the token expires.</li><li>Set the token lifetime to 60 minutes, then to 2. Short tokens shrink the window, but the client has to refresh more often.</li><li>Switch to <b>Session</b> and ban again. It works at once, but every request now hits the store. Raise the traffic above 3000/s.</li><li>Turn on <b>Session store is down</b>. Sessions fail every request; JWTs keep working. The denylist brings the store back as a dependency.</li></ul></div>
    </div>
  </div>`;

Syslab.markup["tls"] = `
  <div class="intro"><h2>TLS handshake: what happens before the first byte of HTTPS</h2><p>Before your browser can send <code>GET /</code> over HTTPS, it has to open a TCP connection and agree on keys with the server. It also checks the server's certificate. Each step costs a <b>round trip</b>, and on a phone far from the server a round trip can take 200 ms. Compare TLS 1.2, TLS 1.3, QUIC (HTTP/3) and resumed sessions, and break the certificate to see the browser stop.</p></div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="tlCanvas" aria-label="Client and server timelines with handshake messages as sloped arrows; time runs downwards. Bars compare time to first byte for each protocol at the chosen round-trip time"></canvas>
        <div class="stats"><div class="stat"><b id="tl-trips">–</b><span>Round trips before data</span></div><div class="stat"><b id="tl-ttfb">–</b><span>Time to first byte</span></div><div class="stat"><b id="tl-cert">–</b><span>Certificate</span></div><div class="stat"><b id="tl-replay">–</b><span>Replay risk</span></div></div>
      </div>
      <div class="box"><h3>What just happened</h3><ul class="events" id="tl-events"></ul></div>
    </div>
    <div class="col">
      <div class="box controls">
        <div class="btns"><button class="btn" id="tl-go">Connect again</button></div>
        <div><div class="ctl-head"><span>Protocol</span></div><div class="seg" id="tl-ver"><button data-v="1.2" aria-pressed="false">TLS 1.2</button><button data-v="1.3" aria-pressed="true">TLS 1.3</button><button data-v="quic" aria-pressed="false">QUIC / HTTP/3</button></div></div>
        <label class="toggle">Resume an earlier session (session ticket)<input type="checkbox" id="tl-resume"></label>
        <label class="toggle" id="tl-zero-row">Send the request as 0-RTT early data<input type="checkbox" id="tl-zero"></label>
        <div><div class="ctl-head"><label for="tl-rtt">Round-trip time to the server</label><output id="tl-rtt-out"></output></div><input type="range" id="tl-rtt" min="10" max="300" step="10" value="100"><div class="hint">Same city about 10-30 ms, across India about 50 ms, to the US about 250 ms.</div></div>
        <div><div class="ctl-head"><span>Server certificate</span></div><div class="seg" id="tl-cert"><button data-v="ok" aria-pressed="true">Valid chain</button><button data-v="expired" aria-pressed="false">Expired</button><button data-v="host" aria-pressed="false">Wrong host name</button><button data-v="self" aria-pressed="false">Self-signed</button></div></div>
      </div>
      <div class="box"><h3>Try this</h3><ul class="tips"><li>Switch from <b>TLS 1.2</b> to <b>TLS 1.3</b>. One whole round trip disappears.</li><li>Set the round trip to 250 ms. A new TLS 1.2 connection now takes about a second before any data. That is why CDNs end TLS close to users.</li><li>Turn on <b>Resume</b> and <b>0-RTT</b>. The request rides with the first message, but an attacker can replay it, so only send safe GETs this way.</li><li>Pick <b>Expired</b> or <b>Wrong host name</b>. The browser sends an alert and refuses to continue.</li></ul></div>
    </div>
  </div>`;

Syslab.markup["pwd"] = `
  <div class="intro"><h2>Password hashing: what happens after a database leak</h2><p>Assume the worst: an attacker has copied your users table. Now it all depends on how the passwords were stored. Fast hashes like MD5 and SHA-256 let a GPU try billions of guesses a second. <b>bcrypt</b> and <b>Argon2</b> are slow on purpose, and a <b>salt</b> makes every user a separate job. Pick how you store passwords and watch 10,000 accounts fall (or not) as the attack runs from seconds to years.</p></div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="pwCanvas" aria-label="Two hundred dots stand for ten thousand users, coloured by how strong their password is; cracked users turn red as the attack clock runs. A chart shows the share cracked over time on a log scale"></canvas>
        <div class="stats"><div class="stat"><b id="pw-day">–</b><span>Cracked after 1 day</span></div><div class="stat"><b id="pw-half">–</b><span>Half the users cracked in</span></div><div class="stat"><b id="pw-rate">–</b><span>Attacker guesses per second</span></div><div class="stat"><b id="pw-login">–</b><span>Server time per login</span></div></div>
      </div>
      <div class="box"><h3>What just happened</h3><ul class="events" id="pw-events"></ul></div>
    </div>
    <div class="col">
      <div class="box controls">
        <div class="btns"><button class="btn" id="pw-run">Run the attack again</button></div>
        <div><div class="ctl-head"><span>How passwords are stored</span></div><div class="seg" id="pw-algo"><button data-v="plain" aria-pressed="false">Plain text</button><button data-v="md5" aria-pressed="true">MD5</button><button data-v="sha256" aria-pressed="false">SHA-256</button><button data-v="bcrypt" aria-pressed="false">bcrypt</button><button data-v="argon2" aria-pressed="false">Argon2id</button></div></div>
        <div><div class="ctl-head"><label for="pw-cost">Work factor (bcrypt / Argon2)</label><output id="pw-cost-out"></output></div><input type="range" id="pw-cost" min="8" max="14" step="1" value="10"><div class="hint">Each step doubles the work for the attacker and for your login server.</div></div>
        <label class="toggle">Unique salt per user<input type="checkbox" id="pw-salt" checked></label>
        <label class="toggle">Block the 10,000 most common passwords at sign-up<input type="checkbox" id="pw-policy"></label>
        <div><div class="ctl-head"><label for="pw-gpu">Attacker GPUs</label><output id="pw-gpu-out"></output></div><input type="range" id="pw-gpu" min="1" max="100" step="1" value="1"></div>
      </div>
      <div class="box"><h3>Try this</h3><ul class="tips"><li>Start with <b>MD5</b>. Within a day most users are cracked, even with a salt.</li><li>Turn off the salt. Common passwords are found instantly with precomputed tables, and one guess tests every user at once.</li><li>Switch to <b>bcrypt</b> and raise the work factor to 12. The attack slows by thousands of times, while one login costs about 0.25 s of CPU.</li><li>Turn on <b>Block common passwords</b>. The cheapest quarter of accounts disappears. Long passphrases (blue) survive almost everything.</li></ul></div>
    </div>
  </div>`;

Syslab.markup["sec"] = `
  <div class="intro"><h2>Secrets rotation: changing a database password without downtime</h2><p>Four app servers log in to the database with a password. Passwords leak: in a log line, on a laptop, in a public repo. So they must be changed (rotated), and the leaked one must stop working fast. Change it the naive way and the apps break until they restart. Do it with two passwords at once, or with a <b>vault</b> that gives every app its own short-lived credential, and nothing breaks.</p></div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="scCanvas" aria-label="Four app servers on the left, each showing the credential it uses; the database on the right lists the credentials it accepts; an attacker holds a leaked credential. A timeline shows failing apps and how long the leak stayed usable"></canvas>
        <div class="stats"><div class="stat"><b id="sc-fail">–</b><span>Failed requests</span></div><div class="stat"><b id="sc-exp">–</b><span>Leaked credential usable for</span></div><div class="stat"><b id="sc-valid">–</b><span>Credentials the DB accepts</span></div><div class="stat"><b id="sc-rot">–</b><span>Rotations</span></div></div>
      </div>
      <div class="box"><h3>What just happened</h3><ul class="events" id="sc-events"></ul></div>
    </div>
    <div class="col">
      <div class="box controls">
        <div class="btns"><button class="btn" id="sc-rotate">Rotate the password</button><button class="btn ghost" id="sc-leak">Leak a credential</button><button class="btn ghost" id="sc-reset">Start over</button></div>
        <div><div class="ctl-head"><span>How credentials are managed</span></div><div class="seg" id="sc-mode"><button data-v="manual" aria-pressed="true">One password, change it</button><button data-v="dual" aria-pressed="false">Two passwords overlap</button><button data-v="dynamic" aria-pressed="false">Vault, short-lived</button></div></div>
        <div><div class="ctl-head"><label for="sc-ttl">Lease lifetime (vault)</label><output id="sc-ttl-out"></output></div><input type="range" id="sc-ttl" min="10" max="120" step="5" value="30"><div class="hint">Each app renews its credential before it expires.</div></div>
        <div><div class="ctl-head"><span>Leak noticed</span></div><div class="seg" id="sc-detect"><button data-v="never" aria-pressed="true">Never</button><button data-v="30" aria-pressed="false">After 30 min</button><button data-v="5" aria-pressed="false">After 5 min</button></div></div>
      </div>
      <div class="box"><h3>Try this</h3><ul class="tips"><li>With <b>One password</b>, press <b>Rotate</b>. Every app that has not restarted yet fails, one after another.</li><li>Switch to <b>Two passwords overlap</b> and rotate. The new one is added first, apps roll over, then the old one goes: zero errors.</li><li>Press <b>Leak a credential</b> and wait. With a shared password the attacker keeps access until someone notices and rotates.</li><li>Pick <b>Vault, short-lived</b> and leak again. The stolen credential expires on its own within the lease time, even if nobody notices.</li></ul></div>
    </div>
  </div>`;

Syslab.markup["waf"] = `
  <div class="intro"><h2>DDoS and WAF: layers that keep attackers off your servers</h2><p>Your origin can serve 2,000 requests a second, and its network link carries 10 Gbps. Real users send about 800 requests a second. Attacks come in different shapes: a raw bandwidth flood, an HTTP flood from a few machines or from a whole botnet, or small probes that try SQL injection. Each defence layer stops some of them, and some catch real users by mistake. Stack the layers and find a setup that keeps users in and attackers out.</p></div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="wfCanvas" aria-label="Five stages from the internet to the origin: CDN edge, rate limit, WAF and origin. Green bars and dots are real users, red are attack traffic; each stage shows what passes through"></canvas>
        <div class="stats"><div class="stat"><b id="wf-ok">–</b><span>Real users served</span></div><div class="stat"><b id="wf-fp">–</b><span>Real users blocked by mistake</span></div><div class="stat"><b id="wf-load">–</b><span>Origin load</span></div><div class="stat"><b id="wf-hit">–</b><span>Attack requests reaching the app</span></div></div>
      </div>
      <div class="box"><h3>What just happened</h3><ul class="events" id="wf-events"></ul></div>
    </div>
    <div class="col">
      <div class="box controls">
        <div><div class="ctl-head"><span>Attack</span></div><div class="seg" id="wf-attack"><button data-v="none" aria-pressed="true">No attack</button><button data-v="volume" aria-pressed="false">UDP / SYN flood</button><button data-v="http" aria-pressed="false">HTTP flood from a few IPs</button><button data-v="botnet" aria-pressed="false">HTTP flood from a botnet</button><button data-v="sqli" aria-pressed="false">SQL injection probes</button></div></div>
        <label class="toggle">CDN / anycast edge in front<input type="checkbox" id="wf-cdn"></label>
        <label class="toggle">Rate limit per IP address<input type="checkbox" id="wf-rl"></label>
        <div><div class="ctl-head"><label for="wf-limit">Rate limit</label><output id="wf-limit-out"></output></div><input type="range" id="wf-limit" min="5" max="200" step="5" value="100"><div class="hint">Requests per second allowed from one IP. Offices and colleges share one IP among many users.</div></div>
        <label class="toggle">WAF managed rules (SQL injection, XSS)<input type="checkbox" id="wf-waf"></label>
        <label class="toggle">Bot challenge for suspicious clients<input type="checkbox" id="wf-chal"></label>
      </div>
      <div class="box"><h3>Try this</h3><ul class="tips"><li>Pick <b>UDP / SYN flood</b>. 80 Gbps fills a 10 Gbps link, so nobody gets in. Only a big edge network (CDN, anycast) can absorb it.</li><li>Pick <b>HTTP flood from a few IPs</b> and turn on the rate limit. 50 machines are capped, and the origin breathes again.</li><li>Switch to <b>a botnet</b>. Each of 20,000 bots sends one request a second, under any per-IP limit. Turn on the bot challenge.</li><li>Pick <b>SQL injection probes</b>. The traffic is tiny, but without WAF rules every probe reaches your code.</li><li>Set the rate limit to 10. Users behind a shared office IP start getting blocked too: that is a false positive.</li></ul></div>
    </div>
  </div>`;
