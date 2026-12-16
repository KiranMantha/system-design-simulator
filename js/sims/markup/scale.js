/* Generated panel markup for the "scale" topics (controls, stats, tips). */
window.Syslab = window.Syslab || {};
Syslab.markup = Syslab.markup || {};
Syslab.markup["sc"] = `
  <div class="intro">
    <h2>Servers behind a load balancer</h2>
    <p>Each server has its own speed, like real machines on shared hardware. Overload one and it starts rejecting requests. Crash one and see how long it takes health checks to notice.</p>
  </div>
  <section id="guidedLoadBalancing" aria-label="Guided experiment"></section>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="scCanvas" aria-label="Live diagram of load balancer distributing requests across servers"></canvas>
        <div class="stats">
          <div class="stat"><b id="s-in">–</b><span>Incoming / s</span></div>
          <div class="stat"><b id="s-ok">–</b><span>Served / s</span></div>
          <div class="stat"><b id="s-err">–</b><span>Failed</span></div>
          <div class="stat"><b id="s-p95">–</b><span>p95 response</span></div>
          <div class="stat"><b id="s-live">–</b><span>Servers in pool</span></div>
        </div>
      </div>
      <div class="stage">
        <div class="chart-legend"><span><i style="background:var(--wire)"></i>Average</span><span><i style="background:var(--signal)"></i>p95</span><span><i style="background:var(--bad)"></i>Failed requests</span></div>
        <canvas class="chart" id="scChart" aria-label="Response time and failures over the last minute"></canvas>
      </div>
      <div class="box">
        <h3>What just happened</h3>
        <ul class="events" id="s-events"></ul>
      </div>
    </div>
    <div class="col">
      <div class="box controls">
        <div>
          <div class="ctl-head"><label for="s-rps">Traffic</label><output id="s-rps-out"></output></div>
          <input type="range" id="s-rps" min="0" max="12" step="1" value="5">
        </div>
        <div>
          <div class="ctl-head"><span>Servers</span></div>
          <div class="stepper">
            <button id="s-minus" aria-label="Remove a server">−</button>
            <output id="s-count">3</output>
            <button id="s-plus" aria-label="Add a server">+</button>
            <span class="hint">New servers take ~4 s to start</span>
          </div>
        </div>
        <div>
          <div class="ctl-head"><label for="s-cap">Capacity per server</label><output id="s-cap-out"></output></div>
          <input type="range" id="s-cap" min="50" max="600" step="10" value="250">
        </div>
        <div>
          <div class="ctl-head"><span>Load-balancing algorithm</span></div>
          <div class="seg" id="s-algo">
            <button data-v="rr" aria-pressed="true">Round robin</button>
            <button data-v="lc" aria-pressed="false">Least connections</button>
            <button data-v="random" aria-pressed="false">Random</button>
          </div>
        </div>
        <label class="toggle">Auto-scaling<input type="checkbox" id="s-auto"></label>
        <div class="btns">
          <button class="btn" id="s-spike">Traffic spike ×3</button>
          <button class="btn ghost" id="s-crash">Crash a server</button>
          <button class="btn ghost" id="s-reset">Reset</button>
        </div>
      </div>
      <div class="box">
        <h3>Try this</h3>
        <ul class="tips">
          <li>At <b>800 req/s</b> with 3 servers, compare round robin with least connections. The slow server (×0.6) is the one that drowns.</li>
          <li><b>Crash a server</b> with least connections on. The dead server looks “free”, so it swallows traffic until health checks pull it out.</li>
          <li>Turn on <b>auto-scaling</b>, then fire a spike. Watch the gap while new servers boot.</li>
        </ul>
      </div>
    </div>
  </div>`;

