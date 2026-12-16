/* Generated panel markup for the "edge" topics (controls, stats, tips). */
window.Syslab = window.Syslab || {};
Syslab.markup = Syslab.markup || {};
Syslab.markup["gw"] = `
  <div class="intro">
    <h2>API gateway with Nginx</h2>
    <p>Every request enters through one front door. Nginx checks it, limits it, maybe answers from cache, then routes it to the right service. The real config updates live as you change things.</p>
  </div>
  <div class="panel">
    <div class="col">
      <div class="box lesson" id="gw-lesson">
  <div class="lesson-top"><span class="lesson-n" id="gw-step-n"></span><div class="dots" id="gw-dots"></div></div>
  <h3 id="gw-step-title"></h3>
  <p id="gw-step-body"></p>
  <div class="lesson-do" id="gw-step-do"></div>
  <div class="btns"><button class="btn ghost" id="gw-prev">Back</button><button class="btn" id="gw-next">Next</button></div>
</div>
      <div class="stage">
        <canvas id="gCanvas" aria-label="Requests flowing through an Nginx gateway to backend services"></canvas>
        <div class="keys">
          <span><i style="background:var(--ok)"></i>200 from a service</span>
          <span><i style="background:var(--c-dns)"></i>200 from cache</span>
          <span><i style="background:var(--c-tls)"></i>Static file</span>
          <span><i style="background:var(--signal)"></i>Blocked (401, 429)</span>
          <span><i style="background:var(--bad)"></i>Error (502)</span>
        </div>
        <div class="stats">
          <div class="stat"><b id="g-n">–</b><span>Requests / s</span></div>
          <div class="stat"><b id="g-ok">–</b><span>Succeeded</span></div>
          <div class="stat"><b id="g-blk">–</b><span>Blocked / s</span></div>
          <div class="stat"><b id="g-err">–</b><span>Errors / s</span></div>
          <div class="stat"><b id="g-hit">–</b><span>Cache hit rate</span></div>
        </div>
      </div>
      <div class="box">
        <h3>What just happened</h3>
        <ul class="events" id="g-events"></ul>
      </div>
    </div>
    <div class="col">
      <div class="box controls">
        <div>
          <div class="ctl-head"><label for="g-rate">Normal user traffic</label><output id="g-rate-out"></output></div>
          <input type="range" id="g-rate" min="0" max="4" step="1" value="2">
        </div>
        <label class="toggle" id="g-attack-row">Bot attack (60 req/s from one IP)<input type="checkbox" id="g-attack"></label>
        <label class="toggle" id="g-auth-row">Require JWT (auth_request)<input type="checkbox" id="g-auth"></label>
        <label class="toggle" id="g-rl-row">Rate limit per IP (limit_req)<input type="checkbox" id="g-rl"></label>
        <div>
          <div class="ctl-head"><label for="g-limit">Limit per IP</label><output id="g-limit-out"></output></div>
          <input type="range" id="g-limit" min="2" max="30" step="1" value="10">
        </div>
        <label class="toggle" id="g-cache-row">Cache /api/users (proxy_cache)<input type="checkbox" id="g-cache"></label>
        <div>
          <div class="ctl-head"><label for="g-ttl">Cache time</label><output id="g-ttl-out"></output></div>
          <input type="range" id="g-ttl" min="1" max="60" step="1" value="10">
        </div>
        <div>
          <div class="ctl-head"><span>Load balancing</span></div>
          <div class="seg" id="g-lb">
            <button data-v="rr" aria-pressed="true">Round robin</button>
            <button data-v="lc" aria-pressed="false">least_conn</button>
            <button data-v="ip" aria-pressed="false">ip_hash</button>
          </div>
        </div>
        <label class="toggle" id="g-retry-row">Retry on the other server<input type="checkbox" id="g-retry" checked></label>
        <div class="btns">
          <button class="btn" id="g-crash">Crash orders-1</button>
          <button class="btn ghost" id="g-reset">Reset</button>
        </div>
      </div>
      <div class="box" id="g-conf-box">
        <div class="conf-head"><h3>nginx.conf (live)</h3><button class="btn ghost small" id="g-copy" type="button">Copy</button></div>
        <pre class="conf" id="g-conf"></pre>
      </div>
    </div>
  </div>`;

