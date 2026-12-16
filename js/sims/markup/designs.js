/* Generated panel markup for the "designs" topics (controls, stats, tips). */
window.Syslab = window.Syslab || {};
Syslab.markup = Syslab.markup || {};
Syslab.markup["url"] = `
  <div class="intro">
    <h2>Design a URL shortener</h2>
    <p>Two flows. Creating a link turns a long URL into a short code and stores it. Opening a short link looks the code up and redirects. Redirects outnumber creates by far, so the design is about fast reads: a cache in front of the database, and the right redirect code.</p>
  </div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="usCanvas" aria-label="Live diagram of link creation and redirects through a cache and a database"></canvas>
        <div class="stats">
          <div class="stat"><b id="us-links">–</b><span>Links created</span></div>
          <div class="stat"><b id="us-hit">–</b><span>Cache hit rate</span></div>
          <div class="stat"><b id="us-db">–</b><span>Database reads / s</span></div>
          <div class="stat"><b id="us-col">–</b><span>Code collisions</span></div>
        </div>
      </div>
    </div>
    <div class="col">
      <div class="box controls">
        <div>
          <div class="ctl-head"><span>How codes are made</span></div>
          <div class="seg" id="us-scheme">
            <button data-v="counter" aria-pressed="true">Counter + base 62</button>
            <button data-v="random" aria-pressed="false">Random</button>
          </div>
        </div>
        <div>
          <div class="ctl-head"><label for="us-len">Random code length</label><output id="us-len-out"></output></div>
          <input type="range" id="us-len" min="1" max="7" step="1" value="2">
          <div class="hint" id="us-len-hint"></div>
        </div>
        <div>
          <div class="ctl-head"><span>Cache</span></div>
          <div class="seg" id="us-cache">
            <button data-v="on" aria-pressed="true">On</button>
            <button data-v="off" aria-pressed="false">Off</button>
          </div>
        </div>
        <div>
          <div class="ctl-head"><span>Redirect code</span></div>
          <div class="seg" id="us-code">
            <button data-v="302" aria-pressed="true">302 Found</button>
            <button data-v="301" aria-pressed="false">301 Moved Permanently</button>
          </div>
          <div class="hint">301 lets browsers remember the target, so repeat clicks never reach you (and are not counted)</div>
        </div>
        <div>
          <div class="ctl-head"><label for="us-rate">Clicks per second</label><output id="us-rate-out"></output></div>
          <input type="range" id="us-rate" min="5" max="60" step="5" value="20">
        </div>
      </div>
      <div class="box">
        <h3>Try this</h3>
        <ul class="tips">
          <li>Pick <b>Random</b> with length <b>2</b>: only 3,844 codes exist, so collisions climb as links pile up. At 7 letters there are 3.5 trillion.</li>
          <li>Turn the <b>Cache off</b>. Popular links are clicked again and again, so the database suddenly takes every read.</li>
          <li>Switch to <b>301</b>. Server traffic drops, but your click counts become wrong, because repeat visits stay in the browser.</li>
        </ul>
      </div>
    </div>
  </div>`;

Syslab.markup["jobs"] = `
  <div class="intro">
    <h2>Design a job scheduler</h2>
    <p>Jobs (send this email, resize that photo) wait in a table until they are due. A free worker claims one and takes a lease: "this is mine for the next few seconds". If the worker dies, the lease runs out and another worker retries the job. The hard part is choosing the lease length.</p>
  </div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="jsCanvas" aria-label="Live diagram of workers claiming jobs with leases, crashing, and jobs being retried"></canvas>
        <div class="stats">
          <div class="stat"><b id="js-done">–</b><span>Jobs done</span></div>
          <div class="stat"><b id="js-wait">–</b><span>Waiting</span></div>
          <div class="stat"><b id="js-dup">–</b><span>Ran twice</span></div>
          <div class="stat"><b id="js-dead">–</b><span>Dead letters</span></div>
        </div>
      </div>
    </div>
    <div class="col">
      <div class="box controls">
        <div>
          <div class="ctl-head"><span>Workers</span></div>
          <div class="btns">
            <button class="btn small" type="button" id="js-crash">Crash a worker</button>
            <button class="btn small ghost" type="button" id="js-heal">Restart all</button>
          </div>
        </div>
        <div>
          <div class="ctl-head"><label for="js-lease">Lease length</label><output id="js-lease-out"></output></div>
          <input type="range" id="js-lease" min="0.5" max="6" step="0.5" value="3">
        </div>
        <div>
          <div class="ctl-head"><label for="js-work">Job length</label><output id="js-work-out"></output></div>
          <input type="range" id="js-work" min="0.5" max="4" step="0.5" value="1.5">
          <div class="hint">Each job takes this long, give or take 30%</div>
        </div>
        <div>
          <div class="ctl-head"><label for="js-rate">New jobs per second</label><output id="js-rate-out"></output></div>
          <input type="range" id="js-rate" min="0.5" max="4" step="0.5" value="1.5">
        </div>
      </div>
      <div class="box">
        <h3>Try this</h3>
        <ul class="tips">
          <li><b>Crash a worker</b> while it holds a job. Its lease bar runs out, the job turns amber, and another worker retries it after a short backoff.</li>
          <li>Make the <b>lease shorter than the job</b>. Healthy but slow workers lose their lease, the job is handed out again, and it runs twice. Jobs must be idempotent.</li>
          <li>Crash every worker. Jobs pile up; after 3 failed attempts a job moves to the dead-letter list for a human to look at.</li>
        </ul>
      </div>
    </div>
  </div>`;