Syslab.markup["be"] = `
  <div class="intro">
    <h2>A cache in front of a database</h2>
    <p>Cache-aside pattern: the API checks Redis first and only queries the database on a miss, then stores the answer for a while (the TTL).</p>
  </div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="beCanvas" aria-label="Live diagram of requests flowing through API, cache and database"></canvas>
        <div class="stats">
          <div class="stat"><b id="b-hit">–</b><span>Cache hit rate</span></div>
          <div class="stat"><b id="b-avg">–</b><span>Avg response</span></div>
          <div class="stat"><b id="b-p95">–</b><span>p95 response</span></div>
          <div class="stat"><b id="b-db">–</b><span>Database load</span></div>
          <div class="stat"><b id="b-err">–</b><span>Timeouts / s</span></div>
        </div>
      </div>
      <div class="stage">
        <div class="chart-legend"><span><i style="background:var(--wire)"></i>Average</span><span><i style="background:var(--signal)"></i>p95</span><span><i style="background:var(--bad)"></i>Timeouts</span></div>
        <canvas class="chart" id="beChart" aria-label="Response time over the last minute"></canvas>
      </div>
    </div>
    <div class="col">
      <div class="box controls">
        <div>
          <div class="ctl-head"><label for="b-rps">Traffic</label><output id="b-rps-out"></output></div>
          <input type="range" id="b-rps" min="0" max="8" step="1" value="3">
        </div>
        <label class="toggle">Redis cache<input type="checkbox" id="b-cache" checked></label>
        <div>
          <div class="ctl-head"><label for="b-ttl">Cache TTL</label><output id="b-ttl-out"></output></div>
          <input type="range" id="b-ttl" min="1" max="120" step="1" value="10">
        </div>
        <div>
          <div class="ctl-head"><label for="b-keys">Distinct items requested</label><output id="b-keys-out"></output></div>
          <input type="range" id="b-keys" min="0" max="3" step="1" value="1">
        </div>
        <div>
          <div class="ctl-head"><span>Access pattern</span></div>
          <div class="seg" id="b-pattern">
            <button data-v="hot" aria-pressed="true">A few hot items</button>
            <button data-v="even" aria-pressed="false">Evenly spread</button>
          </div>
        </div>
        <div>
          <div class="ctl-head"><label for="b-dbcap">Database capacity</label><output id="b-dbcap-out"></output></div>
          <input type="range" id="b-dbcap" min="50" max="600" step="10" value="200">
        </div>
        <div class="btns">
          <button class="btn" id="b-flush">Flush cache</button>
          <button class="btn ghost" id="b-reset">Reset</button>
        </div>
      </div>
      <div class="box">
        <h3>Try this</h3>
        <ul class="tips">
          <li>Push traffic to <b>300 req/s</b>, then switch the cache off. The database queue explodes.</li>
          <li><b>Flush cache</b> under load: every request misses at once (a cold start, or a cache stampede).</li>
          <li>Spread traffic evenly over <b>100k items</b>. The hit rate collapses even with the cache on.</li>
          <li>A longer TTL raises the hit rate, but users may see older data. That’s the trade-off.</li>
        </ul>
      </div>
    </div>
  </div>`;

Syslab.markup["pool"] = `
  <div class="intro">
    <h2>Connection pooling</h2>
    <p>Opening a database connection is slow (a TCP and TLS handshake plus login) and the database only accepts so many. A pool opens a fixed set of connections once and lends them out. Requests that find every connection busy wait in a queue.</p>
  </div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="plCanvas" aria-label="Live diagram of requests borrowing database connections from a pool"></canvas>
        <div class="stats">
          <div class="stat"><b id="pl-avg">–</b><span>Avg response</span></div>
          <div class="stat"><b id="pl-p95">–</b><span>p95 response</span></div>
          <div class="stat"><b id="pl-q">–</b><span>Waiting in the queue</span></div>
          <div class="stat"><b id="pl-err">–</b><span>Failed / s</span></div>
        </div>
      </div>
    </div>
    <div class="col">
      <div class="box controls">
        <div>
          <div class="ctl-head"><span>Connections</span></div>
          <div class="seg" id="pl-mode">
            <button data-v="pool" aria-pressed="true">Pool</button>
            <button data-v="none" aria-pressed="false">New one per request</button>
          </div>
        </div>
        <div>
          <div class="ctl-head"><label for="pl-size">Pool size</label><output id="pl-size-out"></output></div>
          <input type="range" id="pl-size" min="2" max="40" step="1" value="10">
        </div>
        <div>
          <div class="ctl-head"><label for="pl-rate">Requests per second</label><output id="pl-rate-out"></output></div>
          <input type="range" id="pl-rate" min="10" max="300" step="10" value="80">
        </div>
        <div>
          <div class="ctl-head"><label for="pl-query">Query time</label><output id="pl-query-out"></output></div>
          <input type="range" id="pl-query" min="10" max="300" step="10" value="50">
        </div>
      </div>
      <div class="box">
        <h3>Try this</h3>
        <ul class="tips">
          <li>Pool of 10, 80 requests/s, 50 ms queries: about 4 connections are busy on average, so nobody waits.</li>
          <li>Raise traffic to 300/s. Now 15 connections' worth of work shares 10: the queue grows and requests time out after 1 s.</li>
          <li>Switch to <b>New one per request</b>. Every request pays 80 ms to connect, and past the database limit of 100 connections new ones are refused.</li>
        </ul>
      </div>
    </div>
  </div>`;

