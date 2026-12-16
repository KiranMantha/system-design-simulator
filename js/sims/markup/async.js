/* Generated panel markup for the "async" topics (controls, stats, tips). */
window.Syslab = window.Syslab || {};
Syslab.markup = Syslab.markup || {};
Syslab.markup["q"] = `
  <div class="intro">
    <h2>A message queue between producers and consumers</h2>
    <p>Producers drop messages into a queue and move on. Consumers pull them off one at a time. Failed messages are retried, and after too many failures they go to a dead-letter queue.</p>
  </div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="qCanvas" aria-label="Live diagram of messages flowing through a queue to consumers"></canvas>
        <div class="stats">
          <div class="stat"><b id="q-backlog">–</b><span>Waiting in queue</span></div>
          <div class="stat"><b id="q-age">–</b><span>Oldest message</span></div>
          <div class="stat"><b id="q-done">–</b><span>Processed / s</span></div>
          <div class="stat"><b id="q-cap">–</b><span>Consumer capacity</span></div>
          <div class="stat"><b id="q-dlq">–</b><span>Dead letters</span></div>
        </div>
      </div>
      <div class="stage">
        <div class="chart-legend"><span><i style="background:var(--wire)"></i>Queue length</span><span><i style="background:var(--bad)"></i>Failed attempts</span></div>
        <canvas class="chart" id="qChart" aria-label="Queue length over the last minute"></canvas>
      </div>
    </div>
    <div class="col">
      <div class="box controls">
        <div>
          <div class="ctl-head"><label for="q-rate">Incoming messages</label><output id="q-rate-out"></output></div>
          <input type="range" id="q-rate" min="0" max="10" step="1" value="4">
        </div>
        <div>
          <div class="ctl-head"><label for="q-cons">Consumers</label><output id="q-cons-out"></output></div>
          <input type="range" id="q-cons" min="1" max="10" step="1" value="3">
        </div>
        <div>
          <div class="ctl-head"><label for="q-job">Time to process one message</label><output id="q-job-out"></output></div>
          <input type="range" id="q-job" min="50" max="2000" step="50" value="100">
        </div>
        <div>
          <div class="ctl-head"><label for="q-fail">Failure chance</label><output id="q-fail-out"></output></div>
          <input type="range" id="q-fail" min="0" max="50" step="1" value="5">
        </div>
        <div>
          <div class="ctl-head"><label for="q-retries">Retries before dead-letter</label><output id="q-retries-out"></output></div>
          <input type="range" id="q-retries" min="0" max="5" step="1" value="3">
        </div>
        <label class="toggle">Pause consumers (simulate a deploy)<input type="checkbox" id="q-pause"></label>
        <div class="btns">
          <button class="btn" id="q-burst">Send 300 at once</button>
          <button class="btn ghost" id="q-reset">Reset</button>
        </div>
      </div>
      <div class="box">
        <h3>Try this</h3>
        <ul class="tips">
          <li>Push incoming above <b>consumer capacity</b>. The backlog grows forever: queues absorb bursts, not sustained overload.</li>
          <li><b>Send 300 at once</b> and watch the queue drain at capacity. Nothing is lost; it just takes longer.</li>
          <li>Pause consumers for 10 s, then resume. This is how deploys stay safe with queues.</li>
          <li>Little’s law: wait time ≈ queue length ÷ throughput. Check it against the stats.</li>
        </ul>
      </div>
    </div>
  </div>`;

Syslab.markup["k"] = `
  <div class="intro">
    <h2>Kafka: a log, not a queue</h2>
    <p>Producers append events to partitioned logs, and consumer groups read them at their own pace. Follow the seven steps, or tap the dots to jump around.</p>
  </div>
  <div class="panel">
    <div class="col">
      <div class="box lesson" id="k-lesson">
  <div class="lesson-top"><span class="lesson-n" id="k-step-n"></span><div class="dots" id="k-dots"></div></div>
  <h3 id="k-step-title"></h3>
  <p id="k-step-body"></p>
  <div class="lesson-do" id="k-step-do"></div>
  <div class="btns"><button class="btn ghost" id="k-prev">Back</button><button class="btn" id="k-next">Next</button></div>
</div>
      <div class="stage">
        <canvas id="kCanvas" aria-label="Kafka topic partitions with producer and consumer group"></canvas>
        <div class="keys" id="k-keys"></div>
        <div class="stats">
          <div class="stat"><b id="k-in">–</b><span>Produced / s</span></div>
          <div class="stat"><b id="k-a">–</b><span>Group A reads / s</span></div>
          <div class="stat"><b id="k-lag">–</b><span>Group A lag</span></div>
          <div class="stat"><b id="k-idle">–</b><span>Idle consumers</span></div>
          <div class="stat"><b id="k-blag">–</b><span>Group B lag</span></div>
        </div>
      </div>
    </div>
    <div class="col">
      <div class="box controls">
        <div>
          <div class="ctl-head"><label for="k-p">Partitions</label><output id="k-p-out"></output></div>
          <input type="range" id="k-p" min="1" max="8" step="1" value="3">
          <div class="hint">Changing this recreates the topic. Real Kafka can add partitions, never remove them.</div>
        </div>
        <div>
          <div class="ctl-head"><label for="k-c">Consumers in group A</label><output id="k-c-out"></output></div>
          <input type="range" id="k-c" min="1" max="8" step="1" value="3">
        </div>
        <div>
          <div class="ctl-head"><label for="k-rate">Producer rate</label><output id="k-rate-out"></output></div>
          <input type="range" id="k-rate" min="0" max="10" step="1" value="4">
        </div>
        <div>
          <div class="ctl-head"><label for="k-speed">Speed of each consumer</label><output id="k-speed-out"></output></div>
          <input type="range" id="k-speed" min="1" max="20" step="1" value="4">
        </div>
        <label class="toggle" id="k-keyed-row">Use message keys (user ID)<input type="checkbox" id="k-keyed" checked></label>
        <label class="toggle" id="k-b-row">Analytics group B<input type="checkbox" id="k-b"></label>
        <div class="btns">
          <button class="btn" id="k-crash">Crash a consumer</button>
          <button class="btn ghost" id="k-replay" disabled>Replay group B from start</button>
          <button class="btn ghost" id="k-reset">Reset</button>
        </div>
      </div>
      <div class="box">
        <h3>What just happened</h3>
        <ul class="events" id="k-events"></ul>
      </div>
    </div>
  </div>`;