Syslab.markup["notif"] = `
  <div class="intro">
    <h2>Design a notification system</h2>
    <p>Orders ship, prices drop, friends post. Each event becomes a message on the channel the user prefers: push, SMS or email. Every channel has its own queue and its own provider, so a slow or broken provider does not hold up the others.</p>
  </div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="ntCanvas" aria-label="Live diagram of events fanning out to push, SMS and email queues and providers"></canvas>
        <div class="stats">
          <div class="stat"><b id="nt-sent">–</b><span>Delivered</span></div>
          <div class="stat"><b id="nt-q">–</b><span>Waiting in queues</span></div>
          <div class="stat"><b id="nt-cap">–</b><span>Held back by the per-user cap</span></div>
          <div class="stat"><b id="nt-fb">–</b><span>Moved from push to SMS</span></div>
        </div>
      </div>
    </div>
    <div class="col">
      <div class="box controls">
        <div>
          <div class="ctl-head"><span>Push provider (FCM / APNs)</span></div>
          <div class="seg" id="nt-push">
            <button data-v="up" aria-pressed="true">Up</button>
            <button data-v="down" aria-pressed="false">Down</button>
          </div>
        </div>
        <div>
          <div class="ctl-head"><span>If push is down, fall back to SMS</span></div>
          <div class="seg" id="nt-fb-seg">
            <button data-v="on" aria-pressed="true">On</button>
            <button data-v="off" aria-pressed="false">Off</button>
          </div>
        </div>
        <div>
          <div class="ctl-head"><label for="nt-cap-r">Most messages per user per 10 s</label><output id="nt-cap-r-out"></output></div>
          <input type="range" id="nt-cap-r" min="1" max="10" step="1" value="3">
        </div>
        <div>
          <div class="ctl-head"><label for="nt-rate">Events per second</label><output id="nt-rate-out"></output></div>
          <input type="range" id="nt-rate" min="5" max="80" step="5" value="25">
        </div>
        <div>
          <div class="btns"><button class="btn small" type="button" id="nt-burst">Flash sale: 300 events at once</button></div>
        </div>
      </div>
      <div class="box">
        <h3>Try this</h3>
        <ul class="tips">
          <li>Set push <b>Down</b> with fallback <b>Off</b>. The push queue grows while SMS and email carry on untouched: separate queues isolate failures.</li>
          <li>Turn fallback <b>On</b>. Push messages that wait more than 2 s move to SMS. SMS is slower and costs money, so its queue fills.</li>
          <li>Fire the <b>Flash sale</b>. The per-user cap holds most of it back, so nobody gets ten messages at once.</li>
        </ul>
      </div>
    </div>
  </div>`;

Syslab.markup["chat"] = `
  <div class="intro">
    <h2>Design WhatsApp: ticks, offline inboxes and retries</h2>
    <p>Alice texts Bob. One tick means the chat server has stored the message. Two ticks mean Bob's phone has it. Blue ticks mean he opened the chat. If Bob is offline, the message waits in his inbox on the server; on a bad network Alice's phone resends, and the server uses the message id so Bob never sees it twice.</p>
  </div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="chCanvas" aria-label="Alice's phone, the chat server with Bob's inbox, and Bob's phone, with messages and receipts moving between them"></canvas>
        <div class="stats">
          <div class="stat"><b id="ch-wait">–</b><span>Waiting in Bob's inbox</span></div>
          <div class="stat"><b id="ch-del">–</b><span>Delivered (two ticks)</span></div>
          <div class="stat"><b id="ch-read">–</b><span>Read (blue ticks)</span></div>
          <div class="stat"><b id="ch-dup">–</b><span>Resends dropped as repeats</span></div>
        </div>
      </div>
    </div>
    <div class="col">
      <div class="box controls">
        <div class="btns"><button class="btn" id="ch-send">Send a message</button></div>
        <div>
          <div class="ctl-head"><span>Bob's phone</span></div>
          <div class="seg" id="ch-net">
            <button data-v="up" aria-pressed="true">Online</button>
            <button data-v="down" aria-pressed="false">Offline</button>
          </div>
        </div>
        <div>
          <div class="ctl-head"><span>Bob's chat with Alice</span></div>
          <div class="seg" id="ch-open">
            <button data-v="open" aria-pressed="true">Open</button>
            <button data-v="closed" aria-pressed="false">Closed</button>
          </div>
        </div>
        <div>
          <div class="ctl-head"><label for="ch-loss">Acks lost on Alice's network</label><output id="ch-loss-out"></output></div>
          <input type="range" id="ch-loss" min="0" max="60" step="5" value="0">
          <div class="hint">No ack within 1 s = Alice's phone sends again</div>
        </div>
      </div>
      <div class="box">
        <h3>Try this</h3>
        <ul class="tips">
          <li>Set Bob <b>Offline</b> and send a few messages. One tick each: the server has them, Bob does not. Go back online and they all arrive.</li>
          <li>Close Bob's chat. Messages get two grey ticks but stay unread until he opens it.</li>
          <li>Raise <b>Acks lost</b> to 50%. Alice's phone resends, but the server recognises the message id, so Bob still gets each message once.</li>
        </ul>
      </div>
    </div>
  </div>`;

Syslab.markup["insta"] = `
  <div class="intro">
    <h2>Design Instagram: photos through a CDN</h2>
    <p>A feed is mostly pictures, and a few posts are seen by millions. Uploads go once to the origin store, resized into small copies. A CDN keeps the popular ones in an edge server in each city, so most phones never reach the origin. Turn the CDN off, or send full-size originals, and watch load times and origin traffic jump.</p>
  </div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="mdCanvas" aria-label="Phones in three cities loading photos from nearby CDN edges, which fetch misses from the far origin store"></canvas>
        <div class="stats">
          <div class="stat"><b id="md-ms">–</b><span>Average photo load</span></div>
          <div class="stat"><b id="md-hit">–</b><span>Served by the edge</span></div>
          <div class="stat"><b id="md-org">–</b><span>Requests reaching origin</span></div>
          <div class="stat"><b id="md-mb">–</b><span>Data per photo</span></div>
        </div>
      </div>
    </div>
    <div class="col">
      <div class="box controls">
        <div>
          <div class="ctl-head"><span>CDN</span></div>
          <div class="seg" id="md-cdn">
            <button data-v="on" aria-pressed="true">On</button>
            <button data-v="off" aria-pressed="false">Off</button>
          </div>
        </div>
        <div>
          <div class="ctl-head"><span>Photo sent to phones</span></div>
          <div class="seg" id="md-size">
            <button data-v="feed" aria-pressed="true">Resized (150 KB)</button>
            <button data-v="orig" aria-pressed="false">Original (4 MB)</button>
          </div>
        </div>
        <div>
          <div class="ctl-head"><label for="md-cache">Photos each edge keeps</label><output id="md-cache-out"></output></div>
          <input type="range" id="md-cache" min="5" max="150" step="5" value="30">
          <div class="hint">Out of 300 photos in the feed; least recently used is evicted</div>
        </div>
      </div>
      <div class="box">
        <h3>Try this</h3>
        <ul class="tips">
          <li>Turn the <b>CDN off</b>. Every photo crosses the ocean to the origin: slower for users and far more load on storage.</li>
          <li>With the CDN on, shrink the edge to 5 photos. The hit rate falls, but even a tiny cache catches the most popular posts.</li>
          <li>Send <b>Original</b> files. The CDN cannot help much now: 4 MB on a phone connection takes a second however close the server is.</li>
        </ul>
      </div>
    </div>
  </div>`;