Syslab.markup["ev"] = `
  <div class="intro">
    <h2>Cache eviction: which item do you throw out?</h2>
    <p>A cache is small, so when it is full every new item pushes an old one out. Six policies watch the exact same stream of requests side by side. The workload decides the winner; <b>Optimal</b> shows the best any policy could do.</p>
  </div>
  <section id="guidedEviction" aria-label="Guided experiment"></section>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="evCanvas" aria-label="Six caches with different eviction policies receiving the same requests; numbers are item ids"></canvas>
        <p class="hint ev-legend">Number = item. <span class="ev-dot"></span> = one of the 10 most popular items right now. Grey <b>s</b> = one-off scan item. A framed SLRU item is protected (asked for twice or more).</p>
        <div class="stats">
          <div class="stat"><b id="ev-lru">–</b><span>LRU hit rate (10 s)</span></div>
          <div class="stat"><b id="ev-lfu">–</b><span>LFU hit rate (10 s)</span></div>
          <div class="stat"><b id="ev-fifo">–</b><span>FIFO hit rate (10 s)</span></div>
          <div class="stat"><b id="ev-random">–</b><span>Random hit rate (10 s)</span></div>
          <div class="stat"><b id="ev-slru">–</b><span>SLRU hit rate (10 s)</span></div>
          <div class="stat"><b id="ev-opt">–</b><span>Optimal (ceiling)</span></div>
        </div>
      </div>
      <div class="box">
        <h3>Step by step</h3>
        <p class="hint">Stop the stream and send one request at a time to see exactly what each policy throws out, and why.</p>
        <div class="btns"><button class="btn" id="ev-stepmode" aria-pressed="false">Go step by step</button><button class="btn" id="ev-step" disabled>Next request</button></div>
        <div id="ev-steprep" aria-live="polite"></div>
      </div>
      <div class="box">
        <h3>What the hit rate costs</h3>
        <p class="hint">A cache hit takes about 1 ms; a miss also reads the database, about 40 ms more. Last 10 s at <span id="ev-cost-rate">25</span> requests a second:</p>
        <table class="ev-cost"><thead><tr><th scope="col">Policy</th><th scope="col">Hit rate</th><th scope="col">Database reads / s</th><th scope="col">Average response</th></tr></thead><tbody id="ev-cost"></tbody></table>
      </div>
      <div class="stage">
        <div class="chart-legend"><span><i style="background:var(--wire)"></i>LRU</span><span><i style="background:var(--ok)"></i>LFU</span><span><i style="background:var(--signal)"></i>FIFO</span><span><i style="background:var(--c-tls)"></i>Random</span><span><i style="background:var(--c-job)"></i>SLRU</span><span><i style="background:var(--muted)"></i>Optimal</span></div>
        <canvas class="chart" id="evChart" aria-label="Hit rate of each policy over the last minute, averaged over 5 seconds"></canvas>
      </div>
      <div class="box">
        <h3>What just happened</h3>
        <ul class="events" id="ev-events"></ul>
      </div>
    </div>
    <div class="col">
      <div class="box controls">
        <div>
          <div class="ctl-head"><span>Workload</span></div>
          <div class="seg" id="ev-work">
            <button data-v="zipf" aria-pressed="true">Popular items</button>
            <button data-v="scan" aria-pressed="false">With scans</button>
            <button data-v="shift" aria-pressed="false">Trends shift</button>
          </div>
          <div class="hint" id="ev-work-hint"></div>
        </div>
        <div>
          <div class="ctl-head"><label for="ev-size">Cache size</label><output id="ev-size-out"></output></div>
          <input type="range" id="ev-size" min="4" max="40" step="2" value="16">
        </div>
        <div>
          <div class="ctl-head"><label for="ev-rate">Requests</label><output id="ev-rate-out"></output></div>
          <input type="range" id="ev-rate" min="5" max="80" step="5" value="25">
        </div>
        <div class="btns"><button class="btn ghost" id="ev-reset">Reset counters</button></div>
      </div>
      <div class="box">
        <h3>The six policies</h3>
        <ul class="tips">
          <li><b>LRU</b> (least recently used): evict whatever hasn’t been touched for longest. The default in Redis and most CDNs.</li>
          <li><b>LFU</b> (least frequently used): evict the item with the fewest hits. Great for stable favourites, slow to forget old ones.</li>
          <li><b>FIFO</b>: evict the oldest arrival, however popular it is.</li>
          <li><b>Random</b>: surprisingly decent, and needs no bookkeeping at all.</li>
          <li><b>SLRU</b> (segmented LRU): new items wait on probation; a second hit moves them to a protected area. One-off items never get in, so a scan cannot flush the hot set. Caffeine’s W-TinyLFU builds on this idea.</li>
          <li><b>Optimal</b> (Belady): evict the item needed furthest in the future. Impossible in real life, because it needs the future; it shows how much better any policy could be.</li>
        </ul>
      </div>
      <div class="box">
        <h3>Try this</h3>
        <ul class="tips">
          <li>On <b>With scans</b>, a batch job reads hundreds of one-off items. LRU lets them flush out the hot set; LFU and SLRU keep it.</li>
          <li>On <b>Trends shift</b>, the popular items change every 10 s. LFU clings to yesterday’s favourites; LRU and SLRU adapt.</li>
          <li>Shrink the cache to 4. Policy matters most when memory is tight, and the gap to Optimal grows.</li>
          <li>Go step by step on <b>With scans</b> and watch LRU throw out a popular item for a grey one-off.</li>
        </ul>
      </div>
    </div>
  </div>`;

