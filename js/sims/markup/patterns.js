/* Generated panel markup for the "patterns" topics (controls, stats, tips). */
window.Syslab = window.Syslab || {};
Syslab.markup = Syslab.markup || {};
Syslab.markup["cdn"] = `
  <div class="intro"><h2>CDN edge caching: TTL, cache keys and purges</h2><p>A <b>CDN</b> keeps copies of your pages and images in edge servers close to users, so most requests never reach your <b>origin</b>. Each copy lives for its <b>TTL</b>; when it expires, the next user waits while the edge fetches a fresh one. A long TTL means fewer trips to the origin but stale content after a change, unless you <b>purge</b>. A sloppy <b>cache key</b> (one copy per cookie or query string) quietly turns every request into a miss.</p></div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="ceCanvas" aria-label="Users on the left send requests to an edge server. Hits return from the edge in green; misses travel on to the origin server on the right in amber. A bar shows origin load"></canvas>
        <div class="stats"><div class="stat"><b id="ce-hit">–</b><span>Cache hit ratio</span></div><div class="stat"><b id="ce-org">–</b><span>Requests reaching origin</span></div><div class="stat"><b id="ce-ms">–</b><span>Average load time</span></div><div class="stat"><b id="ce-stale">–</b><span>Stale after a change</span></div></div>
      </div>
      <div class="box"><h3>What just happened</h3><ul class="events" id="ce-events"></ul></div>
    </div>
    <div class="col">
      <div class="box controls">
        <div><div class="ctl-head"><label for="ce-ttl">TTL (how long the edge keeps a copy)</label><output id="ce-ttl-out"></output></div><input type="range" id="ce-ttl" min="0" max="3600" step="5" value="60"><div class="hint">seconds</div></div>
        <div><div class="ctl-head"><label for="ce-key">Copies per URL in the cache key</label><output id="ce-key-out"></output></div><input type="range" id="ce-key" min="1" max="100" step="1" value="1"><div class="hint">1 = clean key. Cookies or tracking query strings in the key multiply copies.</div></div>
        <div><div class="ctl-head"><label for="ce-rps">Requests per second</label><output id="ce-rps-out"></output></div><input type="range" id="ce-rps" min="500" max="50000" step="500" value="5000"></div>
        <label class="toggle">stale-while-revalidate<input type="checkbox" id="ce-swr"></label>
        <label class="toggle">Purge the CDN on every deploy<input type="checkbox" id="ce-purge"></label>
      </div>
      <div class="box"><h3>Try this</h3><ul class="tips"><li>Set TTL to 0. Every request goes to the origin and pages take 200 ms.</li><li>Raise TTL to an hour: hits near 100%, but a price change stays stale for half an hour on average. Turn on purge.</li><li>Put 50 copies per URL in the key (a session cookie). The hit ratio collapses with the same traffic.</li><li>Turn on stale-while-revalidate. Users get the old copy instantly while the edge refreshes it in the background.</li></ul></div>
    </div>
  </div>`;

Syslab.markup["evsrc"] = `
  <div class="intro"><h2>Event sourcing and CQRS: the log is the truth</h2><p>A normal <b>CRUD</b> app overwrites a row: the account says ₹500 and nobody knows how it got there. With <b>event sourcing</b> you store every change as an event (Deposited ₹300, Withdrew ₹100 ...) and work out the current state by replaying them. <b>CQRS</b> then builds separate <b>read models</b> (a balance table, a search index, a report) from the event stream. You get full history and can rebuild any view after a bug, but views lag behind writes and long streams need <b>snapshots</b>.</p></div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="srCanvas" aria-label="Commands on the left append events to a long log in the middle. Two projectors read the log and update read models on the right. A gap shows how far each read model lags behind"></canvas>
        <div class="stats"><div class="stat"><b id="sr-hist">–</b><span>History kept</span></div><div class="stat"><b id="sr-lag">–</b><span>Read model behind by</span></div><div class="stat"><b id="sr-reb">–</b><span>Rebuild a read model</span></div><div class="stat"><b id="sr-ev">–</b><span>Events in the log</span></div></div>
      </div>
      <div class="box"><h3>What just happened</h3><ul class="events" id="sr-events"></ul></div>
    </div>
    <div class="col">
      <div class="box controls">
        <div class="btns"><button class="btn" id="sr-bug">Ship a bug in the balance view</button><button class="btn" id="sr-fix">Fix it and rebuild</button></div>
        <div><div class="ctl-head"><span>How the data is stored</span></div><div class="seg" id="sr-mode"><button data-v="crud" aria-pressed="false">CRUD (overwrite rows)</button><button data-v="es" aria-pressed="true">Event sourcing</button></div></div>
        <div><div class="ctl-head"><label for="sr-rate">Events written per second</label><output id="sr-rate-out"></output></div><input type="range" id="sr-rate" min="100" max="5000" step="100" value="500"></div>
        <div><div class="ctl-head"><label for="sr-proj">Projector speed</label><output id="sr-proj-out"></output></div><input type="range" id="sr-proj" min="500" max="10000" step="500" value="2000"><div class="hint">events per second it can apply</div></div>
        <div><div class="ctl-head"><label for="sr-snap">Snapshot every</label><output id="sr-snap-out"></output></div><input type="range" id="sr-snap" min="0" max="100000" step="10000" value="0"><div class="hint">0 = no snapshots; replay from the first event</div></div>
      </div>
      <div class="box"><h3>Try this</h3><ul class="tips"><li>Ship a bug, then fix it. With event sourcing the balance view is rebuilt from the log and every number is right again.</li><li>Switch to CRUD and try again. The wrong numbers were written over the old ones; there is nothing to replay.</li><li>Push writes above the projector speed. The read model falls further behind every second: users see old balances.</li><li>With a million events, a rebuild takes minutes. Snapshots every 10,000 events cut it to seconds.</li></ul></div>
    </div>
  </div>`;