Syslab.markup["yt"] = `
  <div class="intro">
    <h2>Design YouTube: upload, transcode, publish</h2>
    <p>Every upload is turned into four qualities, from 240p for slow phones to 1080p. That work is heavy, so it runs on a pool of transcoding workers. Cut each video into one-minute segments and many workers share one video; keep it whole and a long 1080p job runs alone. Publishing the low quality first gets viewers watching sooner.</p>
  </div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="tcCanvas" aria-label="Transcoding workers and recent uploads, each shown as a grid of segments by quality filling in as jobs finish"></canvas>
        <div class="stats">
          <div class="stat"><b id="tc-live">–</b><span>Upload to watchable</span></div>
          <div class="stat"><b id="tc-q">–</b><span>Jobs waiting</span></div>
          <div class="stat"><b id="tc-util">–</b><span>Workers busy</span></div>
          <div class="stat"><b id="tc-done">–</b><span>Videos live</span></div>
        </div>
      </div>
    </div>
    <div class="col">
      <div class="box controls">
        <div>
          <div class="ctl-head"><span>Transcode each video</span></div>
          <div class="seg" id="tc-split">
            <button data-v="seg" aria-pressed="true">In 1-minute segments</button>
            <button data-v="whole" aria-pressed="false">As one file</button>
          </div>
        </div>
        <div>
          <div class="ctl-head"><span>Go live when</span></div>
          <div class="seg" id="tc-early">
            <button data-v="all" aria-pressed="true">All qualities ready</button>
            <button data-v="low" aria-pressed="false">240p is ready</button>
          </div>
        </div>
        <div>
          <div class="ctl-head"><label for="tc-w">Transcoding workers</label><output id="tc-w-out"></output></div>
          <input type="range" id="tc-w" min="2" max="16" step="1" value="6">
        </div>
        <div>
          <div class="ctl-head"><label for="tc-rate">Uploads per minute</label><output id="tc-rate-out"></output></div>
          <input type="range" id="tc-rate" min="4" max="30" step="2" value="12">
          <div class="hint">Each video is 2 to 15 minutes long</div>
        </div>
      </div>
      <div class="box">
        <h3>Try this</h3>
        <ul class="tips">
          <li>Switch to <b>As one file</b>. Each video becomes only four jobs, and a long 1080p job keeps one worker busy while the video waits.</li>
          <li>Back on segments, choose <b>240p is ready</b>. Videos go live in seconds; sharper versions appear later, as on YouTube.</li>
          <li>Raise uploads to 30 a minute. The queue grows without limit until you add workers: capacity must match the upload rate.</li>
        </ul>
      </div>
    </div>
  </div>`;

Syslab.markup["abr"] = `
  <div class="intro">
    <h2>Design Netflix: adaptive bitrate streaming</h2>
    <p>A film is cut into 4-second segments, each stored in five qualities from 240p to 4K. The player keeps a buffer of video ahead of what you watch and picks a quality for every segment. Pick too high for your connection and the buffer empties: the spinner appears. Pick too low and the picture is blurry for no reason.</p>
  </div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="abCanvas" aria-label="Network bandwidth over time with the quality the player chose, the video buffer, and the screen showing the current quality or buffering"></canvas>
        <div class="stats">
          <div class="stat"><b id="ab-q">–</b><span>Average quality</span></div>
          <div class="stat"><b id="ab-stall">–</b><span>Time spent buffering</span></div>
          <div class="stat"><b id="ab-sw">–</b><span>Quality switches</span></div>
          <div class="stat"><b id="ab-start">–</b><span>Start-up time</span></div>
        </div>
      </div>
    </div>
    <div class="col">
      <div class="box controls">
        <div>
          <div class="ctl-head"><span>How the player picks quality</span></div>
          <div class="seg" id="ab-mode">
            <button data-v="fixed" aria-pressed="false">Always 4K</button>
            <button data-v="throughput" aria-pressed="true">By speed</button>
            <button data-v="buffer" aria-pressed="false">By buffer</button>
          </div>
        </div>
        <div>
          <div class="ctl-head"><span>Network</span></div>
          <div class="seg" id="ab-net">
            <button data-v="steady" aria-pressed="true">Steady</button>
            <button data-v="bumpy" aria-pressed="false">On a train</button>
          </div>
        </div>
        <div>
          <div class="ctl-head"><label for="ab-bw">Connection speed</label><output id="ab-bw-out"></output></div>
          <input type="range" id="ab-bw" min="1" max="25" step="1" value="8">
          <div class="hint">240p 0.4 · 480p 1 · 720p 2.5 · 1080p 5 · 4K 15 Mbps</div>
        </div>
      </div>
      <div class="box">
        <h3>Try this</h3>
        <ul class="tips">
          <li>Choose <b>Always 4K</b> on 8 Mbps. Each 4-second segment takes 7.5 seconds to download, so the video keeps stopping.</li>
          <li>Go back to <b>By speed</b> and pick <b>On a train</b>. It follows the dips, but it reacts late and can stall when the speed falls suddenly.</li>
          <li>Try <b>By buffer</b> on the train. A full buffer rides out the tunnels without stalling, at the cost of more quality switches.</li>
        </ul>
      </div>
    </div>
  </div>`;