Syslab.markup["sh"] = `
  <div class="intro">
    <h2>Sharding: splitting data across servers</h2>
    <p>Eleven short steps, each one changing the picture so you can see the idea instead of just reading it. Use Next to move on, or tap the dots to jump.</p>
  </div>
  <div class="panel">
    <div class="col">
      <div class="box lesson" id="sh-lesson">
  <div class="lesson-top"><span class="lesson-n" id="sh-step-n"></span><div class="dots" id="sh-dots"></div></div>
  <h3 id="sh-step-title"></h3>
  <p id="sh-step-body"></p>
  <div class="lesson-do" id="sh-step-do"></div>
  <div class="btns"><button class="btn ghost" id="sh-prev">Back</button><button class="btn" id="sh-next">Next</button></div>
</div>
      <div class="stage">
        <canvas id="shCanvas" aria-label="Diagram showing which database server owns each key"></canvas>
        <div class="lookup">
          <label for="sh-key">Where does this key live?</label>
          <div class="lookup-row"><input id="sh-key" value="user:roshan" autocomplete="off" autocapitalize="off" spellcheck="false"><button class="btn" id="sh-find">Find</button></div>
          <div class="lookup-row"><button class="btn ghost" id="sh-scatter">Search by name: find users called “Asha”</button></div>
          <div class="calc" id="sh-calc">Type any key and tap Find to see the calculation.</div>
        </div>
        <div class="stats">
          <div class="stat"><b id="sh-n">–</b><span>Servers</span></div>
          <div class="stat"><b id="sh-moved">–</b><span>Keys moved last change</span></div>
          <div class="stat"><b id="sh-busy">–</b><span>Busiest server: keys</span></div>
          <div class="stat"><b id="sh-load">–</b><span>Busiest server: traffic</span></div>
          <div class="stat"><b id="sh-ideal">–</b><span>Fair share</span></div>
        </div>
      </div>
    </div>
    <div class="col">
      <div class="box controls">
        <div>
          <div class="ctl-head"><span>Placement strategy</span></div>
          <div class="seg" id="sh-mode">
            <button data-v="range" aria-pressed="false">Ranges of id</button>
            <button data-v="mod" aria-pressed="true">hash(key) mod N</button>
            <button data-v="ch" aria-pressed="false">Consistent hashing</button>
          </div>
        </div>
        <div>
          <div class="ctl-head"><label for="sh-vn">Virtual nodes per server</label><output id="sh-vn-out"></output></div>
          <input type="range" id="sh-vn" min="0" max="5" step="1" value="0">
          <div class="hint">Only used by consistent hashing</div>
        </div>
        <div>
          <div class="ctl-head"><span>Traffic</span></div>
          <div class="seg" id="sh-traffic">
            <button data-v="even" aria-pressed="true">Even</button>
            <button data-v="new" aria-pressed="false">New users busy</button>
            <button data-v="celeb" aria-pressed="false">Celebrity</button>
          </div>
          <label class="toggle">Cache the hot key<input type="checkbox" id="sh-cache"></label>
        </div>
        <div class="btns">
          <button class="btn" id="sh-add">Add a server</button>
          <button class="btn ghost" id="sh-remove">Remove a server</button>
        </div>
      </div>
      <div class="box">
        <h3>How many keys had to move?</h3>
        <div id="sh-compare"></div>
      </div>
      <div class="box">
        <h3>Keys per server</h3>
        <div class="bars" id="sh-bars"></div>
      </div>
      <div class="box">
        <h3>Traffic per server</h3>
        <div class="bars" id="sh-tbars"></div>
      </div>
    </div>
  </div>`;

