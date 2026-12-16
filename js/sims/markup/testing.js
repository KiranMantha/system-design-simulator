/* Generated panel markup for the "testing" topics (controls, stats, tips). */
window.Syslab = window.Syslab || {};
Syslab.markup = Syslab.markup || {};
Syslab.markup["tpyr"] = `
  <div class="intro"><h2>The test pyramid: which tests catch which bugs</h2><p>A system with no tests hides its flaws until users find them. Tests come in three sizes. <b>Unit tests</b> check one function in milliseconds. <b>Integration tests</b> check that two real parts agree, such as your code and the database, in about a second each. <b>End-to-end tests</b> drive the whole app like a user, in about 20 seconds each, and sometimes fail for no reason (flaky). Choose the mix below and see how long the suite takes, how often it fails at random, and which bugs still reach production.</p></div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="tyCanvas" aria-label="A pyramid of three layers: unit at the bottom, integration in the middle, end-to-end at the top, each as wide as its number of tests. Beside it, bars show how many of each kind of bug escape to production"></canvas>
        <div class="stats"><div class="stat"><b id="ty-time">–</b><span>Suite time (4 workers)</span></div><div class="stat"><b id="ty-flaky">–</b><span>Runs that fail for no reason</span></div><div class="stat"><b id="ty-esc">–</b><span>Bugs that reach users, per 100</span></div><div class="stat"><b id="ty-shape">–</b><span>Shape</span></div></div>
      </div>
      <div class="box"><h3>What just happened</h3><ul class="events" id="ty-events"></ul></div>
    </div>
    <div class="col">
      <div class="box controls">
        <div><div class="ctl-head"><label for="ty-unit">Unit tests</label><output id="ty-unit-out"></output></div><input type="range" id="ty-unit" min="0" max="5000" step="50" value="1000"><div class="hint">0.01 s each, never flaky</div></div>
        <div><div class="ctl-head"><label for="ty-int">Integration tests</label><output id="ty-int-out"></output></div><input type="range" id="ty-int" min="0" max="500" step="5" value="100"><div class="hint">1 s each, real database</div></div>
        <div><div class="ctl-head"><label for="ty-e2e">End-to-end tests</label><output id="ty-e2e-out"></output></div><input type="range" id="ty-e2e" min="0" max="200" step="1" value="10"><div class="hint">20 s each, 1% flaky</div></div>
        <div class="btns"><button class="btn" id="ty-cone" type="button">Ice-cream cone</button><button class="btn" id="ty-pyr" type="button">Healthy pyramid</button></div>
      </div>
      <div class="box"><h3>Try this</h3><ul class="tips"><li>Press <b>Ice-cream cone</b>: mostly end-to-end tests. The suite takes over 10 minutes and most runs fail somewhere for no reason, so people stop trusting red builds.</li><li>Set integration and end-to-end to 0. Logic bugs are caught, but bugs where two parts disagree (wrong column name, changed API) all escape.</li><li>Press <b>Healthy pyramid</b>: many unit tests, some integration, a few end-to-end for the main journeys.</li><li>Capacity bugs never drop below 10: no functional test finds them. That needs a <a href="#load-testing">load test</a>.</li></ul></div>
    </div>
  </div>`;