Syslab.markup["uber"] = `
  <div class="intro">
    <h2>Design Uber: finding the nearest driver</h2>
    <p>Every few seconds each driver's phone sends its location. When you ask for a ride, the server must find the closest free driver fast. Checking every driver in the city works for a hundred, not for a hundred thousand. Splitting the map into cells (geohash, H3) means only the cells around you are searched.</p>
  </div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="ubCanvas" aria-label="City map with drivers, a rider request, the geo cells searched and the driver matched"></canvas>
        <div class="stats">
          <div class="stat"><b id="ub-chk">–</b><span>Drivers checked per request</span></div>
          <div class="stat"><b id="ub-eta">–</b><span>Average pickup</span></div>
          <div class="stat"><b id="ub-stale">–</b><span>Matched on an old location</span></div>
          <div class="stat"><b id="ub-w">–</b><span>Location writes per second</span></div>
        </div>
      </div>
    </div>
    <div class="col">
      <div class="box controls">
        <div>
          <div class="ctl-head"><span>Search</span></div>
          <div class="seg" id="ub-mode">
            <button data-v="scan" aria-pressed="false">Every driver</button>
            <button data-v="cells" aria-pressed="true">Nearby cells</button>
          </div>
        </div>
        <div>
          <div class="ctl-head"><label for="ub-cells">Cells per side</label><output id="ub-cells-out"></output></div>
          <input type="range" id="ub-cells" min="2" max="20" step="1" value="8">
        </div>
        <div>
          <div class="ctl-head"><label for="ub-n">Drivers in the city</label><output id="ub-n-out"></output></div>
          <input type="range" id="ub-n" min="20" max="400" step="20" value="120">
        </div>
        <div>
          <div class="ctl-head"><label for="ub-up">Location sent every</label><output id="ub-up-out"></output></div>
          <input type="range" id="ub-up" min="1" max="30" step="1" value="4">
          <div class="hint">Faded dot = where the server thinks the driver is</div>
        </div>
      </div>
      <div class="box">
        <h3>Try this</h3>
        <ul class="tips">
          <li>Switch to <b>Every driver</b> and raise drivers to 400. Each request now checks 400 drivers; with cells it checks a few dozen.</li>
          <li>Set cells per side to 20. Fewer drivers per search, but sometimes a closer driver sits just outside the rings searched.</li>
          <li>Send locations every 30 s. The server's picture goes stale and riders get drivers who have already driven off. Every 1 s is accurate but costs far more writes.</li>
        </ul>
      </div>
    </div>
  </div>`;

Syslab.markup["maps"] = `
  <div class="intro">
    <h2>Design Google Maps: routes and live traffic</h2>
    <p>The map is a graph: intersections are nodes, roads are edges weighted by driving time. Dijkstra explores outward in every direction until it reaches the destination; A* adds a straight-line guess so it heads the right way and explores far less. Live traffic data changes the weights, so the route avoids the jam and the arrival time is honest.</p>
  </div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="gmCanvas" aria-label="City road grid with highways and a traffic jam; intersections explored by the route search light up, then the chosen route is drawn"></canvas>
        <div class="stats">
          <div class="stat"><b id="gm-n">–</b><span>Intersections explored</span></div>
          <div class="stat"><b id="gm-eta">–</b><span>ETA shown to the driver</span></div>
          <div class="stat"><b id="gm-real">–</b><span>Real driving time</span></div>
          <div class="stat"><b id="gm-err">–</b><span>ETA error</span></div>
        </div>
      </div>
    </div>
    <div class="col">
      <div class="box controls">
        <div>
          <div class="ctl-head"><span>Route search</span></div>
          <div class="seg" id="gm-alg">
            <button data-v="dijkstra" aria-pressed="true">Dijkstra</button>
            <button data-v="astar" aria-pressed="false">A*</button>
          </div>
        </div>
        <div>
          <div class="ctl-head"><span>Live traffic data</span></div>
          <div class="seg" id="gm-live">
            <button data-v="on" aria-pressed="true">Used</button>
            <button data-v="off" aria-pressed="false">Ignored</button>
          </div>
        </div>
        <div>
          <div class="ctl-head"><span>Traffic jam downtown</span></div>
          <div class="seg" id="gm-jam">
            <button data-v="on" aria-pressed="true">Jammed</button>
            <button data-v="off" aria-pressed="false">Clear</button>
          </div>
          <div class="hint">Thick lines are highways (about 3× faster); red area is 5× slower</div>
        </div>
      </div>
      <div class="box">
        <h3>Try this</h3>
        <ul class="tips">
          <li>Compare <b>Dijkstra</b> and <b>A*</b> on the same trips. Both find the fastest route; A* explores a fraction of the city to get there.</li>
          <li>Set live traffic to <b>Ignored</b>. Routes drive straight into the red area and the ETA is badly wrong.</li>
          <li>Clear the jam. Now ignoring traffic costs nothing: live data only matters when the roads are not normal.</li>
        </ul>
      </div>
    </div>
  </div>`;

Syslab.markup["tw"] = `
  <div class="intro">
    <h2>Design Twitter/X: fan-out on write or on read</h2>
    <p>When you open the app, your home timeline must appear instantly. One way: when someone posts, copy the post into every follower's cached timeline (fan-out on write). Reads are cheap, until a celebrity with millions of followers posts and the copy queue floods. The other way: store the post once and merge everyone you follow when you read. Real systems mix both.</p>
  </div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="twCanvas" aria-label="Posts flowing into a fan-out queue and timeline caches, and a timeline read that either looks up one cache or merges many accounts"></canvas>
        <div class="stats">
          <div class="stat"><b id="tw-read">–</b><span>Timeline load</span></div>
          <div class="stat"><b id="tw-norm">–</b><span>Friend's post shows after</span></div>
          <div class="stat"><b id="tw-celeb">–</b><span>Celebrity post shows after</span></div>
          <div class="stat"><b id="tw-q">–</b><span>Copies waiting</span></div>
        </div>
      </div>
    </div>
    <div class="col">
      <div class="box controls">
        <div class="btns"><button class="btn" id="tw-post">A celebrity posts (2M followers)</button></div>
        <div>
          <div class="ctl-head"><span>Fan-out</span></div>
          <div class="seg" id="tw-mode">
            <button data-v="write" aria-pressed="true">On write</button>
            <button data-v="read" aria-pressed="false">On read</button>
            <button data-v="hybrid" aria-pressed="false">Hybrid</button>
          </div>
        </div>
        <div>
          <div class="ctl-head"><label for="tw-th">Hybrid: merge at read from</label><output id="tw-th-out"></output></div>
          <input type="range" id="tw-th" min="3" max="7" step="1" value="5">
          <div class="hint">Accounts with this many followers or more are not fanned out</div>
        </div>
      </div>
      <div class="box">
        <h3>Try this</h3>
        <ul class="tips">
          <li>On write, press <b>A celebrity posts</b>. Two million copies jam the queue, and your friends' posts now wait behind them for many seconds.</li>
          <li>Switch to <b>On read</b>. Posts appear at once, but every timeline load merges about 300 accounts and is ten times slower.</li>
          <li>Choose <b>Hybrid</b> at 100K. Celebrities are merged at read time, everyone else is fanned out: fast reads and no flood, the way Twitter does it.</li>
        </ul>
      </div>
    </div>
  </div>`;

