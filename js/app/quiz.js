/* The page-level quick quiz (separate from the per-topic quizzes in each lab). */
(function (S) {
  var A = S.app, $ = A.$, el = A.el;
  var QUIZ = [
    { q: "A cache has an 80% hit rate. What fraction of requests reaches the backend?",
      opts: ["80%", "20%", "100%", "50%"], a: 1,
      why: "Only misses go to the backend. An 80% hit rate leaves 20% of requests for the servers." },
    { q: "Why does latency rise sharply near full utilisation?",
      opts: ["Network cables slow down", "Requests queue behind each other", "Servers reboot automatically", "DNS caches expire"], a: 1,
      why: "Near 100% utilisation, requests wait in queues, so waiting time grows much faster than load." },
    { q: "After one of three servers fails, what should the balancer do?",
      opts: ["Keep sending it a third of traffic", "Stop routing to it and spread load over the survivors", "Shut down the other two", "Wait for a manual restart"], a: 1,
      why: "Health checks remove the failed node from rotation, and the remaining nodes absorb its traffic." },
    { q: "Why can dropping some requests be better than queuing all of them?",
      opts: ["Dropped requests cost nothing", "A bounded queue keeps latency predictable for the requests that are served", "Clients never retry", "Queues cannot hold data"], a: 1,
      why: "Unbounded queues make every request slow. Rejecting early keeps latency bounded for accepted work." }
  ];

  function renderQuiz() {
    var box = $("quizBox");
    box.innerHTML = "";
    var score = 0, answered = 0;
    var scoreEl = el("div", "score");
    QUIZ.forEach(function (item, qi) {
      var wrap = el("div", "q");
      wrap.appendChild(el("p", null, (qi + 1) + ". " + item.q));
      var exp = el("div", "explain");
      exp.hidden = true;
      var buttons = [];
      item.opts.forEach(function (text, oi) {
        var b = el("button", "btn opt", text);
        b.type = "button";
        b.addEventListener("click", function () {
          if (wrap.dataset.done) return;
          wrap.dataset.done = "1";
          answered++;
          if (oi === item.a) score++;
          buttons.forEach(function (x, xi) {
            x.disabled = true;
            if (xi === item.a) x.style.borderColor = "var(--accent)";
          });
          exp.textContent = (oi === item.a ? "Correct. " : "Not quite. ") + item.why;
          exp.hidden = false;
          scoreEl.textContent = "Score: " + score + " / " + QUIZ.length + (answered === QUIZ.length ? " (finished)" : "");
        });
        buttons.push(b);
        wrap.appendChild(b);
      });
      wrap.appendChild(exp);
      box.appendChild(wrap);
    });
    box.appendChild(scoreEl);
  }

  renderQuiz();
})(window.Syslab);
