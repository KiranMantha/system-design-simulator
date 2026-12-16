/* Generated panel markup for the "devops" topics (controls, stats, tips). */
window.Syslab = window.Syslab || {};
Syslab.markup = Syslab.markup || {};
Syslab.markup["dep"] = `
  <div class="intro">
    <h2>Deployments: rolling, blue-green and canary</h2>
    <p>Ten servers run version 1; seven of them are enough for today's traffic. Ship version 2 three different ways and watch who meets it first. Then give v2 a bug: a rolling deploy hurts users batch by batch, blue-green hurts everyone at once, and a canary hurts only the few it was tried on, before the health gate rolls it back.</p>
  </div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="dpCanvas" aria-label="Users send requests through a router to ten servers; deploying version 2 replaces or adds servers, and requests to a buggy version 2 fail"></canvas>
        <div class="stats">
          <div class="stat"><b id="dp-bug">–</b><span>Users hit by the bug</span></div>
          <div class="stat"><b id="dp-over">–</b><span>Dropped (too few servers)</span></div>
          <div class="stat"><b id="dp-peak">–</b><span>Servers at peak</span></div>
          <div class="stat"><b id="dp-time">–</b><span>Deploy time</span></div>
        </div>
      </div>
      <div class="box">
        <h3>What just happened</h3>
        <ul class="events" id="dp-events"></ul>
      </div>
    </div>
    <div class="col">
      <div class="box controls">
        <div class="btns">
          <button class="btn" id="dp-go">Deploy v2</button>
          <button class="btn ghost" id="dp-back">Roll back</button>
          <button class="btn ghost" id="dp-reset">Start over</button>
        </div>
        <div>
          <div class="ctl-head"><span>Strategy</span></div>
          <div class="seg" id="dp-strat">
            <button data-v="rolling" aria-pressed="true">Rolling</button>
            <button data-v="bluegreen" aria-pressed="false">Blue-green</button>
            <button data-v="canary" aria-pressed="false">Canary</button>
          </div>
        </div>
        <div>
          <div class="ctl-head"><span>Version 2 has a bug</span></div>
          <div class="seg" id="dp-bugrate">
            <button data-v="0" aria-pressed="true">No bug</button>
            <button data-v="0.05" aria-pressed="false">Fails 5%</button>
            <button data-v="0.3" aria-pressed="false">Fails 30%</button>
          </div>
        </div>
        <div id="dp-batch-wrap">
          <div class="ctl-head"><label for="dp-batch">Rolling batch size</label><output id="dp-batch-out"></output></div>
          <input type="range" id="dp-batch" min="1" max="5" step="1" value="2">
          <div class="hint">Servers replaced at a time. 7 of 10 must stay up to carry the traffic.</div>
        </div>
        <label class="toggle">Health gate: roll back when v2 errors pass 5%<input type="checkbox" id="dp-gate" checked></label>
      </div>
      <div class="box">
        <h3>Try this</h3>
        <ul class="tips">
          <li>Press <b>Deploy v2</b> with each strategy and no bug. Rolling needs no extra servers, blue-green briefly needs 20, canary moves traffic 10% → 50% → 100%.</li>
          <li>Set the rolling batch to 4 or 5. Too many servers are out at once and requests are dropped.</li>
          <li>Choose <b>Fails 30%</b> and deploy with blue-green, then with canary. Compare <b>Users hit by the bug</b> before the gate rolls back.</li>
          <li>Turn the health gate off and deploy the buggy v2 as a canary. Nobody stops it, and soon every user meets the bug.</li>
        </ul>
      </div>
    </div>
  </div>`;