Syslab.markup["dbx"] = `
  <div class="intro">
    <h2>Design Dropbox: chunks, dedupe and sync</h2>
    <p>A 100 MB file is stored as twenty-five 4 MB chunks, each named by a hash of its bytes. Change one slide and only the chunk that changed has to travel. If the server already has a chunk with that hash, from you or anyone else, nothing is uploaded at all. Your phone then fetches just the chunks it is missing.</p>
  </div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="dbCanvas" aria-label="Files on a laptop as rows of chunks, the server's chunk store, and the phone's synced copies"></canvas>
        <div class="stats">
          <div class="stat"><b id="db-up">–</b><span>Uploaded so far</span></div>
          <div class="stat"><b id="db-sync">–</b><span>Last save reached the phone in</span></div>
          <div class="stat"><b id="db-store">–</b><span>Server storage used</span></div>
          <div class="stat"><b id="db-skip">–</b><span>Chunks not sent</span></div>
        </div>
      </div>
    </div>
    <div class="col">
      <div class="box controls">
        <div class="btns">
          <button class="btn" id="db-edit">Edit one slide</button>
          <button class="btn ghost" id="db-copy">Save a copy</button>
          <button class="btn ghost" id="db-iso">Add ubuntu.iso</button>
        </div>
        <div>
          <div class="ctl-head"><span>Upload</span></div>
          <div class="seg" id="db-mode">
            <button data-v="whole" aria-pressed="false">Whole file</button>
            <button data-v="chunks" aria-pressed="true">Changed chunks</button>
          </div>
        </div>
        <div>
          <div class="ctl-head"><span>Dedupe on the server</span></div>
          <div class="seg" id="db-dedupe">
            <button data-v="on" aria-pressed="true">On</button>
            <button data-v="off" aria-pressed="false">Off</button>
          </div>
        </div>
        <div>
          <div class="ctl-head"><label for="db-bw">Upload speed</label><output id="db-bw-out"></output></div>
          <input type="range" id="db-bw" min="10" max="100" step="10" value="40">
        </div>
      </div>
      <div class="box">
        <h3>Try this</h3>
        <ul class="tips">
          <li>Press <b>Edit one slide</b>. One chunk changes colour and only that chunk is uploaded and synced, in about a second.</li>
          <li>Switch to <b>Whole file</b> and edit again. All 100 MB go up and come down for one changed slide.</li>
          <li>With dedupe on, <b>Add ubuntu.iso</b> or <b>Save a copy</b>. The server already has every chunk, so the upload is instant and storage does not grow.</li>
        </ul>
      </div>
    </div>
  </div>`;

Syslab.markup["feed"] = `
  <div class="intro"><h2>Design a news feed: which 10 posts go on top?</h2><p>A user opens the app and 60 new posts are waiting from friends, family and pages they follow. Only the first few get seen. <b>Newest first</b> is simple but buries the post from Mom. <b>Most liked</b> rewards pages that chase clicks. A <b>ranked feed</b> predicts how much this user will care: how close they are to the author, how good the post looks, and how fresh it is. Then a <b>diversity</b> pass stops one person filling the screen. The grey bar on each post is what the user really cares about, which the ranker cannot see.</p></div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="fdCanvas" aria-label="Left: the top 10 posts of the feed as cards with author, age and a bar for how much the user cares. Right: all 60 candidate posts as dots by age and likes, the chosen ones ringed"></canvas>
        <div class="stats"><div class="stat"><b id="fd-val">–</b><span>Value of top 10</span></div><div class="stat"><b id="fd-close">–</b><span>From close people</span></div><div class="stat"><b id="fd-baitn">–</b><span>Clickbait on top</span></div><div class="stat"><b id="fd-auth">–</b><span>Different authors</span></div></div>
      </div>
      <div class="box"><h3>What just happened</h3><ul class="events" id="fd-events"></ul></div>
    </div>
    <div class="col">
      <div class="box controls">
        <div><div class="ctl-head"><span>Order the feed by</span></div><div class="seg" id="fd-mode"><button data-v="chrono" aria-pressed="false">Newest first</button><button data-v="popular" aria-pressed="false">Most liked</button><button data-v="ranked" aria-pressed="true">Ranked for you</button></div></div>
        <div><div class="ctl-head"><label for="fd-half">Freshness half-life (ranked)</label><output id="fd-half-out"></output></div><input type="range" id="fd-half" min="2" max="72" step="1" value="12"><div class="hint">How many hours until a post counts half as much.</div></div>
        <label class="toggle">Clickbait classifier (demotes bait)<input type="checkbox" id="fd-bait" checked></label>
        <label class="toggle">Diversity pass (repeat authors count less)<input type="checkbox" id="fd-div" checked></label>
        <label class="toggle">Best friend just posted 8 trip photos<input type="checkbox" id="fd-burst"></label>
      </div>
      <div class="box"><h3>Try this</h3><ul class="tips"><li>Switch to <b>Most liked</b>. Pages with huge reach and bait headlines fill the top; family vanishes.</li><li>Try <b>Newest first</b>. Fair, but the best posts from yesterday are gone.</li><li>Back to <b>Ranked</b>, turn on <b>8 trip photos</b> and turn the diversity pass off. One friend owns the screen.</li><li>Set the half-life to 72 hours. Old posts stay on top. At 2 hours the feed is all new and noisy.</li></ul></div>
    </div>
  </div>`;