Syslab.markup["rep"] = `
  <div class="intro">
    <h2>Replication and quorums: when can a read be stale?</h2>
    <p>Each key is copied to N replicas. A write succeeds once W replicas have it; a read asks R replicas and keeps the newest answer. Pick N, W and R and watch the consistency, latency and availability trade-off happen live.</p>
  </div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="repCanvas" aria-label="Writes and reads travelling from a coordinator to replicas with version numbers"></canvas>
        <div class="keys">
          <span><i style="background:var(--wire)"></i>Write</span>
          <span><i style="background:var(--ok)"></i>Read, fresh</span>
          <span><i style="background:var(--signal)"></i>Read, stale</span>
          <span><i style="background:var(--bad)"></i>Rejected: not enough replicas</span>
        </div>
        <div class="stats">
          <div class="stat"><b id="rep-wok">–</b><span>Writes succeeded</span></div>
          <div class="stat"><b id="rep-wl">–</b><span>Write p95</span></div>
          <div class="stat"><b id="rep-rl">–</b><span>Read p95</span></div>
          <div class="stat"><b id="rep-stale">–</b><span>Stale reads</span></div>
          <div class="stat"><b id="rep-rok">–</b><span>Reads succeeded</span></div>
        </div>
      </div>
      <div class="stage">
        <div class="chart-legend"><span><i style="background:var(--signal)"></i>Stale reads %</span><span><i style="background:var(--bad)"></i>Rejected operations</span></div>
        <canvas class="chart" id="repChart" aria-label="Stale reads over the last minute"></canvas>
      </div>
      <div class="box">
        <h3>What just happened</h3>
        <ul class="events" id="rep-events"></ul>
      </div>
    </div>
    <div class="col">
      <div class="box quorum-math" id="rep-math"></div>
      <div class="box controls">
        <div>
          <div class="ctl-head"><span>Replicas (N)</span></div>
          <div class="seg" id="rep-n">
            <button data-v="3" aria-pressed="true">N = 3</button>
            <button data-v="5" aria-pressed="false">N = 5</button>
            <button data-v="7" aria-pressed="false">N = 7</button>
          </div>
        </div>
        <div>
          <div class="ctl-head"><label for="rep-w">Write quorum (W)</label><output id="rep-w-out"></output></div>
          <input type="range" id="rep-w" min="1" max="3" step="1" value="2">
        </div>
        <div>
          <div class="ctl-head"><label for="rep-r">Read quorum (R)</label><output id="rep-r-out"></output></div>
          <input type="range" id="rep-r" min="1" max="3" step="1" value="2">
        </div>
        <div>
          <div class="ctl-head"><label for="rep-delay">Replication delay</label><output id="rep-delay-out"></output></div>
          <input type="range" id="rep-delay" min="20" max="1500" step="20" value="300">
          <div class="hint">Typical time for a write to reach one replica. Some replicas are slower than others.</div>
        </div>
        <label class="toggle">Read repair<input type="checkbox" id="rep-repair"></label>
        <div class="btns">
          <button class="btn" id="rep-fail">Fail a replica</button>
          <button class="btn ghost" id="rep-heal">Restore replicas</button>
          <button class="btn ghost" id="rep-reset">Reset</button>
        </div>
      </div>
      <div class="box">
        <h3>Try this</h3>
        <ul class="tips">
          <li>Set <b>W = 1, R = 1</b> and raise the delay. Fast, but amber stale reads appear: the read hit a replica the write hadn’t reached yet.</li>
          <li>Now make <b>R + W &gt; N</b>. Stale reads drop to zero, because every read set overlaps every write set in at least one replica.</li>
          <li>With N = 3, W = 3: <b>Fail a replica</b>. Every write is rejected. Strong consistency costs availability (the CAP trade-off).</li>
          <li><b>W = 2, R = 2</b> survives one failure on N = 3 and stays consistent. That is why it is the classic default.</li>
        </ul>
      </div>
    </div>
  </div>`;

Syslab.markup["raft"] = `
  <div class="intro">
    <h2>Leader election and Raft consensus</h2>
    <p>A few servers must agree on one ordered log, even when some crash. Raft picks one leader by majority vote. The leader copies every write to the others, and a write is committed once a majority has it. Crash the leader and watch a new one take over.</p>
  </div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="rfCanvas" aria-label="Live diagram of Raft servers electing a leader and replicating a log"></canvas>
        <div class="stats">
          <div class="stat"><b id="rf-leader">–</b><span>Leader</span></div>
          <div class="stat"><b id="rf-term">–</b><span>Term</span></div>
          <div class="stat"><b id="rf-commit">–</b><span>Committed entries</span></div>
          <div class="stat"><b id="rf-up">–</b><span>Servers up</span></div>
        </div>
      </div>
    </div>
    <div class="col">
      <div class="box controls">
        <div>
          <div class="ctl-head"><span>Servers</span></div>
          <div class="seg" id="rf-n">
            <button data-v="3" aria-pressed="false">3</button>
            <button data-v="5" aria-pressed="true">5</button>
            <button data-v="7" aria-pressed="false">7</button>
          </div>
        </div>
        <div>
          <div class="ctl-head"><span>Break things</span></div>
          <div class="btns">
            <button class="btn small" type="button" id="rf-kill">Crash the leader</button>
            <button class="btn small" type="button" id="rf-killf">Crash a follower</button>
            <button class="btn small ghost" type="button" id="rf-heal">Restart all</button>
          </div>
        </div>
        <div>
          <div class="ctl-head"><label for="rf-rate">Client writes per second</label><output id="rf-rate-out"></output></div>
          <input type="range" id="rf-rate" min="0" max="3" step="0.5" value="1">
        </div>
      </div>
      <div class="box">
        <h3>Try this</h3>
        <ul class="tips">
          <li><b>Crash the leader</b>. Followers stop hearing heartbeats; the first whose timer runs out stands for a new term and wins with a majority of votes.</li>
          <li>With 5 servers, crash followers until only 2 are up. Writes still reach the leader's log but never commit: 2 is not a majority of 5.</li>
          <li><b>Restart all</b>. The servers that were down catch up from the leader's heartbeats.</li>
        </ul>
      </div>
    </div>
  </div>`;

