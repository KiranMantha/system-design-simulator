/* App-wide helpers and shared state. Other files in js/app/ hang their functions off Syslab.app. */
window.Syslab = window.Syslab || {};
(function (S) {
  var A = S.app = { currentTopic: null };
  var catTitle = {};
  S.CATS.forEach(function (c) { catTitle[c.id] = c.title; });

  // One entry per topic, in the shape the grid and notes code expect.
  A.ALL = S.TOPICS.map(function (t) {
    return { id: t.id, key: t.key, title: t.short, fullTitle: t.title, area: catTitle[t.cat] || t.cat, level: t.level, min: t.mins, desc: t.desc, tags: t.tags || [] };
  });
  // Older versions of the page used these ids for notes; map them onto the current topic ids.
  A.ID_MAP = {
    "lb-basics": "site-load-balancing", "cache-hit": "site-caching", "spike": "site-autoscaling", "crash": "site-resilience",
    "saturation": "site-rate-limiting", "sharding": "site-sharding", "rate-limit": "site-rate-limiting", "idempotency": "site-idempotency",
    "replication": "site-replication", "llm-cache": "site-semantic-caching", "interview": "site-url-shortener"
  };
  A.byId = function (id) { return A.ALL.filter(function (t) { return t.id === id; })[0]; };

  A.$ = function (id) { return document.getElementById(id); };
  A.el = function (tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  A.topicName = function (id) {
    if (id === "general") return "General";
    var t = A.byId(id);
    return t ? t.title : "Unknown topic";
  };
  var tt = null;
  A.toast = function (msg) {
    var t = A.$("toast");
    t.textContent = msg; t.classList.add("show");
    clearTimeout(tt); tt = setTimeout(function () { t.classList.remove("show"); }, 2200);
  };
})(window.Syslab);
