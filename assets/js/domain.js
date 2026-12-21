// ---- 22. Domain Expansion: Infinite Void ----
// Terminal command `domain expansion` (or `expand`). The page is swallowed by
// an expanding void full of streaming light; "release domain" or Esc brings
// everything back. Reduced motion gets a still void with the same text.
(function () {
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var active = null;

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  }

  function starfield(canvas) {
    var ctx = canvas.getContext("2d");
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    var w, h, cx, cy, stars = [], N = 520, raf = 0, t0 = performance.now(), running = true;
    var palette = ["255,255,255", "190,225,255", "125,207,255", "187,154,247"];
    function size() {
      w = canvas.width = Math.floor(window.innerWidth * dpr);
      h = canvas.height = Math.floor(window.innerHeight * dpr);
      cx = w / 2; cy = h / 2;
    }
    function spawn(s, far) {
      s.x = (Math.random() - 0.5) * w * 1.6;
      s.y = (Math.random() - 0.5) * h * 1.6;
      s.z = far ? w : Math.random() * w;
      s.pz = s.z;
      s.c = palette[(Math.random() * palette.length) | 0];
      return s;
    }
    size();
    for (var i = 0; i < N; i++) stars.push(spawn({}, false));
    window.addEventListener("resize", size);

    function frame(now) {
      if (!running) return;
      var t = (now - t0) / 1000;
      var speed = w * (0.004 + Math.min(t, 3) * 0.006); // accelerates into the void
      ctx.fillStyle = "rgba(2, 3, 8, 0.32)";
      ctx.fillRect(0, 0, w, h);

      // the eye of the void: a slow-breathing halo in the center
      var r = Math.min(w, h) * (0.16 + 0.015 * Math.sin(t * 1.7));
      var g = ctx.createRadialGradient(cx, cy, r * 0.15, cx, cy, r * 2.4);
      g.addColorStop(0, "rgba(235,245,255,0.55)");
      g.addColorStop(0.18, "rgba(125,207,255,0.22)");
      g.addColorStop(0.5, "rgba(122,90,247,0.08)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(cx, cy, r * 2.4, 0, Math.PI * 2); ctx.fill();

      for (var i = 0; i < stars.length; i++) {
        var s = stars[i];
        s.pz = s.z;
        s.z -= speed;
        if (s.z <= 1) { spawn(s, true); continue; }
        var k = w * 0.5;
        var x = cx + (s.x / s.z) * k, y = cy + (s.y / s.z) * k;
        var px = cx + (s.x / s.pz) * k, py = cy + (s.y / s.pz) * k;
        if (x < -50 || x > w + 50 || y < -50 || y > h + 50) { spawn(s, true); continue; }
        var a = Math.min(1, (1 - s.z / w) * 1.4);
        ctx.strokeStyle = "rgba(" + s.c + "," + a.toFixed(3) + ")";
        ctx.lineWidth = Math.max(0.6, (1 - s.z / w) * 2.6) * dpr;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x, y); ctx.stroke();
      }
      raf = requestAnimationFrame(frame);
    }
    if (reduce) {
      // one still frame
      ctx.fillStyle = "#020308"; ctx.fillRect(0, 0, w, h);
      for (var j = 0; j < 30; j++) frame(t0 + j * 16);
      running = false;
    } else {
      raf = requestAnimationFrame(frame);
    }
    return function stop() {
      running = false;
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", size);
    };
  }

  function expand(origin) {
    if (active) return;
    var root = el("div", "dx");
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-label", "Domain Expansion: Infinite Void");
    var ox = origin ? origin.x : window.innerWidth / 2, oy = origin ? origin.y : window.innerHeight / 2;
    root.style.setProperty("--ox", ox + "px");
    root.style.setProperty("--oy", oy + "px");

    var call = el("div", "dx-call");
    call.appendChild(el("span", "dx-kanji", "領域展開"));
    call.appendChild(el("span", "dx-sub", "DOMAIN EXPANSION"));

    var voidEl = el("div", "dx-void");
    var canvas = el("canvas", "dx-canvas");
    voidEl.appendChild(canvas);
    var name = el("div", "dx-name");
    name.appendChild(el("span", "dx-kanji", "無量空処"));
    name.appendChild(el("span", "dx-sub", "INFINITE VOID"));
    var hint = el("p", "dx-hint", "infinite information, endlessly. nothing here can reach you.");
    var btn = el("button", "dx-release", "[ release domain ]");
    btn.type = "button";
    voidEl.appendChild(name);
    voidEl.appendChild(hint);
    voidEl.appendChild(btn);

    // 31. sound, with a mute button that stays available from the first second
    var snd = window.__dxSound && window.__dxSound.supported ? window.__dxSound : null, mute = null;
    if (snd) {
      mute = el("button", "dx-mute");
      mute.type = "button";
      var label = function () { mute.textContent = snd.muted() ? "sound: off" : "sound: on"; };
      label();
      mute.addEventListener("click", function () { snd.setMuted(!snd.muted()); label(); });
    }

    root.appendChild(call);
    root.appendChild(voidEl);
    if (mute) root.appendChild(mute);
    document.body.appendChild(root);
    document.documentElement.classList.add("dx-on");

    var stop = null;
    var timers = [];
    var prevFocus = document.activeElement;
    function later(fn, ms) { timers.push(setTimeout(fn, reduce ? 0 : ms)); }

    if (snd) snd.open(reduce ? 0 : 1.3);
    requestAnimationFrame(function () { root.classList.add("s1"); });   // the call
    later(function () { root.classList.add("s2"); stop = starfield(canvas); }, 1300);  // the void opens
    later(function () { root.classList.add("s3"); btn.focus({ preventScroll: true }); }, 2300); // inside

    function release() {
      if (!active) return;
      active = null;
      timers.forEach(clearTimeout);
      document.removeEventListener("keydown", onKey, true);
      root.classList.add("out");
      if (snd) snd.close();
      setTimeout(function () {
        if (stop) stop();
        root.remove();
        document.documentElement.classList.remove("dx-on");
        if (prevFocus && prevFocus.focus) prevFocus.focus({ preventScroll: true });
      }, reduce ? 0 : 700);
      if (window.__buddySay) window.__buddySay("...welcome back.");
    }
    function onKey(e) {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); release(); }
      else if (e.key === "Tab") { e.preventDefault(); (mute && document.activeElement === btn ? mute : btn).focus(); }
    }
    document.addEventListener("keydown", onKey, true);
    btn.addEventListener("click", release);
    active = { release: release };
    if (window.__buddySay) setTimeout(function () { window.__buddySay("nah, I'd win."); }, reduce ? 0 : 2600);
  }

  window.__domainExpansion = expand;
})();