Syslab.markup["capt"] = `
  <div class="intro">
    <h2>CAP theorem: a partition forces a choice</h2>
    <p>Three copies of a shopping-cart total: two in Mumbai, one in Singapore. While the link between them works, every copy agrees. Cut the link and each region can still talk to its own users, so the system must choose: refuse requests to stay consistent (CP), or keep answering and let the copies drift apart (AP).</p>
  </div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="cpCanvas" aria-label="Live diagram of two regions during a network partition, answering or refusing requests"></canvas>
        <div class="stats">
          <div class="stat"><b id="cp-avail">–</b><span>Requests answered</span></div>
          <div class="stat"><b id="cp-err">–</b><span>Errors</span></div>
          <div class="stat"><b id="cp-stale">–</b><span>Stale reads</span></div>
          <div class="stat"><b id="cp-lost">–</b><span>Writes lost at heal</span></div>
        </div>
      </div>
    </div>
    <div class="col">
      <div class="box controls">
        <div>
          <div class="ctl-head"><span>During a partition, choose</span></div>
          <div class="seg" id="cp-mode">
            <button data-v="CP" aria-pressed="true">Consistency (CP)</button>
            <button data-v="AP" aria-pressed="false">Availability (AP)</button>
          </div>
        </div>
        <div>
          <div class="ctl-head"><span>Network</span></div>
          <div class="btns">
            <button class="btn small" type="button" id="cp-cut">Cut the link</button>
            <button class="btn small ghost" type="button" id="cp-heal">Heal it</button>
          </div>
        </div>
        <div>
          <div class="ctl-head"><label for="cp-wr">Share of requests that are writes</label><output id="cp-wr-out"></output></div>
          <input type="range" id="cp-wr" min="10" max="70" step="10" value="30">
        </div>
      </div>
      <div class="box">
        <h3>Try this</h3>
        <ul class="tips">
          <li>In <b>CP</b>, cut the link. Mumbai has 2 of 3 copies, a majority, so it carries on. Singapore cannot know if it is up to date, so it returns errors.</li>
          <li>Switch to <b>AP</b> and cut again. Both regions keep working, but Singapore reads old totals and the two values drift apart.</li>
          <li><b>Heal</b> the link in AP. Last write wins, so the other region's writes from the split are thrown away. That is the price of staying available.</li>
        </ul>
      </div>
    </div>
  </div>`;

Syslab.markup["sqln"] = `
  <div class="intro">
    <h2>SQL vs NoSQL: same workload, two databases</h2>
    <p>A relational database gives you joins and transactions on one primary, with replicas for reads, but writes stop at what that primary can take. A key-value or document store spreads data over many nodes and scales out, but joins become several round trips from your code and a multi-document update can half-succeed. Change the workload and see which one fits.</p>
  </div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="sqCanvas" aria-label="SQL primary and replicas next to NoSQL shards, with their load and the latency of lookups, joins and transactions"></canvas>
        <div class="stats">
          <div class="stat"><b id="sq-sql">–</b><span>SQL average latency</span></div>
          <div class="stat"><b id="sq-nosql">–</b><span>NoSQL average latency</span></div>
          <div class="stat"><b id="sq-max">–</b><span>Max load: SQL / NoSQL</span></div>
          <div class="stat"><b id="sq-anom">–</b><span>NoSQL half-done updates per second</span></div>
        </div>
      </div>
    </div>
    <div class="col">
      <div class="box controls">
        <div>
          <div class="ctl-head"><label for="sq-load">Requests per second</label><output id="sq-load-out"></output></div>
          <input type="range" id="sq-load" min="1000" max="60000" step="1000" value="8000">
        </div>
        <div>
          <div class="ctl-head"><label for="sq-rel">Joins and multi-row transactions</label><output id="sq-rel-out"></output></div>
          <input type="range" id="sq-rel" min="0" max="80" step="5" value="30">
          <div class="hint">The rest are simple lookups by key</div>
        </div>
        <div>
          <div class="ctl-head"><label for="sq-nodes">NoSQL nodes</label><output id="sq-nodes-out"></output></div>
          <input type="range" id="sq-nodes" min="1" max="16" step="1" value="4">
        </div>
      </div>
      <div class="box">
        <h3>Try this</h3>
        <ul class="tips">
          <li>Set joins to 5% and push requests to 40,000. SQL's single primary saturates; add NoSQL nodes and it keeps going.</li>
          <li>Set joins to 70% at 5,000 requests. SQL is faster and every order is consistent; NoSQL pays round trips and leaves some updates half-done.</li>
          <li>Find the crossover: most real systems use SQL for orders and money, and a NoSQL store for high-volume lookups like sessions, carts and feeds.</li>
        </ul>
      </div>
    </div>
  </div>`;

