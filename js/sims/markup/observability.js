/* Generated panel markup for the "observability" topics (controls, stats, tips). */
window.Syslab = window.Syslab || {};
Syslab.markup = Syslab.markup || {};
Syslab.markup["mlt"] = `
  <div class="intro"><h2>Metrics, logs and traces: which one finds the problem?</h2><p><b>Metrics</b> are numbers over time (requests per second, error rate, p99 latency). They are cheap and great for alerts, but they only show totals. <b>Logs</b> are a line of text per event: full detail, searchable by customer id, but the bill grows with traffic. <b>Traces</b> follow one request through every service and show where the time went, but usually only a sample is kept. Pick an incident, choose which signals you pay for, and watch the timeline to the cause.</p></div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="mlCanvas" aria-label="A timeline in minutes from the start of the incident: when it was detected and when the cause was found, with each investigation step as a marker. Below, the monthly bill split into metrics, logs and traces"></canvas>
        <div class="stats"><div class="stat"><b id="ml-det">–</b><span>Detected after</span></div><div class="stat"><b id="ml-cause">–</b><span>Cause found after</span></div><div class="stat"><b id="ml-cost">–</b><span>Bill per month</span></div><div class="stat"><b id="ml-logs">–</b><span>Logs share of bill</span></div></div>
      </div>
      <div class="box"><h3>What just happened</h3><ul class="events" id="ml-events"></ul></div>
    </div>
    <div class="col">
      <div class="box controls">
        <div><div class="ctl-head"><span>Incident</span></div><div class="seg" id="ml-inc"><button data-v="slowdb" aria-pressed="true">Slow checkout</button><button data-v="deploy" aria-pressed="false">Bad deploy</button><button data-v="oneuser" aria-pressed="false">One customer</button></div></div>
        <label class="toggle">Metrics (dashboards and alerts)<input type="checkbox" id="ml-m" checked></label>
        <label class="toggle">Logs (every request, searchable)<input type="checkbox" id="ml-l" checked></label>
        <label class="toggle">Traces<input type="checkbox" id="ml-t" checked></label>
        <div><div class="ctl-head"><label for="ml-s">Share of traces kept</label><output id="ml-s-out"></output></div><input type="range" id="ml-s" min="1" max="100" step="1" value="10"></div>
        <div><div class="ctl-head"><label for="ml-rps">Traffic (requests per second)</label><output id="ml-rps-out"></output></div><input type="range" id="ml-rps" min="100" max="20000" step="100" value="2000"></div>
      </div>
      <div class="box"><h3>Try this</h3><ul class="tips"><li>With everything on, the slow checkout is solved in minutes: the trace points at one database span.</li><li>Turn off <b>Traces</b>. Now you hunt through dashboards and logs.</li><li>Pick <b>One customer</b> and keep only metrics. Totals look fine, so nothing alerts.</li><li>Raise traffic to 20,000/s and look at the bill. Logs grow with every request; metrics stay flat.</li></ul></div>
    </div>
  </div>`;

Syslab.markup["trace"] = `
  <div class="intro"><h2>Distributed tracing: where did the 2 seconds go?</h2><p>One checkout request touches six services. Each service records a <b>span</b>: what it did, when it started and how long it took, plus the id of the span that called it. The ids travel in a header (W3C <code>traceparent</code>), so a tracing tool can draw the whole request as a <b>waterfall</b>. The longest chain of spans is the <b>critical path</b>; that is what to fix. If one service forgets to pass the header on, the trace breaks in two and the waterfall lies.</p></div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="trCanvas" aria-label="A trace waterfall: one row per span, bars placed on a time axis in milliseconds, indented under the span that called it. Spans in a broken second trace are drawn apart"></canvas>
        <div class="stats"><div class="stat"><b id="tr-total">–</b><span>Request took</span></div><div class="stat"><b id="tr-crit">–</b><span>Slowest step</span></div><div class="stat"><b id="tr-n">–</b><span>Traces for one request</span></div><div class="stat"><b id="tr-spans">–</b><span>Spans</span></div></div>
      </div>
      <div class="box"><h3>What just happened</h3><ul class="events" id="tr-events"></ul></div>
    </div>
    <div class="col">
      <div class="box controls">
        <div><div class="ctl-head"><span>Make something slow</span></div><div class="seg" id="tr-slow"><button data-v="none" aria-pressed="true">Nothing</button><button data-v="db" aria-pressed="false">Database</button><button data-v="pay" aria-pressed="false">Payments</button></div></div>
        <label class="toggle">Call payments and inventory in parallel<input type="checkbox" id="tr-par"></label>
        <label class="toggle">Retry payments when it is slow<input type="checkbox" id="tr-retry"></label>
        <label class="toggle">Orders forgets to pass the trace header<input type="checkbox" id="tr-broken"></label>
      </div>
      <div class="box"><h3>Try this</h3><ul class="tips"><li>Make <b>Payments</b> slow. The waterfall shows one long bar under orders: that is the critical path.</li><li>Turn on <b>parallel</b> calls. Inventory now overlaps payments and the request gets shorter.</li><li>Turn on <b>retry</b> while payments is slow. The retry doubles the wait instead of helping.</li><li>Turn on <b>forgets the header</b>. The database and payment spans land in a separate trace, so the first trace looks fast and empty.</li></ul></div>
    </div>
  </div>`;

