/* Generated panel markup for the "dataplat" topics (controls, stats, tips). */
window.Syslab = window.Syslab || {};
Syslab.markup = Syslab.markup || {};
Syslab.markup["bvs"] = `
  <div class="intro"><h2>Batch vs stream processing: how old is the number on the dashboard?</h2><p>Orders arrive all day. A <b>batch</b> job wakes up every hour, reads everything since the last run and updates the totals: cheap and simple, but the dashboard is up to an hour old. A <b>stream</b> processor (Flink, Kafka Streams) updates totals as each event arrives, so the number is seconds old, but a cluster runs all the time. Phones that were offline send events <b>late</b>; a stream job waits only until its <b>watermark</b>, then drops or side-lines what comes later.</p></div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="bsCanvas" aria-label="A line of real orders per minute over two hours and, on top, the value the dashboard shows: a staircase for batch, a close-following line for streaming. Late events appear as hollow dots"></canvas>
        <div class="stats"><div class="stat"><b id="bs-fresh">–</b><span>Dashboard is behind by</span></div><div class="stat"><b id="bs-cost">–</b><span>Compute per month</span></div><div class="stat"><b id="bs-late">–</b><span>Late events lost</span></div><div class="stat"><b id="bs-run">–</b><span>Each batch run takes</span></div></div>
      </div>
      <div class="box"><h3>What just happened</h3><ul class="events" id="bs-events"></ul></div>
    </div>
    <div class="col">
      <div class="box controls">
        <div><div class="ctl-head"><span>How totals are computed</span></div><div class="seg" id="bs-mode"><button data-v="batch" aria-pressed="true">Batch</button><button data-v="micro" aria-pressed="false">Micro-batch</button><button data-v="stream" aria-pressed="false">Stream</button></div></div>
        <div><div class="ctl-head"><label for="bs-every">Batch runs every</label><output id="bs-every-out"></output></div><input type="range" id="bs-every" min="5" max="240" step="5" value="60"><div class="hint">minutes</div></div>
        <div><div class="ctl-head"><label for="bs-wm">Stream watermark (wait for late events)</label><output id="bs-wm-out"></output></div><input type="range" id="bs-wm" min="5" max="900" step="5" value="60"><div class="hint">seconds</div></div>
        <div><div class="ctl-head"><label for="bs-eps">Events per second</label><output id="bs-eps-out"></output></div><input type="range" id="bs-eps" min="100" max="50000" step="100" value="2000"></div>
      </div>
      <div class="box"><h3>Try this</h3><ul class="tips"><li>With <b>Batch</b> every 60 minutes, the dashboard lags the real line by about half an hour on average.</li><li>Switch to <b>Stream</b>. The line follows within seconds, and the monthly bill jumps.</li><li>Set the watermark to 5 seconds. More late phone events miss their window and are lost from the totals.</li><li>Most companies do both: stream for the live number, a nightly batch to fix it up with every late event.</li></ul></div>
    </div>
  </div>`;

Syslab.markup["cdc"] = `
  <div class="intro"><h2>Change data capture: keeping search in sync with the database</h2><p>Products live in Postgres, but search runs on Elasticsearch, so every change must reach the index too. <b>Dual writes</b> (the app writes both) drift apart when the app crashes between the two writes. <b>Polling</b> (<code>WHERE updated_at &gt; last run</code>) is late and never sees deleted rows. <b>Change data capture</b> reads the database's own write-ahead log (Debezium, into Kafka), so every insert, update and delete arrives in order within a second.</p></div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="ccCanvas" aria-label="Two grids of rows side by side: the database and the search index. Rows that differ are outlined amber; rows deleted from the database but still in the index are red ghosts"></canvas>
        <div class="stats"><div class="stat"><b id="cc-lag">–</b><span>Index is behind by</span></div><div class="stat"><b id="cc-diff">–</b><span>Rows out of sync</span></div><div class="stat"><b id="cc-ghost">–</b><span>Deleted but still searchable</span></div><div class="stat"><b id="cc-q">–</b><span>Extra queries on the DB</span></div></div>
      </div>
      <div class="box"><h3>What just happened</h3><ul class="events" id="cc-events"></ul></div>
    </div>
    <div class="col">
      <div class="box controls">
        <div class="btns"><button class="btn ghost" id="cc-reset">Start over</button></div>
        <div><div class="ctl-head"><span>How changes reach the index</span></div><div class="seg" id="cc-mode"><button data-v="dual" aria-pressed="false">App writes both</button><button data-v="poll" aria-pressed="false">Poll for changes</button><button data-v="cdc" aria-pressed="true">Read the DB log (CDC)</button></div></div>
        <div><div class="ctl-head"><label for="cc-poll">Poll every</label><output id="cc-poll-out"></output></div><input type="range" id="cc-poll" min="5" max="120" step="5" value="30"><div class="hint">seconds</div></div>
        <div><div class="ctl-head"><label for="cc-crash">App crashes between the two writes</label><output id="cc-crash-out"></output></div><input type="range" id="cc-crash" min="0" max="2" step="0.1" value="0.4"><div class="hint">% of writes</div></div>
      </div>
      <div class="box"><h3>Try this</h3><ul class="tips"><li>Switch to <b>Poll for changes</b>. Updates show up late, and deleted products stay searchable as red ghosts.</li><li>Try <b>App writes both</b>. Most writes are fine, but each crash leaves one row different for good.</li><li>Back to <b>CDC</b>: everything arrives, deletes included, about a second late and in order.</li><li>Polling also queries the database every few seconds; CDC only reads a log the database writes anyway.</li></ul></div>
    </div>
  </div>`;

