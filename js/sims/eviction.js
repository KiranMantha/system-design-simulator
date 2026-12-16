/* Cache eviction: six policies (LRU, LFU, FIFO, Random, SLRU, Optimal) fed the same request stream. */
(function (S) {
  var K = S.core, C = K.C, $ = K.qs;
  var POLICIES = [["lru", "LRU", "wire"], ["lfu", "LFU", "ok"], ["fifo", "FIFO", "signal"], ["random", "Random", "c-tls"], ["slru", "SLRU", "c-job"], ["opt", "Optimal", "muted"]];
  var REAL = POLICIES.filter(function (p) { return p[0] !== "opt"; });
  var HINT = { zipf: "A few items get most of the traffic, as in real sites.", scan: "Popular items, plus a batch job sweeping through one-off items 30% of the time.", shift: "Popular items, but which ones are popular changes every 10 s." };
  var LOOKAHEAD = 300, HIT_MS = 1, MISS_MS = 40;
  var plural = function (n, w) { return n + " " + w + (n === 1 ? "" : "s"); };

  // Zipf sampler: item 0 is the most popular. Binary search over the cumulative weights.
  function zipf(n, skew) {
    var cum = [], sum = 0;
    for (var i = 0; i < n; i++) { sum += 1 / Math.pow(i + 1, skew); cum.push(sum); }
    return function () { var r = Math.random() * sum, lo = 0, hi = n - 1; while (lo < hi) { var m = (lo + hi) >> 1; if (cum[m] < r) lo = m + 1; else hi = m; } return lo; };
  }

  function makeCache(policy, capacity, nextUse) {
    var c = { hits: 0, misses: 0, map: new Map(), tick: 0, lastEvicted: null, lastReason: "" }, prot = new Map(), protMax = Math.max(1, Math.floor(capacity * 0.8));
    function evict() {
      var key, why, ent;
      if (policy === "lru") { key = c.map.keys().next().value; why = "not used for " + plural(c.tick - c.map.get(key).last, "request"); }   // Map order = recency order
      else if (policy === "fifo") { key = c.map.keys().next().value; why = "oldest arrival (came " + plural(c.tick - c.map.get(key).born, "request") + " ago)"; }
      else if (policy === "lfu") {
        c.map.forEach(function (v, k) { if (!ent || v.n < ent.n || (v.n === ent.n && v.last < ent.last)) ent = { k: k, n: v.n, last: v.last }; });
        key = ent.k; why = "only " + plural(ent.n, "hit") + ", the fewest";
      } else if (policy === "slru") {
        var probation = Array.from(c.map.keys()).filter(function (k) { return !prot.has(k); });
        if (probation.length) { key = probation[0]; why = c.map.get(key).n <= 1 ? "asked for only once (still on probation)" : "least recently used on probation"; }
        else { key = prot.keys().next().value; prot.delete(key); why = "least recently used of the protected items"; }
      } else if (policy === "opt") {   // Belady: evict whatever is needed furthest in the future
        var best = null; c.map.forEach(function (v, k) { var d = nextUse(k); if (!best || d > best.d) best = { k: k, d: d }; });
        key = best.k; why = best.d === Infinity ? "never asked for again" : "next needed in " + plural(best.d, "request") + ", the latest of all";
      } else { var ks = Array.from(c.map.keys()); key = ks[Math.floor(Math.random() * ks.length)]; why = "picked at random"; }
      c.map.delete(key); prot.delete(key); c.lastReason = why; return key;
    }
    c.access = function (k) {
      c.tick++; c.lastEvicted = null; c.lastReason = "";
      var e = c.map.get(k);
      if (e) {
        c.hits++; e.n++; e.last = c.tick;
        if (policy === "lru") { c.map.delete(k); c.map.set(k, e); }
        if (policy === "slru") {
          c.map.delete(k); c.map.set(k, e);
          if (prot.has(k)) { prot.delete(k); prot.set(k, 1); }
          else { prot.set(k, 1); if (prot.size > protMax) { var d = prot.keys().next().value; prot.delete(d); var v = c.map.get(d); c.map.delete(d); c.map.set(d, v); } }   // protected overflow drops back to probation
        }
        return true;
      }
      c.misses++; if (c.map.size >= capacity) c.lastEvicted = evict();
      c.map.set(k, { n: 1, last: c.tick, born: c.tick }); return false;
    };
    c.keys = function () { return Array.from(c.map.keys()); };
    c.isProtected = function (k) { return prot.has(k); };
    c.hitRate = function () { return c.hits + c.misses ? c.hits / (c.hits + c.misses) : 0; };
    return c;
  }

  S.sims.ev = function () {
    var canvas = K.canvas($("#evCanvas")), chart = K.canvas($("#evChart")), ev = K.events("ev-events", "Nothing yet."), pick = zipf(120, 1.1);
    var e = { work: "zipf", size: 16, rate: 25, stepMode: false };
    var pct = function (v) { return Math.round(v * 100) + "%"; };
    function nextUse(k) { var i = e.future.indexOf(k); return i < 0 ? Infinity : i + 1; }
    function build() { e.caches = POLICIES.map(function (p) { return makeCache(p[0], e.size, nextUse); }); e.win = POLICIES.map(function () { return { h: 0, n: 0 }; }); }
    function gen(at) {
      if (e.work === "scan" && Math.random() < 0.3) return 1000 + e.scan++ % 400;    // one-off scan items are ids >= 1000
      if (e.work === "shift") return (pick() + Math.floor(at / 10) * 37) % 300;        // the popular set rotates every 10 s
      return pick();
    }
    function fill() { while (e.future.length < LOOKAHEAD) e.future.push(gen(e.t + e.future.length / Math.max(1, e.rate))); }
    var intro = function () { return { zipf: "Running: a few popular items get most requests. Watch which policy keeps the most hits.", scan: "Running with scans: watch the grey one-off items push popular ones out of LRU and FIFO.", shift: "Running: every 10 s different items become popular. Watch LFU fall behind." }[e.work]; };
    function reset() {
      Object.assign(e, { t: 0, accum: 0, acc: 0, scan: 0, lastShift: 0, recent: [], flash: POLICIES.map(function () { return new Map(); }), winT: 0, hist: [], last: null, future: [], lastReq: null, leader: null });
      build(); fill(); ev.items = []; ev.add(0, intro()); costTable(); stepReport();
    }
    function popular(k) { return k >= 1000 ? false : (e.work === "shift" ? ((k - Math.floor(e.t / 10) * 37) % 300 + 300) % 300 : k) < 10; }
    function request() {
      var k = e.future.shift(); fill(); e.recent.unshift({ k: k }); if (e.recent.length > 40) e.recent.pop();
      var res = e.caches.map(function (c, i) { var hit = c.access(k); e.win[i].n++; if (hit) e.win[i].h++; if (!e.stepMode) e.flash[i].set(k, { hit: hit, t: 0.6 }); return { hit: hit, evicted: c.lastEvicted, why: c.lastReason }; });
      e.lastReq = { k: k, res: res }; return res;
    }
    function tick(dt) {
      if (e.stepMode) return;
      e.t += dt;
      if (e.work === "shift") { var s = Math.floor(e.t / 10); if (s !== e.lastShift) { e.lastShift = s; ev.add(e.t, "The popular items just changed"); } }
      e.acc += e.rate * dt; var n = Math.floor(e.acc); e.acc -= n; for (var i = 0; i < n; i++) request();
      e.flash.forEach(function (m) { m.forEach(function (v, k) { v.t -= dt; if (v.t <= 0) m.delete(k); }); });
      e.winT += dt; if (e.winT >= 1) { e.winT -= 1; second(); }
    }
    function second() {
      var row = {}; POLICIES.forEach(function (p, i) { row[p[0]] = e.win[i].n ? e.win[i].h / e.win[i].n * 100 : null; });
      e.hist.push(row); if (e.hist.length > 60) e.hist.shift();
      var tail = e.hist.slice(-10);
      e.last = POLICIES.map(function (p) { var v = tail.filter(function (r) { return r[p[0]] != null; }); return v.length ? v.reduce(function (a, r) { return a + r[p[0]]; }, 0) / v.length / 100 : 0; });
      e.win = POLICIES.map(function () { return { h: 0, n: 0 }; }); costTable();
      if (e.hist.length >= 5) {
        var lead = 0; REAL.forEach(function (p, i) { if (e.last[i] > e.last[lead]) lead = i; });
        if (e.leader !== lead) { e.leader = lead; ev.add(e.t, REAL[lead][1] + " now keeps the most hits (" + pct(e.last[lead]) + " over the last 10 s); Optimal reaches " + pct(e.last[POLICIES.length - 1])); }
      }
    }
    function costTable() {
      $("#ev-cost-rate").textContent = String(e.rate);
      if (!e.last) { POLICIES.forEach(function (p) { K.stat("ev-" + p[0], "–"); }); $("#ev-cost").innerHTML = ""; return; }
      var best = Math.max.apply(null, e.last.slice(0, REAL.length));
      POLICIES.forEach(function (p, i) { K.stat("ev-" + p[0], pct(e.last[i]), p[0] !== "opt" && e.last[i] === best && best > 0 ? "good" : ""); });
      $("#ev-cost").innerHTML = POLICIES.map(function (p, i) {
        var h = e.last[i], db = e.rate * (1 - h), ms = h * HIT_MS + (1 - h) * (HIT_MS + MISS_MS);
        return "<tr" + (p[0] === "opt" ? ' class="muted"' : "") + '><th scope="row">' + p[1] + (p[0] === "opt" ? " (ceiling)" : "") + "</th><td>" + pct(h) + "</td><td>" + db.toFixed(1) + "</td><td>" + ms.toFixed(1) + " ms</td></tr>";
      }).join("");
    }
    var name = function (k) { return k >= 1000 ? "scan item s" + (k - 1000) : "item " + k; };
    function stepReport() {
      var box = $("#ev-steprep"); if (!e.stepMode) { box.innerHTML = ""; return; }
      if (!e.lastReq) { box.innerHTML = '<p class="hint">Press <b>Next request</b>.</p>'; return; }
      var r = e.lastReq;
      box.innerHTML = '<p class="ev-req">Request for <b>' + name(r.k) + "</b>" + (popular(r.k) ? " (popular)" : "") + '</p><table class="ev-cost"><thead><tr><th scope="col">Policy</th><th scope="col">Result</th><th scope="col">Threw out</th><th scope="col">Why</th></tr></thead><tbody>' +
        r.res.map(function (x, i) {
          return '<tr><th scope="row">' + POLICIES[i][1] + '</th><td class="' + (x.hit ? "ev-hit" : "ev-miss") + '">' + (x.hit ? "Hit" : "Miss") + "</td><td>" + (x.evicted == null ? (x.hit ? "–" : "nothing (there was room)") : name(x.evicted) + (popular(x.evicted) ? " <b>(popular!)</b>" : "")) + "</td><td>" + (x.evicted == null ? "" : x.why) + "</td></tr>";
        }).join("") + "</tbody></table>";
    }
    var hue = function (k) { var a = k * 47 % 360; return k >= 1000 ? C.muted : "hsl(" + a + " 60% 50%)"; };
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      ctx.textBaseline = "middle"; ctx.textAlign = "left"; ctx.font = "600 11.5px " + K.FONT; ctx.fillStyle = C.ink; ctx.fillText("Latest requests →", 10, 16);
      var cube = Math.max(10, Math.min(18, (w - 130) / 40));
      e.recent.forEach(function (r, i) {
        var x = 120 + i * (cube + 2); if (x + cube > w - 8) return;
        K.rrect(ctx, x, 7, cube, cube, 3); ctx.fillStyle = hue(r.k); ctx.globalAlpha = 1 - i / 45; ctx.fill();
        if (cube >= 14) { ctx.fillStyle = "#fff"; ctx.font = "700 8.5px " + K.FONT; ctx.textAlign = "center"; ctx.fillText(r.k >= 1000 ? "s" : String(r.k), x + cube / 2, 7 + cube / 2 + 0.5); ctx.textAlign = "left"; }
        ctx.globalAlpha = 1;
      });
      var top = 34, rowH = (h - top - 6) / POLICIES.length, labelW = K.clamp(w * 0.12, 52, 74), barW = K.clamp(w * 0.15, 56, 104), x0 = 10 + labelW, avail = w - x0 - barW - 20;
      var perRow = Math.min(e.size, Math.max(4, Math.floor(avail / 22))), lines = Math.ceil(e.size / perRow), g = Math.min(24, (rowH - 8) / lines - 3, avail / perRow - 3);
      var step = e.stepMode && e.lastReq ? e.lastReq.k : null;
      POLICIES.forEach(function (p, ci) {
        var y0 = top + ci * rowH, cache = e.caches[ci], keys = cache.keys();
        if (p[0] === "opt") { ctx.strokeStyle = C.line; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(8, y0 + 1); ctx.lineTo(w - 8, y0 + 1); ctx.stroke(); ctx.setLineDash([]); }
        ctx.fillStyle = C[p[2]]; ctx.font = "700 12px " + K.FONT; ctx.textAlign = "left"; ctx.fillText(p[1], 10, y0 + rowH / 2);
        for (var i = 0; i < e.size; i++) {
          var x = x0 + i % perRow * (g + 3), y = y0 + (rowH - lines * (g + 3)) / 2 + Math.floor(i / perRow) * (g + 3), k = keys[i];
          K.rrect(ctx, x, y, g, g, 4);
          if (k == null) { ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.stroke(); continue; }
          ctx.fillStyle = hue(k); ctx.fill();
          if (p[0] === "slru" && cache.isProtected(k)) { ctx.strokeStyle = C.ink; ctx.lineWidth = 1.5; ctx.stroke(); }   // framed = protected segment
          if (g >= 13) { ctx.fillStyle = "#fff"; ctx.font = "700 " + (g >= 20 ? 10 : 8.5) + "px " + K.FONT; ctx.textAlign = "center"; ctx.fillText(k >= 1000 ? "s" : String(k), x + g / 2, y + g / 2 + 0.5); ctx.textAlign = "left"; }
          if (popular(k)) { ctx.fillStyle = "#FFD447"; ctx.beginPath(); ctx.arc(x + g - 3, y + 3, 2.6, 0, Math.PI * 2); ctx.fill(); }
          var fl = e.flash[ci].get(k), sh = k === step ? e.lastReq.res[ci].hit : null;
          if (fl || sh != null) { var hit = fl ? fl.hit : sh; K.rrect(ctx, x - 1, y - 1, g + 2, g + 2, 5); ctx.lineWidth = 2.5; ctx.strokeStyle = hit ? C.ok : C.signal; ctx.globalAlpha = fl ? Math.min(1, fl.t / 0.3) : 1; ctx.stroke(); ctx.globalAlpha = 1; }
        }
        var rate = e.last ? e.last[ci] : 0, bx = w - barW - 10, by = y0 + rowH / 2 - 6;
        K.rrect(ctx, bx, by, barW, 12, 4); ctx.fillStyle = C.surface; ctx.fill(); ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.stroke();
        if (rate > 0) { K.rrect(ctx, bx, by, barW * rate, 12, 4); ctx.fillStyle = C[p[2]]; ctx.fill(); }
        ctx.textAlign = "right"; ctx.fillStyle = C.ink; ctx.font = "600 11px " + K.FONT; ctx.fillText(pct(rate), w - 10, by - 9);
      });
      var smooth = e.hist.map(function (_, i) {   // 5 s moving average for the chart
        var win = e.hist.slice(Math.max(0, i - 4), i + 1), o = {};
        POLICIES.forEach(function (p) { var v = win.filter(function (r) { return r[p[0]] != null; }); o[p[0]] = v.length ? v.reduce(function (a, r) { return a + r[p[0]]; }, 0) / v.length : 0; });
        return o;
      });
      K.chart(chart, smooth, { lines: POLICIES.map(function (p) { return { key: p[0], col: p[2] }; }), min: 100, fmt: function (v) { return Math.min(100, Math.round(v / 1.15)) + "%"; } });
    }
    function setStep(on) {
      e.stepMode = on; var b = $("#ev-stepmode"); b.setAttribute("aria-pressed", String(on)); b.textContent = on ? "Back to live stream" : "Go step by step"; $("#ev-step").disabled = !on;
      e.flash.forEach(function (m) { m.clear(); });
      if (on) { e.lastReq = null; ev.add(e.t, "Step by step: the stream is stopped. Each press sends one request to all six caches."); } else ev.add(e.t, "Live stream again.");
      stepReport();
    }
    $("#ev-stepmode").addEventListener("click", function () { setStep(!e.stepMode); });
    $("#ev-step").addEventListener("click", function () { if (e.stepMode) { request(); stepReport(); } });
    K.seg("ev-work", function (v) { e.work = v; $("#ev-work-hint").textContent = HINT[v]; if (e.caches) { e.future = []; fill(); ev.add(e.t, intro()); } });
    $("#ev-work-hint").textContent = HINT.zipf;
    K.range("ev-size", function (v) { return v + " items"; }, function (v) { e.size = v; if (e.caches) { build(); ev.add(e.t, "Caches rebuilt with room for " + v + " items"); } });
    K.range("ev-rate", function (v) { return v + " req/s"; }, function (v) { e.rate = v; costTable(); });
    $("#ev-reset").addEventListener("click", reset);
    reset();
    return function (dt) { K.step(e, tick, dt); draw(); };
  };
})(window.Syslab);
