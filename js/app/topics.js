/* Opening a topic, stepping through topics, the lab header (pause / speed) and deep links. */
(function (S) {
  var A = S.app, $ = A.$, toast = A.toast;

  A.openTopic = function (t, noScroll) {
    A.currentTopic = t.id;
    S.lab.mount(t.key);
    $("simArea").textContent = t.area + " · " + t.level + " · " + t.min + " min";
    if (A.markNav) A.markNav();
    A.syncEditor();
    try { history.replaceState(null, "", "#topic=" + t.id); } catch (e) { /* sandboxed frame */ }
    if (!noScroll) $("simulator").scrollIntoView({ behavior: "smooth" });
  };

  A.step = function (dir) {
    var ids = A.ALL.map(function (t) { return t.id; }), i = ids.indexOf(A.currentTopic);
    i = (i + dir + ids.length) % ids.length;
    A.openTopic(A.ALL[i], true);
    toast(A.ALL[i].title);
  };

  A.togglePause = function () {
    S.lab.setPaused(!S.lab.paused);
    $("pause").textContent = S.lab.paused ? "▶" : "❚❚";
    $("pause").title = S.lab.paused ? "Resume" : "Pause";
    $("live").textContent = S.lab.paused ? "PAUSED" : "LIVE";
  };
  $("pause").addEventListener("click", A.togglePause);
  [].forEach.call(document.querySelectorAll("[data-speed]"), function (b) {
    b.addEventListener("click", function () {
      S.lab.setSpeed(+b.dataset.speed);
      [].forEach.call(document.querySelectorAll("[data-speed]"), function (x) { x.classList.toggle("on", x === b); });
    });
  });


  A.fromHash = function () {
    var m = location.hash.match(/topic=([\w-]+)/);
    if (!m) return false;
    var t = A.byId(m[1]);
    if (t) A.openTopic(t, true);
    return !!t;
  };
})(window.Syslab);
