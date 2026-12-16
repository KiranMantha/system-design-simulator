/* Generated panel markup for the "apis" topics (controls, stats, tips). */
window.Syslab = window.Syslab || {};
Syslab.markup = Syslab.markup || {};
Syslab.markup["apis"] = `
  <div class="intro"><h2>REST vs GraphQL vs gRPC: one screen, three APIs</h2><p>A phone opens a profile screen: the user, their latest posts and each post's author. With <b>REST</b> the app calls one URL per resource, so it waits for the user, then the posts, then every author, and each reply carries every field. <b>GraphQL</b> lets the app ask for exactly the fields it needs in one request, but the server can quietly run one database query per author (the <b>N+1 problem</b>). <b>gRPC</b> sends one purpose-built call in compact binary protobuf, which is great between services but needs a proxy in the browser.</p></div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="ayCanvas" aria-label="The phone on the left sends requests to the API server in the middle, which queries the database on the right. Each request is a line; the number of lines and the bytes on each show how chatty each API style is"></canvas>
        <div class="stats"><div class="stat"><b id="ay-ms">–</b><span>Time to show the screen</span></div><div class="stat"><b id="ay-req">–</b><span>Requests from the phone</span></div><div class="stat"><b id="ay-kb">–</b><span>Data downloaded</span></div><div class="stat"><b id="ay-db">–</b><span>Database queries</span></div></div>
      </div>
      <div class="box"><h3>What just happened</h3><ul class="events" id="ay-events"></ul></div>
    </div>
    <div class="col">
      <div class="box controls">
        <div><div class="ctl-head"><span>API style</span></div><div class="seg" id="ay-style"><button data-v="rest" aria-pressed="true">REST</button><button data-v="graphql" aria-pressed="false">GraphQL</button><button data-v="grpc" aria-pressed="false">gRPC</button></div></div>
        <div><div class="ctl-head"><label for="ay-n">Posts on the screen</label><output id="ay-n-out"></output></div><input type="range" id="ay-n" min="1" max="100" step="1" value="20"><div class="hint">each with its author</div></div>
        <div><div class="ctl-head"><label for="ay-rtt">Network round trip</label><output id="ay-rtt-out"></output></div><input type="range" id="ay-rtt" min="10" max="400" step="10" value="120"><div class="hint">ms, phone to server (4G is about 100 ms)</div></div>
        <label class="toggle">GraphQL DataLoader (batch the author lookups)<input type="checkbox" id="ay-dl"></label>
      </div>
      <div class="box"><h3>Try this</h3><ul class="tips"><li>Start with <b>REST</b>: 22 requests in three waves, and about 70% of the bytes are fields the screen never shows.</li><li>Switch to <b>GraphQL</b>. One round trip and a third of the data, but look at the database: one query per author.</li><li>Turn on <b>DataLoader</b>. The 20 author lookups become one batched query.</li><li>Try <b>gRPC</b>: the smallest payload, but browsers cannot call it directly, and POST-style calls do not cache at a CDN the way REST GETs do.</li></ul></div>
    </div>
  </div>`;

Syslab.markup["pagin"] = `
  <div class="intro"><h2>Offset vs cursor pagination: why page 50,000 is slow</h2><p>A feed or an admin table shows 20 rows at a time. <b>Offset pagination</b> (<code>LIMIT 20 OFFSET 40</code>) is simple and lets users jump to any page, but the database still walks past every skipped row, so deep pages get slower and slower. If new rows arrive while someone is paging, items repeat; if rows are deleted, items are skipped. <b>Cursor pagination</b> (also called keyset) remembers the last row seen and asks for <code>WHERE id &lt; last_id LIMIT 20</code>: one index seek, the same speed on every page, and no repeats, but no jumping to page 4,000.</p></div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="pnCanvas" aria-label="A long strip of table rows. Rows the database reads and throws away are shaded amber; the 20 rows returned are green. With a cursor only the returned rows are touched"></canvas>
        <div class="stats"><div class="stat"><b id="pn-rows">–</b><span>Rows the database reads</span></div><div class="stat"><b id="pn-ms">–</b><span>Query time</span></div><div class="stat"><b id="pn-dup">–</b><span>Repeated items on the next page</span></div><div class="stat"><b id="pn-skip">–</b><span>Items skipped</span></div></div>
      </div>
      <div class="box"><h3>What just happened</h3><ul class="events" id="pn-events"></ul></div>
    </div>
    <div class="col">
      <div class="box controls">
        <div><div class="ctl-head"><span>Pagination</span></div><div class="seg" id="pn-mode"><button data-v="offset" aria-pressed="true">Offset (page number)</button><button data-v="cursor" aria-pressed="false">Cursor (after id)</button></div></div>
        <div><div class="ctl-head"><label for="pn-page">Page</label><output id="pn-page-out"></output></div><input type="range" id="pn-page" min="1" max="100000" step="1" value="1"><div class="hint">20 rows a page, 10 million rows, newest first</div></div>
        <div><div class="ctl-head"><label for="pn-ins">New rows added while reading</label><output id="pn-ins-out"></output></div><input type="range" id="pn-ins" min="0" max="30" step="1" value="0"><div class="hint">between two page loads</div></div>
        <div><div class="ctl-head"><label for="pn-del">Rows deleted while reading</label><output id="pn-del-out"></output></div><input type="range" id="pn-del" min="0" max="30" step="1" value="0"></div>
      </div>
      <div class="box"><h3>Try this</h3><ul class="tips"><li>With <b>Offset</b>, drag the page to 50,000. The database reads a million rows to return 20, and the query takes half a second.</li><li>Add 5 new rows between page loads. The next page starts with 5 items the user has already seen.</li><li>Switch to <b>Cursor</b>. Every page costs one index seek, and new or deleted rows do not shift anything.</li><li>The price: a cursor cannot jump to page 4,000, which is fine for feeds and infinite scroll, less so for numbered admin tables.</li></ul></div>
    </div>
  </div>`;