Syslab.markup["outbox"] = `
  <div class="intro"><h2>Transactional outbox: save and publish without losing events</h2><p>An order service must save the order in its database <b>and</b> publish "OrderPlaced" to Kafka so payment and email services react. Doing both one after the other is a <b>dual write</b>: if the service dies between the two, an order exists with no event (lost) or an event exists with no order (ghost). The <b>outbox pattern</b> writes the event into an outbox table in the same database transaction; a relay publishes it afterwards. Nothing is lost, but an event can go out twice, so consumers must be <b>idempotent</b>.</p></div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="obCanvas" aria-label="The order service writes to the database and to Kafka. With the outbox, the event is written to an outbox table inside the same transaction and a relay moves it to Kafka. Crashes show as red marks"></canvas>
        <div class="stats"><div class="stat"><b id="ob-lost">–</b><span>Orders with no event</span></div><div class="stat"><b id="ob-ghost">–</b><span>Events with no order</span></div><div class="stat"><b id="ob-dup">–</b><span>Events sent twice</span></div><div class="stat"><b id="ob-delay">–</b><span>Event delay</span></div></div>
      </div>
      <div class="box"><h3>What just happened</h3><ul class="events" id="ob-events"></ul></div>
    </div>
    <div class="col">
      <div class="box controls">
        <div class="btns"><button class="btn" id="ob-crash">Kill the service mid-order</button></div>
        <div><div class="ctl-head"><span>How the event gets out</span></div><div class="seg" id="ob-mode"><button data-v="dual" aria-pressed="true">Dual write</button><button data-v="outbox" aria-pressed="false">Outbox + poller</button><button data-v="cdc" aria-pressed="false">Outbox + CDC</button></div></div>
        <div><div class="ctl-head"><label for="ob-orders">Orders per day</label><output id="ob-orders-out"></output></div><input type="range" id="ob-orders" min="1000" max="1000000" step="1000" value="10000"></div>
        <div><div class="ctl-head"><label for="ob-crash-r">Orders hit by a crash or timeout</label><output id="ob-crash-r-out"></output></div><input type="range" id="ob-crash-r" min="0" max="5" step="0.1" value="1"><div class="hint">% (deploys, OOM kills, network blips)</div></div>
      </div>
      <div class="box"><h3>Try this</h3><ul class="tips"><li>With <b>Dual write</b>, kill the service. Either the order is saved and payment never hears of it, or Kafka announces an order that does not exist.</li><li>Switch to <b>Outbox + poller</b>. The event commits with the order, so a crash cannot split them.</li><li>Look at "Events sent twice": the relay can die after publishing but before marking the row sent. Consumers dedupe by event id.</li><li><b>Outbox + CDC</b> (Debezium reading the write-ahead log) removes the polling delay.</li></ul></div>
    </div>
  </div>`;