Syslab.markup["cicd"] = `
  <div class="intro"><h2>CI/CD pipeline: build, test, ship</h2><p>Every commit runs through the same steps: lint, unit tests, build an image, integration tests, deploy to staging, end-to-end tests, then production. About 1 in 5 commits has a bug, and each test stage catches some of them. Add runners, run early stages in parallel, cache dependencies, or skip the slow tests, and watch lead time, the queue and the bugs that reach users.</p></div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="ciCanvas" aria-label="Commits waiting in a queue, pipeline runs moving through seven stages on each runner, and the latest results: shipped, caught at a stage, or bug reached users"></canvas>
        <div class="stats"><div class="stat"><b id="ci-lead">–</b><span>Lead time (commit → prod)</span></div><div class="stat"><b id="ci-queue">–</b><span>Commits waiting</span></div><div class="stat"><b id="ci-caught">–</b><span>Bugs caught</span></div><div class="stat"><b id="ci-esc">–</b><span>Bugs reached users</span></div></div>
      </div>
      <div class="box"><h3>What just happened</h3><ul class="events" id="ci-events"></ul></div>
    </div>
    <div class="col">
      <div class="box controls">
        <div class="btns"><button class="btn" id="ci-push">Push a buggy commit</button><button class="btn ghost" id="ci-reset">Start over</button></div>
        <div><div class="ctl-head"><label for="ci-rate">Team pushes</label><output id="ci-rate-out"></output></div><input type="range" id="ci-rate" min="1" max="12" step="1" value="4"><div class="hint">Commits per hour from the whole team.</div></div>
        <div><div class="ctl-head"><label for="ci-run">Runners</label><output id="ci-run-out"></output></div><input type="range" id="ci-run" min="1" max="6" step="1" value="2"><div class="hint">Pipelines that can run at the same time.</div></div>
        <label class="toggle">Run lint, unit tests and build in parallel<input type="checkbox" id="ci-par"></label>
        <label class="toggle">Cache dependencies (build 6 → 2 min)<input type="checkbox" id="ci-cache"></label>
        <label class="toggle">Run end-to-end tests (10 min)<input type="checkbox" id="ci-e2e" checked></label>
        <div class="hint" id="ci-time"></div>
      </div>
      <div class="box"><h3>Try this</h3><ul class="tips"><li>Set the team to 8 pushes an hour with 1 runner. Each run takes 34 minutes, so the queue grows without end and lead time climbs.</li><li>Turn on parallel stages and the cache. Each run gets shorter, so the same runners keep up with more commits.</li><li>Turn off end-to-end tests. Pipelines get much faster, but the bugs only end-to-end tests find now reach users.</li><li>Press <b>Push a buggy commit</b> and follow it. Most bugs fail fast in unit tests, which is why cheap tests run first.</li></ul></div>
    </div>
  </div>`;

Syslab.markup["dock"] = `
  <div class="intro"><h2>Docker images: layers and the build cache</h2><p>A Docker image is a stack of layers, one per Dockerfile line. When you build again, Docker reuses every layer whose inputs did not change, until it reaches the first one that did. From there, everything is rebuilt. Change your code, add a package, and watch which layers rebuild. Then reorder the Dockerfile, pick a smaller base and try a multi-stage build.</p></div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="dkCanvas" aria-label="The Dockerfile drawn as a stack of layers; reused layers are grey, rebuilt layers are highlighted, with each layer's build time and size"></canvas>
        <div class="stats"><div class="stat"><b id="dk-time">–</b><span>Last build</span></div><div class="stat"><b id="dk-size">–</b><span>Image size</span></div><div class="stat"><b id="dk-push">–</b><span>Uploaded to registry</span></div><div class="stat"><b id="dk-pull">–</b><span>Downloaded by a server</span></div></div>
      </div>
      <div class="box"><h3>What just happened</h3><ul class="events" id="dk-events"></ul></div>
    </div>
    <div class="col">
      <div class="box controls">
        <div class="btns">
          <button class="btn" id="dk-code">Edit app code + build</button>
          <button class="btn ghost" id="dk-dep">Add a package + build</button>
          <button class="btn ghost" id="dk-fresh">Deploy to a new server</button>
        </div>
        <div><div class="ctl-head"><span>Dockerfile order</span></div><div class="seg" id="dk-order"><button data-v="bad" aria-pressed="true">COPY everything first</button><button data-v="good" aria-pressed="false">package.json first</button></div></div>
        <div><div class="ctl-head"><span>Base image</span></div><div class="seg" id="dk-base"><button data-v="full" aria-pressed="true">node:22 (full)</button><button data-v="slim" aria-pressed="false">node:22-slim</button><button data-v="alpine" aria-pressed="false">node:22-alpine</button></div></div>
        <label class="toggle">Multi-stage build (ship only what runs)<input type="checkbox" id="dk-multi"></label>
        <div class="hint">Changing these settings starts a new build.</div>
      </div>
      <div class="box"><h3>Try this</h3><ul class="tips"><li>With <b>COPY everything first</b>, press <b>Edit app code + build</b>. A one-line change reinstalls every package (45 s).</li><li>Switch to <b>package.json first</b> and edit code again. npm ci comes from the cache, and the build takes about half a minute.</li><li><b>Add a package</b>. Now package.json changed, so npm ci has to run in either order.</li><li>Pick the slim base and turn on multi-stage. The image the server downloads shrinks from over 600 MB to under 200 MB.</li></ul></div>
    </div>
  </div>`;

