/* AI topics, part 3: agents, semantic cache, guardrails, evals, fine-tuning vs RAG. */
(function (S) {
  var K = S.core, C = K.C, $ = K.qs, num = K.num, ms = K.ms;
  function label(ctx, txt, x, y, o) { o = o || {}; ctx.fillStyle = o.col || C.muted; ctx.font = (o.w || 500) + " " + (o.size || 10) + "px " + K.FONT; ctx.textAlign = o.align || "left"; ctx.textBaseline = o.base || "middle"; ctx.fillText(txt, x, y, o.max); }
  function xorshift(seed) { var n = seed >>> 0 || 1; return function () { n ^= n << 13; n >>>= 0; n ^= n >>> 17; n ^= n << 5; n >>>= 0; return n / 4294967296; }; }
  function normCdf(a) { var o = 1 / (1 + 0.2316419 * Math.abs(a)), n = 0.3989423 * Math.exp(-a * a / 2), l = n * o * (0.3193815 + o * (-0.3565638 + o * (1.781478 + o * (-1.821256 + o * 1.330274)))); return a > 0 ? 1 - l : l; }

  // ---- AI agents: long chains of steps multiply their failure chances ----
  function agent(o) {
    var p = o.verify ? 1 - (1 - o.pStep) / 2 : o.pStep, ps = 1 - Math.pow(1 - p, o.retries + 1), calls = 0;                  // a step can be retried; self-check halves its error rate
    for (var h = 0; h <= o.retries; h++) calls += Math.pow(1 - p, h);
    var fits = o.steps <= o.maxSteps, success = fits ? Math.pow(ps, o.steps) : 0, m = Math.min(o.steps, o.maxSteps), tokens = 1500 * m * (m + 1) / 2 * calls * (o.verify ? 1.3 : 1);   // the whole history is resent at every step
    return { p: p, ps: ps, success: success, tokens: tokens, costUSD: tokens * 3 / 1e6, seconds: m * calls * 2 * (o.verify ? 1.3 : 1), fits: fits };
  }
  S.sims.agent = function () {
    var canvas = K.canvas($("#agCanvas")), ev = K.events("ag-events", "Press Run the agent to watch one task."), e = { steps: 10, p: 0.95, retries: 0, max: 25, verify: false, seed: 1, run: null, t: 0 };
    var P = function () { return agent({ steps: e.steps, pStep: e.p, retries: e.retries, maxSteps: e.max, verify: e.verify }); };
    function show(msg) {
      var t = P(); K.stat("ag-ok", Math.round(t.success * 100) + "%", t.success > 0.9 ? "good" : t.success > 0.6 ? "warn" : "bad"); K.stat("ag-tok", Math.round(t.tokens).toLocaleString("en-US")); K.stat("ag-cost", "$" + t.costUSD.toFixed(t.costUSD < 1 ? 3 : 2)); K.stat("ag-time", ms(t.seconds * 1000));
      if (msg) ev.add(0, msg); else if (!t.fits) ev.add(0, "The task needs " + e.steps + " steps but the limit is " + e.max + ": the agent stops before finishing.");
    }
    function run() {
      var r = xorshift(e.seed++), t = P(), out = [], failed = false;
      for (var i = 0; i < Math.min(e.steps, e.max); i++) { var ok = false, tries = 0; while (tries <= e.retries && !ok) { tries++; ok = r() < t.p; } out.push({ ok: ok, tries: tries }); if (!ok) { failed = true; break; } }
      if (e.steps > e.max) failed = true; e.run = { out: out, failed: failed, t0: e.t }; var last = out[out.length - 1];
      show(failed ? last && !last.ok ? "Step " + out.length + " went wrong" + (e.retries ? " even after " + e.retries + " retr" + (e.retries > 1 ? "ies" : "y") : "") + ": the agent gives a wrong result." : "The agent hit its step limit and stopped." : "All " + out.length + " steps worked" + (out.some(function (x) { return x.tries > 1; }) ? " (some needed a retry)" : "") + ": task finished.");
    }
    function draw(dt) {
      e.t += dt || 0; var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var pad = 12, n = Math.min(e.steps, 30), per = Math.min(n, w < 560 ? 6 : 10), bw = (w - pad * 2 - (per - 1) * 6) / per, bh = 24;
      label(ctx, "Steps: think, call a tool, read the result", pad, pad + 8, { base: "bottom" });
      var shown = e.run ? Math.min(e.run.out.length, Math.floor((e.t - e.run.t0) * 4) + 1) : 0;
      for (var i = 0; i < n; i++) {
        var x = pad + i % per * (bw + 6), y = pad + 16 + Math.floor(i / per) * (bh + 6), col = C.line, al = 0.35; if (i >= e.max) { col = C.muted; al = 0.15; }
        var r = e.run && i < shown && e.run.out[i]; if (r) { col = r.ok ? C.ok : C.bad; al = 0.9; }
        K.rrect(ctx, x, y, bw, bh, 5); ctx.fillStyle = col; ctx.globalAlpha = al; ctx.fill(); ctx.globalAlpha = 1; label(ctx, r && r.tries > 1 ? (i + 1) + " ↻" + (r.tries - 1) : String(i + 1), x + bw / 2, y + bh / 2, { w: 600, col: C.ink, align: "center" });
      }
      var rows = Math.ceil(n / per), my = pad + 16 + rows * (bh + 6) + 26, t = P(), tw = w - pad * 2, pct = Math.round(t.success * 100);
      label(ctx, "Out of 100 runs of this task", pad, my - 4, { base: "bottom" });
      for (var j = 0; j < 100; j++) { ctx.fillStyle = j < pct ? C.ok : C.bad; ctx.fillRect(pad + j % 50 * (tw / 50), my + Math.floor(j / 50) * 14, tw / 50 - 2, 10); }
      label(ctx, pct + " finished · " + (100 - pct) + " failed", pad, my + 32, { w: 600, size: 11, col: C.ink, base: "top" });
      var cy = my + 56, ch = Math.max(30, h - cy - pad); if (ch < 24) return;
      var m = Math.min(e.steps, e.max); label(ctx, "Tokens sent at each step (the whole history is resent)", pad, cy - 2, { base: "bottom" });
      for (var k = 1; k <= m; k++) { var bwk = tw / m, bhh = (ch - 14) * k / m; ctx.fillStyle = C["c-tcp"]; ctx.fillRect(pad + (k - 1) * bwk, cy + ch - bhh, Math.max(1, bwk - 1), bhh); }
    }
    K.range("ag-steps", String, function (v) { e.steps = v; e.run = null; show(); }); K.range("ag-p", function (v) { return v + "%"; }, function (v) { e.p = v / 100; e.run = null; show(); });
    K.range("ag-retry", String, function (v) { e.retries = v; e.run = null; show(); }); K.range("ag-max", String, function (v) { e.max = v; e.run = null; show(); });
    $("#ag-verify").addEventListener("change", function (x) { e.verify = x.target.checked; e.run = null; show(e.verify ? "Self-check on: after each step the model checks its own result, catching about half of the mistakes for 30% more tokens." : "Self-check off."); });
    $("#ag-run").addEventListener("click", run);
    show();
    return function (dt) { draw(dt); };
  };

  // ---- Semantic cache: reuse answers when a cached question is similar enough ----
  var PAIRS = [["repeat", "How do I reset my password?", "How do I reset my password?", 1, 0], ["para", "How do I reset my password?", "I forgot my password, how can I change it?", 0.93, 0.025], ["near", "What is the refund policy for books?", "What is the refund policy for laptops?", 0.9, 0.03], ["near", "Cancel my order", "Cancel my subscription", 0.86, 0.03], ["new", "How do I reset my password?", "Where is my parcel?", 0.55, 0.1]];
  var MIX = { repeat: 0.3, para: 0.3, near: 0.15, new: 0.25 }, SIM = { repeat: [1, 0], para: [0.93, 0.025], near: [0.88, 0.03], new: [0.6, 0.1] };            // share of traffic, and (mean, spread) of similarity to the closest cached question
  function semCache(o) {
    var hit = 0, wrong = 0, by = {};
    Object.keys(MIX).forEach(function (k) {
      var p = k === "repeat" ? 1 : o.exactOnly ? 0 : SIM[k][1] ? 1 - normCdf((o.threshold - SIM[k][0]) / SIM[k][1]) : SIM[k][0] >= o.threshold ? 1 : 0; by[k] = p; hit += MIX[k] * p; if (k === "near" || k === "new") wrong += MIX[k] * p;           // reusing an answer for a different question is the risk
    });
    return { hit: hit, wrong: wrong, by: by, costSaved: hit, latencyMs: hit * 50 + (1 - hit) * 2000 };
  }
  S.sims.semc = function () {
    var canvas = K.canvas($("#gdCanvas")), ev = K.events("gd-events", "Threshold 0.95: only very close questions reuse an answer."), o = { th: 0.95, exact: false };
    function show(msg) {
      var t = semCache({ threshold: o.th, exactOnly: o.exact }); K.stat("gd-hit", Math.round(t.hit * 100) + "%", t.hit > 0.5 ? "good" : ""); K.stat("gd-wrong", (t.wrong * 100).toFixed(t.wrong < 0.01 ? 1 : 0) + "%", t.wrong > 0.05 ? "bad" : t.wrong > 0.01 ? "warn" : "good");
      K.stat("gd-ms", ms(t.latencyMs)); K.stat("gd-save", Math.round(t.costSaved * 100) + "%"); if (msg) ev.add(0, msg);
    }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var pad = 14, x0 = pad + 8, x1 = w - pad - 8, X = function (s) { return x0 + (s - 0.5) / 0.5 * (x1 - x0); }, ay = h - 46;
      ctx.strokeStyle = C.line; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x0, ay); ctx.lineTo(x1, ay); ctx.stroke(); ctx.lineWidth = 1;
      [0.5, 0.6, 0.7, 0.8, 0.9, 1].forEach(function (s) { label(ctx, s.toFixed(1), X(s), ay + 6, { align: "center", base: "top" }); }); label(ctx, "Similarity to the closest cached question", (x0 + x1) / 2, ay + 20, { align: "center", base: "top" });
      if (!o.exact) {
        var tx = X(o.th); ctx.fillStyle = C.ok; ctx.globalAlpha = 0.12; ctx.fillRect(tx, pad, x1 - tx, ay - pad); ctx.globalAlpha = 1; ctx.strokeStyle = C.ink; ctx.setLineDash([4, 3]); ctx.beginPath(); ctx.moveTo(tx, pad); ctx.lineTo(tx, ay); ctx.stroke(); ctx.setLineDash([]);
        label(ctx, "reuse above " + o.th.toFixed(2), tx + (tx > w - 120 ? -4 : 4), pad, { col: C.ink, align: tx > w - 120 ? "right" : "left", base: "top" });
      }
      var rowH = Math.min(40, (ay - pad - 24) / PAIRS.length);
      PAIRS.forEach(function (p, i) {
        var y = pad + 20 + i * rowH, reuse = p[0] === "repeat" || !o.exact && p[3] >= o.th, bad = reuse && (p[0] === "near" || p[0] === "new"), x = X(p[3]), right = x > w / 2;
        ctx.fillStyle = reuse ? bad ? C.bad : C.ok : C.muted; ctx.beginPath(); ctx.arc(x, y + rowH / 2 - 4, 6, 0, 7); ctx.fill();
        label(ctx, '"' + p[2] + '"' + (reuse ? bad ? " gets the wrong cached answer" : " reuses the cached answer" : " calls the model"), x + (right ? -10 : 10), y + rowH / 2 - 4, { col: C.ink, align: right ? "right" : "left", max: w / 2 + 60 });
      });
    }
    $("#gd-exact").addEventListener("change", function (e) { o.exact = e.target.checked; show(o.exact ? "Exact-text cache: only identical questions are reused." : "Semantic cache: similar questions are reused too."); });
    K.range("gd-th", function (v) { return (v / 100).toFixed(2); }, function (v) { o.th = v / 100; var t = semCache({ threshold: o.th }); show("Threshold " + o.th.toFixed(2) + ": reworded questions reused " + Math.round(t.by.para * 100) + "%, look-alike different questions wrongly reused " + Math.round(t.by.near * 100) + "%."); });
    show();
    return function () { draw(); };
  };

  // ---- Guardrails: layers of defence against prompt injection ----
  var ATTACKS = [["jail", "Jailbreak typed by a user", 0.3], ["inject", "Instructions hidden in a web page or email the model reads", 0.35], ["exfil", "Trick the agent into sending private data out", 0.2], ["harm", "Harmful or leaking answer", 0.15]];
  var LAYERS = {
    input: { label: "Input filter", stop: { jail: 0.6, inject: 0.15, exfil: 0.1, harm: 0.2 }, fp: 0.02, ms: 40 }, data: { label: "Mark retrieved text as data, not instructions", stop: { jail: 0, inject: 0.5, exfil: 0.3, harm: 0 }, fp: 0, ms: 0 },
    tools: { label: "Least-privilege tools (read-only, allow-listed URLs)", stop: { jail: 0.1, inject: 0.4, exfil: 0.8, harm: 0 }, fp: 0, ms: 0 }, output: { label: "Output check", stop: { jail: 0.4, inject: 0.2, exfil: 0.3, harm: 0.7 }, fp: 0.01, ms: 150 },
    human: { label: "Human approval for risky actions", stop: { jail: 0, inject: 0.5, exfil: 0.9, harm: 0 }, fp: 0, ms: 0 }
  };
  var LAYER_KEYS = Object.keys(LAYERS);
  function guard(on) {
    var by = {}, thru = 0, fp = 0, add = 0;
    ATTACKS.forEach(function (a) { var left = 1; LAYER_KEYS.forEach(function (k) { if (on[k]) left *= 1 - LAYERS[k].stop[a[0]]; }); by[a[0]] = left; thru += a[2] * left; });       // each layer independently stops some of what is left
    LAYER_KEYS.forEach(function (k) { if (on[k]) { fp = 1 - (1 - fp) * (1 - LAYERS[k].fp); add += LAYERS[k].ms; } });
    return { getThrough: thru, byAttack: by, falseBlock: fp, addedMs: add, humanWaits: !!on.human };
  }
  S.sims.guard = function () {
    var canvas = K.canvas($("#elCanvas")), ev = K.events("el-events", "Only an input filter is on."), on = { input: true }, NAMES = { jail: "Jailbreak", inject: "Hidden instructions", exfil: "Data theft", harm: "Harmful answer" }, SHORT = { input: "Input filter", data: "Data marking", tools: "Least privilege", output: "Output check", human: "Human OK" };
    function show(msg) {
      var e = guard(on); K.stat("el-thru", Math.round(e.getThrough * 100) + "%", e.getThrough > 0.5 ? "bad" : e.getThrough > 0.2 ? "warn" : "good"); K.stat("el-exfil", Math.round(e.byAttack.exfil * 100) + "%", e.byAttack.exfil > 0.2 ? "bad" : e.byAttack.exfil > 0.05 ? "warn" : "good");
      K.stat("el-fp", (e.falseBlock * 100).toFixed(1) + "%"); K.stat("el-ms", e.humanWaits ? e.addedMs + " ms + human" : e.addedMs + " ms"); if (msg) ev.add(0, msg);
    }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var pad = 12, act = LAYER_KEYS.filter(function (k) { return on[k]; }), cols = act.length + 2, cw = (w - pad * 2) / cols, top = pad + 18, rh = (h - top - pad) / ATTACKS.length;
      label(ctx, "Attack", pad + cw / 2, top - 4, { w: 600, align: "center", base: "bottom" });
      act.forEach(function (k, i) { var x = pad + cw * (i + 1); K.rrect(ctx, x + 4, top, cw - 8, h - top - pad, 6); ctx.fillStyle = C["c-tls"]; ctx.globalAlpha = 0.18; ctx.fill(); ctx.globalAlpha = 1; label(ctx, SHORT[k], x + cw / 2, top - 4, { w: 600, col: C.ink, align: "center", base: "bottom", max: cw - 2 }); });
      label(ctx, "Gets through", pad + cw * (cols - 0.5), top - 4, { w: 600, align: "center", base: "bottom" });
      ATTACKS.forEach(function (a, r) {
        var cy = top + r * rh + rh / 2, left = 1, x = pad + cw * 0.9; label(ctx, NAMES[a[0]], pad + cw / 2, cy, { w: 600, col: C.ink, align: "center", max: cw - 4 });
        act.forEach(function (k, i) { var nx = pad + cw * (i + 1.5), th = Math.max(1, rh * 0.6 * left); ctx.fillStyle = C.bad; ctx.globalAlpha = 0.6; ctx.fillRect(x, cy - th / 2, nx - x, th); ctx.globalAlpha = 1; left *= 1 - LAYERS[k].stop[a[0]]; x = nx; });
        var ex = pad + cw * (cols - 1) + 4, th2 = Math.max(1, rh * 0.6 * left); ctx.fillStyle = C.bad; ctx.globalAlpha = 0.6; ctx.fillRect(x, cy - th2 / 2, ex - x, th2); ctx.globalAlpha = 1;
        label(ctx, Math.round(left * 100) + "%", pad + cw * (cols - 0.5), cy, { w: 700, size: 12, col: left > 0.3 ? C.bad : left > 0.05 ? C.signal : C.ok, align: "center" });
      });
    }
    LAYER_KEYS.forEach(function (k) { $("#el-" + k).addEventListener("change", function (e) { on[k] = e.target.checked; show(LAYERS[k].label + " " + (e.target.checked ? "on" : "off") + "."); }); });
    show();
    return function () { draw(); };
  };

  // ---- LLM evals: how many graded test cases it takes to notice a quality drop ----
  var GRADERS = { exact: { label: "Exact match", flip: 0, usable: 0.4, cost: 0 }, llm: { label: "LLM as judge", flip: 0.08, usable: 1, cost: 0.002 }, human: { label: "Human graders", flip: 0.03, usable: 1, cost: 0.5 } };
  function evalPower(o) {
    var g = GRADERS[o.judge], graded = Math.max(1, Math.round(o.n * g.usable)), seen = o.drop * (1 - 2 * g.flip), base = o.base * (1 - 2 * g.flip) + g.flip, diff = base - seen, se = Math.sqrt((base * (1 - base) + diff * (1 - diff)) / graded);        // a noisy grader shrinks the drop it can see
    return { power: normCdf(seen / se - 1.645), graded: graded, cost: o.n * g.cost };
  }
  function casesNeeded(o) { var sizes = [25, 50, 100, 200, 500, 1e3, 2e3, 5e3, 1e4, 2e4]; for (var i = 0; i < sizes.length; i++) if (evalPower(Object.assign({}, o, { n: sizes[i] })).power >= 0.8) return sizes[i]; return Infinity; }
  S.sims.evals = function () {
    var canvas = K.canvas($("#lqCanvas")), ev = K.events("ev-events", "The current prompt answers 85% of questions well."), a = { judge: "llm", ni: 2, drop: 5 }, SIZES = [25, 50, 100, 200, 500, 1e3, 2e3, 5e3];
    var cfg = function (n) { return { n: n, base: 0.85, drop: a.drop / 100, judge: a.judge }; };
    function show(msg) {
      var n = SIZES[a.ni], s = evalPower(cfg(n)), need = casesNeeded(cfg(n)); K.stat("ev-pow", Math.round(s.power * 100) + "%", s.power >= 0.8 ? "good" : s.power >= 0.5 ? "warn" : "bad"); K.stat("ev-need", isFinite(need) ? num(need) : "over 20,000");
      K.stat("ev-graded", num(s.graded) + " of " + num(n), s.graded < n ? "warn" : ""); K.stat("ev-cost", "$" + (s.cost < 1 ? s.cost.toFixed(2) : num(Math.round(s.cost)))); if (msg) ev.add(0, msg);
    }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var pad = 14, x0 = pad + 30, x1 = w - pad, y0 = pad + 8, y1 = h - pad - 26, lo = Math.log(25), hi = Math.log(5000), X = function (t) { return x0 + (Math.log(t) - lo) / (hi - lo) * (x1 - x0); }, Y = function (p) { return y1 - p * (y1 - y0); };
      ctx.strokeStyle = C.line; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0, y1); ctx.lineTo(x1, y1); ctx.stroke();
      [0, 0.5, 0.8, 1].forEach(function (t) { label(ctx, Math.round(t * 100) + "%", x0 - 4, Y(t), { align: "right" }); });
      ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(x0, Y(0.8)); ctx.lineTo(x1, Y(0.8)); ctx.stroke(); ctx.setLineDash([]);
      SIZES.forEach(function (t) { label(ctx, t >= 1000 ? t / 1000 + "k" : String(t), X(t), y1 + 4, { align: "center", base: "top" }); }); label(ctx, "Test cases", (x0 + x1) / 2, y1 + 15, { align: "center", base: "top" });
      [["exact", C.muted], ["llm", C["c-tcp"]], ["human", C.ok]].forEach(function (g, gi) {
        ctx.strokeStyle = g[1]; ctx.lineWidth = g[0] === a.judge ? 3 : 1.2; ctx.globalAlpha = g[0] === a.judge ? 1 : 0.5; ctx.beginPath();
        for (var m = 0; m <= 60; m++) { var n = Math.exp(lo + (hi - lo) * m / 60), p = evalPower({ n: n, base: 0.85, drop: a.drop / 100, judge: g[0] }).power; if (m) ctx.lineTo(X(n), Y(p)); else ctx.moveTo(X(n), Y(p)); }
        ctx.stroke(); ctx.globalAlpha = 1; ctx.lineWidth = 1; ctx.fillStyle = g[1]; ctx.fillRect(x0 + 10, y0 + 8 + gi * 14, 12, 3); label(ctx, GRADERS[g[0]].label, x0 + 26, y0 + 9 + gi * 14, { w: g[0] === a.judge ? 700 : 500 });
      });
      var n0 = SIZES[a.ni]; ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(X(n0), Y(evalPower(cfg(n0)).power), 6, 0, 7); ctx.fill();
    }
    K.seg("ev-judge", function (v) { a.judge = v; show("Grader: " + GRADERS[v].label + "." + (v === "exact" ? " Only 40% of questions have one exact right answer, so the rest cannot be graded." : "")); });
    K.range("ev-n", function (v) { return num(SIZES[v]); }, function (v) { a.ni = v; show(); }); K.range("ev-drop", function (v) { return v + " points"; }, function (v) { a.drop = v; show(); });
    show();
    return function () { draw(); };
  };

  // ---- Prompting vs RAG vs fine-tuning ----
  function approaches(o) {
    var days = { daily: 1, weekly: 7, yearly: 365 }[o.changes], ex = Math.min(1, o.examples / 2000);
    var A = { prompt: { label: "Prompting only", facts: 0.3, style: 0.6, lagDays: 0, setupUSD: 0 }, rag: { label: "RAG", facts: 0.9, style: 0.6, lagDays: 0, setupUSD: 500 }, tune: { label: "Fine-tuning", facts: 0.45, style: 0.55 + 0.4 * ex, lagDays: Math.min(days, 30), setupUSD: 2000 + 3 * o.examples }, both: { label: "Fine-tune + RAG", facts: 0.9, style: 0.55 + 0.4 * ex, lagDays: 0, setupUSD: 2500 + 3 * o.examples } };
    Object.keys(A).forEach(function (k) { var a = A[k], pen = k === "tune" ? (days < 30 ? 0.3 : 0.1) : 0; a.factsNow = Math.max(0, a.facts - pen); a.score = o.need === "facts" ? a.factsNow : o.need === "style" ? a.style : (a.factsNow + a.style) / 2; });     // tuned-in facts go stale as fast as they change
    var best = Object.keys(A).reduce(function (b, k) { return A[k].score > A[b].score + 0.02 || Math.abs(A[k].score - A[b].score) <= 0.02 && A[k].setupUSD < A[b].setupUSD ? k : b; }, "prompt");
    return { A: A, best: best };
  }
  S.sims.ftune = function () {
    var canvas = K.canvas($("#ftCanvas")), ev = K.events("ft-events", "The model is missing our facts, which change weekly."), s = { need: "facts", changes: "weekly", ei: 2 }, EX = [100, 500, 1e3, 3e3, 1e4];
    var P = function () { return approaches({ need: s.need, changes: s.changes, examples: EX[s.ei] }); }, WHY = { prompt: "Cheapest, enough", rag: "Fresh facts", tune: "Fixed style", both: "Style + facts" };
    function show(msg) { var a = P(), n = a.A[a.best]; K.stat("ft-best", n.label, "good"); K.stat("ft-why", WHY[a.best]); K.stat("ft-setup", "$" + n.setupUSD.toLocaleString("en-US")); K.stat("ft-lag", n.lagDays ? "up to " + n.lagDays + " (retrain)" : "0 (re-index)"); if (msg) ev.add(0, msg); }
    function draw() {
      var ctx = canvas.ctx, w = canvas.w, h = canvas.h; if (!w) return;
      K.background(canvas);
      var g = P(), pad = 12, keys = ["prompt", "rag", "tune", "both"], small = w < 560, cols = small ? 2 : 4, rows = small ? 2 : 1, cw = (w - pad * 2 - (cols - 1) * 10) / cols, chh = (h - pad * 2 - (rows - 1) * 10) / rows, mx = Math.max.apply(null, keys.map(function (k) { return g.A[k].setupUSD; }).concat(1));
      keys.forEach(function (k, i) {
        var d = g.A[k], x = pad + i % cols * (cw + 10), y = pad + Math.floor(i / cols) * (chh + 10), best = k === g.best;
        K.rrect(ctx, x, y, cw, chh, 10); ctx.fillStyle = C.surface; ctx.fill(); ctx.lineWidth = best ? 3 : 1; ctx.strokeStyle = best ? C.ok : C.line; ctx.stroke(); ctx.lineWidth = 1;
        label(ctx, d.label + (best ? " ✓" : ""), x + 10, y + 10, { w: 700, size: 12, col: C.ink, base: "top", max: cw - 20 });
        var bh = Math.min(12, (chh - 60) / 6);
        [["Facts right", d.factsNow, C["c-tcp"]], ["Our style", d.style, C["c-tls"]], ["Setup cost", d.setupUSD / mx, C.signal]].forEach(function (b, j) {
          var by = y + 34 + j * (bh * 2 + 8); label(ctx, b[0], x + 10, by, { base: "top" }); K.rrect(ctx, x + 10, by + bh + 2, cw - 20, bh, 3); ctx.fillStyle = C.line; ctx.globalAlpha = 0.35; ctx.fill(); ctx.globalAlpha = 1;
          K.rrect(ctx, x + 10, by + bh + 2, Math.max(2, (cw - 20) * b[1]), bh, 3); ctx.fillStyle = b[2]; ctx.fill();
        });
      });
    }
    K.seg("ft-need", function (v) { s.need = v; show(); }); K.seg("ft-chg", function (v) { s.changes = v; show(v === "daily" ? "Knowledge changes daily: anything trained into the model is stale within a day." : undefined); });
    K.range("ft-ex", function (v) { return EX[v].toLocaleString("en-US"); }, function (v) { s.ei = v; show(); });
    show();
    return function () { draw(); };
  };
})(window.Syslab);
