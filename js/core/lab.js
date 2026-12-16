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

  lab.mount = function (key) {
    var root = K.qs("#simRoot"), html = S.markup && S.markup[key], init = S.sims[key];
    lab.key = key; lab.frame = null;
    if (!html || !init) {
      root.innerHTML = '<div class="box"><p>The simulation for this topic is not available yet.</p></div>';
      return false;
    }
    root.innerHTML = '<section class="topic-sim" id="sec-' + key + '">' + html + insightHtml(key) + "</section>";
    K.refreshColors();
    try { lab.frame = init(); } catch (e) { console.error("sim init failed:", key, e); root.insertAdjacentHTML("beforeend", '<p class="note">This simulation failed to start.</p>'); return false; }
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