Syslab.markup["rl"] = `
  <div class="intro">
    <h2>Rate limiting: who gets a 429</h2>
    <p>A rate limiter protects an API by rejecting requests over a limit with HTTP 429 Too Many Requests. Different algorithms treat bursts very differently.</p>
  </div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="rlCanvas" aria-label="Live diagram of requests passing or being rejected by a rate limiter"></canvas>
        <div class="stats">
          <div class="stat"><b id="rl-ok">–</b><span>Allowed / s</span></div>
          <div class="stat"><b id="rl-no">–</b><span>Rejected / s</span></div>
          <div class="stat"><b id="rl-peak">–</b><span>Most allowed in any 1 s</span></div>
        </div>
      </div>
    </div>
    <div class="col">
      <div class="box controls">
        <div>
          <div class="ctl-head"><span>Algorithm</span></div>
          <div class="seg" id="rl-algo">
            <button data-v="tb" aria-pressed="true">Token bucket</button>
            <button data-v="fw" aria-pressed="false">Fixed window</button>
            <button data-v="sw" aria-pressed="false">Sliding window</button>
          </div>
        </div>
        <div>
          <div class="ctl-head"><label for="rl-limit">Limit</label><output id="rl-limit-out"></output></div>
          <input type="range" id="rl-limit" min="2" max="40" step="1" value="10">
        </div>
        <div>
          <div class="ctl-head"><label for="rl-burst">Bucket size (burst allowance)</label><output id="rl-burst-out"></output></div>
          <input type="range" id="rl-burst" min="1" max="40" step="1" value="10">
          <div class="hint">Used by token bucket only</div>
        </div>
        <div>
          <div class="ctl-head"><span>Traffic pattern</span></div>
          <div class="seg" id="rl-pattern">
            <button data-v="steady" aria-pressed="true">Steady</button>
            <button data-v="bursty" aria-pressed="false">Bursty</button>
            <button data-v="edge" aria-pressed="false">Window edge</button>
          </div>
        </div>
        <div>
          <div class="ctl-head"><label for="rl-rate">Incoming rate</label><output id="rl-rate-out"></output></div>
          <input type="range" id="rl-rate" min="1" max="60" step="1" value="15">
          <div class="hint" id="rl-rate-hint">Average across the pattern</div>
        </div>
      </div>
      <div class="box">
        <h3>Try this</h3>
        <ul class="tips">
          <li>Choose <b>Window edge</b> with <b>Fixed window</b>. Twice the limit slips through in 0.2 s, right across the window boundary.</li>
          <li>Same pattern with <b>Sliding window</b>: the burst is capped at the limit.</li>
          <li><b>Token bucket</b> with a large bucket lets short bursts through while keeping the long-run average at the limit. It suits real users who click fast.</li>
        </ul>
      </div>
    </div>
  </div>`;

