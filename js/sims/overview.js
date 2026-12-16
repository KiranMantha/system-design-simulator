/* "The whole system" overview. 2D layered diagram: the original is a 3D orbit view, here it is a flat one. */
(function (S) {
  var K = S.core, C = K.C, $ = K.qs;
  function label(ctx, txt, x, y, o) { o = o || {}; ctx.fillStyle = o.col || C.muted; ctx.font = (o.w || 500) + " " + (o.size || 10) + "px " + K.FONT; ctx.textAlign = o.align || "center"; ctx.textBaseline = "middle"; ctx.fillText(txt, x, y, o.max); }
  S.markup["3d"] = `
  <div class="intro"><h2>The whole system in one picture</h2><p>A request can stop at the CDN, at the cache, or travel all the way to the database. Change what is switched on and watch where requests stop and what that does to the database and to waiting time.</p></div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="ovCanvas" aria-label="Layered backend: users, CDN, load balancer, app servers, cache, database with replicas, and a queue with workers. Coloured dots are requests moving between layers."></canvas>
        <div class="stats"><div class="stat"><b id="ov-ms">–</b><span>Average wait</span></div><div class="stat"><b id="ov-edge">–</b><span>Answered at the CDN</span></div><div class="stat"><b id="ov-cache">–</b><span>Answered by the cache</span></div><div class="stat"><b id="ov-db">–</b><span>Database load</span></div></div>
      </div>
    </div>
    <div class="col">
      <div class="box controls">
        <div class="btns"><button class="btn" id="ov-flood">Traffic spike</button></div>
        <div><div class="ctl-head"><label for="ov-rate">Requests per second</label><output id="ov-rate-out"></output></div><input type="range" id="ov-rate" min="50" max="1500" step="50" value="300"></div>
        <div><div class="ctl-head"><span>CDN</span></div><div class="seg" id="ov-cdn"><button data-v="on" aria-pressed="true">On</button><button data-v="off" aria-pressed="false">Off</button></div></div>
        <div><div class="ctl-head"><span>Cache</span></div><div class="seg" id="ov-cch"><button data-v="on" aria-pressed="true">On</button><button data-v="off" aria-pressed="false">Off</button></div></div>
        <div><div class="ctl-head"><span>Database replicas</span></div><div class="seg" id="ov-rep"><button data-v="1" aria-pressed="false">None</button><button data-v="3" aria-pressed="true">Two</button></div></div>
      </div>
      <div class="box"><h3>Try this</h3><ul class="tips"><li>Switch the <b>CDN</b> off: every request now reaches the app servers.</li><li>Set 1500 requests a second and switch the <b>Cache</b> off: the database load jumps to amber.</li><li>Now choose <b>None</b> for replicas: one database takes every read, goes red, and the wait climbs.</li><li>Press <b>Traffic spike</b> with everything on and see how much the layers absorb.</li></ul></div>
    </div>
  </div>`;
  var LAYERS = [["Users", "browsers"], ["CDN", "static + edge cache"], ["Load balancer", "spreads requests"], ["App servers", "business logic"], ["Cache", "hot data in memory"], ["Database", "primary + replicas"]];
  S.sims["3d"] = function () {
    var canvas = K.canvas($("#ovCanvas")), s = { accum: 0, rate: 300, boost: 0, cdn: true, cache: true, db: 3, dots: [], acc: 0, tot: 0, edge: 0, hit: 0, dbN: 0, ms: 0, load: 0 };
    var CAP = 280, EDGE = 0.6, HIT = 0.85;                                                         // reads one database node handles per second; share of requests the CDN answers; cache hit rate
    function spawn() {
      var r = Math.random(), stop;
      if (s.cdn && r < EDGE) stop = 1; else if (s.cache && Math.random() < HIT) stop = 4; else stop = 5;           // layer index where the request is answered
      s.dots.push({ t: 0, stop: stop, ms: 0 });
    }
    function tick(dt) {
      var rate = s.rate * (s.boost > 0 ? 3 : 1); s.boost = Math.max(0, s.boost - dt); s.acc += rate * dt;
      while (s.acc >= 1) { s.acc -= 1; spawn(); }
      var share = (s.cdn ? 1 - EDGE : 1) * (s.cache ? 1 - HIT : 1); s.load += (rate * share / (CAP * s.db) - s.load) * Math.min(1, dt * 2);
      var q = s.load > 1 ? 1 + (s.load - 1) * 6 : 1 / (1.05 - Math.min(s.load, 1) * 0.9);                  // waiting grows steeply past capacity
      s.dots.forEach(function (d) { d.t += dt * 1.6; });
      s.dots = s.dots.filter(function (d) { if (d.t < d.stop) return true; s.tot++; if (d.stop === 1) s.edge++; else if (d.stop === 4) s.hit++; else s.dbN++; d.done = true; return false; });
      var e = s.tot ? s.edge / s.tot : 0, c = s.tot ? s.hit / s.tot : 0, ms = 10 + (1 - e) * 40 + (1 - e - c) * 30 * q;
      s.ms += (ms - s.ms) * Math.min(1, dt * 2); if (s.tot > 400) { s.tot *= 0.5; s.edge *= 0.5; s.hit *= 0.5; s.dbN *= 0.5; }
      K.stat("ov-ms", s.ms.toFixed(0) + " ms", s.ms > 200 ? "bad" : s.ms > 80 ? "warn" : "good"); K.stat("ov-edge", Math.round(e * 100) + "%", "");
      K.stat("ov-cache", Math.round(c * 100) + "%", ""); K.stat("ov-db", Math.round(s.load * 100) + "%", s.load > 1 ? "bad" : s.load > 0.6 ? "warn" : "good");
    }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return; K.background(canvas);
      var n = LAYERS.length, small = w < 520, bw = Math.min(small ? w - 28 : 230, w - 28), bh = Math.min(46, (h - 20) / n - 10), gap = (h - 20 - n * bh) / (n - 1), cx = small ? w / 2 : w * 0.38, y = function (i) { return 10 + bh / 2 + i * (bh + gap); };
      for (var i = 0; i < n - 1; i++) { ctx.strokeStyle = C.line; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(cx, y(i) + bh / 2); ctx.lineTo(cx, y(i + 1) - bh / 2); ctx.stroke(); }
      LAYERS.forEach(function (L, i) {
        var off = (i === 1 && !s.cdn) || (i === 4 && !s.cache), bad = i === 5 && s.load > 1;
        K.rrect(ctx, cx - bw / 2, y(i) - bh / 2, bw, bh, 10); ctx.fillStyle = C.surface; ctx.globalAlpha = off ? 0.45 : 1; ctx.fill(); ctx.strokeStyle = bad ? C.bad : C.line; ctx.lineWidth = bad ? 2 : 1.2; ctx.stroke(); ctx.globalAlpha = 1;
        label(ctx, L[0] + (off ? " (off)" : ""), cx, y(i) - 6, { col: C.ink, w: 700, size: 11 }); label(ctx, L[1], cx, y(i) + 9, { size: 9 });
        if (i === 5) { var f = Math.min(1, s.load); ctx.fillStyle = C.panel; ctx.fillRect(cx - bw / 2 + 10, y(i) + bh / 2 - 7, bw - 20, 4); ctx.fillStyle = s.load > 1 ? C.bad : s.load > 0.6 ? C.signal : C.ok; ctx.fillRect(cx - bw / 2 + 10, y(i) + bh / 2 - 7, (bw - 20) * f, 4); }
      });
      if (!small) {                                                                                                  // side branch: replicas, and the queue with workers
        var rx = w * 0.74, d = s.db;
        for (var k = 0; k < 3; k++) { var px = rx - 62 + k * 62, active = k < d; K.rrect(ctx, px - 26, y(5) - 16, 52, 32, 8); ctx.fillStyle = C.surface; ctx.globalAlpha = active ? 1 : 0.35; ctx.fill(); ctx.strokeStyle = active ? (k ? C.wire : C.ok) : C.line; ctx.stroke(); ctx.globalAlpha = 1; label(ctx, k ? "replica" : "primary", px, y(5), { size: 9, col: C.ink }); }
        ctx.strokeStyle = C.line; ctx.beginPath(); ctx.moveTo(cx + bw / 2, y(5)); ctx.lineTo(rx - 90, y(5)); ctx.stroke();
        K.rrect(ctx, rx - 60, y(3) - 16, 120, 32, 8); ctx.fillStyle = C.surface; ctx.fill(); ctx.strokeStyle = C.line; ctx.stroke(); label(ctx, "queue → workers", rx, y(3), { size: 10, col: C.ink, w: 600 });
        ctx.beginPath(); ctx.moveTo(cx + bw / 2, y(3)); ctx.lineTo(rx - 60, y(3)); ctx.stroke(); label(ctx, "slow jobs go here", rx, y(3) + 28, { size: 9 });
      }
      s.dots.forEach(function (d) {                                                                                  // request dots: green at the CDN or cache, amber if they reach the database
        var seg = Math.min(Math.floor(d.t), n - 2), f = d.t - seg, py = y(seg) + (y(seg + 1) - y(seg)) * f, col = d.stop === 5 ? (s.load > 1 ? C.bad : C.signal) : C.ok;
        K.dot(ctx, { x: cx + ((d.stop * 7 + seg * 3) % 9 - 4) * 5, y: py }, 3, col, 0.9);
      });
    }
    K.range("ov-rate", function (v) { return v + "/s"; }, function (v) { s.rate = v; });
    K.seg("ov-cdn", function (v) { s.cdn = v === "on"; }); K.seg("ov-cch", function (v) { s.cache = v === "on"; }); K.seg("ov-rep", function (v) { s.db = +v; });
    $("#ov-flood").addEventListener("click", function () { s.boost = 5; });
    return function (dt) { K.step(s, tick, K.reduced ? dt * 0.6 : dt); draw(); };
  };
})(window.Syslab);
