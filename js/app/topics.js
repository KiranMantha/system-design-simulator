/* Topic grid, the lab header (pause / speed), the notes panel under the lab, and deep links. */
(function (S) {
  var A = S.app, $ = A.$, el = A.el, toast = A.toast;

  A.renderTopics = function () {
    var q = $("search").value.trim().toLowerCase(), lvl = $("level").value;
    var list = A.ALL.filter(function (t) {
      var hit = !q || (t.title + " " + t.area + " " + t.desc + " " + t.tags.join(" ")).toLowerCase().indexOf(q) !== -1;
      return hit && (!lvl || t.level === lvl);
    });
    var grid = $("topicGrid"); grid.innerHTML = "";
    list.forEach(function (t) {
      var card = el("article", "card topic" + (A.currentTopic === t.id ? " active" : ""));
      card.dataset.id = t.id; card.tabIndex = 0; card.setAttribute("role", "button");
      card.appendChild(el("div", "area", t.area));
      card.appendChild(el("h3", null, t.title));
      card.appendChild(el("p", null, t.desc));
      card.appendChild(el("span", "tag " + t.level.toLowerCase(), t.level));
      card.appendChild(el("span", "tag", t.min + " min"));
      card.appendChild(el("span", "tag", S.sims[t.key] ? "live sim" : "approximate"));
      var count = A.notes.filter(function (n) { return n.topic === t.id; }).length;
      if (count) card.appendChild(el("span", "tag notes", count + (count === 1 ? " note" : " notes")));
      card.addEventListener("click", function () { A.openTopic(t); });
      card.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); A.openTopic(t); } });
      grid.appendChild(card);
    });
    $("topicEmpty").hidden = list.length > 0;
  };

  A.openTopic = function (t, noScroll) {
    A.currentTopic = t.id;
    S.lab.mount(t.key);
    $("simArea").textContent = t.area + " · " + t.level + " · " + t.min + " min";
    [].forEach.call(document.querySelectorAll(".topic"), function (c) { c.classList.toggle("active", c.dataset.id === t.id); });
    $("addTopicNote").disabled = false;
    if (A.markNav) A.markNav();
    A.renderTopicNotes();
    try { history.replaceState(null, "", "#topic=" + t.id); } catch (e) { /* sandboxed frame */ }
    if (!noScroll) $("simulator").scrollIntoView({ behavior: "smooth" });
  };

  A.step = function (dir) {
    var ids = A.ALL.map(function (t) { return t.id; }), i = ids.indexOf(A.currentTopic);
    i = (i + dir + ids.length) % ids.length;
    A.openTopic(A.ALL[i], true);
    toast(A.ALL[i].title);
  };

  A.renderTopicNotes = function () {
    var box = $("topicNotes"); box.innerHTML = "";
    if (!A.currentTopic) { box.appendChild(el("p", "note", "Pick a topic above to see and add its notes.")); return; }
    var list = A.notesFor(A.currentTopic);
    if (!list.length) box.appendChild(el("p", "note", "No notes for this topic yet."));
    list.slice(0, 3).forEach(function (n) {
      var row = el("div", "tn"), b = el("button", "linkbtn", n.title);
      b.addEventListener("click", function () { A.editNote(n.id); });
      row.appendChild(b); box.appendChild(row);
    });
    if (list.length > 3) {
      var all = el("button", "linkbtn", "View all " + list.length + " in My notes");
      all.addEventListener("click", function () { A.showNotesFor(A.currentTopic); });
      box.appendChild(all);
    }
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

  $("addTopicNote").addEventListener("click", function () { A.openEditor(null, A.currentTopic); });
  $("search").addEventListener("input", A.renderTopics);
  $("level").addEventListener("change", A.renderTopics);

  A.fromHash = function () {
    var m = location.hash.match(/topic=([\w-]+)/);
    if (!m) return false;
    var t = A.byId(m[1]);
    if (t) A.openTopic(t, true);
    return !!t;
  };
})(window.Syslab);