Syslab.markup["ltest"] = `
  <div class="intro"><h2>Load testing: find the breaking point before users do</h2><p>Functional tests prove the code is right with one user. A <b>load test</b> sends many fake users at once to find where it breaks. A <b>ramp</b> test raises traffic step by step to find the <b>knee</b>, where response time suddenly jumps. A <b>spike</b> test jumps straight to a sale-day peak. A <b>soak</b> test holds normal traffic for many hours, which is the only way to catch slow memory leaks. The service below has app servers (400 requests per second each) in front of one database connection pool.</p></div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="ldCanvas" aria-label="A chart of p95 latency against requests per second. The curve stays flat, then bends sharply at the knee; past capacity the errors area turns red. A marker shows the current test traffic"></canvas>
        <div class="stats"><div class="stat"><b id="ld-cap">–</b><span>Capacity (requests/s)</span></div><div class="stat"><b id="ld-p95">–</b><span>p95 latency</span></div><div class="stat"><b id="ld-err">–</b><span>Errors</span></div><div class="stat"><b id="ld-bn">–</b><span>Bottleneck</span></div></div>
      </div>
      <div class="box"><h3>What just happened</h3><ul class="events" id="ld-events"></ul></div>
    </div>
    <div class="col">
      <div class="box controls">
        <div><div class="ctl-head"><span>Test</span></div><div class="seg" id="ld-kind"><button data-v="ramp" aria-pressed="true">Ramp</button><button data-v="spike" aria-pressed="false">Spike</button><button data-v="soak" aria-pressed="false">Soak (24 h+)</button></div></div>
        <div><div class="ctl-head"><label for="ld-rps">Test traffic (requests/s)</label><output id="ld-rps-out"></output></div><input type="range" id="ld-rps" min="50" max="3000" step="50" value="400"></div>
        <div><div class="ctl-head"><label for="ld-srv">App servers</label><output id="ld-srv-out"></output></div><input type="range" id="ld-srv" min="1" max="12" step="1" value="2"><div class="hint">400 requests/s each</div></div>
        <div><div class="ctl-head"><label for="ld-pool">Database connection pool</label><output id="ld-pool-out"></output></div><input type="range" id="ld-pool" min="5" max="100" step="5" value="20"><div class="hint">each query holds a connection 10 ms</div></div>
        <div><div class="ctl-head"><label for="ld-leak">Memory leak (MB per hour)</label><output id="ld-leak-out"></output></div><input type="range" id="ld-leak" min="0" max="100" step="5" value="0"><div class="hint">1 GB per server</div></div>
      </div>
      <div class="box"><h3>Try this</h3><ul class="tips"><li>Press <b>Ramp</b> and drag traffic from 400 up. The p95 stays under 100 ms, then bends sharply near 640 (the knee) and errors start at 800.</li><li>Add app servers. Capacity grows until 5 servers, then stops at 2,000: the database pool is now the bottleneck.</li><li>Set a 30 MB/h leak and press <b>Soak</b>. A 10-minute test looks fine; after a day the servers run out of memory.</li><li>Press <b>Spike</b>: the peak arrives before autoscaling can add servers, so you need headroom or a queue. See <a href="#autoscaling">autoscaling</a>.</li></ul></div>
    </div>
  </div>`;