Syslab.markup["lake"] = `
  <div class="intro"><h2>Data lake vs warehouse vs lakehouse: where analytics data lives</h2><p>A <b>data lake</b> is cheap object storage (S3) full of raw files: everything is kept, any tool can read it, but queries are slow and nothing stops two jobs writing half a table each. A <b>warehouse</b> (BigQuery, Snowflake, Redshift) loads cleaned data into fast columnar tables with transactions, at a higher price, and the raw detail is usually gone. A <b>lakehouse</b> puts an open table format (Iceberg, Delta) on the lake: transactions and decent speed on cheap storage, with the raw files still there for machine learning.</p></div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="whCanvas" aria-label="Three columns, one per storage choice, each with a monthly cost bar split into storage and compute, a dashboard query time, and checks for raw data kept and safe concurrent writes. The chosen one is highlighted"></canvas>
        <div class="stats"><div class="stat"><b id="wh-cost">–</b><span>Bill per month</span></div><div class="stat"><b id="wh-dash">–</b><span>Dashboard query</span></div><div class="stat"><b id="wh-ml">–</b><span>Raw data for ML</span></div><div class="stat"><b id="wh-acid">–</b><span>Safe concurrent writes</span></div></div>
      </div>
      <div class="box"><h3>What just happened</h3><ul class="events" id="wh-events"></ul></div>
    </div>
    <div class="col">
      <div class="box controls">
        <div><div class="ctl-head"><span>Store analytics data in</span></div><div class="seg" id="wh-store"><button data-v="lake" aria-pressed="true">Data lake</button><button data-v="warehouse" aria-pressed="false">Warehouse</button><button data-v="lakehouse" aria-pressed="false">Lakehouse</button></div></div>
        <div><div class="ctl-head"><label for="wh-tb">Data size</label><output id="wh-tb-out"></output></div><input type="range" id="wh-tb" min="5" max="500" step="5" value="50"><div class="hint">terabytes</div></div>
        <div><div class="ctl-head"><label for="wh-q">Dashboard queries per day</label><output id="wh-q-out"></output></div><input type="range" id="wh-q" min="100" max="50000" step="100" value="2000"></div>
        <label class="toggle">The ML team trains on raw events<input type="checkbox" id="wh-ml" checked></label>
      </div>
      <div class="box"><h3>Try this</h3><ul class="tips"><li>Pick <b>Warehouse</b>: dashboards answer in about 2 seconds, but storage costs several times more and raw events are gone.</li><li>Pick <b>Data lake</b>: cheapest, everything kept, but each dashboard query scans files for tens of seconds.</li><li>Raise dashboard queries to 50,000 a day. Query compute starts to outweigh storage.</li><li>The <b>Lakehouse</b> sits in between: lake prices, transactions, and the raw files are still there.</li></ul></div>
    </div>
  </div>`;

