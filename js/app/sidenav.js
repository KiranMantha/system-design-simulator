/* Sidebar listing every topic by category, with search and an active marker. */
(function (S) {
  var A = S.app;

  A.markNav = function () {
    [].forEach.call(document.querySelectorAll(".sidenav a"), function (a) {
      var on = a.dataset.id === A.currentTopic; a.classList.toggle("active", on);
      if (on) { a.parentNode.open = true; var box = a.closest(".sidenav"), r = a.getBoundingClientRect(), b = box.getBoundingClientRect(); if (r.top < b.top || r.bottom > b.bottom) box.scrollTop += r.top - b.top - b.height / 2; }
    });
  };

  function build() {
    var nav = document.createElement("aside"); nav.className = "sidenav"; nav.setAttribute("aria-label", "All topics");
    nav.innerHTML = '<input type="search" id="navSearch" placeholder="Filter topics" aria-label="Filter topics"><div id="navList"></div>';
    document.body.appendChild(nav); document.body.classList.add("has-nav");
    var list = nav.querySelector("#navList");
    S.CATS.forEach(function (c) {
      var items = A.ALL.filter(function (t) { return t.key && S.TOPICS.some(function (x) { return x.id === t.id && x.cat === c.id; }); });
      if (!items.length) return;
      var d = document.createElement("details"); d.dataset.cat = c.id; d.open = true;
      d.innerHTML = "<summary>" + c.title + " <span>" + items.length + "</span></summary>";
      items.forEach(function (t) {
        var a = document.createElement("a"); a.href = "#topic=" + t.id; a.dataset.id = t.id; a.dataset.q = (t.title + " " + t.fullTitle + " " + t.tags.join(" ")).toLowerCase();
        a.innerHTML = "<span>" + t.title + "</span>" + (S.sims[t.key] ? "" : "<small>approx</small>");
        a.addEventListener("click", function (e) { e.preventDefault(); A.openTopic(t); document.body.classList.remove("nav-open"); });
        d.appendChild(a);
      });
      list.appendChild(d);
    });
    nav.querySelector("#navSearch").addEventListener("input", function (e) {
      var q = e.target.value.trim().toLowerCase(), any = false;
      [].forEach.call(list.querySelectorAll("details"), function (d) {
        var n = 0; [].forEach.call(d.querySelectorAll("a"), function (a) { var ok = !q || a.dataset.q.indexOf(q) >= 0; a.hidden = !ok; if (ok) n++; });
        d.hidden = !n; if (q && n) d.open = true; any = any || n > 0;
      });
      var none = list.querySelector(".none"); if (!any && !none) { none = document.createElement("p"); none.className = "none"; none.textContent = "No topics match."; list.appendChild(none); } else if (any && none) none.remove();
    });
    var btn = document.createElement("button"); btn.className = "btn sm navtoggle"; btn.textContent = "☰ Topics"; btn.setAttribute("aria-label", "Show all topics");
    btn.addEventListener("click", function () { document.body.classList.toggle("nav-open"); });
    var navlinks = document.querySelector(".nav"); navlinks.insertBefore(btn, navlinks.firstChild);
    A.markNav();
  }
  build();
})(window.Syslab);