Syslab.markup["hcache"] = `
  <div class="intro"><h2>HTTP caching: Cache-Control, ETag and 304 Not Modified</h2><p>The fastest request is the one the browser never sends. <b>Cache-Control: max-age</b> tells the browser it may reuse its copy for a while without asking, so repeat visits cost nothing, but a change made meanwhile is not seen until the copy expires. <b>no-cache</b> means "ask first": the browser sends the copy's <b>ETag</b> and the server answers <b>304 Not Modified</b> (a few hundred bytes) if nothing changed, or the full file if it did. With no caching headers at all, every visit downloads everything again.</p></div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="hcCanvas" aria-label="A timeline of a user's visits. Each visit is a mark: grey served from the browser cache, green a small 304 answer, amber a full download, red a stale copy shown after the file changed"></canvas>
        <div class="stats"><div class="stat"><b id="hc-ms">–</b><span>Wait per visit</span></div><div class="stat"><b id="hc-kb">–</b><span>Downloaded per visit</span></div><div class="stat"><b id="hc-srv">–</b><span>Visits that reach the server</span></div><div class="stat"><b id="hc-stale">–</b><span>Visits showing an old version</span></div></div>
      </div>
      <div class="box"><h3>What just happened</h3><ul class="events" id="hc-events"></ul></div>
    </div>
    <div class="col">
      <div class="box controls">
        <div><div class="ctl-head"><span>Cache-Control</span></div><div class="seg" id="hc-pol"><button data-v="none" aria-pressed="true">no-store</button><button data-v="no-cache" aria-pressed="false">no-cache</button><button data-v="max-age" aria-pressed="false">max-age</button></div></div>
        <div><div class="ctl-head"><label for="hc-age">max-age</label><output id="hc-age-out"></output></div><input type="range" id="hc-age" min="10" max="86400" step="10" value="300"><div class="hint">seconds the browser may reuse its copy</div></div>
        <label class="toggle">Send an ETag (enables 304 Not Modified)<input type="checkbox" id="hc-etag" checked></label>
        <div><div class="ctl-head"><label for="hc-vis">Visits per hour</label><output id="hc-vis-out"></output></div><input type="range" id="hc-vis" min="1" max="60" step="1" value="6"><div class="hint">by one returning user</div></div>
        <div><div class="ctl-head"><label for="hc-chg">Changes per day</label><output id="hc-chg-out"></output></div><input type="range" id="hc-chg" min="0" max="48" step="1" value="4"><div class="hint">how often the file is updated</div></div>
      </div>
      <div class="box"><h3>Try this</h3><ul class="tips"><li>Start with <b>no-store</b>: every visit downloads 200 KB again.</li><li>Switch to <b>no-cache</b>. Every visit still asks, but most answers are a tiny 304. Untick ETag and every answer is the full file again.</li><li>Try <b>max-age</b> 3600. Visits are instant with no request at all, but a few show a version that has already changed.</li><li>Real sites mix both: fingerprinted files (app.3f9a.js) get max-age of a year because their name changes with their content; the HTML gets no-cache.</li></ul></div>
    </div>
  </div>`;

