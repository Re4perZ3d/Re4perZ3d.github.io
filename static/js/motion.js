// Motion layer: reading progress, card spotlight, scroll reveal, code copy.
(function () {
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---- 8. reading progress bar ----
  var bar = document.querySelector(".read-progress");
  var article = document.querySelector(".prose");
  if (bar && article) {
    var ticking = false;
    var update = function () {
      ticking = false;
      var r = article.getBoundingClientRect();
      var total = r.height - window.innerHeight;
      var p = total > 0 ? Math.min(1, Math.max(0, -r.top / total)) : 1;
      bar.style.setProperty("--read", p.toFixed(4));
    };
    var onScroll = function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    update();
  }
})();

// ---- 9. cursor spotlight on cards and rows ----
(function () {
  if (!window.matchMedia || !window.matchMedia("(hover: hover)").matches) return;
  var SEL = ".card, .proj, .cat-card, .row";
  document.addEventListener("pointermove", function (e) {
    var el = e.target.closest && e.target.closest(SEL);
    if (!el) return;
    var r = el.getBoundingClientRect();
    el.style.setProperty("--mx", (e.clientX - r.left) + "px");
    el.style.setProperty("--my", (e.clientY - r.top) + "px");
  }, { passive: true });
})();