Syslab.markup["chaos"] = `
  <div class="intro"><h2>Chaos engineering: break it on purpose to find the weak spot</h2><p>A design can look fine on a whiteboard and still fall over when one dependency misbehaves. <b>Chaos engineering</b> tests that on purpose: write down the normal state (the <b>steady-state hypothesis</b>, here "99.9% of requests succeed"), inject one fault, and see whether the hypothesis holds. Start with a small <b>blast radius</b> (1% of traffic) so a failed experiment hurts few users. Service A (200 threads, 500 requests per second) calls dependency B, which runs on 3 instances.</p></div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="cxCanvas" aria-label="Users send requests to service A, which calls three instances of dependency B. The injected fault turns an instance or the link red. A thread gauge on A fills up when calls hang"></canvas>
        <div class="stats"><div class="stat"><b id="cx-ok">–</b><span>Requests that succeed</span></div><div class="stat"><b id="cx-p95">–</b><span>p95 latency</span></div><div class="stat"><b id="cx-thr">–</b><span>Threads busy in A</span></div><div class="stat"><b id="cx-hurt">–</b><span>Users hurt (blast radius)</span></div></div>
      </div>
      <div class="box"><h3>What just happened</h3><ul class="events" id="cx-events"></ul></div>
    </div>
    <div class="col">
      <div class="box controls">
        <div><div class="ctl-head"><span>Inject fault</span></div><div class="seg" id="cx-fault"><button data-v="none" aria-pressed="true">None</button><button data-v="kill" aria-pressed="false">Kill 1 of 3 B</button><button data-v="latency" aria-pressed="false">B 3 s slow</button><button data-v="down" aria-pressed="false">B down</button></div></div>
        <div><div class="ctl-head"><span>Retries</span></div><div class="seg" id="cx-ret"><button data-v="none" aria-pressed="true">None</button><button data-v="immediate" aria-pressed="false">Immediate x3</button><button data-v="backoff" aria-pressed="false">Backoff x3</button></div></div>
        <label class="toggle">Timeout 300 ms on calls to B<input type="checkbox" id="cx-to"></label>
        <label class="toggle">Circuit breaker<input type="checkbox" id="cx-cb"></label>
        <label class="toggle">Fallback (cached answer)<input type="checkbox" id="cx-fb"></label>
        <div><div class="ctl-head"><label for="cx-blast">Blast radius</label><output id="cx-blast-out"></output></div><input type="range" id="cx-blast" min="1" max="100" step="1" value="1"><div class="hint">share of traffic in the experiment</div></div>
      </div>
      <div class="box"><h3>Try this</h3><ul class="tips"><li>Inject <b>Kill 1 of 3 B</b> with no protection: a third of requests fail. Turn on <b>Backoff x3</b> retries and almost all succeed on another instance.</li><li>Inject <b>B 3 s slow</b>. Every thread in A waits on B, A runs out of threads and fails even requests that never needed B. Turn on the <b>timeout</b>.</li><li>Inject <b>B down</b> with immediate retries: B gets 3 times its normal load while it is trying to recover. Turn on the <b>circuit breaker</b>.</li><li>Add the <b>fallback</b> and the hypothesis holds again in every fault. More on each guard in <a href="#resilience">timeouts, retries and circuit breakers</a>.</li><li>Now find the flaws in a whole design: the Workbench challenge <a href="../workbench/?challenge=fragile-design&amp;src=lab">Find the flaws in a fragile design</a>.</li></ul></div>
    </div>
  </div>`;

Syslab.markup["ctest"] = `
  <div class="intro"><h2>Contract testing: catch breaking API changes before they ship</h2><p>Services break each other more often than they break themselves. The provider team renames <code>price</code> to <code>amount</code>; their own tests pass, and the web app and the Android app start failing in production. In <b>consumer-driven contract testing</b> (for example Pact), each consumer writes down the fields it really uses. The provider's build checks every change against those contracts and fails if it would break one. <b>Versioning</b> (v1 and v2 side by side) is the other guard, and the only one that helps apps already installed on phones.</p></div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="kcCanvas" aria-label="A provider API in the middle sends a JSON response to three consumers: web, Android and billing. Each consumer shows the fields it reads. A breaking change turns the affected consumers red, or stops the provider build when contracts are on"></canvas>
        <div class="stats"><div class="stat"><b id="kc-break">–</b><span>Breaking change?</span></div><div class="stat"><b id="kc-where">–</b><span>Where it is found</span></div><div class="stat"><b id="kc-prod">–</b><span>Consumers broken in production</span></div><div class="stat"><b id="kc-err">–</b><span>Errors per minute</span></div></div>
      </div>
      <div class="box"><h3>What just happened</h3><ul class="events" id="kc-events"></ul></div>
    </div>
    <div class="col">
      <div class="box controls">
        <div><div class="ctl-head"><span>Provider change to price</span></div><div class="seg" id="kc-change"><button data-v="none" aria-pressed="true">None</button><button data-v="add" aria-pressed="false">Add a field</button><button data-v="rename" aria-pressed="false">Rename</button><button data-v="type" aria-pressed="false">Number to text</button><button data-v="remove" aria-pressed="false">Remove</button></div></div>
        <label class="toggle">Consumer contract tests in the provider build<input type="checkbox" id="kc-ct"></label>
        <label class="toggle">Versioned API (keep v1 for old clients)<input type="checkbox" id="kc-ver"></label>
      </div>
      <div class="box"><h3>Try this</h3><ul class="tips"><li>Choose <b>Add a field</b>. Nobody breaks: adding is always safe, so prefer it.</li><li>Choose <b>Rename</b> with no guards. Web and Android break in production; billing does not read <code>price</code> and is fine.</li><li>Turn on <b>contract tests</b>. The same change now fails the provider’s build, before any deploy.</li><li>Android apps already on phones cannot be fixed by a deploy. Turn on <b>versioning</b>: v2 gets the new name, v1 keeps the old one until old apps are gone.</li></ul></div>
    </div>
  </div>`;