Syslab.markup["hooks"] = `
  <div class="intro"><h2>Webhooks: retries, duplicates and signatures</h2><p>A <b>webhook</b> is a server calling your server when something happens: a payment succeeds, a parcel ships, a pull request is merged. The sender cannot know whether you were up, so it <b>retries</b>. Too few retries lose events during an outage; retries on a fixed schedule all land together when you come back; <b>exponential backoff with jitter</b> spreads them out over hours. A slow answer looks like a failure, so the same event can arrive twice, and your handler must be <b>idempotent</b>. Anyone can POST to a public URL, so the sender <b>signs</b> each request (HMAC) and you check it.</p></div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="wkCanvas" aria-label="A sender on the left posts events to your receiver on the right. While the receiver is down, events bounce back and wait to be retried; red events are lost for good, purple ones are forged requests from an attacker"></canvas>
        <div class="stats"><div class="stat"><b id="wk-lost">–</b><span>Events lost in the outage</span></div><div class="stat"><b id="wk-peak">–</b><span>Peak load when you come back</span></div><div class="stat"><b id="wk-dup">–</b><span>Events applied twice per hour</span></div><div class="stat"><b id="wk-forge">–</b><span>Forged events accepted</span></div></div>
      </div>
      <div class="box"><h3>What just happened</h3><ul class="events" id="wk-events"></ul></div>
    </div>
    <div class="col">
      <div class="box controls">
        <div><div class="ctl-head"><span>Sender retries</span></div><div class="seg" id="wk-ret"><button data-v="none" aria-pressed="false">None</button><button data-v="fixed" aria-pressed="false">Every minute, 5 tries</button><button data-v="backoff" aria-pressed="true">Backoff + jitter</button></div></div>
        <div><div class="ctl-head"><label for="wk-down">Your receiver is down for</label><output id="wk-down-out"></output></div><input type="range" id="wk-down" min="1" max="600" step="1" value="30"><div class="hint">minutes</div></div>
        <label class="toggle">Receiver is slow (20% of answers time out)<input type="checkbox" id="wk-slow"></label>
        <label class="toggle">Dedupe by event id (idempotent handler)<input type="checkbox" id="wk-idem"></label>
        <label class="toggle">Check the HMAC signature<input type="checkbox" id="wk-sig" checked></label>
        <div class="btns"><button class="btn" id="wk-attack">Attacker posts 50 fake "payment succeeded" events</button></div>
      </div>
      <div class="box"><h3>Try this</h3><ul class="tips"><li>Pick <b>None</b> and a 30-minute outage: 3,000 events are gone, and nobody tells you.</li><li>Pick <b>Every minute, 5 tries</b>. A 4-minute blip is fine, but all the retries hit you in the same minute you come back. At 30 minutes most events are lost.</li><li>Pick <b>Backoff + jitter</b> and a 10-hour outage. Nothing is lost and the backlog trickles in.</li><li>Turn on the slow receiver. Timed-out events are sent again; without deduping by event id, orders get shipped twice.</li><li>Untick the signature and press the attack button.</li></ul></div>
    </div>
  </div>`;

Syslab.markup["geo"] = `
  <div class="intro"><h2>GeoDNS vs anycast: sending users to the nearest region</h2><p>Users in Mumbai, Frankfurt and Virginia should each reach a nearby data centre, and move elsewhere when one fails. <b>GeoDNS</b> answers the DNS lookup with the IP of the closest healthy region. It is easy to run, but failover waits for the health check and for every cached DNS answer to expire (the <b>TTL</b>), and some resolvers keep answers far longer than told. <b>Anycast</b> announces the same IP from every region; internet routing (BGP) carries each user to the nearest one, and when a region withdraws its route, traffic shifts in seconds without any DNS change. CDNs and DNS providers run on anycast.</p></div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="grCanvas" aria-label="Three user groups (India, Europe, US) and three regions. Lines show which region each group is sent to and the round-trip time. Take Mumbai down to see how long India's users keep going to it"></canvas>
        <div class="stats"><div class="stat"><b id="gr-rtt">–</b><span>Average round trip</span></div><div class="stat"><b id="gr-fo">–</b><span>Time to move traffic off a dead region</span></div><div class="stat"><b id="gr-stuck">–</b><span>Users still sent to it after 5 min</span></div><div class="stat"><b id="gr-n">–</b><span>Regions serving</span></div></div>
      </div>
      <div class="box"><h3>What just happened</h3><ul class="events" id="gr-events"></ul></div>
    </div>
    <div class="col">
      <div class="box controls">
        <div class="btns"><button class="btn" id="gr-kill">Take Mumbai down</button></div>
        <div><div class="ctl-head"><span>Routing</span></div><div class="seg" id="gr-mode"><button data-v="single" aria-pressed="false">One region</button><button data-v="geodns" aria-pressed="true">GeoDNS</button><button data-v="anycast" aria-pressed="false">Anycast</button></div></div>
        <div><div class="ctl-head"><label for="gr-ttl">DNS TTL</label><output id="gr-ttl-out"></output></div><input type="range" id="gr-ttl" min="5" max="3600" step="5" value="300"><div class="hint">seconds resolvers may cache the answer</div></div>
        <div><div class="ctl-head"><label for="gr-hc">Health check interval</label><output id="gr-hc-out"></output></div><input type="range" id="gr-hc" min="5" max="120" step="5" value="30"><div class="hint">seconds to notice a dead region</div></div>
      </div>
      <div class="box"><h3>Try this</h3><ul class="tips"><li>Pick <b>One region</b>: users in the US wait 220 ms per round trip, and a region outage is a full outage.</li><li>Pick <b>GeoDNS</b> and take Mumbai down. With a 300 s TTL, India's users keep hitting the dead region for five and a half minutes.</li><li>Lower the TTL to 60 s. Failover is faster, but resolvers that ignore TTLs still strand some users, and DNS traffic goes up.</li><li>Pick <b>Anycast</b>. The route is withdrawn and BGP moves everyone in about 30 seconds, whatever the TTL.</li></ul></div>
    </div>
  </div>`;