Syslab.markup["samp"] = `
  <div class="intro"><h2>Trace sampling: keep 1% of traces, but the right 1%</h2><p>Storing a trace for every request costs too much, so tracing systems keep a <b>sample</b>. <b>Head sampling</b> decides at the start of the request with a coin flip: simple and cheap, but it throws away 99% of the errors too. <b>Tail sampling</b> waits until the trace is finished, keeps every error and every slow request, and samples the boring rest. The price is a collector that must hold every trace in memory until it can decide.</p></div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="smCanvas" aria-label="A stream of requests as dots: grey normal, amber slow, red errors. Dots that are kept move into the storage box on the right; the rest fade away"></canvas>
        <div class="stats"><div class="stat"><b id="sm-kept">–</b><span>Traces kept per second</span></div><div class="stat"><b id="sm-err">–</b><span>Errors kept</span></div><div class="stat"><b id="sm-bug">–</b><span>Rare bug caught in an hour</span></div><div class="stat"><b id="sm-buf">–</b><span>Collector memory</span></div></div>
      </div>
      <div class="box"><h3>What just happened</h3><ul class="events" id="sm-events"></ul></div>
    </div>
    <div class="col">
      <div class="box controls">
        <div><div class="ctl-head"><span>Decide what to keep</span></div><div class="seg" id="sm-mode"><button data-v="head" aria-pressed="true">At the start (head)</button><button data-v="tail" aria-pressed="false">At the end (tail)</button></div></div>
        <div><div class="ctl-head"><label for="sm-rate">Share of normal traces kept</label><output id="sm-rate-out"></output></div><input type="range" id="sm-rate" min="0.1" max="20" step="0.1" value="1"></div>
        <div><div class="ctl-head"><label for="sm-err-r">Requests that fail</label><output id="sm-err-r-out"></output></div><input type="range" id="sm-err-r" min="0.05" max="5" step="0.05" value="0.2"></div>
        <div><div class="ctl-head"><label for="sm-rps">Traffic (requests per second)</label><output id="sm-rps-out"></output></div><input type="range" id="sm-rps" min="500" max="50000" step="500" value="5000"></div>
        <div><div class="ctl-head"><label for="sm-win">Tail decision window</label><output id="sm-win-out"></output></div><input type="range" id="sm-win" min="5" max="120" step="5" value="30"><div class="hint">How long the collector waits for the last span.</div></div>
      </div>
      <div class="box"><h3>Try this</h3><ul class="tips"><li>With <b>head</b> sampling at 1%, count the red dots that reach storage. Almost none.</li><li>Switch to <b>tail</b>. Every error and slow request is kept, for about the same storage.</li><li>Look at the rare-bug row: one request in two million fails in a strange way. Head sampling at 1% probably never keeps one.</li><li>Raise traffic to 50,000/s with tail sampling. The collector needs gigabytes of memory to wait for the window.</li></ul></div>
    </div>
  </div>`;

Syslab.markup["card"] = `
  <div class="intro"><h2>Metric cardinality: one label that takes down your monitoring</h2><p>A metric like <code>http_requests_total</code> is stored as one <b>time series</b> per combination of label values: method × route × status × region. Five methods, 40 routes, 8 status codes and 4 regions is a few thousand series, which is fine. Add a label with millions of values, such as a <b>user id</b> or the raw URL with ids in it, and the series count explodes: memory runs out, dashboards time out, and the bill grows. That detail belongs in logs and traces.</p></div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="cdCanvas" aria-label="Each chosen label as a box with its number of values, multiplied together. Below, a log-scale bar of active time series from 1 to 100 million with marks for a small server, a big server and a cluster limit"></canvas>
        <div class="stats"><div class="stat"><b id="cd-series">–</b><span>Active time series</span></div><div class="stat"><b id="cd-mem">–</b><span>Memory needed</span></div><div class="stat"><b id="cd-q">–</b><span>Dashboard query</span></div><div class="stat"><b id="cd-max">–</b><span>Possible combinations</span></div></div>
      </div>
      <div class="box"><h3>What just happened</h3><ul class="events" id="cd-events"></ul></div>
    </div>
    <div class="col">
      <div class="box controls">
        <label class="toggle">method (5 values)<input type="checkbox" id="cd-method" checked></label><label class="toggle">route (templated) (40 values)<input type="checkbox" id="cd-route" checked></label><label class="toggle">raw URL path (200k values)<input type="checkbox" id="cd-rawpath"></label><label class="toggle">status code (8 values)<input type="checkbox" id="cd-status" checked></label><label class="toggle">region (4 values)<input type="checkbox" id="cd-region" checked></label><label class="toggle">pod name (120 values)<input type="checkbox" id="cd-pod"></label><label class="toggle">user id (2M values)<input type="checkbox" id="cd-user"></label>
        <div><div class="ctl-head"><label for="cd-rps">Traffic (requests per second)</label><output id="cd-rps-out"></output></div><input type="range" id="cd-rps" min="100" max="20000" step="100" value="3000"><div class="hint">Only combinations that really happen create a series.</div></div>
      </div>
      <div class="box"><h3>Try this</h3><ul class="tips"><li>Start with method, route, status and region: a few thousand series.</li><li>Add <b>user id</b>. Every active user becomes a new series, and memory goes from megabytes to gigabytes.</li><li>Swap <b>route (templated)</b> for <b>raw URL path</b>. <code>/orders/8812</code> and <code>/orders/8813</code> are now different series.</li><li><b>Pod name</b> looks harmless, but every deploy creates new pods and new series.</li></ul></div>
    </div>
  </div>`;
