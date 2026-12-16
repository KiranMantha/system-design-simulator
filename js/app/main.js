/* Start-up: keyboard shortcuts, first render and the default topic. */
(function (S) {
  var A = S.app, $ = A.$;
  document.addEventListener("keydown", function (e) {
    var tag = (e.target && e.target.tagName) || "";
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); $("search").focus(); $("topics").scrollIntoView({ behavior: "smooth" }); return; }
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (e.key === "[") A.step(-1);
    else if (e.key === "]") A.step(1);
    else if (e.key.toLowerCase() === "p") A.togglePause();
  });
  window.addEventListener("hashchange", A.fromHash);

  A.refreshAll();
  // Show the deep-linked topic, or caching by default; notes attach to whichever topic is open.
  if (!A.fromHash()) A.openTopic(A.byId("site-caching"), true);
})(window.Syslab);
