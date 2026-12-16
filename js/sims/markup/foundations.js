/* Generated panel markup for the "foundations" topics (controls, stats, tips). */
window.Syslab = window.Syslab || {};
Syslab.markup = Syslab.markup || {};
Syslab.markup["cap"] = `
  <div class="intro">
    <h2>Back-of-the-envelope capacity planning</h2>
    <p>Interviews and real designs both start with rough numbers: how many requests per second, how much storage, how many machines. Move the inputs and every estimate, formula and the fleet drawing update together.</p>
  </div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="capCanvas" aria-label="Drawing of the server fleet the estimate needs"></canvas>
        <div class="stats">
          <div class="stat"><b id="cap-qps">–</b><span>Average requests / s</span></div>
          <div class="stat"><b id="cap-peak">–</b><span>Peak requests / s</span></div>
          <div class="stat"><b id="cap-store">–</b><span>Storage, all years</span></div>
          <div class="stat"><b id="cap-egress">–</b><span>Outgoing bandwidth</span></div>
          <div class="stat"><b id="cap-cache">–</b><span>Cache memory</span></div>
        </div>
      </div>
      <div class="box">
        <h3>The working, step by step</h3>
        <ol class="formula" id="cap-work"></ol>
      </div>
    </div>
    <div class="col">
      <div class="box controls">
        <div>
          <div class="ctl-head"><span>Start from a classic question</span></div>
          <div class="seg seg-wrap" id="cap-preset">
            <button data-v="shortener" aria-pressed="true">URL shortener</button><button data-v="social" aria-pressed="false">Social feed</button><button data-v="chat" aria-pressed="false">Chat app</button><button data-v="photos" aria-pressed="false">Photo sharing</button>
          </div>
        </div>
        <div><div class="ctl-head"><label for="cap-dau">Daily active users</label><output id="cap-dau-out"></output></div><input type="range" id="cap-dau" min="0" max="8" step="1" value="0"></div>
        <div><div class="ctl-head"><label for="cap-readsPerUser">Reads per user per day</label><output id="cap-readsPerUser-out"></output></div><input type="range" id="cap-readsPerUser" min="0" max="9" step="1" value="0"></div>
        <div><div class="ctl-head"><label for="cap-writesPerUser">Writes per user per day</label><output id="cap-writesPerUser-out"></output></div><input type="range" id="cap-writesPerUser" min="0" max="7" step="1" value="0"></div>
        <div><div class="ctl-head"><label for="cap-readBytes">Size of one read response</label><output id="cap-readBytes-out"></output></div><input type="range" id="cap-readBytes" min="0" max="8" step="1" value="0"></div>
        <div><div class="ctl-head"><label for="cap-writeBytes">Size of one stored write</label><output id="cap-writeBytes-out"></output></div><input type="range" id="cap-writeBytes" min="0" max="9" step="1" value="0"></div>
        <div><div class="ctl-head"><label for="cap-years">Keep data for</label><output id="cap-years-out"></output></div><input type="range" id="cap-years" min="1" max="10" step="1" value="5"></div>
        <div><div class="ctl-head"><label for="cap-repl">Copies of each item</label><output id="cap-repl-out"></output></div><input type="range" id="cap-repl" min="1" max="5" step="1" value="3"></div>
        <div><div class="ctl-head"><label for="cap-peak-f">Peak ÷ average traffic</label><output id="cap-peak-f-out"></output></div><input type="range" id="cap-peak-f" min="1" max="6" step=".5" value="3"></div>
        <div><div class="ctl-head"><label for="cap-serverQps">Requests one app server handles</label><output id="cap-serverQps-out"></output></div><input type="range" id="cap-serverQps" min="0" max="7" step="1" value="0"></div>
      </div>
      <div class="box">
        <h3>Latency numbers to remember</h3>
        <div class="lat" id="cap-lat"></div>
        <p class="hint">Rough orders of magnitude for modern hardware; real values vary.</p>
      </div>
    </div>
  </div>`;

Syslab.markup["net"] = `
  <div class="intro">
    <h2>Everything that happens before the first byte</h2>
    <p>DNS lookup, TCP handshake, TLS, then the request itself. Each arrow is a packet crossing the network, so distance multiplies everything.</p>
  </div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="netCanvas" aria-label="Animated diagram of packets between browser, DNS servers and web server"></canvas>
        <div class="stats">
          <div class="stat"><b id="n-ttfb">–</b><span>Time to first byte</span></div>
          <div class="stat"><b id="n-trips">–</b><span>Round trips to server</span></div>
          <div class="stat"><b id="n-dns">–</b><span>DNS lookup</span></div>
          <div class="stat"><b id="n-setup">–</b><span>Connection setup</span></div>
        </div>
      </div>
      <div class="box">
        <h3>Where the time goes</h3>
        <div class="wf-track"><div class="wf" id="wf"></div></div>
        <div class="wf-scale"><span>0</span><span>1.5 s</span></div>
        <div class="legend" id="wf-legend"></div>
      </div>
      <div class="box">
        <h3>Packet by packet</h3>
        <ol class="steps" id="n-log"></ol>
      </div>
    </div>
    <div class="col">
      <div class="box controls">
        <div>
          <div class="ctl-head"><label for="n-rtt">Distance to server (round trip)</label><output id="n-rtt-out"></output></div>
          <input type="range" id="n-rtt" min="10" max="300" step="5" value="80">
          <div class="hint" id="n-rtt-hint"></div>
        </div>
        <div>
          <div class="ctl-head"><span>Where DNS finds the address</span></div>
          <div class="seg" id="n-dns-seg">
            <button data-v="browser" aria-pressed="false">Browser cache</button>
            <button data-v="resolver" aria-pressed="false">Resolver cache</button>
            <button data-v="full" aria-pressed="true">Full lookup</button>
          </div>
        </div>
        <div>
          <div class="ctl-head"><span>Protocol</span></div>
          <div class="seg" id="n-proto-seg">
            <button data-v="h11" aria-pressed="false">HTTP/1.1 + TLS 1.2</button>
            <button data-v="h2" aria-pressed="true">HTTP/2 + TLS 1.3</button>
            <button data-v="h3" aria-pressed="false">HTTP/3 (QUIC)</button>
          </div>
        </div>
        <label class="toggle">Reuse an open connection (keep-alive)<input type="checkbox" id="n-reuse"></label>
        <div>
          <div class="ctl-head"><label for="n-srv">Server processing time</label><output id="n-srv-out"></output></div>
          <input type="range" id="n-srv" min="0" max="500" step="10" value="50">
        </div>
        <div class="btns"><button class="btn" id="n-go">Send request</button></div>
      </div>
      <div class="box">
        <h3>Try this</h3>
        <ul class="tips">
          <li>Set distance to <b>250 ms</b> and compare HTTP/1.1 with HTTP/3. Count the round trips.</li>
          <li>Turn on <b>keep-alive</b>: the second request on a connection skips every handshake.</li>
          <li>A full DNS lookup costs more than the server’s own work in many setups. That’s why DNS caching matters.</li>
        </ul>
      </div>
    </div>
  </div>`;