Syslab.markup["k8s"] = `
  <div class="intro"><h2>Kubernetes: scheduling pods and healing from failures</h2><p>You tell Kubernetes what you want: 6 copies (pods) of your app, each needing 1 CPU. The scheduler finds a node with room for each pod. If a pod crashes, it is restarted. If a whole node dies, its pods are recreated somewhere else, but only after the control plane notices. Watch where pods land, what happens when there is no room, and how placement changes what one failure costs.</p></div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="k8Canvas" aria-label="Nodes drawn as boxes with CPU slots; pods fill the slots, pending pods wait in a queue, and dead nodes are greyed out"></canvas>
        <div class="stats"><div class="stat"><b id="k8-up">–</b><span>Pods serving</span></div><div class="stat"><b id="k8-pend">–</b><span>Pending (no room)</span></div><div class="stat"><b id="k8-down">–</b><span>Lost capacity (pod-seconds)</span></div><div class="stat"><b id="k8-ev">–</b><span>Pods evicted</span></div></div>
      </div>
      <div class="box"><h3>What just happened</h3><ul class="events" id="k8-events"></ul></div>
    </div>
    <div class="col">
      <div class="box controls">
        <div class="btns">
          <button class="btn" id="k8-kill">Kill the busiest node</button>
          <button class="btn ghost" id="k8-crash">Crash a pod</button>
          <button class="btn ghost" id="k8-add">Add a node</button>
          <button class="btn ghost" id="k8-reset">Start over</button>
        </div>
        <div><div class="ctl-head"><label for="k8-rep">Replicas</label><output id="k8-rep-out"></output></div><input type="range" id="k8-rep" min="1" max="20" step="1" value="6"><div class="hint">kubectl scale deployment web --replicas=N</div></div>
        <div><div class="ctl-head"><span>CPU request per pod</span></div><div class="seg" id="k8-cpu"><button data-v="0.5" aria-pressed="false">0.5</button><button data-v="1" aria-pressed="true">1</button><button data-v="2" aria-pressed="false">2</button></div></div>
        <div><div class="ctl-head"><span>Scheduler placement</span></div><div class="seg" id="k8-strat"><button data-v="spread" aria-pressed="true">Spread out</button><button data-v="binpack" aria-pressed="false">Bin-pack</button></div></div>
        <div><div class="ctl-head"><label for="k8-grace">Node failure noticed after</label><output id="k8-grace-out"></output></div><input type="range" id="k8-grace" min="2" max="40" step="2" value="8"><div class="hint">Real clusters wait about 40 s, then evict pods (around 5 min by default in older versions).</div></div>
      </div>
      <div class="box"><h3>Try this</h3><ul class="tips"><li>Set replicas to 20. Each node has 4 CPUs, so the extra pods stay <b>Pending</b> until you add a node.</li><li>Press <b>Kill the busiest node</b> with Spread, then with Bin-pack. Bin-pack packs pods tightly to save nodes, so one failure takes out more of them.</li><li>Raise the failure-detection time to 40 s and kill a node. Those pods are gone, but nothing replaces them until the control plane notices.</li><li>Set the CPU request to 2. Bigger pods leave gaps that smaller pods could have used.</li></ul></div>
    </div>
  </div>`;

