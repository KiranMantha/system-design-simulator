/* Shared helpers for every simulation: DOM, maths and number formatting. */
window.Syslab = window.Syslab || {};
(function (S) {
  var K = S.core = S.core || {};

  K.qs = function (sel) { return document.querySelector(sel); };
  K.clamp = function (v, lo, hi) { return Math.max(lo, Math.min(hi, v)); };
  K.mean = function (a) { return a.length ? a.reduce(function (s, x) { return s + x; }, 0) / a.length : 0; };
  K.p95 = function (a) {
    if (!a.length) return 0;
    var s = a.slice().sort(function (x, y) { return x - y; });
    return s[Math.min(s.length - 1, Math.floor(s.length * 0.95))];
  };
  K.ms = function (v) { return v >= 1000 ? (v / 1000).toFixed(v >= 10000 ? 0 : 1) + " s" : Math.round(v) + " ms"; };
  K.num = function (v) { return v >= 1000 ? (v / 1000).toFixed(v % 1000 ? 1 : 0) + "k" : String(Math.round(v)); };
  K.pct = function (v) { return Math.round(v * 100) + "%"; };
  K.mmss = function (t) { t = Math.floor(t); return Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0"); };
  K.ease = function (t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; };
  K.esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  // Stable 32-bit string hash (FNV-1a with a final mix).
  K.hash = function (s) {
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    h ^= h >>> 13; h = Math.imul(h, 1540483477); h ^= h >>> 15;
    return h >>> 0;
  };
  // Fixed 50 ms sub-steps keep the model stable at any frame rate or speed.
  K.step = function (state, fn, dt) {
    state.accum = (state.accum || 0) + dt;
    while (state.accum >= 0.05) { fn(0.05); state.accum -= 0.05; }
  };
  K.reduced = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Palette read from the CSS variables on #simRoot, so light and dark themes both work.
  K.C = {};
  K.FONT = 'Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif';
  var NAMES = ["paper", "surface", "panel", "grid", "ink", "muted", "line", "wire", "signal", "ok", "bad", "c-dns", "c-tcp", "c-tls", "c-http", "c-job"];
  K.refreshColors = function () {
    var cs = getComputedStyle(document.getElementById("simRoot") || document.documentElement);
    NAMES.forEach(function (n) { K.C[n] = cs.getPropertyValue("--" + n).trim(); });
  };
  if (typeof matchMedia === "function") {
    try { matchMedia("(prefers-color-scheme: dark)").addEventListener("change", K.refreshColors); } catch (e) { /* old browsers */ }
  }
})(window.Syslab);