Syslab.markup["res"] = `
  <div class="intro">
    <h2>Timeouts, retries and circuit breakers</h2>
    <p>Your service calls a dependency that can slow down or fail. Retries rescue the odd error, but when the dependency is struggling they multiply its load and can keep it down even after the original problem is gone. A circuit breaker stops the pile-on.</p>
  </div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="resCanvas" aria-label="Requests from users through a service with a circuit breaker to a dependency"></canvas>
        <div class="keys">
          <span><i style="background:var(--ok)"></i>Success</span>
          <span><i style="background:var(--signal)"></i>Retry</span>
          <span><i style="background:var(--bad)"></i>Error or timeout</span>
          <span><i style="background:var(--muted)"></i>Fast fail (breaker open)</span>
        </div>
        <div class="stats">
          <div class="stat"><b id="res-ok">–</b><span>Users served</span></div>
          <div class="stat"><b id="res-p95">–</b><span>User p95</span></div>
          <div class="stat"><b id="res-load">–</b><span>Dependency load</span></div>
          <div class="stat"><b id="res-amp">–</b><span>Calls per request</span></div>
          <div class="stat"><b id="res-cb">–</b><span>Breaker</span></div>
        </div>
      </div>
      <div class="stage">
        <div class="chart-legend"><span><i style="background:var(--wire)"></i>Calls to dependency / s</span><span><i style="background:var(--muted)"></i>Its capacity</span><span><i style="background:var(--bad)"></i>Failed user requests</span></div>
        <canvas class="chart" id="resChart" aria-label="Load on the dependency over the last minute"></canvas>
      </div>
      <div class="box">
        <h3>What just happened</h3>
        <ul class="events" id="res-events"></ul>
      </div>
    </div>
    <div class="col">
      <div class="box controls">
        <div>
          <div class="ctl-head"><span>Dependency health</span></div>
          <div class="seg" id="res-mode">
            <button data-v="ok" aria-pressed="true">Healthy</button>
            <button data-v="slow" aria-pressed="false">Slow</button>
            <button data-v="err" aria-pressed="false">Erroring</button>
            <button data-v="down" aria-pressed="false">Down</button>
          </div>
        </div>
        <div>
          <div class="ctl-head"><label for="res-rps">User traffic</label><output id="res-rps-out"></output></div>
          <input type="range" id="res-rps" min="20" max="200" step="10" value="80">
          <div class="hint">The dependency can handle 120 calls/s.</div>
        </div>
        <div>
          <div class="ctl-head"><label for="res-to">Timeout</label><output id="res-to-out"></output></div>
          <input type="range" id="res-to" min="100" max="3000" step="100" value="500">
        </div>
        <div>
          <div class="ctl-head"><label for="res-retries">Retries</label><output id="res-retries-out"></output></div>
          <input type="range" id="res-retries" min="0" max="4" step="1" value="3">
        </div>
        <div>
          <div class="ctl-head"><span>Wait between retries</span></div>
          <div class="seg" id="res-backoff">
            <button data-v="none" aria-pressed="true">None</button>
            <button data-v="exp" aria-pressed="false">Exponential</button>
            <button data-v="jitter" aria-pressed="false">Exp. + jitter</button>
          </div>
        </div>
        <label class="toggle">Circuit breaker<input type="checkbox" id="res-cb-on"></label>
        <div class="btns"><button class="btn ghost" id="res-reset">Reset</button></div>
      </div>
      <div class="box">
        <h3>Try this</h3>
        <ul class="tips">
          <li>With 3 retries and no backoff, switch the dependency to <b>Slow</b> for a few seconds, then back to <b>Healthy</b>. It stays overloaded: a <b>retry storm</b>.</li>
          <li>Repeat with the <b>circuit breaker</b> on. It opens, load drops, and half-open probes let the dependency recover.</li>
          <li>Compare <b>Exponential</b> with <b>Exp. + jitter</b>: jitter spreads retries out so they don’t arrive in waves.</li>
          <li>Set retries to 0 when it is <b>Erroring</b>: users see every error, but you never make things worse.</li>
        </ul>
      </div>
    </div>
  </div>`;

Syslab.markup["fover"] = `
  <div class="intro">
    <h2>Multi-region failover: when a whole region goes dark</h2>
    <p>The app runs in three regions, but only Mumbai holds the primary database. Pull the plug on Mumbai and watch the clock: health checks must fail a few times before anyone notices, a replica is promoted, and users only move as their cached DNS answer runs out. Writes that had not reached a replica yet are gone.</p>
  </div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="foCanvas" aria-label="Users sending requests to three regions; when the primary region fails, requests fail until a replica is promoted and DNS points users to it"></canvas>
        <div class="stats">
          <div class="stat"><b id="fo-out">–</b><span>Outage (RTO)</span></div>
          <div class="stat"><b id="fo-failed">–</b><span>Requests failed</span></div>
          <div class="stat"><b id="fo-lost">–</b><span>Writes lost (RPO)</span></div>
          <div class="stat"><b id="fo-ms">–</b><span>Time per write</span></div>
        </div>
      </div>
    </div>
    <div class="col">
      <div class="box controls">
        <div class="btns">
          <button class="btn" id="fo-fail">Fail the primary region</button>
          <button class="btn ghost" id="fo-recover">Bring regions back</button>
        </div>
        <div>
          <div class="ctl-head"><span>Replication to other regions</span></div>
          <div class="seg" id="fo-mode">
            <button data-v="async" aria-pressed="true">Async</button>
            <button data-v="sync" aria-pressed="false">Sync</button>
          </div>
        </div>
        <div>
          <div class="ctl-head"><label for="fo-check">Health check every</label><output id="fo-check-out"></output></div>
          <input type="range" id="fo-check" min="1" max="10" step="1" value="5">
          <div class="hint">3 failed checks in a row = region declared dead</div>
        </div>
        <div>
          <div class="ctl-head"><label for="fo-ttl">DNS TTL</label><output id="fo-ttl-out"></output></div>
          <input type="range" id="fo-ttl" min="5" max="300" step="5" value="60">
          <div class="hint">How long users keep the old address cached</div>
        </div>
      </div>
      <div class="box">
        <h3>Try this</h3>
        <ul class="tips">
          <li>Press <b>Fail the primary region</b> with the defaults. Count the seconds: detection, promotion, then the long DNS tail.</li>
          <li>Set DNS TTL to 5 s and checks to every 1 s, then fail again. The outage shrinks from over a minute to a few seconds.</li>
          <li>Switch to <b>Sync</b> replication and fail it. No writes are lost, but every write now waits a cross-region round trip.</li>
        </ul>
      </div>
    </div>
  </div>`;