Syslab.markup["ac"] = `
  <div class="intro"><h2>Design search autocomplete: suggestions in under 100 ms</h2><p>Every key you type asks the server for the best completions of what you have so far. The queries live in a <b>trie</b> (a tree of letters). Walking every branch under "s" on each keystroke is far too slow at Google scale, so each node keeps its own <b>top 5</b> list, built by a batch job. Reading it costs only the length of the prefix. The catch: a query that suddenly trends is missing until the next rebuild. In the browser, <b>debouncing</b> waits for a short pause before asking, which cuts requests a lot.</p></div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="acCanvas" aria-label="A search box being typed into, with the suggestion list under it. Below, one tick per keystroke: filled ticks sent a request to the server, hollow ones were skipped by debouncing or the cache"></canvas>
        <div class="stats"><div class="stat"><b id="ac-ms">–</b><span>Server time per lookup</span></div><div class="stat"><b id="ac-per">–</b><span>Requests per query</span></div><div class="stat"><b id="ac-rps">–</b><span>Requests per second</span></div><div class="stat"><b id="ac-cpu">–</b><span>CPU cores busy</span></div></div>
      </div>
      <div class="box"><h3>What just happened</h3><ul class="events" id="ac-events"></ul></div>
    </div>
    <div class="col">
      <div class="box controls">
        <div class="btns"><button class="btn" id="ac-trend">A new query starts trending</button><button class="btn ghost" id="ac-rebuild">Run the rebuild job</button></div>
        <div><div class="ctl-head"><span>How the server finds suggestions</span></div><div class="seg" id="ac-mode"><button data-v="topk" aria-pressed="true">Stored top 5 per node</button><button data-v="scan" aria-pressed="false">Scan the subtree</button></div></div>
        <div><div class="ctl-head"><label for="ac-deb">Debounce (wait for a pause)</label><output id="ac-deb-out"></output></div><input type="range" id="ac-deb" min="0" max="400" step="25" value="0"><div class="hint">0 = ask on every key. 150-300 ms is common.</div></div>
        <label class="toggle">Browser cache for prefixes already fetched<input type="checkbox" id="ac-cache" checked></label>
        <div><div class="ctl-head"><label for="ac-users">People typing (each one query a minute)</label><output id="ac-users-out"></output></div><input type="range" id="ac-users" min="2000" max="200000" step="2000" value="20000"></div>
      </div>
      <div class="box"><h3>Try this</h3><ul class="tips"><li>Switch to <b>Scan the subtree</b>. The first letters are the slowest: "s" has the most completions under it.</li><li>Set the debounce to 250 ms. Most keys are typed faster than that, so only pauses send a request.</li><li>Press <b>A new query starts trending</b> and type "so". Scanning shows it at once; stored lists do not until you <b>Run the rebuild job</b>.</li><li>Push the people typing to 200,000 with no debounce and scanning on. Count the cores.</li></ul></div>
    </div>
  </div>`;

Syslab.markup["pres"] = `
  <div class="intro"><h2>Design chat presence: the green "online" dot</h2><p>An app cannot tell when a phone dies or a laptop lid closes, so each online client sends a small <b>heartbeat</b> every few seconds. The server marks a user offline when several heartbeats in a row are missing. Short heartbeats notice a closed laptop fast but flood the servers; allowing only one miss turns a lossy mobile network into green-grey-green <b>flapping</b>. Every change is also sent to the user's friends, which is the biggest cost of all, unless you send it only to people who have the chat open.</p></div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="prCanvas" aria-label="One user's heartbeats over time as ticks, lost ones in red, with the status the friends see: green online, grey offline. Below, bars for heartbeat and presence update traffic for one million users"></canvas>
        <div class="stats"><div class="stat"><b id="pr-det">–</b><span>Crash noticed after</span></div><div class="stat"><b id="pr-flap">–</b><span>False offline per hour</span></div><div class="stat"><b id="pr-hbs">–</b><span>Heartbeats per second</span></div><div class="stat"><b id="pr-up">–</b><span>Presence updates per second</span></div></div>
      </div>
      <div class="box"><h3>What just happened</h3><ul class="events" id="pr-events"></ul></div>
    </div>
    <div class="col">
      <div class="box controls">
        <div class="btns"><button class="btn" id="pr-crash">Close the laptop (no goodbye)</button><button class="btn ghost" id="pr-back">Open it again</button></div>
        <div><div class="ctl-head"><label for="pr-hb">Heartbeat every</label><output id="pr-hb-out"></output></div><input type="range" id="pr-hb" min="5" max="120" step="5" value="30"><div class="hint">seconds</div></div>
        <div><div class="ctl-head"><label for="pr-miss">Offline after this many missed heartbeats</label><output id="pr-miss-out"></output></div><input type="range" id="pr-miss" min="1" max="5" step="1" value="2"></div>
        <div><div class="ctl-head"><label for="pr-loss">Heartbeats lost on the network</label><output id="pr-loss-out"></output></div><input type="range" id="pr-loss" min="0" max="30" step="1" value="5"><div class="hint">Mobile networks lose a few percent.</div></div>
        <div><div class="ctl-head"><span>Send status changes to</span></div><div class="seg" id="pr-fan"><button data-v="all" aria-pressed="true">All 200 friends</button><button data-v="visible" aria-pressed="false">Only chats open now</button></div></div>
      </div>
      <div class="box"><h3>Try this</h3><ul class="tips"><li>Press <b>Close the laptop</b>. Friends still see green until the timeout passes. Try a 5 s heartbeat.</li><li>Set misses to 1 and network loss to 15%. The user flaps offline while still online.</li><li>Count the heartbeats per second for a million users at 5 s. Then at 60 s.</li><li>Switch fan-out to <b>Only chats open now</b>. Presence updates drop about 20 times.</li></ul></div>
    </div>
  </div>`;