Syslab.markup["asc"] = `
  <div class="intro"><h2>Autoscaling: adding servers before users notice</h2><p>Each server handles 50 requests a second. Traffic changes during the day, and sometimes it jumps all at once. An autoscaler watches CPU and adds or removes servers to keep it near a target. New servers take time to boot, though, so a sudden spike still hurts. Tune the target, boot time and cooldown, and compare drops against cost.</p></div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="asCanvas" aria-label="Chart of traffic against server capacity over time, with a row of servers below; booting servers are dashed and dropped requests show in red"></canvas>
        <div class="stats"><div class="stat"><b id="as-drop">–</b><span>Requests dropped</span></div><div class="stat"><b id="as-lat">–</b><span>Average latency</span></div><div class="stat"><b id="as-n">–</b><span>Servers now</span></div><div class="stat"><b id="as-cost">–</b><span>Cost (server-minutes)</span></div></div>
      </div>
      <div class="box"><h3>What just happened</h3><ul class="events" id="as-events"></ul></div>
    </div>
    <div class="col">
      <div class="box controls">
        <div class="btns"><button class="btn ghost" id="as-reset">Start over</button></div>
        <div><div class="ctl-head"><span>Traffic</span></div><div class="seg" id="as-pattern"><button data-v="spike" aria-pressed="true">Sudden spike</button><button data-v="wave" aria-pressed="false">Daily wave</button><button data-v="steady" aria-pressed="false">Steady</button></div></div>
        <label class="toggle">Autoscaler on<input type="checkbox" id="as-auto" checked></label>
        <div><div class="ctl-head"><label for="as-target">Target CPU</label><output id="as-target-out"></output></div><input type="range" id="as-target" min="30" max="90" step="10" value="60"><div class="hint">Lower = more spare servers, higher = fewer servers but less headroom.</div></div>
        <div><div class="ctl-head"><label for="as-boot">Server boot time</label><output id="as-boot-out"></output></div><input type="range" id="as-boot" min="2" max="30" step="1" value="10"><div class="hint">A VM takes about a minute; a container on a warm node takes seconds.</div></div>
        <div><div class="ctl-head"><label for="as-cool">Scale-in cooldown</label><output id="as-cool-out"></output></div><input type="range" id="as-cool" min="0" max="60" step="5" value="20"><div class="hint">Wait this long after any change before removing servers.</div></div>
      </div>
      <div class="box"><h3>Try this</h3><ul class="tips"><li>With <b>Sudden spike</b>, turn the autoscaler off. A fixed fleet drops most of the spike.</li><li>Turn it back on and set boot time to 30 s, then 2 s. Most of the dropped requests come from the boot delay.</li><li>Set the target to 30% and then 90%. A low target costs more but leaves room for the spike while new servers boot.</li><li>Pick <b>Daily wave</b> and set the cooldown to 0. The fleet keeps going up and down (flapping).</li></ul></div>
    </div>
  </div>`;

Syslab.markup["slo"] = `
  <div class="intro"><h2>Monitoring: SLOs, error budgets and burn-rate alerts</h2><p>The service promises that 99.9% of requests succeed over 30 days. The 0.1% it may fail is the <b>error budget</b>: about 43.2 minutes of total outage a month. Start incidents and see who gets woken up. A simple "errors above 1%" alert pages for blips that do not matter and misses slow leaks that do. Burn-rate alerts page on how fast the budget is being spent.</p></div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="sloCanvas" aria-label="Error rate over the last 12 hours with the alert threshold, the burn rate over 1 and 6 hours, and the remaining monthly error budget as a bar"></canvas>
        <div class="stats"><div class="stat"><b id="slo-left">–</b><span>Error budget left</span></div><div class="stat"><b id="slo-pages">–</b><span>Pages sent</span></div><div class="stat"><b id="slo-noise">–</b><span>Pages for nothing</span></div><div class="stat"><b id="slo-detect">–</b><span>Time to page (last)</span></div></div>
      </div>
      <div class="box"><h3>What just happened</h3><ul class="events" id="slo-events"></ul></div>
    </div>
    <div class="col">
      <div class="box controls">
        <div class="btns"><button class="btn" data-inc="blip">Short blip</button><button class="btn ghost" data-inc="outage">Outage</button><button class="btn ghost" data-inc="leak">Slow leak</button><button class="btn ghost" data-inc="bad">Bad release</button></div>
        <div class="hint">Short blip: 10% errors for 4 min · Outage: 100% errors for 20 min · Slow leak: 0.8% errors for 12 h · Bad release: 4% errors for 3 h</div>
        <div><div class="ctl-head"><span>Alert rule</span></div><div class="seg" id="slo-mode"><button data-v="static" aria-pressed="true">Errors above 1% (5 min)</button><button data-v="burn" aria-pressed="false">Burn rate (SRE workbook)</button></div></div>
        <div class="hint" id="slo-rule"></div>
        <div><div class="ctl-head"><span>Clock speed</span></div><div class="seg" id="slo-speed"><button data-v="5" aria-pressed="true">5 min / s</button><button data-v="20" aria-pressed="false">20 min / s</button></div></div>
        <div class="btns"><button class="btn ghost" id="slo-reset">Start over</button></div>
      </div>
      <div class="box"><h3>Try this</h3><ul class="tips"><li>With <b>Errors above 1%</b>, start a <b>Short blip</b>. Someone gets paged for an error spike that used under 1% of the monthly budget.</li><li>Start a <b>Slow leak</b>. 0.8% errors never crosses 1%, so nobody is paged, yet over 12 hours it eats about 13% of the budget.</li><li>Switch to <b>Burn rate</b> and repeat both. The blip is ignored and the leak pages after a few hours on the 6-hour window.</li><li>Start an <b>Outage</b>. Both rules page within minutes, because the budget is burning hundreds of times too fast.</li></ul></div>
    </div>
  </div>`;

