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

// ---- 10. scroll reveal for cards and rows below the fold ----
(function () {
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce || !("IntersectionObserver" in window)) return;
  var items = document.querySelectorAll("main .card, main .proj, main .cat-card, main .row, main .exp, main .shot");
  if (!items.length) return;
  var vh = window.innerHeight;
  var io = new IntersectionObserver(function (entries) {
    var i = 0;
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      var el = e.target;
      io.unobserve(el);
      el.style.setProperty("--rv-d", Math.min(i++ * 70, 420) + "ms");
      el.classList.add("rv-in");
      // hand the element back to its own hover transitions once it has landed
      setTimeout(function () { el.classList.remove("rv", "rv-in"); el.style.removeProperty("--rv-d"); }, 1100);
    });
  }, { rootMargin: "0px 0px -6% 0px" });
  items.forEach(function (el) {
    if (el.getBoundingClientRect().top > vh) { el.classList.add("rv"); io.observe(el); }
  });
})();

// ---- 11. copy button on code blocks in writeups ----
(function () {
  var blocks = document.querySelectorAll(".prose pre");
  blocks.forEach(function (pre) {
    var host = pre.parentElement && pre.parentElement.classList.contains("highlight") ? pre.parentElement : null;
    if (!host) {
      host = document.createElement("div");
      pre.parentNode.insertBefore(host, pre);
      host.appendChild(pre);
    }
    host.classList.add("code-wrap");
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "code-copy";
    btn.textContent = "copy";
    btn.setAttribute("aria-label", "Copy code to clipboard");
    btn.addEventListener("click", function () {
      var text = (pre.querySelector("code") || pre).innerText.replace(/\n$/, "");
      var done = function () {
        btn.textContent = "copied!";
        btn.classList.add("done");
        setTimeout(function () { btn.textContent = "copy"; btn.classList.remove("done"); }, 1600);
      };
      var legacy = function () {
        var ta = document.createElement("textarea");
        ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
        document.body.appendChild(ta); ta.select();
        var ok = false;
        try { ok = document.execCommand("copy"); } catch (e) {}
        document.body.removeChild(ta);
        if (ok) done();
        else { btn.textContent = "copy failed"; setTimeout(function () { btn.textContent = "copy"; }, 1800); }
      };
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, legacy);
      else legacy();
    });
    host.appendChild(btn);
  });
})();

// ---- 15. the dock slides away while scrolling down and returns on scroll up ----
(function () {
  var dock = document.querySelector(".dock");
  var bar = document.querySelector(".read-progress");
  if (bar) document.body.appendChild(bar); // keep the progress bar above the sticky top bar
  if (!dock) return;
  var lastY = window.scrollY, ticking = false;
  function update() {
    ticking = false;
    var y = window.scrollY;
    var nearBottom = window.innerHeight + y >= document.documentElement.scrollHeight - 80;
    if (y > lastY + 4 && y > 240 && !nearBottom && !dock.contains(document.activeElement)) dock.classList.add("dock-away");
    else if (y < lastY - 4 || nearBottom || y < 240) dock.classList.remove("dock-away");
    lastY = y;
  }
  window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
})();
