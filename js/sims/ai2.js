/* AI topics, part 2: RAG, LLM serving and AI cost. */
(function (S) {
  var K = S.core, C = K.C, $ = K.qs, num = K.num, ms = K.ms;
  function label(ctx, txt, x, y, o) { o = o || {}; ctx.fillStyle = o.col || C.muted; ctx.font = (o.w || 500) + " " + (o.size || 10) + "px " + K.FONT; ctx.textAlign = o.align || "left"; ctx.textBaseline = o.base || "middle"; ctx.fillText(txt, x, y); }
  var PRICE = { large: { in: 3, out: 15 }, small: { in: 0.25, out: 1.25 } };            // $ per million tokens
  var usd = function (n) { return n >= 1e3 ? "$" + Math.round(n).toLocaleString("en-US") : "$" + n.toFixed(n < 10 ? 2 : 0); };

  // ---- RAG: paste retrieved chunks into the prompt, and what that does to answers ----
  function rag(o) {
    var tooSmall = o.chunk < 120 ? (120 - o.chunk) / 240 : 0, pHit = Math.max(0.05, 0.62 - o.chunk / 2500), hit = o.useRag ? (1 - Math.pow(1 - pHit, o.k)) * (1 - tooSmall) : 0;      // chance the right chunk is among the top k
    var ctx = 50 + (o.useRag ? o.k * o.chunk : 0), lost = ctx > 6000 ? Math.min(0.35, (ctx - 6000) / 30000) : 0, correct, outdated = 0;
    if (o.useRag) { correct = hit * (1 - lost) * (o.fresh ? 1 : 0.35); outdated = !o.fresh ? hit * (1 - lost) * 0.65 : 0; } else correct = 0.25;       // without retrieval the model only guesses from memory
    correct = Math.max(0, Math.min(1, correct));
    var madeUp = Math.max(0, 1 - correct - outdated - (o.useRag ? (1 - hit) * 0.45 : 0)), unsure = Math.max(0, 1 - correct - outdated - madeUp);
    return { hit: hit, ctx: ctx, correct: correct, outdated: outdated, madeUp: madeUp, unsure: unsure, costPer1k: 1000 * (ctx * PRICE.large.in + 150 * PRICE.large.out) / 1e6, latencyMs: (o.useRag ? 60 : 0) + ctx * 0.05 + 150 * 20, lost: lost };
  }
  S.sims.rag = function () {
    var canvas = K.canvas($("#rgCanvas")), ev = K.events("rg-events", "RAG on: 4 chunks of 300 tokens per question."), o = { on: true, k: 4, chunk: 300, fresh: true, t: 0 };
    var P = function () { return rag({ useRag: o.on, k: o.k, chunk: o.chunk, fresh: o.fresh }); };
    function show(msg) {
      var e = P(), bad = e.madeUp + e.outdated; K.stat("rg-ok", Math.round(e.correct * 100) + "%", e.correct > 0.8 ? "good" : e.correct > 0.5 ? "warn" : "bad"); K.stat("rg-bad", Math.round(bad * 100) + "%", bad > 0.3 ? "bad" : bad > 0.1 ? "warn" : "good");
      K.stat("rg-ctx", num(e.ctx) + " tokens", e.ctx > 6000 ? "bad" : e.ctx > 3000 ? "warn" : "good"); K.stat("rg-cost", "$" + e.costPer1k.toFixed(e.costPer1k < 10 ? 2 : 0)); if (msg) ev.add(0, msg);
    }
    function draw(dt) {
      o.t += dt || 0; var ctx = canvas.ctx, w = canvas.w; if (!w) return;
      K.background(canvas);
      var r = P(), pad = 12, small = w < 560, steps = o.on ? ["Question", "Embed", "Vector DB", small ? "Top " + o.k : "Top " + o.k + " chunks", "Prompt", "Model", "Answer"] : ["Question", "Prompt", "Model", "Answer"];
      var per = small ? Math.min(4, steps.length) : steps.length, bw = (w - pad * 2 - (per - 1) * 10) / per, bh = 34, lines = Math.ceil(steps.length / per);
      steps.forEach(function (s, i) {
        var col = i % per, row = Math.floor(i / per), x = pad + col * (bw + 10), y = pad + row * (bh + 16);
        K.rrect(ctx, x, y, bw, bh, 8); ctx.fillStyle = s === "Vector DB" ? (o.fresh ? C["c-tcp"] : C.signal) : s === "Model" ? C["c-tls"] : C.surface; ctx.globalAlpha = 0.9; ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = C.line; ctx.stroke();
        label(ctx, s, x + bw / 2, y + bh / 2, { w: 600, size: 11, col: C.ink, align: "center" });
        if (i < steps.length - 1 && col < per - 1) { var u = (o.t * 0.6 + i * 0.15) % 1; ctx.fillStyle = C.ok; ctx.beginPath(); ctx.arc(x + bw + 5, y + bh / 2, 2.5 + Math.sin(u * 6.28), 0, 7); ctx.fill(); }
      });
      var by = pad + lines * (bh + 16) + 24, bar = 26, tw = w - pad * 2, x = pad;
      label(ctx, "1,000 questions: what the answers look like", pad, by - 10);
      [["Correct", r.correct, C.ok], ["Outdated", r.outdated, C.signal], ["Made up", r.madeUp, C.bad], ["\"I don't know\"", r.unsure, C.muted]].forEach(function (b) {
        var bw2 = tw * b[1]; if (bw2 < 1) return; ctx.fillStyle = b[2]; ctx.fillRect(x, by, bw2, bar); if (bw2 > 60) label(ctx, b[0] + " " + Math.round(b[1] * 100) + "%", x + 6, by + bar / 2, { w: 600, size: 11, col: C.paper }); x += bw2;
      });
      label(ctx, "Answer time about " + ms(r.latencyMs) + " · prompt " + num(r.ctx) + " tokens" + (r.lost ? " · long prompt: facts in the middle get missed" : ""), pad, by + bar + 16);
    }
    $("#rg-on").addEventListener("change", function (e) { o.on = e.target.checked; show(o.on ? "Retrieval on: the closest chunks are pasted into the prompt." : "Retrieval off: the model answers from memory and invents what it does not know."); });
    $("#rg-fresh").addEventListener("change", function (e) { o.fresh = e.target.checked; show(o.fresh ? "Index rebuilt from the current documents." : "The policy changed last week but the index still has the old chunks."); });
    K.range("rg-k", String, function (v) { o.k = v; show(); }); K.range("rg-chunk", function (v) { return v + " tokens"; }, function (v) { o.chunk = v; show(); });
    show();
    return function (dt) { draw(dt); };
  };

  // ---- LLM serving: GPU memory, batching, KV cache and streaming ----
  function serving(o) {
    var gpuGB = 80, modelGB = 16, kvMBPerTok = 0.125, free = Math.max(0, (gpuGB - modelGB) * 1024), perSeq = (o.ctx + 300) * kvMBPerTok, maxSeqs = Math.max(0, Math.floor(free / perSeq)), eff = Math.max(0, Math.min(o.batch, maxSeqs));       // KV memory caps the batch
    var outTok = 300, step = eff ? (22 + 0.35 * eff) * (o.kvCache ? 1 : 1 + (o.ctx + outTok / 2) / 400) : Infinity, prefill = o.ctx * 0.08, write = outTok * step, cap = eff ? eff / ((prefill + write) / 1000) : 0, util = cap ? o.rps / cap : Infinity;
    var wait = util < 1 ? (prefill + write) * util / (2 * (1 - util)) / Math.max(1, eff) : Infinity, ttft = util < 1 ? wait + prefill + step : Infinity, total = util < 1 ? wait + prefill + write : Infinity;
    return { maxSeqs: maxSeqs, eff: eff, stepMs: step, prefillMs: prefill, capacity: cap, util: util, ttftMs: ttft, totalMs: total, seenMs: o.streaming ? ttft : total, rejected: util > 1 ? 1 - cap / o.rps : 0, oom: o.batch > maxSeqs };
  }
  S.sims.llmsv = function () {
    var canvas = K.canvas($("#gsCanvas")), ev = K.events("gs-events", "One GPU, batch 16, 2,000-token prompts, 1 request per second."), s = { batch: 16, ctx: 2000, rps: 1, kv: true, stream: true, t: 0 };
    var P = function () { return serving({ batch: s.batch, ctx: s.ctx, rps: s.rps, kvCache: s.kv, streaming: s.stream }); }, show1 = function (t) { return isFinite(t) ? ms(t) : "overloaded"; };
    function show(msg) {
      var e = P(); K.stat("gs-cap", e.capacity.toFixed(e.capacity < 10 ? 1 : 0), e.util > 1 ? "bad" : e.util > 0.8 ? "warn" : "good"); K.stat("gs-ttft", show1(e.ttftMs), !isFinite(e.ttftMs) || e.ttftMs > 3000 ? "bad" : e.ttftMs > 1000 ? "warn" : "good");
      K.stat("gs-total", show1(e.totalMs), !isFinite(e.totalMs) || e.totalMs > 3e4 ? "bad" : ""); K.stat("gs-seen", show1(e.seenMs), !isFinite(e.seenMs) || e.seenMs > 5000 ? "bad" : e.seenMs > 1500 ? "warn" : "good");
      if (msg) ev.add(0, msg); else if (e.oom) ev.add(0, "KV cache memory fits only " + e.maxSeqs + " requests of this length, so the batch is capped at " + e.eff + "."); else if (e.util > 1) ev.add(0, "Traffic is above capacity: about " + Math.round(e.rejected * 100) + "% of requests are rejected or time out.");
    }
    function draw(dt) {
      s.t += dt || 0; var ctx = canvas.ctx, w = canvas.w; if (!w) return;
      K.background(canvas);
      var o = P(), pad = 12, tw = w - pad * 2, total = 80, y = pad + 16, bh = 34;
      label(ctx, "GPU memory (80 GB)", pad, y - 4, { base: "bottom" }); K.rrect(ctx, pad, y, tw, bh, 6); ctx.fillStyle = C.line; ctx.globalAlpha = 0.35; ctx.fill(); ctx.globalAlpha = 1;
      var wd = tw * 16 / total; ctx.fillStyle = C["c-tls"]; ctx.fillRect(pad, y, wd, bh);
      var gb = (s.ctx + 300) * 0.125 / 1024, n = Math.min(o.eff, 120);
      for (var i = 0; i < n; i++) { var x = pad + wd + i * tw * gb / total; if (x > pad + tw) break; ctx.fillStyle = i % 2 ? C.ok : C["c-tcp"]; ctx.fillRect(x, y, Math.max(1, tw * gb / total - 1), bh); }
      label(ctx, "Weights 16 GB", pad + 6, y + bh / 2, { w: 600, size: 11, col: C.paper });
      label(ctx, "KV cache: " + o.eff + " request" + (o.eff === 1 ? "" : "s") + " × " + gb.toFixed(2) + " GB" + (o.oom ? " (room for only " + o.maxSeqs + ")" : ""), pad, y + bh + 6, { col: C.ink, base: "top" });
      var y2 = y + bh + 40; label(ctx, "One request, from send to full answer", pad, y2, { base: "top" });
      var ry = y2 + 18, rh = 22;
      if (!isFinite(o.totalMs)) { label(ctx, "Overloaded: requests queue up and time out.", pad, ry + 4, { w: 600, size: 12, col: C.bad, base: "top" }); return; }
      var segs = [["Queue", o.ttftMs - o.prefillMs - o.stepMs, C.signal], ["Read prompt", o.prefillMs, C["c-tcp"]], ["Write answer", o.totalMs - o.ttftMs + o.stepMs, C.ok]], x2 = pad, tot = Math.max(1, o.totalMs);
      segs.forEach(function (g) { var sw = Math.max(g[1] > 0 ? 2 : 0, tw * g[1] / tot); ctx.fillStyle = g[2]; ctx.fillRect(x2, ry, sw, rh); if (sw > 70) label(ctx, g[0] + " " + ms(g[1]), x2 + 5, ry + rh / 2, { w: 600, col: C.paper }); x2 += sw; });
      var fx = pad + tw * o.ttftMs / tot; ctx.strokeStyle = C.ink; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(fx, ry - 4); ctx.lineTo(fx, ry + rh + 18); ctx.stroke(); ctx.setLineDash([]);
      label(ctx, s.stream ? "first word shown here" : "first word made here (not shown: no streaming)", Math.min(fx + 4, w - 200), ry + rh + 6, { col: C.ink, base: "top" });
      var words = "Batching lets one GPU write for many users at once because each step mostly reads the same weights.".split(" "), cyc = s.t * 4 % (words.length + 6), shown = s.stream ? Math.floor(cyc) : cyc > words.length ? words.length : 0;
      label(ctx, "What the user sees:", pad, ry + rh + 28, { base: "top" }); label(ctx, words.slice(0, Math.min(shown, words.length)).join(" ") || "…", pad, ry + rh + 44, { size: 11, col: C.ink, base: "top" });
    }
    K.range("gs-batch", String, function (v) { s.batch = v; show(); }); K.range("gs-ctx", num, function (v) { s.ctx = v; show(); }); K.range("gs-rps", function (v) { return (+v).toFixed(1) + "/s"; }, function (v) { s.rps = +v; show(); });
    $("#gs-kv").addEventListener("change", function (e) { s.kv = e.target.checked; show(s.kv ? "KV cache on: each new word reuses the notes for earlier tokens." : "KV cache off: every new word re-reads the whole prompt."); });
    $("#gs-stream").addEventListener("change", function (e) { s.stream = e.target.checked; show(s.stream ? "Streaming: words appear as they are made." : "No streaming: the answer appears only when it is complete."); });
    show();
    return function (dt) { draw(dt); };
  };

  // ---- AI cost: tokens, caching, model routing, per-user quotas and rate limits ----
  function aiCost(o) {
    var abuse = o.abuser ? 5000 : 0, reqs = o.users * 10, allowed = o.quota ? Math.min(abuse, o.quota) : abuse, total = reqs + allowed, blocked = abuse - allowed, misses = total * (1 - o.cacheHit), outTok = 300;
    var per = function (m) { return (o.inTok * PRICE[m].in + outTok * PRICE[m].out) / 1e6; }, day = misses * ((1 - o.smallShare) * per("large") + o.smallShare * per("small")), peakTpm = misses * 3 / 1440 * (o.inTok + outTok);   // the busy hour carries ~3× the average
    return { costMonth: day * 30, perUserMonth: o.users ? day * 30 / o.users : 0, peakTpm: peakTpm, rateLimited: peakTpm > 1e5 ? 1 - 1e5 / peakTpm : 0, blockedByQuota: blocked };
  }
  S.sims.aicost = function () {
    var canvas = K.canvas($("#akCanvas")), ev = K.events("ak-events", "2,000 users, 10 requests each, all on the large model."), t = { users: 2000, inTok: 800, small: 0, cache: 0, abuser: false, quota: false };
    var P = function (x) { return aiCost(x || { users: t.users, inTok: t.inTok, smallShare: t.small / 100, cacheHit: t.cache / 100, abuser: t.abuser, quota: t.quota ? 50 : 0 }); };
    function show(msg) {
      var a = P(); K.stat("ak-month", usd(a.costMonth), a.costMonth > 2e4 ? "bad" : a.costMonth > 5e3 ? "warn" : "good"); K.stat("ak-user", usd(a.perUserMonth)); K.stat("ak-tpm", Math.round(a.peakTpm).toLocaleString("en-US"), a.rateLimited ? "bad" : a.peakTpm > 8e4 ? "warn" : "good");
      K.stat("ak-429", Math.round(a.rateLimited * 100) + "%", a.rateLimited > 0.05 ? "bad" : a.rateLimited > 0 ? "warn" : "good"); if (msg) ev.add(0, msg);
    }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w; if (!w) return;
      K.background(canvas);
      var a = P(), base = P({ users: t.users, inTok: t.inTok, smallShare: 0, cacheHit: 0, abuser: false, quota: 0 }), pad = 12, tw = w - pad * 2, mx = Math.max(base.costMonth, a.costMonth, 1);
      [["Everything on the large model, no cache", base.costMonth, C.bad], ["Your design", a.costMonth, C.ok]].forEach(function (b, i) {
        var y = pad + 16 + i * 48; label(ctx, b[0], pad, y - 4, { base: "bottom" }); K.rrect(ctx, pad, y, Math.max(3, tw * b[1] / mx), 24, 6); ctx.fillStyle = b[2]; ctx.fill();
        label(ctx, usd(b[1]) + " / month", Math.min(pad + tw * b[1] / mx + 6, w - 110), y + 12, { w: 600, size: 11, col: C.ink });
      });
      var gy = pad + 16 + 96 + 18, LIM = 1e5, scale = Math.max(LIM * 1.5, a.peakTpm * 1.05);
      label(ctx, "Peak tokens per minute vs the provider limit", pad, gy - 4, { base: "bottom" }); K.rrect(ctx, pad, gy, tw, 20, 6); ctx.fillStyle = C.line; ctx.globalAlpha = 0.35; ctx.fill(); ctx.globalAlpha = 1;
      K.rrect(ctx, pad, gy, Math.max(3, tw * a.peakTpm / scale), 20, 6); ctx.fillStyle = a.rateLimited ? C.bad : C["c-tcp"]; ctx.fill();
      var lx = pad + tw * LIM / scale; ctx.strokeStyle = C.ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(lx, gy - 6); ctx.lineTo(lx, gy + 26); ctx.stroke(); ctx.lineWidth = 1;
      label(ctx, "limit 100k", Math.min(lx + 4, w - 60), gy + 24, { col: C.ink, base: "top" });
      if (t.abuser) label(ctx, t.quota ? "Quota blocked " + num(a.blockedByQuota) + " requests from one user today." : "One user is sending 5,000 requests a day with no limit.", pad, gy + 44, { w: 600, size: 11, col: t.quota ? C.ok : C.bad, base: "top" });
    }
    K.range("ak-users", num, function (v) { t.users = v; show(); }); K.range("ak-in", num, function (v) { t.inTok = v; show(); }); K.range("ak-small", function (v) { return v + "%"; }, function (v) { t.small = v; show(); }); K.range("ak-cache", function (v) { return v + "%"; }, function (v) { t.cache = v; show(); });
    $("#ak-abuse").addEventListener("change", function (e) { t.abuser = e.target.checked; show(t.abuser ? "A script starts calling your AI endpoint 5,000 times a day." : "The script stopped."); });
    $("#ak-quota").addEventListener("change", function (e) { t.quota = e.target.checked; show(t.quota ? 'Each user may make 50 AI requests a day; the 51st gets a friendly "limit reached".' : "No per-user limit."); });
    show();
    return function () { draw(); };
  };
})(window.Syslab);