Syslab.markup["qplan"] = `
  <div class="intro">
    <h2>Query optimization: reading an execution plan</h2>
    <p>One query, the kind every app runs: a customer's 20 latest paid orders. The database turns it into a plan of steps, read bottom-up, and each step passes rows to the next. Without an index it reads the whole table. A good index lets it read only what it needs, already in the right order, and stop after 20 rows.</p>
    <pre style="margin:10px 0 0;white-space:pre-wrap;background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:10px 12px;font:13px/1.5 ui-monospace,Consolas,monospace">SELECT * FROM orders
WHERE customer_id = ? AND status = 'paid'
ORDER BY created_at DESC LIMIT 20;</pre>
  </div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="qpCanvas" aria-label="Execution plan as a stack of steps from scan to limit, with the number of rows flowing between them"></canvas>
        <div class="stats">
          <div class="stat"><b id="qp-read">–</b><span>Rows read</span></div>
          <div class="stat"><b id="qp-ms">–</b><span>Query time (rough)</span></div>
          <div class="stat"><b id="qp-sort">–</b><span>Sort step</span></div>
          <div class="stat"><b id="qp-out">–</b><span>Rows returned</span></div>
        </div>
      </div>
    </div>
    <div class="col">
      <div class="box controls">
        <div>
          <div class="ctl-head"><span>Index on orders</span></div>
          <div class="seg" id="qp-idx">
            <button data-v="none" aria-pressed="true">None</button>
            <button data-v="customer" aria-pressed="false">(customer_id)</button>
            <button data-v="composite" aria-pressed="false">(customer_id, status, created_at)</button>
          </div>
        </div>
        <div>
          <div class="ctl-head"><label for="qp-rows">Rows in orders</label><output id="qp-rows-out"></output></div>
          <input type="range" id="qp-rows" min="4" max="8" step="0.5" value="6">
        </div>
        <div>
          <div class="ctl-head"><label for="qp-mine">Orders of this customer</label><output id="qp-mine-out"></output></div>
          <input type="range" id="qp-mine" min="1" max="5" step="0.5" value="2.5">
          <div class="hint">A big business customer can have tens of thousands</div>
        </div>
      </div>
      <div class="box">
        <h3>Try this</h3>
        <ul class="tips">
          <li>With <b>None</b>, grow the table to 100 million rows. The plan is a sequential scan of everything, for 20 rows of answer.</li>
          <li>Pick <b>(customer_id)</b>. Only this customer's rows are read, but they still need filtering and sorting. Give the customer 100,000 orders and it slows down again.</li>
          <li>Pick the <b>composite</b> index. The sort step disappears and the scan stops after 20 rows, whatever the sizes.</li>
        </ul>
      </div>
    </div>
  </div>`;

Syslab.markup["es"] = `
  <div class="intro">
    <h2>Elasticsearch: how an inverted index finds things</h2>
    <p>Type a search into a shop's catalogue. A SQL <code>LIKE '%running shoes%'</code> reads every product and only finds that exact phrase. A search engine first breaks every title into terms (lower case, no "for" or "with", "running" becomes "run"), keeps a list of which products contain each term, and reads only those lists. Then it ranks the matches.</p>
  </div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="esCanvas" aria-label="Query terms with their posting lists from the inverted index, ranked results, and a comparison with a SQL LIKE scan"></canvas>
        <div class="stats">
          <div class="stat"><b id="es-hits">–</b><span>Search engine results</span></div>
          <div class="stat"><b id="es-like">–</b><span>SQL LIKE results</span></div>
          <div class="stat"><b id="es-scan">–</b><span>Products read by LIKE</span></div>
          <div class="stat"><b id="es-post">–</b><span>Index lists read (one per term)</span></div>
        </div>
      </div>
    </div>
    <div class="col">
      <div class="box controls">
        <div>
          <div class="ctl-head"><label for="es-q">Search</label></div>
          <input type="search" id="es-q" value="running shoes" autocomplete="off" style="width:100%;min-height:40px;padding:8px 10px;border:1px solid var(--line);border-radius:8px;background:var(--surface);color:var(--ink)">
          <div class="seg" id="es-pre" style="margin-top:8px">
            <button data-v="running shoes" aria-pressed="true">running shoes</button>
            <button data-v="run shoe" aria-pressed="false">run shoe</button>
            <button data-v="shoes women" aria-pressed="false">shoes women</button>
          </div>
        </div>
        <div>
          <div class="ctl-head"><span>Analyzer</span></div>
          <div class="seg" id="es-stem">
            <button data-v="on" aria-pressed="true">Stem words</button>
            <button data-v="off" aria-pressed="false">Exact words</button>
          </div>
        </div>
        <div>
          <div class="ctl-head"><label for="es-size">Products in the catalogue</label><output id="es-size-out"></output></div>
          <input type="range" id="es-size" min="1" max="7" step="1" value="5">
          <div class="hint">The 10 titles shown stand for a catalogue this big</div>
        </div>
      </div>
      <div class="box">
        <h3>Try this</h3>
        <ul class="tips">
          <li>Search <b>run shoe</b>. LIKE finds nothing; the index finds both running shoes, because both sides were stemmed to "run" and "shoe".</li>
          <li>Switch to <b>Exact words</b>. Now "run" no longer matches "running": the analyzer decides what can be found.</li>
          <li>Grow the catalogue to 10 million. LIKE reads every product for each search; the index still reads only the few lists for your words.</li>
        </ul>
      </div>
    </div>
  </div>`;