Syslab.markup["rt"] = `
  <div class="intro">
    <h2>Real-time updates: polling, long polling, SSE or WebSockets?</h2>
    <p>A chat message, a price tick, a notification: the server has news, and the browser wants it now. Four ways to get it there run side by side on the same events, so you can see the delay each one adds and the requests each one costs.</p>
  </div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="rtCanvas" aria-label="Timelines showing when each strategy delivers server events to the browser"></canvas>
        <div class="keys">
          <span><i style="background:var(--ink)"></i>Server event</span>
          <span><i style="background:var(--muted)"></i>HTTP request</span>
          <span><i style="background:var(--ok)"></i>Delivered to the browser (line = delay)</span>
          <span><i style="background:var(--wire)"></i>Connection held open</span>
          <span><i style="background:var(--bad)"></i>× Empty response (wasted request)</span>
        </div>
      </div>
      <div class="box">
        <h3>Last 60 seconds, side by side</h3>
        <div class="table-wrap"><table class="cmp" id="rt-table"></table></div>
      </div>
    </div>
    <div class="col">
      <div class="box controls">
        <div>
          <div class="ctl-head"><label for="rt-ev">Server events</label><output id="rt-ev-out"></output></div>
          <input type="range" id="rt-ev" min="0" max="5" step="1" value="3">
        </div>
        <div>
          <div class="ctl-head"><label for="rt-poll">Polling interval</label><output id="rt-poll-out"></output></div>
          <input type="range" id="rt-poll" min="1" max="30" step="1" value="5">
        </div>
        <div>
          <div class="ctl-head"><label for="rt-rtt">Network round trip</label><output id="rt-rtt-out"></output></div>
          <input type="range" id="rt-rtt" min="20" max="400" step="10" value="100">
        </div>
        <div>
          <div class="ctl-head"><label for="rt-clients">Connected users</label><output id="rt-clients-out"></output></div>
          <input type="range" id="rt-clients" min="0" max="3" step="1" value="2">
        </div>
        <label class="toggle">Users send messages too (chat)<input type="checkbox" id="rt-up"></label>
        <div class="btns"><button class="btn ghost" id="rt-reset">Restart timelines</button></div>
      </div>
      <div class="box">
        <h3>Try this</h3>
        <ul class="tips">
          <li>Make events rare (<b>2 per minute</b>). Polling sends request after request and most come back empty.</li>
          <li>Drop the polling interval to <b>1 s</b>: delay improves, but count the requests per minute, then multiply by your users.</li>
          <li>Long polling feels instant, but each delivery costs a full new request. With frequent events it starts to look like polling.</li>
          <li>Turn on <b>chat</b>: SSE is one-way, so every message the user sends is a separate HTTP request. A WebSocket carries both directions on one connection.</li>
        </ul>
      </div>
    </div>
  </div>`;

Syslab.markup["stream"] = `
  <div class="intro">
    <h2>Real-time analytics: windows and watermarks</h2>
    <p>Clicks stream in from phones and are counted in 10-second windows by the time they happened. Most arrive within a second, but some are late: a phone in a tunnel, a retry. The watermark says "I think everything up to here has arrived". When it passes the end of a window, the count is published, and anything for that window arriving later is dropped.</p>
  </div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="anCanvas" aria-label="Events falling from the network into 10-second windows, with the watermark line deciding when each window's count is published"></canvas>
        <div class="stats">
          <div class="stat"><b id="an-wait">–</b><span>Result published after window ends</span></div>
          <div class="stat"><b id="an-acc">–</b><span>Events counted</span></div>
          <div class="stat"><b id="an-drop">–</b><span>Late events dropped</span></div>
          <div class="stat"><b id="an-wins">–</b><span>Windows published</span></div>
        </div>
      </div>
    </div>
    <div class="col">
      <div class="box controls">
        <div>
          <div class="ctl-head"><label for="an-late">Allowed lateness</label><output id="an-late-out"></output></div>
          <input type="range" id="an-late" min="0" max="20" step="1" value="2">
          <div class="hint">Watermark = newest event time seen minus this</div>
        </div>
        <div>
          <div class="ctl-head"><label for="an-share">Events that arrive late</label><output id="an-share-out"></output></div>
          <input type="range" id="an-share" min="0" max="30" step="1" value="10">
          <div class="hint">Late events take 2 to 20 seconds to arrive</div>
        </div>
        <div>
          <div class="ctl-head"><label for="an-win">Window size</label><output id="an-win-out"></output></div>
          <input type="range" id="an-win" min="5" max="30" step="5" value="10">
        </div>
      </div>
      <div class="box">
        <h3>Try this</h3>
        <ul class="tips">
          <li>Set <b>Allowed lateness</b> to 0. Results come out at once, but every late event is lost and the counts are too low.</li>
          <li>Raise it to 20. Nearly every event is counted, but each dashboard number now appears 20 seconds after its window ended.</li>
          <li>Set late events to 0%. Now even a small lateness gives exact counts: the trade-off only exists because the network is messy.</li>
        </ul>
      </div>
    </div>
  </div>`;