Syslab.markup["idem"] = `
  <div class="intro">
    <h2>Retries and idempotency keys</h2>
    <p>A payment request reaches the server and the card is charged, but the reply is lost on the way back. The client cannot tell this from a request that never arrived, so it retries. Without an idempotency key, that retry charges the card again.</p>
  </div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="idCanvas" aria-label="Live diagram of payment requests, lost replies, retries and the charges they cause"></canvas>
        <div class="stats">
          <div class="stat"><b id="id-pay">–</b><span>Payments made</span></div>
          <div class="stat"><b id="id-chg">–</b><span>Charges in the ledger</span></div>
          <div class="stat"><b id="id-dbl">–</b><span>Double charges</span></div>
          <div class="stat"><b id="id-rty">–</b><span>Retries sent</span></div>
        </div>
      </div>
    </div>
    <div class="col">
      <div class="box controls">
        <div>
          <div class="ctl-head"><span>Idempotency key</span></div>
          <div class="seg" id="id-key">
            <button data-v="off" aria-pressed="true">Off</button>
            <button data-v="on" aria-pressed="false">On</button>
          </div>
          <div class="hint">On: the client sends the same key with every retry of one payment</div>
        </div>
        <div>
          <div class="ctl-head"><label for="id-loss">Replies lost</label><output id="id-loss-out"></output></div>
          <input type="range" id="id-loss" min="0" max="60" step="5" value="30">
        </div>
        <div>
          <div class="ctl-head"><label for="id-retries">Retries per payment</label><output id="id-retries-out"></output></div>
          <input type="range" id="id-retries" min="0" max="4" step="1" value="2">
        </div>
        <div>
          <div class="ctl-head"><label for="id-rate">Payments per second</label><output id="id-rate-out"></output></div>
          <input type="range" id="id-rate" min="0.5" max="4" step="0.5" value="1.5">
        </div>
      </div>
      <div class="box">
        <h3>Try this</h3>
        <ul class="tips">
          <li>Keep the key <b>Off</b> with 30% of replies lost. Red rows pile up in the ledger: the same payment charged twice.</li>
          <li>Turn the key <b>On</b>. Retries still happen, but the server answers them from its key store, so every payment is charged once.</li>
          <li>Set retries to <b>0</b>. No double charges, but some customers never learn whether they paid. Retries are needed; idempotency makes them safe.</li>
        </ul>
      </div>
    </div>
  </div>`;