Syslab.markup["dlock"] = `
  <div class="intro">
    <h2>Database deadlocks: two transfers, two rows, stuck</h2>
    <p>A transfer from A to B locks row A, then row B. At the same moment a transfer from B to A locks B, then asks for A. Each holds what the other needs, and neither can finish. The database's deadlock detector finds the cycle, kills one transaction and the app retries it. Always locking rows in the same order makes the cycle impossible.</p>
  </div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="dlCanvas" aria-label="Account rows with transactions holding and waiting for their locks; a deadlock cycle is highlighted in red"></canvas>
        <div class="stats">
          <div class="stat"><b id="dl-done">–</b><span>Transfers committed</span></div>
          <div class="stat"><b id="dl-dead">–</b><span>Deadlocks (one transfer killed each)</span></div>
          <div class="stat"><b id="dl-wait">–</b><span>Average wait for locks</span></div>
          <div class="stat"><b id="dl-q">–</b><span>Transfers waiting now</span></div>
        </div>
      </div>
    </div>
    <div class="col">
      <div class="box controls">
        <div>
          <div class="ctl-head"><span>Lock order</span></div>
          <div class="seg" id="dl-order">
            <button data-v="written" aria-pressed="true">From, then to</button>
            <button data-v="sorted" aria-pressed="false">Lowest id first</button>
          </div>
        </div>
        <div>
          <div class="ctl-head"><label for="dl-det">Deadlock detector runs every</label><output id="dl-det-out"></output></div>
          <input type="range" id="dl-det" min="0.2" max="5" step="0.2" value="1">
        </div>
        <div>
          <div class="ctl-head"><label for="dl-rate">Transfers per second</label><output id="dl-rate-out"></output></div>
          <input type="range" id="dl-rate" min="0.4" max="2.4" step="0.2" value="1.8">
          <div class="hint">Between 4 busy accounts</div>
        </div>
      </div>
      <div class="box">
        <h3>Try this</h3>
        <ul class="tips">
          <li>Watch for a red loop: two transfers each holding one row and waiting for the other's. The detector kills the younger one.</li>
          <li>Slow the detector to 5 s. Every deadlock now freezes those rows for seconds, and the queue behind them explodes.</li>
          <li>Choose <b>Lowest id first</b>. Same transfers, same load, and not a single deadlock.</li>
        </ul>
      </div>
    </div>
  </div>`;

Syslab.markup["txn"] = `
  <div class="intro">
    <h2>Database transactions: commit, rollback, and pulling the plug</h2>
    <p>A transfer is two updates: take money from one account, add it to another. If the server dies between them, what happens? Without a transaction the first update is already saved and the money simply vanishes. Inside a transaction both updates commit together or not at all. And "committed" only means safe if the log reached the disk before the database said OK.</p>
  </div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="txCanvas" aria-label="Four account balances, the total that should always stay the same, transfers in flight, and what a crash does to them"></canvas>
        <div class="stats">
          <div class="stat"><b id="tx-miss">–</b><span>Money missing after crashes</span></div>
          <div class="stat"><b id="tx-rb">–</b><span>Unfinished transfers rolled back</span></div>
          <div class="stat"><b id="tx-lost">–</b><span>"Successful" transfers lost</span></div>
          <div class="stat"><b id="tx-ms">–</b><span>Time per commit</span></div>
        </div>
      </div>
    </div>
    <div class="col">
      <div class="box controls">
        <div class="btns"><button class="btn" id="tx-crash">Pull the plug (crash)</button></div>
        <div>
          <div class="ctl-head"><span>Each transfer runs</span></div>
          <div class="seg" id="tx-mode">
            <button data-v="txn" aria-pressed="true">In a transaction</button>
            <button data-v="auto" aria-pressed="false">As two separate updates</button>
          </div>
        </div>
        <div>
          <div class="ctl-head"><span>On commit</span></div>
          <div class="seg" id="tx-sync">
            <button data-v="fsync" aria-pressed="true">Write log to disk, then OK</button>
            <button data-v="async" aria-pressed="false">OK now, flush every second</button>
          </div>
        </div>
      </div>
      <div class="box">
        <h3>Try this</h3>
        <ul class="tips">
          <li>Choose <b>two separate updates</b> and crash a few times. The total drops: money left one account and never arrived.</li>
          <li>Go back to <b>in a transaction</b> and crash. Unfinished transfers roll back and the total never changes. That is atomicity.</li>
          <li>Pick <b>OK now, flush every second</b> and crash. Commits are faster, but transfers the user saw as "successful" are gone. That is durability.</li>
        </ul>
      </div>
    </div>
  </div>`;