Syslab.markup["gossip"] = `
  <div class="intro"><h2>Gossip and failure detection: who decides a node is dead?</h2><p>A cluster must notice when a node dies, so traffic and data move elsewhere. A <b>central monitor</b> pings everyone, but it is one more thing that can fail. <b>All-to-all heartbeats</b> need no leader, but messages grow with the square of the cluster size. <b>Gossip</b> (Cassandra, Consul, DynamoDB) has each node tell a few random peers what it knows; news spreads like a rumour in a handful of rounds. In every case the <b>timeout</b> is a trade: short catches deaths fast but marks slow, healthy nodes dead.</p></div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="gpCanvas" aria-label="Nodes in a ring. Heartbeat messages are drawn as lines between nodes. Kill a node and watch the news of its death spread from node to node, colouring each one that knows"></canvas>
        <div class="stats"><div class="stat"><b id="gp-msg">–</b><span>Messages per second</span></div><div class="stat"><b id="gp-det">–</b><span>Time to notice a death</span></div><div class="stat"><b id="gp-fp">–</b><span>Healthy nodes wrongly marked dead</span></div><div class="stat"><b id="gp-spof">–</b><span>Single point of failure</span></div></div>
      </div>
      <div class="box"><h3>What just happened</h3><ul class="events" id="gp-events"></ul></div>
    </div>
    <div class="col">
      <div class="box controls">
        <div class="btns"><button class="btn" id="gp-kill">Kill a node</button></div>
        <div><div class="ctl-head"><span>Failure detection</span></div><div class="seg" id="gp-mode"><button data-v="central" aria-pressed="false">Central monitor</button><button data-v="all" aria-pressed="false">All-to-all</button><button data-v="gossip" aria-pressed="true">Gossip</button></div></div>
        <div><div class="ctl-head"><label for="gp-n">Nodes in the cluster</label><output id="gp-n-out"></output></div><input type="range" id="gp-n" min="5" max="1000" step="5" value="100"></div>
        <div><div class="ctl-head"><label for="gp-to">Timeout before "dead"</label><output id="gp-to-out"></output></div><input type="range" id="gp-to" min="1" max="30" step="1" value="5"><div class="hint">seconds without a heartbeat</div></div>
        <div><div class="ctl-head"><label for="gp-jit">Network delay spikes</label><output id="gp-jit-out"></output></div><input type="range" id="gp-jit" min="50" max="2000" step="50" value="300"><div class="hint">ms, typical worst-case pause (GC, busy network)</div></div>
      </div>
      <div class="box"><h3>Try this</h3><ul class="tips"><li>Pick <b>All-to-all</b> and raise the cluster to 1,000 nodes: almost a million messages a second just to say "I am alive".</li><li>Switch to <b>Gossip</b>. Each node tells 3 peers; a death reaches all 1,000 nodes in about 5 rounds.</li><li>Drop the timeout to 1 s with 300 ms delay spikes. Healthy nodes get marked dead many times an hour and data shuffles for nothing.</li><li>Real systems (Cassandra's phi accrual detector) adapt the timeout to each peer's observed delays.</li></ul></div>
    </div>
  </div>`;

Syslab.markup["crdt"] = `
  <div class="intro"><h2>Conflict resolution: last-write-wins, vector clocks and CRDTs</h2><p>Two data centres (or a phone offline on a train) keep taking writes while they cannot talk to each other. When they reconnect, both have changed the same "likes" counter. <b>Last-write-wins</b> keeps the version with the later timestamp and silently drops the other, and wrong clocks make it drop even more. <b>Vector clocks</b> notice the two versions were concurrent and hand both to your code to merge. A <b>CRDT</b> (conflict-free replicated data type) is a counter, set or text built so any two copies always merge into the right answer.</p></div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="cvCanvas" aria-label="Two regions, Mumbai and Frankfurt, each with a likes counter. During a network split each side counts its own likes. On heal, the merged value is shown, with lost likes in red"></canvas>
        <div class="stats"><div class="stat"><b id="cv-final">–</b><span>Likes after merge</span></div><div class="stat"><b id="cv-exp">–</b><span>Likes really given</span></div><div class="stat"><b id="cv-lost">–</b><span>Likes lost</span></div><div class="stat"><b id="cv-conf">–</b><span>Conflicts for your code</span></div></div>
      </div>
      <div class="box"><h3>What just happened</h3><ul class="events" id="cv-events"></ul></div>
    </div>
    <div class="col">
      <div class="box controls">
        <div class="btns"><button class="btn" id="cv-split">Split the network</button></div>
        <div><div class="ctl-head"><span>How replicas merge</span></div><div class="seg" id="cv-mode"><button data-v="lww" aria-pressed="true">Last write wins</button><button data-v="vclock" aria-pressed="false">Vector clocks</button><button data-v="crdt" aria-pressed="false">CRDT counter</button></div></div>
        <div><div class="ctl-head"><label for="cv-w">Likes per second on each side</label><output id="cv-w-out"></output></div><input type="range" id="cv-w" min="1" max="100" step="1" value="10"></div>
        <div><div class="ctl-head"><label for="cv-p">Split lasts</label><output id="cv-p-out"></output></div><input type="range" id="cv-p" min="5" max="600" step="5" value="60"><div class="hint">seconds</div></div>
        <div><div class="ctl-head"><label for="cv-skew">Clock difference between regions</label><output id="cv-skew-out"></output></div><input type="range" id="cv-skew" min="0" max="2000" step="50" value="0"><div class="hint">ms</div></div>
      </div>
      <div class="box"><h3>Try this</h3><ul class="tips"><li>Split the network with <b>Last write wins</b>. When it heals, the side with the later timestamp wins and the other side's likes vanish.</li><li>Add 500 ms of clock difference. LWW now also drops likes that were not even concurrent.</li><li><b>Vector clocks</b> keep both versions, but now your code must merge them (Amazon's Dynamo shopping cart did this).</li><li>A <b>CRDT counter</b> stores a count per region and adds them up: always right, no merge code. Riak, Redis Enterprise and collaborative editors use CRDTs.</li></ul></div>
    </div>
  </div>`;