Syslab.markup["lock"] = `
  <div class="intro">
    <h2>Distributed locks, leases and fencing tokens</h2>
    <p>Three workers share one lock so only one of them writes at a time. The lock is a lease: it expires on its own, so a crashed worker cannot hold it forever. But a worker that freezes (a long garbage-collection pause) can wake up after its lease ran out, still believing it holds the lock.</p>
  </div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="lkCanvas" aria-label="Live diagram of workers taking a lease lock and writing to shared storage"></canvas>
        <div class="stats">
          <div class="stat"><b id="lk-ok">–</b><span>Safe writes</span></div>
          <div class="stat"><b id="lk-bad">–</b><span>Old writes over newer data</span></div>
          <div class="stat"><b id="lk-rej">–</b><span>Stale writes refused</span></div>
          <div class="stat"><b id="lk-wait">–</b><span>Times a worker waited</span></div>
        </div>
      </div>
    </div>
    <div class="col">
      <div class="box controls">
        <div>
          <div class="ctl-head"><span>Fencing tokens</span></div>
          <div class="seg" id="lk-fence">
            <button data-v="off" aria-pressed="true">Off</button>
            <button data-v="on" aria-pressed="false">On</button>
          </div>
          <div class="hint">On: storage refuses a write whose token is older than one it has seen</div>
        </div>
        <div>
          <div class="ctl-head"><label for="lk-ttl">Lease length</label><output id="lk-ttl-out"></output></div>
          <input type="range" id="lk-ttl" min="1" max="6" step="0.5" value="2">
        </div>
        <div>
          <div class="ctl-head"><label for="lk-pause">Pause length</label><output id="lk-pause-out"></output></div>
          <input type="range" id="lk-pause" min="0" max="6" step="0.5" value="3">
        </div>
        <div>
          <div class="ctl-head"><label for="lk-chance">Chance a worker pauses</label><output id="lk-chance-out"></output></div>
          <input type="range" id="lk-chance" min="0" max="60" step="5" value="30">
        </div>
      </div>
      <div class="box">
        <h3>Try this</h3>
        <ul class="tips">
          <li>With fencing <b>Off</b>, watch for a frozen worker (red clock) that wakes after its lease ended. Its write lands on top of the new holder's work: a red row.</li>
          <li>Turn fencing <b>On</b>. The late write carries an old token, so storage refuses it.</li>
          <li>Make the lease longer than the pause. Stale writes stop, but a crashed worker now blocks everyone for longer. No lease length is always safe; fencing is.</li>
        </ul>
      </div>
    </div>
  </div>`;

Syslab.markup["disc"] = `
  <div class="intro">
    <h2>Service discovery: registry, heartbeats and stale caches</h2>
    <p>Clients need to know which instances of a service are alive. Each instance registers and sends heartbeats; the registry forgets one that goes quiet for longer than its TTL. Clients cache the list to avoid asking every time. Crash an instance and watch traffic keep hitting it until the registry and every client cache have caught up.</p>
  </div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="dsCanvas" aria-label="Service instances with heartbeats, the registry list, and clients with cached copies of the list sending requests"></canvas>
        <div class="stats">
          <div class="stat"><b id="ds-fail">–</b><span>Requests failed</span></div>
          <div class="stat"><b id="ds-clear">–</b><span>Dead instance still used for</span></div>
          <div class="stat"><b id="ds-new">–</b><span>New instance's first request after</span></div>
          <div class="stat"><b id="ds-load">–</b><span>Registry calls per second</span></div>
        </div>
      </div>
    </div>
    <div class="col">
      <div class="box controls">
        <div class="btns"><button class="btn" id="ds-kill">Crash an instance</button><button class="btn ghost" id="ds-add">Add an instance</button></div>
        <div>
          <div class="ctl-head"><label for="ds-ttl">Registry TTL</label><output id="ds-ttl-out"></output></div>
          <input type="range" id="ds-ttl" min="3" max="30" step="1" value="15">
          <div class="hint">Heartbeat every TTL ÷ 3; quiet longer than TTL = removed</div>
        </div>
        <div>
          <div class="ctl-head"><label for="ds-cache">Clients cache the list for</label><output id="ds-cache-out"></output></div>
          <input type="range" id="ds-cache" min="1" max="30" step="1" value="10">
        </div>
      </div>
      <div class="box">
        <h3>Try this</h3>
        <ul class="tips">
          <li>Press <b>Crash an instance</b>. Requests to it fail (red) for up to TTL + cache time, about 20 seconds here.</li>
          <li>Set TTL to 3 s and cache to 2 s, then crash again. Failures stop in a few seconds, but the registry now gets many more calls.</li>
          <li>Press <b>Add an instance</b>. It is ready at once but gets no traffic until clients refresh their cached list.</li>
        </ul>
      </div>
    </div>
  </div>`;