Syslab.markup["iac"] = `
  <div class="intro"><h2>Infrastructure as code: plan, apply and drift</h2><p>Servers, firewalls and databases are described in code (Terraform, Pulumi, CloudFormation) and kept in git. <b>Plan</b> compares the code with what really exists in the cloud and lists the changes. <b>Apply</b> makes them. Change the code, click around in the cloud console like a teammate in a hurry, and read the plan before you apply it.</p></div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="iaCanvas" aria-label="Left: the code. Right: the real cloud resources. Between them, the plan lists each change as create, update, replace or destroy"></canvas>
        <div class="stats"><div class="stat"><b id="ia-plan">–</b><span>Changes in the plan</span></div><div class="stat"><b id="ia-drift">–</b><span>Console changes made</span></div><div class="stat"><b id="ia-dup">–</b><span>Duplicate servers</span></div><div class="stat"><b id="ia-lost">–</b><span>Database rows lost</span></div></div>
      </div>
      <div class="box"><h3>What just happened</h3><ul class="events" id="ia-events"></ul></div>
    </div>
    <div class="col">
      <div class="box controls">
        <div class="btns"><button class="btn" id="ia-apply">Apply the plan</button><button class="btn ghost" id="ia-apply2">Two people apply at once</button><button class="btn ghost" id="ia-reset">Start over</button></div>
        <div class="ctl-head"><span>Edit the code</span></div>
        <div><div class="ctl-head"><label for="ia-n">Web servers</label><output id="ia-n-out"></output></div><input type="range" id="ia-n" min="1" max="6" step="1" value="3"></div>
        <div><div class="ctl-head"><span>Server size</span></div><div class="seg" id="ia-size"><button data-v="small" aria-pressed="true">small</button><button data-v="large" aria-pressed="false">large</button></div></div>
        <div><div class="ctl-head"><span>Database engine</span></div><div class="seg" id="ia-db"><button data-v="pg15" aria-pressed="true">Postgres 15</button><button data-v="pg16" aria-pressed="false">Postgres 16</button></div></div>
        <div class="ctl-head"><span>Click around in the cloud console</span></div>
        <div class="btns"><button class="btn ghost" data-drift="resize">Resize web-1</button><button class="btn ghost" data-drift="port">Open port 22</button><button class="btn ghost" data-drift="delete">Delete a server</button></div>
        <label class="toggle">State lock (only one apply at a time)<input type="checkbox" id="ia-lock" checked></label>
      </div>
      <div class="box"><h3>Try this</h3><ul class="tips"><li>Set web servers to 5 and read the plan: two <b>+ create</b>. Apply it and watch them appear.</li><li>Press <b>Open port 22</b> and <b>Resize web-1</b>. Nobody changed the code, but the plan now wants to undo both. That is drift.</li><li>Switch the database to Postgres 16. The plan says <b>-/+ replace</b>: the old database is destroyed with its data. Real teams plan this as a migration.</li><li>Turn off the state lock, add servers and press <b>Two people apply at once</b>. Both create the missing servers, so you pay for duplicates nobody tracks.</li></ul></div>
    </div>
  </div>`;
