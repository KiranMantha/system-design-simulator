/* Lab runtime: mounts a topic's markup, starts its simulation and runs the frame loop. */
(function (S) {
  var K = S.core;
  S.sims = S.sims || {};
  var lab = S.lab = { key: null, frame: null, paused: false, speed: 1, onMount: null };
  var last = 0, running = false;

  function insightHtml(key) {
    var t = S.INSIGHTS && S.INSIGHTS[key];
    if (!t) return "";
    var li = function (k, label) { return "<li><b>" + label + "</b> " + K.esc(t[k]) + "</li>"; };
    return '<section class="box in-short" aria-labelledby="ins-' + key + '"><h3 id="ins-' + key + '">In short</h3><ul>' +
      li("what", "What:") + li("why", "Why:") + li("trade", "Trade-off:") + li("say", "Say in the interview:") + "</ul></section>";
  }

  function quizHtml(key) {
    var q = S.QUIZZES && S.QUIZZES[key];
    if (!q) return "";
    return '<section class="box topic-quiz" id="tq-' + key + '"><h3>Check yourself</h3>' + q.map(function (x, i) {
      return '<div class="tq" data-i="' + i + '"><p>' + (i + 1) + ". " + K.esc(x.q) + "</p>" + x.o.map(function (o, j) {
        return '<button class="btn ghost small tq-o" data-j="' + j + '">' + K.esc(o) + "</button>";
      }).join("") + '<div class="tq-why" hidden></div></div>';
    }).join("") + "</section>";
  }
  function wireQuiz(key) {
    var box = K.qs("#tq-" + key), q = S.QUIZZES && S.QUIZZES[key];
    if (!box || !q) return;
    box.addEventListener("click", function (e) {
      var b = e.target.closest(".tq-o"); if (!b) return;
      var wrap = b.closest(".tq"); if (wrap.dataset.done) return; wrap.dataset.done = "1";
      var item = q[+wrap.dataset.i], pick = +b.dataset.j;
      [].forEach.call(wrap.querySelectorAll(".tq-o"), function (x) { x.disabled = true; if (+x.dataset.j === item.a) x.classList.add("right"); });
      if (pick !== item.a) b.classList.add("wrong");
      var why = wrap.querySelector(".tq-why"); why.hidden = false; why.textContent = (pick === item.a ? "Correct. " : "Not quite. ") + item.why;
    });
  }

  lab.mount = function (key) {
    var root = K.qs("#simRoot"), html = S.markup && S.markup[key], init = S.sims[key];
    lab.key = key; lab.frame = null;
    if ((!html || !init) && S.legacy && S.legacy.has(key)) {
      K.refreshColors();
      lab.frame = S.legacy.mount(key);
      root.classList.toggle("is-paused", lab.paused);
      if (lab.onMount) lab.onMount(key);
      if (!running) { running = true; requestAnimationFrame(loop); }
      return true;
    }
    if (!html || !init) {
      root.innerHTML = '<div class="box"><p>The simulation for this topic is not available yet.</p></div>';
      return false;
    }
    root.innerHTML = '<section class="topic-sim" id="sec-' + key + '">' + html + insightHtml(key) + quizHtml(key) + "</section>";
    K.refreshColors();
    try { lab.frame = init(); } catch (e) { console.error("sim init failed:", key, e); root.insertAdjacentHTML("beforeend", '<p class="note">This simulation failed to start.</p>'); return false; }
    wireQuiz(key);
    root.classList.toggle("is-paused", lab.paused);
    if (lab.onMount) lab.onMount(key);
    if (!running) { running = true; requestAnimationFrame(loop); }
    return true;
  };

  function loop(ts) {
    var dt = Math.min(0.1, (ts - (last || ts)) / 1000); last = ts;
    if (lab.frame && !lab.paused) {
      try { lab.frame(dt * lab.speed); } catch (e) { console.error("sim frame failed:", lab.key, e); lab.frame = null; }
    }
    requestAnimationFrame(loop);
  }

  lab.setPaused = function (p) { lab.paused = p; var r = K.qs("#simRoot"); if (r) r.classList.toggle("is-paused", p); };
  lab.setSpeed = function (s) { lab.speed = s; };
})(window.Syslab);