Syslab.markup["eo"] = `
  <div class="intro"><h2>Exactly-once processing: charge each order once, even when workers crash</h2><p>A worker reads "charge order 41" from a queue, charges the card, then tells the queue it is done (commits the offset). If it crashes between the two steps, something has to give. Commit <b>first</b> and a crash loses the message (<b>at most once</b>). Charge first and a crash means the message comes back and the card is charged twice (<b>at least once</b>). <b>Exactly once</b> in practice is at-least-once delivery plus an <b>idempotent</b> step: the payment is stored with the order id, so a repeat is recognised and skipped.</p></div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="eoCanvas" aria-label="A grid of 1,000 orders as small squares: green charged once, red charged twice, grey never charged"></canvas>
        <div class="stats"><div class="stat"><b id="eo-once">–</b><span>Charged exactly once</span></div><div class="stat"><b id="eo-dup">–</b><span>Charged twice</span></div><div class="stat"><b id="eo-lost">–</b><span>Never charged</span></div><div class="stat"><b id="eo-crash">–</b><span>Worker crashes</span></div></div>
      </div>
      <div class="box"><h3>What just happened</h3><ul class="events" id="eo-events"></ul></div>
    </div>
    <div class="col">
      <div class="box controls">
        <div class="btns"><button class="btn" id="eo-run">Process 1,000 orders</button></div>
        <div><div class="ctl-head"><span>Worker order of steps</span></div><div class="seg" id="eo-mode"><button data-v="atmost" aria-pressed="false">Commit, then charge</button><button data-v="atleast" aria-pressed="true">Charge, then commit</button><button data-v="exactly" aria-pressed="false">Charge with order id as key, then commit</button></div></div>
        <div><div class="ctl-head"><label for="eo-crash">Worker crashes per 100 messages</label><output id="eo-crash-out"></output></div><input type="range" id="eo-crash" min="0" max="10" step="0.5" value="2"></div>
      </div>
      <div class="box"><h3>Try this</h3><ul class="tips"><li>Run with <b>Charge, then commit</b>. Nothing is lost, but every crash after a charge bills someone twice.</li><li>Switch to <b>Commit, then charge</b>. No double charges now, but crashed orders are never charged.</li><li>Use the <b>order id as an idempotency key</b>. Repeats are recognised, so every order is charged exactly once.</li><li>Kafka transactions give exactly-once between Kafka topics; once you touch an outside system, idempotency keys do the job.</li></ul></div>
    </div>
  </div>`;

Syslab.markup["bf"] = `
  <div class="intro"><h2>Backfills: recomputing 90 days of history after a bug fix</h2><p>A bug in the revenue job counted refunds twice for three months. The fix is easy; the hard part is the <b>backfill</b>: rerun 90 days of history without hurting production and without making things worse. Run days in <b>parallel</b> to finish sooner, <b>throttle</b> reads so the live database stays healthy, write each day as a partition you can <b>overwrite</b> (not append), and <b>checkpoint</b> finished days so a failure on day 40 does not start everything again.</p></div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="bfCanvas" aria-label="A row of 90 day cells filling as the backfill runs, several at a time; the job fails at day 40 and is rerun. Below, the production database load gauge"></canvas>
        <div class="stats"><div class="stat"><b id="bf-h">–</b><span>Backfill takes</span></div><div class="stat"><b id="bf-load">–</b><span>Production DB load</span></div><div class="stat"><b id="bf-dup">–</b><span>Duplicate rows</span></div><div class="stat"><b id="bf-waste">–</b><span>Hours redone</span></div></div>
      </div>
      <div class="box"><h3>What just happened</h3><ul class="events" id="bf-events"></ul></div>
    </div>
    <div class="col">
      <div class="box controls">
        <div class="btns"><button class="btn" id="bf-run">Run the backfill</button></div>
        <div><div class="ctl-head"><label for="bf-par">Days processed in parallel</label><output id="bf-par-out"></output></div><input type="range" id="bf-par" min="1" max="16" step="1" value="4"></div>
        <label class="toggle">Throttle reads on the production database<input type="checkbox" id="bf-thr" checked></label>
        <div><div class="ctl-head"><span>How each day is written</span></div><div class="seg" id="bf-mode"><button data-v="overwrite" aria-pressed="true">Overwrite the day partition</button><button data-v="append" aria-pressed="false">Append rows</button></div></div>
        <label class="toggle">A worker dies at day 40<input type="checkbox" id="bf-fail" checked></label>
        <label class="toggle">Checkpoint finished days<input type="checkbox" id="bf-ck"></label>
      </div>
      <div class="box"><h3>Try this</h3><ul class="tips"><li>Run it. The job dies at day 40 and the rerun starts from day 1 again.</li><li>Turn on <b>checkpoints</b>: the rerun skips the 40 finished days.</li><li>Switch to <b>Append rows</b> without checkpoints. The rerun writes days 1-40 a second time: 40 million duplicate rows.</li><li>Turn off the throttle and use 16 in parallel. It finishes fast, and the live site slows down.</li></ul></div>
    </div>
  </div>`;