Syslab.markup["crawl"] = `
  <div class="intro"><h2>Design a web crawler: fetch the web without breaking it</h2><p>A crawler starts from a few pages, fetches them, pulls out the links and adds new ones to a queue called the <b>frontier</b>. Three things go wrong at scale. Without a <b>seen-set</b> it fetches the same pages again and again. Without <b>politeness</b> its many workers hammer one small site at once. And <b>crawler traps</b>, such as a calendar where every month links to the next, are endless, so a depth limit is needed.</p></div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="crCanvas" aria-label="Eight websites as boxes with a bar of pages fetched and their current fetch rate; small-site turns red when hit faster than once a second. Below, the frontier queue size and the split of fetched pages into new, repeated and trap pages"></canvas>
        <div class="stats"><div class="stat"><b id="cr-rate">–</b><span>Pages per second</span></div><div class="stat"><b id="cr-new">–</b><span>New pages (not repeats)</span></div><div class="stat"><b id="cr-trap">–</b><span>Spent in the trap</span></div><div class="stat"><b id="cr-vio">–</b><span>Too-fast hits on sites</span></div></div>
      </div>
      <div class="box"><h3>What just happened</h3><ul class="events" id="cr-events"></ul></div>
    </div>
    <div class="col">
      <div class="box controls">
        <div class="btns"><button class="btn ghost" id="cr-reset">Start over</button></div>
        <div><div class="ctl-head"><label for="cr-work">Fetch workers</label><output id="cr-work-out"></output></div><input type="range" id="cr-work" min="1" max="32" step="1" value="8"><div class="hint">Each fetch takes 0.5 s.</div></div>
        <label class="toggle">Seen-set: skip URLs already queued or fetched<input type="checkbox" id="cr-dedupe" checked></label>
        <label class="toggle">Politeness: wait between fetches to the same site<input type="checkbox" id="cr-polite" checked></label>
        <div><div class="ctl-head"><label for="cr-delay">Wait per site</label><output id="cr-delay-out"></output></div><input type="range" id="cr-delay" min="0" max="3" step="0.25" value="1"><div class="hint">Sites ask for 1 s (robots.txt crawl-delay).</div></div>
        <div><div class="ctl-head"><label for="cr-depth">Depth limit (links from the start page)</label><output id="cr-depth-out"></output></div><input type="range" id="cr-depth" min="2" max="30" step="1" value="8"></div>
      </div>
      <div class="box"><h3>Try this</h3><ul class="tips"><li>Turn off the <b>seen-set</b>. Pages per second stays high, but more and more of them are repeats.</li><li>Turn off <b>politeness</b> and use 32 workers. The small site gets hit many times a second.</li><li>Set the depth limit to 30 and wait. The calendar trap swallows a growing share of the crawl.</li><li>With politeness on, adding workers stops helping once every site is waiting its turn.</li></ul></div>
    </div>
  </div>`;

Syslab.markup["dcache"] = `
  <div class="intro"><h2>Design a distributed cache: which server holds each key?</h2><p>A cache like Memcached or Redis Cluster spreads keys over many servers. The simple rule <b>hash(key) mod N</b> works until N changes: add one server and almost every key now maps somewhere else, so the cache is suddenly empty and the database takes the whole load. <b>Consistent hashing</b> puts servers on a ring; each key goes to the next server clockwise, so a new server only takes keys from its neighbour. <b>Virtual nodes</b> (many points per server) even out the load, and <b>replicas</b> spread a single hot key.</p></div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="dcCanvas" aria-label="A hash ring with each server's points in its own colour and sample keys as small dots; keys that just moved are ringed in red. Beside it, a bar per server for its share of keys and traffic"></canvas>
        <div class="stats"><div class="stat"><b id="dc-moved">–</b><span>Keys moved by last change</span></div><div class="stat"><b id="dc-max">–</b><span>Busiest server vs average</span></div><div class="stat"><b id="dc-hots">–</b><span>Busiest server traffic</span></div><div class="stat"><b id="dc-n">–</b><span>Servers</span></div></div>
      </div>
      <div class="box"><h3>What just happened</h3><ul class="events" id="dc-events"></ul></div>
    </div>
    <div class="col">
      <div class="box controls">
        <div class="btns"><button class="btn" id="dc-add">Add a server</button><button class="btn ghost" id="dc-rm">Remove a server</button></div>
        <div><div class="ctl-head"><span>Placement rule</span></div><div class="seg" id="dc-scheme"><button data-v="mod" aria-pressed="false">hash mod N</button><button data-v="ring" aria-pressed="true">Consistent hashing</button></div></div>
        <div><div class="ctl-head"><label for="dc-v">Virtual nodes per server</label><output id="dc-v-out"></output></div><input type="range" id="dc-v" min="1" max="300" step="1" value="100"></div>
        <div><div class="ctl-head"><label for="dc-hot">Reads going to one hot key</label><output id="dc-hot-out"></output></div><input type="range" id="dc-hot" min="0" max="60" step="5" value="0"><div class="hint">A celebrity profile, a sale banner.</div></div>
        <div><div class="ctl-head"><label for="dc-rep">Copies of the hot key</label><output id="dc-rep-out"></output></div><input type="range" id="dc-rep" min="1" max="4" step="1" value="1"></div>
      </div>
      <div class="box"><h3>Try this</h3><ul class="tips"><li>With <b>hash mod N</b>, press <b>Add a server</b>. About 80% of keys move: a cold cache.</li><li>Switch to <b>Consistent hashing</b> and add a server. Only about 1 in N keys move.</li><li>Set virtual nodes to 1. Some servers own a huge arc of the ring. Raise it to 200.</li><li>Send 40% of reads to one hot key. One server melts. Add 3 copies of that key.</li></ul></div>
    </div>
  </div>`;

Syslab.markup["cart"] = `
  <div class="intro">
    <h2>Design a shopping cart: where it lives, what checkout checks</h2>
    <p>Shoppers fill a cart and come back days later, a third of them on a different device. Keep the cart only in the browser and it is missing on the laptop. Keep it in a cache with a time limit and old carts vanish. A database keeps everything but every view is a little slower. And the longer a cart waits, the likelier a price changed or an item sold out.</p>
  </div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="ctCanvas" aria-label="Waiting carts placed by age in days, the cache time limit, and what happened when each shopper came back"></canvas>
        <div class="stats">
          <div class="stat"><b id="ct-lost">–</b><span>Shoppers whose cart was gone</span></div>
          <div class="stat"><b id="ct-bad">–</b><span>Orders at a wrong price or sold out</span></div>
          <div class="stat"><b id="ct-ms">–</b><span>Cart load time</span></div>
          <div class="stat"><b id="ct-held">–</b><span>Carts kept on the server</span></div>
        </div>
      </div>
    </div>
    <div class="col">
      <div class="box controls">
        <div>
          <div class="ctl-head"><span>Cart stored in</span></div>
          <div class="seg" id="ct-store">
            <button data-v="browser" aria-pressed="false">Browser</button>
            <button data-v="cache" aria-pressed="true">Cache + TTL</button>
            <button data-v="db" aria-pressed="false">Database</button>
          </div>
        </div>
        <div>
          <div class="ctl-head"><label for="ct-ttl">Cache keeps carts for</label><output id="ct-ttl-out"></output></div>
          <input type="range" id="ct-ttl" min="1" max="7" step="1" value="3">
        </div>
        <div>
          <div class="ctl-head"><span>At checkout</span></div>
          <div class="seg" id="ct-check">
            <button data-v="on" aria-pressed="true">Re-check price and stock</button>
            <button data-v="off" aria-pressed="false">Trust the cart</button>
          </div>
        </div>
      </div>
      <div class="box">
        <h3>Try this</h3>
        <ul class="tips">
          <li>Store carts in the <b>Browser</b>. Every shopper who comes back on another device finds an empty cart.</li>
          <li>Use <b>Cache + TTL</b> at 1 day. Fast and small, but shoppers who return after a weekend lose their cart. 7 days keeps more carts in memory.</li>
          <li>Choose <b>Trust the cart</b>. Orders go through at last week's price or for items already sold out.</li>
        </ul>
      </div>
    </div>
  </div>`;