Syslab.markup["tprod"] = `
  <div class="intro"><h2>Testing in production: feature flags, dark launches and shadow traffic</h2><p>Some bugs only appear with real users, real data and real traffic. <b>Testing in production</b> means checking a new version there safely, before everyone depends on it. A <b>feature flag</b> turns the new code on for a few users and has a kill switch. A <b>dark launch</b> deploys the code switched off. <b>Shadow traffic</b> copies every real request to the new version, compares its answer with the old one, and throws the new answer away. The new version below gives a wrong answer 2% of the time.</p></div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="pdCanvas" aria-label="Users send requests to the old version. Depending on the release mode, some go to the new version, or a copy of each request goes to a shadow copy whose answers are compared. Users who got a wrong answer are marked red"></canvas>
        <div class="stats"><div class="stat"><b id="pd-hurt">–</b><span>Users who saw the bug</span></div><div class="stat"><b id="pd-found">–</b><span>Bug found before everyone has it?</span></div><div class="stat"><b id="pd-diff">–</b><span>Answers that differ</span></div><div class="stat"><b id="pd-load">–</b><span>Extra load</span></div></div>
      </div>
      <div class="box"><h3>What just happened</h3><ul class="events" id="pd-events"></ul></div>
    </div>
    <div class="col">
      <div class="box controls">
        <div><div class="ctl-head"><span>Release</span></div><div class="seg" id="pd-mode"><button data-v="bigbang" aria-pressed="true">Everyone at once</button><button data-v="flag" aria-pressed="false">Feature flag</button><button data-v="dark" aria-pressed="false">Dark launch</button><button data-v="shadow" aria-pressed="false">Shadow traffic</button></div></div>
        <div><div class="ctl-head"><label for="pd-roll">Flag: users on the new version</label><output id="pd-roll-out"></output></div><input type="range" id="pd-roll" min="1" max="100" step="1" value="5"><div class="hint">kill switch after 1 minute</div></div>
        <div><div class="ctl-head"><label for="pd-bug">Wrong answers in the new version</label><output id="pd-bug-out"></output></div><input type="range" id="pd-bug" min="0" max="10" step="0.5" value="2"></div>
        <label class="toggle">Shadow: writes are stubbed (no emails, no charges)<input type="checkbox" id="pd-stub" checked></label>
      </div>
      <div class="box"><h3>Try this</h3><ul class="tips"><li>Release to <b>Everyone at once</b>: 2,000 of 100,000 users get wrong answers before anyone notices.</li><li>Use a <b>Feature flag</b> at 5%. Errors show in the small group and the kill switch turns it off within a minute: a handful of users are hurt.</li><li>Try <b>Shadow traffic</b>. Every real request runs on both versions, the 2% difference is measured, and no user sees it. The price is double the load.</li><li>Untick <b>writes are stubbed</b>: the shadow copy now sends real emails and charges cards a second time. Shadows must never cause side effects. Related: <a href="#deployment-strategies">canary deployments</a>.</li></ul></div>
    </div>
  </div>`;
