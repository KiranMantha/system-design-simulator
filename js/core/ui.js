/* Binders for the generated panel markup: stats, sliders, segmented buttons, event feed, guided lessons. */
(function (S) {
  var K = S.core, qs = K.qs;

  K.stat = function (id, text, cls) { var e = qs("#" + id); if (!e) return; e.textContent = text; e.className = cls || ""; };

  // Bind a range input and its <output>; fn(value) runs now and on every change.
  K.range = function (id, fmt, fn) {
    var el = qs("#" + id), out = qs("#" + id + "-out");
    var apply = function () { var v = +el.value; out.textContent = fmt(v); fn(v); };
    el.addEventListener("input", apply); apply();
  };
  K.seg = function (id, fn) {
    var el = qs("#" + id);
    el.addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (!b || b.disabled) return;
      [].forEach.call(el.querySelectorAll("button"), function (x) { x.setAttribute("aria-pressed", String(x === b)); });
      fn(b.dataset.v);
    });
  };
  K.setRange = function (id, v) { var el = qs("#" + id); el.value = v; el.dispatchEvent(new Event("input")); };
  K.setToggle = function (id, on) { var el = qs("#" + id); if (el.checked !== on) { el.checked = on; el.dispatchEvent(new Event("change")); } };
  K.setSeg = function (id, v) { var b = qs("#" + id).querySelector('button[data-v="' + v + '"]'); if (b && b.getAttribute("aria-pressed") !== "true") b.click(); };

  // Newest-first feed of "what just happened" lines.
  K.events = function (id, empty, max) {
    max = max || 6;
    var e = { items: [] };
    e.render = function () {
      qs("#" + id).innerHTML = e.items.length
        ? e.items.map(function (i) { return "<li><time>" + K.mmss(i.t) + "</time><span>" + i.m + "</span></li>"; }).join("")
        : '<li class="empty">' + empty + "</li>";
    };
    e.add = function (t, m) { e.items.unshift({ t: t, m: m }); if (e.items.length > max) e.items.pop(); e.render(); };
    e.clear = function () { e.items = []; e.render(); };
    e.render();
    return e;
  };

  // Guided lesson: steps = [{t, b, d, focus}]; cb(step, index) runs on every change.
  K.lesson = function (t, steps, cb) {
    var st = { i: 0 }, sec = qs("#sec-" + t) || document;
    function go(i) {
      st.i = i;
      var s = steps[i]; cb(s, i);
      qs("#" + t + "-step-n").textContent = "Step " + (i + 1) + " of " + steps.length;
      qs("#" + t + "-step-title").textContent = s.t;
      qs("#" + t + "-step-body").innerHTML = s.b;
      qs("#" + t + "-step-do").innerHTML = "→ " + s.d;
      qs("#" + t + "-dots").innerHTML = steps.map(function (x, k) { return '<button aria-label="Go to step ' + (k + 1) + '" class="' + (k === i ? "on" : "") + '" data-k="' + k + '"></button>'; }).join("");
      qs("#" + t + "-prev").disabled = i === 0;
      qs("#" + t + "-next").textContent = i === steps.length - 1 ? "Start again" : "Next";
      [].forEach.call(sec.querySelectorAll(".pulse"), function (e) { e.classList.remove("pulse"); });
      if (s.focus) { var f = qs(s.focus); if (f) f.classList.add("pulse"); }
    }
    qs("#" + t + "-prev").addEventListener("click", function () { go(Math.max(0, st.i - 1)); });
    qs("#" + t + "-next").addEventListener("click", function () { go(st.i === steps.length - 1 ? 0 : st.i + 1); });
    qs("#" + t + "-dots").addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) go(+b.dataset.k); });
    var unpulse = function (e) { var p = e.target.closest(".pulse"); if (p && !p.closest(".lesson")) p.classList.remove("pulse"); };
    sec.addEventListener("click", unpulse); sec.addEventListener("input", unpulse);
    st.go = go;
    return st;
  };
})(window.Syslab);