Syslab.markup["tix"] = `
  <div class="intro">
    <h2>Design ticket booking: two people, one seat</h2>
    <p>Hundreds of fans click on the same good seats in the same seconds, and paying takes a while. If the system only checks "is it free?" when you pick, two people can pay for one seat. Checking again at payment stops that, but someone has already paid and needs a refund. Holding the seat for a few minutes while you pay is what BookMyShow and Ticketmaster do.</p>
  </div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="tkCanvas" aria-label="Seat map showing free, held, being paid for, sold and double-sold seats, with a log of booking events"></canvas>
        <div class="stats">
          <div class="stat"><b id="tk-sold">–</b><span>Seats sold</span></div>
          <div class="stat"><b id="tk-double">–</b><span>Sold twice</span></div>
          <div class="stat"><b id="tk-refund">–</b><span>Paid, then refunded</span></div>
          <div class="stat"><b id="tk-held">–</b><span>Seats on hold now</span></div>
        </div>
      </div>
    </div>
    <div class="col">
      <div class="box controls">
        <div>
          <div class="ctl-head"><span>Protecting the seat</span></div>
          <div class="seg" id="tk-mode">
            <button data-v="none" aria-pressed="false">No lock</button>
            <button data-v="check" aria-pressed="false">Check at payment</button>
            <button data-v="hold" aria-pressed="true">Hold the seat</button>
          </div>
        </div>
        <div>
          <div class="ctl-head"><label for="tk-ttl">Hold lasts</label><output id="tk-ttl-out"></output></div>
          <input type="range" id="tk-ttl" min="3" max="30" step="1" value="10">
          <div class="hint">Paying takes 2 to 10 s; a quarter of buyers close the tab</div>
        </div>
        <div>
          <div class="ctl-head"><label for="tk-rate">Buyers per second</label><output id="tk-rate-out"></output></div>
          <input type="range" id="tk-rate" min="0.5" max="5" step="0.5" value="1.5">
        </div>
      </div>
      <div class="box">
        <h3>Try this</h3>
        <ul class="tips">
          <li>Choose <b>No lock</b>. Popular centre seats turn red: two fans paid for the same seat and one of them will be very unhappy at the door.</li>
          <li><b>Check at payment</b> never sells twice, but buyers lose the seat after paying and must be refunded.</li>
          <li>With <b>Hold the seat</b>, set the hold to 3 s. Slow payers lose their hold mid-payment. At 30 s, seats of people who left stay blocked for long.</li>
        </ul>
      </div>
    </div>
  </div>`;

Syslab.markup["logs"] = `
  <div class="intro">
    <h2>Design a logging system: ship, buffer, index, search</h2>
    <p>Every service writes log lines. An agent on each machine ships them to an indexer, which makes them searchable. On a normal day that is easy. During an incident, errors pour in exactly when engineers need to search them, and a pipeline without a buffer drops lines or falls behind. Logging everything at DEBUG makes it worse and costs a fortune in storage.</p>
  </div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="lgCanvas" aria-label="Services sending log lines through an agent, an optional Kafka buffer and an indexer, with a search box counting the errors found"></canvas>
        <div class="stats">
          <div class="stat"><b id="lg-found">–</b><span>Error lines you can search</span></div>
          <div class="stat"><b id="lg-lag">–</b><span>Search is behind by</span></div>
          <div class="stat"><b id="lg-drop">–</b><span>Error lines lost</span></div>
          <div class="stat"><b id="lg-gb">–</b><span>Storage per day</span></div>
        </div>
      </div>
    </div>
    <div class="col">
      <div class="box controls">
        <div class="btns"><button class="btn" id="lg-inc">Start an incident (10 s)</button></div>
        <div>
          <div class="ctl-head"><span>Agent ships logs from level</span></div>
          <div class="seg" id="lg-level">
            <button data-v="DEBUG" aria-pressed="false">DEBUG</button>
            <button data-v="INFO" aria-pressed="true">INFO</button>
            <button data-v="WARN" aria-pressed="false">WARN</button>
          </div>
        </div>
        <div>
          <div class="ctl-head"><span>Between agents and indexer</span></div>
          <div class="seg" id="lg-buf">
            <button data-v="kafka" aria-pressed="true">Kafka buffer</button>
            <button data-v="none" aria-pressed="false">Send directly</button>
          </div>
        </div>
        <div>
          <div class="ctl-head"><label for="lg-cap">Indexer capacity</label><output id="lg-cap-out"></output></div>
          <input type="range" id="lg-cap" min="300" max="3000" step="100" value="800">
          <div class="hint">Lines per second it can make searchable</div>
        </div>
      </div>
      <div class="box">
        <h3>Try this</h3>
        <ul class="tips">
          <li>Choose <b>Send directly</b>, then start an incident. The agents' small buffers overflow and most of the error lines you need are lost.</li>
          <li>Switch back to the <b>Kafka buffer</b>. Nothing is lost; search falls a few seconds behind and then catches up.</li>
          <li>Ship <b>DEBUG</b>. Storage jumps sevenfold and the indexer can never catch up. Raise its capacity, or keep DEBUG off in production.</li>
        </ul>
      </div>
    </div>
  </div>`;
