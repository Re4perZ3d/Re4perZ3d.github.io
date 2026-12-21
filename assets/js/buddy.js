// ---- 23 + 25 + 30 + 32. Nyx, the cyber cat ----
// A cloaked neon cat that roams the page, hops onto cards, sits,
// follows the cursor with her eyes, naps when you go quiet, and talks when you
// pet her (click). The matrix command gives her shades. The × sends her away
// on this browser; `pet` in the terminal calls her back.
(function () {
  var NAME = "nyx";
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
    sget: function (k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
    sset: function (k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} }
  };

  var LINES = [
    "meow. try typing ` and then 'help'.",
    "purr... 0 alerts in the queue. suspicious.",
    "I found a kerberoastable SPN. it was mine.",
    "sudo pet cat",
    "nyaa~ 50 machines and counting.",
    "have you tried turning the DC off and on again?",
    "I only nap on warm GPUs.",
    "rule #1 of DFIR: the timestamps lie.",
    "my favorite port is 4444. don't tell blue team.",
    "press / to search. I'll wait.",
    "BloodHound? I prefer BloodCat.",
    "*knocks your payload off the table*",
    "I patrol this page so the SOC doesn't have to.",
    "follow the white rabbit? I ate it.",
    "nine lives, zero CVEs."
  ];
  var SECTION_HELLO = {
    writeups: "good pick. grab a coffee, this one's long.",
    certs: "all of these were earned. I watched.",
    projects: "he built these. I supervised.",
    cheatsheets: "copy the commands, not the typos.",
    articles: "reading? I'll keep watch."
  };

  // ---- 32. the drawing ----
  // Black hooded cloak with a blue-to-red neon rim, one blue and one red eye.
  // Four poses (sit, walk, jump, sleep) share one head; CSS shows one at a time.
  var RIM = 'fill="url(#bd-cloak)" stroke="url(#bd-rim)" stroke-width="2.6" stroke-linejoin="round" filter="url(#bd-glow)"';
  var FUR = 'fill="url(#bd-furg)" stroke="#5b4bb0" stroke-width="1.4" stroke-linejoin="round"';

  function head(asleep) {
    var ear = '<path d="M55 17 C52 27 52 36 54 44 C58 39 63 36 69 34 C65 28 60 22 55 17 Z" fill="#2c2350" stroke="#7a5cff" stroke-opacity=".5"/>';
    var shut = '<g class="bd-shut" fill="none" stroke-width="2.8" stroke-linecap="round" filter="url(#bd-glow)">' +
      '<path d="M67 74 Q78 82 89 75" stroke="#41c6ff"/><path d="M133 74 Q122 82 111 75" stroke="#ff5470"/></g>';
    var open = '<g class="bd-eyes">' +
      '<ellipse cx="78" cy="72" rx="16" ry="12" fill="url(#bd-haloB)"/><ellipse cx="122" cy="72" rx="16" ry="12" fill="url(#bd-haloR)"/>' +
      '<path d="M64 66 C70 60 85 61 91 76 C85 84 70 83 64 66 Z" fill="url(#bd-eyeB)"/><path d="M136 66 C130 60 115 61 109 76 C115 84 130 83 136 66 Z" fill="url(#bd-eyeR)"/>' +
      '<g class="bd-pupils"><ellipse cx="79" cy="71.5" rx="2.5" ry="7.4"/><ellipse cx="121" cy="71.5" rx="2.5" ry="7.4"/></g>' +
      '<circle cx="75" cy="68" r="2.1" fill="#fff"/><circle cx="117" cy="68" r="2.1" fill="#fff"/>' +
      '<path d="M62 64 C70 57 85 58 92 75 M138 64 C130 57 115 58 108 75" fill="none" stroke="#070512" stroke-width="2.4" stroke-linecap="round"/></g>' +
      '<path class="bd-shades" d="M60 63 H94 V70 Q93 84 78 84 Q62 84 60 70 Z M106 63 H140 V70 Q138 84 122 84 Q107 84 106 70 Z M94 66 H106"/>';
    return '<path d="M100 25 C91 25 83 27 76 31 C70 21 61 11 52 6 C47 19 45 35 47 50 C41 60 39 73 43 84 C50 101 74 112 100 112 C126 112 150 101 157 84 C161 73 159 60 153 50 C155 35 153 19 148 6 C139 11 130 21 124 31 C117 27 109 25 100 25 Z" ' + RIM + '/>' +
      ear + '<g transform="matrix(-1 0 0 1 200 0)">' + ear + '</g>' +
      '<path d="M100 45 C88 40 70 42 60 54 C51 66 53 82 65 91 C76 99 89 102 100 102 C111 102 124 99 135 91 C147 82 149 66 140 54 C130 42 112 40 100 45 Z" fill="url(#bd-furg)" stroke="#080611" stroke-width="3"/>' +
      '<path d="M58 57 C70 43 88 42 100 47 C112 42 130 43 142 57" fill="none" stroke="#04030a" stroke-width="5" opacity=".55"/>' +
      '<path d="M100 48 l4 6 -4 7 -4 -7 Z" fill="#c99bff"/>' +
      (asleep ? shut : open) +
      '<path d="M96 84 Q100 82.4 104 84 Q103 88 100 89 Q97 88 96 84 Z" fill="#ff9dbb"/>' +
      '<path d="M100 89 V91 M100 91 Q96 96 91 93 M100 91 Q104 96 109 93" fill="none" stroke="#8d80c4" stroke-width="1.6" stroke-linecap="round"/>' +
      '<g fill="none" stroke-width="1.3" stroke-linecap="round" opacity=".85"><path d="M66 85 Q50 82 36 85 M67 90 Q52 91 40 97" stroke="#7fdcff"/><path d="M134 85 Q150 82 164 85 M133 90 Q148 91 160 97" stroke="#ff8fa6"/></g>';
  }
  function badge(x, y, k) {
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + k + ')"><g class="bd-badge">' +
      '<path d="M0 -12 L10.5 -6 V6 L0 12 L-10.5 6 V-6 Z" fill="#160f2c" stroke="#b77bff" stroke-width="2" filter="url(#bd-glow)"/><text y="3.8" text-anchor="middle">RZ</text></g></g>';
  }
  function tail(d) {
    return '<g class="bd-tail" fill="none" stroke-linecap="round"><path d="' + d + '" stroke="#ff3563" stroke-width="13" filter="url(#bd-glow)"/><path d="' + d + '" stroke="#141024" stroke-width="9"/></g>';
  }
  function paw(x) {
    return '<path d="M' + (x - 10) + ' 181 C' + (x - 11) + ' 172 ' + (x + 11) + ' 172 ' + (x + 10) + ' 181 C' + (x + 9) + ' 185 ' + (x - 9) + ' 185 ' + (x - 10) + ' 181 Z M' + (x - 3) + ' 183 v-4 M' + (x + 3) + ' 183 v-4" fill="#231d40" stroke="#4a3f80" stroke-width="1.2" stroke-linecap="round"/>';
  }
  // l = [x, y, angle, hind leg?, animation class]
  function leg(l) {
    return '<g transform="translate(' + l[0] + ' ' + l[1] + ') rotate(' + l[2] + ')"><g class="' + l[4] + '"><path ' + FUR + ' d="' +
      (l[3] ? 'M-12 -10 C-15 6 -8 14 -8 22 C-9 32 -7 40 -7 45 H8 C9 41 5 39 4 37 C4 28 9 18 12 4 C13 -8 -6 -18 -12 -10 Z'
            : 'M-9 -10 C-8 8 -6 24 -6 45 H9 C10 41 6 39 5 37 C6 24 9 8 9 -10 Z') + '"/></g></g>';
  }
  function side(cls, tailPath, cloakBack, legs) {
    return '<g class="' + cls + '"><g transform="translate(-20 22)">' + tail(tailPath) + leg(legs[0]) + leg(legs[1]) +
      '<g class="bd-bob"><path d="M44 100 C42 80 62 74 86 76 C116 78 140 70 166 72 C182 84 180 112 164 120 C140 126 104 118 80 124 C58 128 46 118 44 100 Z" ' + FUR + '/></g>' +
      leg(legs[2]) + leg(legs[3]) +
      '<g class="bd-bob"><path d="M168 66 C140 60 112 66 88 68 C70 69 50 66 ' + cloakBack + ' C70 108 112 116 164 112 Z" ' + RIM + '/>' +
      '<path d="M60 84 C90 80 120 82 150 80 M56 96 C90 92 120 96 150 94" stroke="#8f6bff" stroke-opacity=".3" stroke-width="1.4" fill="none"/>' +
      '<g transform="translate(116 14) scale(.72)">' + head() + '</g>' + badge(188, 103, 0.72) + '</g></g></g>';
  }
  function eyeGrad(id, a, b, c) {
    return '<radialGradient id="' + id + '" cx=".5" cy=".6" r=".65"><stop offset="0" stop-color="' + a + '"/><stop offset=".45" stop-color="' + b + '"/><stop offset="1" stop-color="' + c + '"/></radialGradient>';
  }
  function halo(id, c) {
    return '<radialGradient id="' + id + '"><stop offset=".3" stop-color="' + c + '" stop-opacity=".5"/><stop offset="1" stop-color="' + c + '" stop-opacity="0"/></radialGradient>';
  }

  var svg = '<svg viewBox="0 0 200 200" aria-hidden="true"><defs>' +
    '<linearGradient id="bd-rim" gradientUnits="userSpaceOnUse" x1="35" y1="0" x2="165" y2="0"><stop offset="0" stop-color="#35c8ff"/><stop offset=".42" stop-color="#8f6bff"/><stop offset=".62" stop-color="#c04dff"/><stop offset="1" stop-color="#ff3563"/></linearGradient>' +
    '<linearGradient id="bd-cloak" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d1935"/><stop offset="1" stop-color="#0a0815"/></linearGradient>' +
    '<linearGradient id="bd-furg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#262143"/><stop offset="1" stop-color="#120f22"/></linearGradient>' +
    eyeGrad("bd-eyeB", "#d5f8ff", "#41c6ff", "#1763e8") + eyeGrad("bd-eyeR", "#ffe0e2", "#ff5470", "#d3143f") + halo("bd-haloB", "#35a8ff") + halo("bd-haloR", "#ff3563") +
    '<filter id="bd-glow" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="3.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>' +
    '</defs>' +
    '<ellipse class="bd-shadow" cx="102" cy="187" rx="66" ry="6"/>' +
    '<g class="bd-sit">' + tail("M138 172 C168 178 186 160 177 138 C172 126 160 128 162 138") + '<g class="bd-body">' +
      '<path d="M70 98 C54 116 43 148 37 182 L50 177 L58 185 L70 179 H130 L142 185 L150 177 L163 182 C157 148 146 116 130 98 Z" ' + RIM + '/>' +
      '<path d="M80 104 C71 128 70 156 74 181 H126 C130 156 129 128 120 104 Z" fill="url(#bd-furg)"/>' +
      '<path d="M80 106 C71 130 70 156 74 179 M120 106 C129 130 130 156 126 179" fill="none" stroke="#6a55c8" stroke-opacity=".6" stroke-width="1.5"/>' +
      '<path d="M100 138 V180 M84 148 C82 160 82 170 83 178 M116 148 C118 160 118 170 117 178" stroke="#080611" stroke-width="2" fill="none"/>' +
      paw(87) + paw(113) +
      '<path d="M57 138 C53 150 50 162 48 172 M63 132 C60 146 58 160 58 174" stroke="#35c8ff" stroke-opacity=".35" stroke-width="1.4" fill="none"/>' +
      '<path d="M143 138 C147 150 150 162 152 172 M137 132 C140 146 142 160 142 174" stroke="#ff3563" stroke-opacity=".35" stroke-width="1.4" fill="none"/>' +
      head() + badge(100, 121, 1) + '</g></g>' +
    side("bd-walk", "M48 92 C24 92 14 72 22 52 C26 42 36 46 32 56", "36 78 C42 86 38 92 32 100 C44 102 48 108 44 118",
      [[84, 112, 0, 1, "bd-legB"], [136, 112, 0, 0, "bd-legA"], [60, 112, 0, 1, "bd-legA"], [158, 112, 0, 0, "bd-legB"]]) +
    side("bd-jump", "M50 98 C30 104 14 98 8 82", "26 54 C32 68 28 72 20 78 C34 82 38 88 34 96",
      [[80, 106, 46, 1, ""], [146, 100, -62, 0, ""], [62, 104, 58, 1, ""], [160, 98, -48, 0, ""]]) +
    '<g class="bd-nap"><g transform="translate(-10 0)"><g class="bd-body">' +
      '<path d="M30 182 C18 150 44 112 96 108 C154 104 196 134 194 166 C194 178 190 184 180 184 H40 Z" ' + RIM + '/>' +
      '<path d="M92 118 C130 112 172 132 176 164 M104 126 C132 124 156 140 160 166" stroke="#8f6bff" stroke-opacity=".35" stroke-width="1.5" fill="none"/>' +
      tail("M186 172 C176 186 130 184 104 181") + '<g transform="translate(-2 78) scale(.94)">' + head(true) + '</g></g>' +
      '<g class="bd-zzz"><text x="158" y="92" font-size="16">z</text><text x="174" y="72" font-size="22">z</text><text x="194" y="48" font-size="28">Z</text></g></g></g>' +
    '</svg>';

  var root, catBtn, bubble, pupils, bubbleTimer, sleepTimer, blinkTimer, pets = 0;

  function say(text, ms) {
    if (!root) return;
    bubble.textContent = text;
    root.classList.add("talking");
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(function () { root.classList.remove("talking"); }, ms || 3600);
  }

  function wake() {
    if (!root) return;
    if (root.classList.contains("sleep")) {
      root.classList.remove("sleep");
      root.classList.add("stretch");
      setTimeout(function () { root && root.classList.remove("stretch"); }, 600);
    }
    clearTimeout(sleepTimer);
    sleepTimer = setTimeout(function () { if (root && !root.classList.contains("talking")) nap(); }, 45000);
  }

  // lying down is wider than sitting: if that would cover text, nap on the ground
  function nap() {
    if (jumping) return;
    stopWalk();
    var r = root.getBoundingClientRect(), lie = function () { if (root) root.classList.add("sleep"); };
    if (mode === "perch" && !reduce && !fits(obstacles(r.top, r.bottom), r.left, r.top, NAPPING, root.classList.contains("small") ? SMALL : 1)) jumpDown(lie);
    else lie();
  }

  function blinkLoop() {
    clearTimeout(blinkTimer);
    blinkTimer = setTimeout(function () {
      if (!root) return;
      root.classList.add(Math.random() < 0.12 ? "glitch" : "blink");
      setTimeout(function () { root && root.classList.remove("glitch"); }, 320);
      setTimeout(function () { root && root.classList.remove("blink"); }, 140);
      blinkLoop();
    }, 2500 + Math.random() * 4000);
  }

  var px = 0, py = 0, ticking = false;
  function look() {
    ticking = false;
    if (!root || root.classList.contains("sleep")) return;
    var r = catBtn.getBoundingClientRect();
    var ex = r.left + r.width * 0.5, ey = r.top + r.height * 0.36;
    var dx = px - ex, dy = py - ey, d = Math.sqrt(dx * dx + dy * dy) || 1;
    var k = Math.min(1, d / 260);
    pupils.setAttribute("transform", "translate(" + (dx / d * 3.4 * k).toFixed(2) + " " + (dy / d * 2.4 * k).toFixed(2) + ")");
  }
  function onMove(e) {
    px = e.clientX; py = e.clientY;
    wake();
    if (!ticking) { ticking = true; requestAnimationFrame(look); }
  }

  function pet() {
    wake();
    pets++;
    if (!reduce) {
      root.classList.remove("hop"); void root.offsetWidth; root.classList.add("hop");
      var heart = document.createElement("span");
      heart.className = "bd-heart";
      heart.textContent = pets % 5 === 0 ? "\u2726" : "\u2665";
      heart.style.left = (38 + Math.random() * 24) + "%";
      root.appendChild(heart);
      setTimeout(function () { heart.remove(); }, 1100);
    }
    var line = pets === 10 ? "10 pets. you have root on my heart." : LINES[(Math.random() * LINES.length) | 0];
    say(line);
  }

  // ---- 25 + 30. strolling, and hopping onto cards ----
  // On the ground she is fixed to the bottom of the screen. On a card she is
  // positioned on the page, so she scrolls away with it; once her card leaves
  // the screen she reappears on the ground.
  var PERCH = ".cat-card, .card, .proj, .post-head";
  var W = 88, H = 88, GROUND = 6, SPEED = 80;
  var walkTimer, offTimer, anim = null, walking = false, jumping = false, hovered = false;
  var x = 14, mode = "ground", perch = null, ox = 0, oy = 0;
  function vw() { return document.documentElement.clientWidth; }
  function vh() { return window.innerHeight; }
  function bubbleSide(sx) { root.classList.toggle("bubble-right", sx > vw() - 280); }
  function setGround(sx) {
    mode = "ground"; perch = null; x = sx; resize(1);
    root.style.position = "fixed"; root.style.top = "auto"; root.style.bottom = GROUND + "px";
    root.style.left = Math.round(sx) + "px";
    bubbleSide(sx);
  }
  // switch to page coordinates, keeping her where she is on screen
  function toPage() {
    var r = root.getBoundingClientRect();
    root.style.position = "absolute"; root.style.bottom = "auto";
    root.style.left = (r.left + window.scrollX) + "px"; root.style.top = (r.top + window.scrollY) + "px";
    var r2 = root.getBoundingClientRect();
    ox = r.left - r2.left; oy = r.top - r2.top;
    root.style.left = (r.left + window.scrollX + ox) + "px"; root.style.top = (r.top + window.scrollY + oy) + "px";
  }
  function pageLeft(sx) { return sx + window.scrollX + ox; }
  function pageTop(sy) { return sy + window.scrollY + oy; }
  function stopWalk() {
    if (!walking || jumping) return;
    if (anim) { try { anim.commitStyles(); } catch (e) {} anim.cancel(); anim = null; }
    walking = false;
    root.classList.remove("walking");
    x = root.getBoundingClientRect().left;
  }
  function go(frames, ms, easing, done) {
    walking = true;
    root.classList.add("walking");
    anim = root.animate(frames, { duration: ms, easing: easing || "linear", fill: "forwards" });
    anim.onfinish = function () {
      if (!anim) return;
      try { anim.commitStyles(); } catch (e) {}
      anim.cancel(); anim = null;
      walking = false; jumping = false;
      root.classList.remove("walking", "jumping");
      x = root.getBoundingClientRect().left;
      bubbleSide(x);
      if (done) done();
    };
  }
  // walk sideways in the current mode
  function walkTo(sx, done) {
    var from = root.getBoundingClientRect().left, dist = Math.abs(sx - from);
    if (dist < 4) { if (done) done(); return; }
    root.classList.toggle("face-left", sx < from);
    var l0 = parseFloat(root.style.left), l1 = l0 + (sx - from);
    go([{ left: l0 + "px" }, { left: l1 + "px" }], dist / SPEED * 1000, "linear", done);
  }
  // jump in an arc to a screen point (sx, sy = top of her box)
  function jumpTo(sx, sy, done) {
    if (mode === "ground") toPage();
    var r = root.getBoundingClientRect();
    var l0 = parseFloat(root.style.left), t0 = parseFloat(root.style.top);
    var l1 = pageLeft(sx), t1 = pageTop(sy), peak = Math.min(t0, t1) - 46 - Math.abs(t1 - t0) * 0.15;
    root.classList.toggle("face-left", sx < r.left);
    jumping = true;
    root.classList.add("jumping");
    var ms = 520 + Math.min(500, Math.hypot(sx - r.left, sy - r.top) * 0.9);
    go([
      { left: l0 + "px", top: t0 + "px", easing: "ease-out" },
      { left: (l0 + (l1 - l0) * 0.5) + "px", top: peak + "px", easing: "ease-in" },
      { left: l1 + "px", top: t1 + "px" }
    ], ms, "linear", done);
  }
  function visiblePerches() {
    var out = [];
    document.querySelectorAll(PERCH).forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.width > W + 40 && r.top > 110 && r.top < vh() - 140 && el !== perch) out.push(el);
    });
    return out;
  }
  // a spot on the card's top edge where her body covers no text, button or
  // image. Measured on the words themselves, so empty parts of a card are fine.
  function obstacles(top, bottom) {
    var out = [], range = document.createRange(), n;
    function add(r) { if (r.width && r.bottom > top && r.top < bottom) out.push(r); }
    var tw = document.createTreeWalker(document.querySelector("main") || document.body, NodeFilter.SHOW_TEXT);
    while ((n = tw.nextNode())) {
      if (!n.nodeValue.trim()) continue;
      range.selectNodeContents(n);
      Array.prototype.forEach.call(range.getClientRects(), add);
    }
    document.querySelectorAll("main button, main input, main img, main svg, .dock, .term-wrap").forEach(function (el) { add(el.getBoundingClientRect()); });
    return out;
  }
  // her outline as [top, bottom, left, right] boxes, in pixels
  var SITTING = [[2, 50, 18, 71], [50, 62, 25, 64], [55, 82, 16, 82]];
  var NAPPING = [[36, 82, 4, 82]];
  // k = her size; she shrinks towards her paws (44, 81) to fit a tight gap
  var SMALL = 0.66;
  function fits(obs, sx, sy, shape, k) {
    shape = shape.map(function (b) { return [81 + (b[0] - 81) * k, 81 + (b[1] - 81) * k, 44 + (b[2] - 44) * k, 44 + (b[3] - 44) * k]; });
    return !obs.some(function (o) {
      return shape.some(function (b) { return o.bottom > sy + b[0] && o.top < sy + b[1] && o.right > sx + b[2] && o.left < sx + b[3]; });
    });
  }
  function spotOn(el) {
    var r = el.getBoundingClientRect(), sy = r.top - H + 7, free = [], sx;
    var obs = obstacles(sy, r.top);
    [1, SMALL].some(function (k) {
      for (sx = r.left + 4; sx <= r.right - W - 4; sx += 4) if (fits(obs, sx, sy, SITTING, k)) free.push({ x: sx, y: sy, k: k });
      return free.length;
    });
    return free.length ? free[(Math.random() * free.length) | 0] : null;
  }
  function resize(k) { root.classList.toggle("small", k < 1); }
  function hopOnto(el) {
    var s = spotOn(el);
    if (!s) return false;
    var land = function () { mode = "perch"; perch = el; };
    if (mode === "ground" && Math.abs(s.x - x) > 260) {
      walkTo(s.x + (s.x > x ? -90 : 90), function () {
        var s2 = el.getBoundingClientRect().top > 110 && spotOn(el);
        if (s2) { resize(s2.k); jumpTo(s2.x, s2.y, land); }
      });
    } else { resize(s.k); jumpTo(s.x, s.y, land); }
    return true;
  }
  function tryHop(list) {
    list = list.slice().sort(function () { return Math.random() - 0.5; }).slice(0, 4);
    for (var i = 0; i < list.length; i++) if (hopOnto(list[i])) return true;
    return false;
  }
  function jumpDown(done) {
    resize(1);
    var sx = Math.max(10, Math.min(vw() - W - 10, x + (Math.random() < 0.5 ? -70 : 70)));
    jumpTo(sx, vh() - GROUND - H, function () { setGround(root.getBoundingClientRect().left); if (done) done(); });
  }
  function pickSpot() {
    var w = vw(), max = w - W - 14, dockL = w / 2 - 150, dockR = w / 2 + 150, t;
    for (var i = 0; i < 6; i++) {
      t = 10 + Math.random() * Math.max(0, max - 10);
      if ((t + W < dockL || t > dockR) && Math.abs(t - x) > 120) return t;
    }
    return x < w / 2 ? Math.max(10, max) : 10;
  }
  function step() {
    var perches = visiblePerches(), roll = Math.random();
    if (mode === "ground") {
      if (!(perches.length && roll < 0.55 && tryHop(perches))) walkTo(pickSpot());
    } else {
      if (perches.length && roll < 0.4) {
        // to a neighbouring card, if it's close enough to jump
        var near = perches.filter(function (el) {
          var a = el.getBoundingClientRect(), b = perch.getBoundingClientRect();
          return Math.hypot(a.left - b.left, a.top - b.top) < 600;
        });
        if (tryHop(near)) return;
      }
      if (roll < 0.7) { var to = spotOn(perch); if (to) { resize(to.k); walkTo(to.x); } else jumpDown(); }
      else jumpDown();
    }
  }
  function walkLoop() {
    clearTimeout(walkTimer);
    walkTimer = setTimeout(function () {
      if (!root) return;
      var busy = walking || root.classList.contains("sleep") || root.classList.contains("talking") || hovered || document.hidden;
      if (!busy) step();
      walkLoop();
    }, 5000 + Math.random() * 7000);
  }
  // her card scrolled away: come back on the ground
  function checkPerch() {
    if (!root || mode !== "perch" || jumping) return;
    var r = perch && perch.getBoundingClientRect();
    var gone = !r || !perch.isConnected || r.bottom < 70 || r.top > vh() - 20;
    clearTimeout(offTimer);
    if (gone) offTimer = setTimeout(function () {
      if (!root || mode !== "perch") return;
      stopWalk();
      root.classList.remove("in");
      setTimeout(function () { if (!root) return; setGround(pickSpot()); root.classList.add("in"); }, 500);
    }, 900);
  }

  function onScroll() { wake(); checkPerch(); }
  function onResize() {
    if (!root || jumping) return;
    stopWalk();
    setGround(Math.max(10, Math.min(vw() - W - 14, x)));
  }

  function mount() {
    if (root) return;
    root = document.createElement("div");
    root.className = "buddy";
    root.innerHTML =
      '<p class="bd-bubble" role="status" aria-live="polite"></p>' +
      '<button type="button" class="bd-cat-btn" aria-label="Pet ' + NAME + ', the cat">' + svg + '</button>' +
      '<button type="button" class="bd-close" aria-label="Send ' + NAME + ' away" title="Send ' + NAME + ' away (type pet in the terminal to call her back)">\u00d7</button>';
    document.body.appendChild(root);
    catBtn = root.querySelector(".bd-cat-btn");
    bubble = root.querySelector(".bd-bubble");
    pupils = root.querySelector(".bd-pupils");
    catBtn.addEventListener("click", function () { stopWalk(); pet(); });
    root.addEventListener("pointerenter", function () { hovered = true; stopWalk(); });
    root.addEventListener("pointerleave", function () { hovered = false; });
    window.addEventListener("resize", onResize);
    root.querySelector(".bd-close").addEventListener("click", function () {
      say("fine. type 'pet' if you miss me.", 1800);
      setTimeout(unmount, 1500);
      store.set("buddyHidden", "1");
    });
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("keydown", wake);
    setGround(x);
    if (!reduce) { blinkLoop(); walkLoop(); }
    wake();
    requestAnimationFrame(function () { root && root.classList.add("in"); });

    var sec = (location.pathname.split("/").filter(Boolean)[0] || "");
    if (!store.sget("buddyHello")) {
      store.sset("buddyHello", "1");
      setTimeout(function () { say("hi, I'm " + NAME + ". click me."); }, 2500);
    } else if (SECTION_HELLO[sec] && Math.random() < 0.35) {
      setTimeout(function () { say(SECTION_HELLO[sec]); }, 2200);
    }
  }

  function unmount() {
    if (!root) return;
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("resize", onResize);
    window.removeEventListener("keydown", wake);
    clearTimeout(sleepTimer); clearTimeout(blinkTimer); clearTimeout(bubbleTimer); clearTimeout(walkTimer); clearTimeout(offTimer);
    if (anim) anim.cancel();
    anim = null; walking = false; jumping = false;
    root.remove();
    root = null;
  }

  // hooks for the terminal and the Domain Expansion
  window.__buddySay = function (text) { if (root) { wake(); say(text); } };
  window.__buddyCall = function () {
    store.set("buddyHidden", "0");
    if (!root) { mount(); setTimeout(function () { say("you called? meow."); }, 400); } else pet();
  };
  window.__buddyNeo = function () {
    if (!root) return;
    wake();
    root.classList.add("neo", "glitch");
    setTimeout(function () { root && root.classList.remove("glitch"); }, 320);
    say("there is no spoon.");
    setTimeout(function () { root && root.classList.remove("neo"); }, 16000);
  };
  window.__buddyAway = function () { store.set("buddyHidden", "1"); unmount(); };

  if (store.get("buddyHidden") !== "1") mount();
})();
