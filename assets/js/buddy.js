// ---- 23 + 25. Nyx, the cyber cat ----
// A hooded, neon-eyed cat that strolls along the bottom of the screen, sits,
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

  var svg = '' +
    '<svg viewBox="0 0 96 80" aria-hidden="true">' +
    '<ellipse class="bd-shadow" cx="48" cy="76" rx="24" ry="3"/>' +
    // sitting, facing the visitor
    '<g class="bd-sit">' +
      '<g class="bd-tail"><path class="bd-tailp" d="M62 70 C 76 70, 83 58, 77 47"/></g>' +
      '<g class="bd-body">' +
        '<path class="bd-cape" d="M29 43 C 25 24, 35 9, 48 9 C 61 9, 71 24, 67 43 C 61 37, 35 37, 29 43 Z"/>' +
        '<ellipse class="bd-fur" cx="48" cy="61" rx="15" ry="12"/>' +
        '<path class="bd-circuit" d="M40 57 h4 v5 h5 M57 59 h-3 v6"/><circle class="bd-node" cx="49" cy="62" r="1"/><circle class="bd-node" cx="54" cy="65" r="1"/>' +
        '<g class="bd-capeg"><path class="bd-cape" d="M34 43 C 28 53, 25 64, 21 74 Q 29 71.5, 36 74.5 C 35.5 63, 35.5 52, 38 45 Z M62 43 C 68 53, 71 64, 75 74 Q 67 71.5, 60 74.5 C 60.5 63, 60.5 52, 58 45 Z"/></g>' +
        '<path class="bd-fur" d="M37 30 L35 15 L44 24 Z M59 30 L61 15 L52 24 Z"/>' +
        '<path class="bd-ear-in" d="M37.8 26.5 L37 18.5 L42 23.2 Z M58.2 26.5 L59 18.5 L54 23.2 Z"/>' +
        '<circle class="bd-fur" cx="48" cy="36" r="13"/>' +
        '<path class="bd-gem" d="M48 25.6 l1.5 1.9 -1.5 1.9 -1.5 -1.9 Z"/>' +
        '<g class="bd-eyes">' +
          '<ellipse class="bd-eye" cx="43" cy="35" rx="3" ry="3.5"/>' +
          '<ellipse class="bd-eye" cx="53" cy="35" rx="3" ry="3.5"/>' +
          '<g class="bd-pupils"><ellipse cx="43" cy="35" rx="1.05" ry="2.6"/><ellipse cx="53" cy="35" rx="1.05" ry="2.6"/></g>' +
        '</g>' +
        '<path class="bd-shut" d="M40 35.5 q3 2.1 6 0 M50 35.5 q3 2.1 6 0"/>' +
        '<g class="bd-shades"><path d="M38.2 32.4 h8.6 v2.6 q0 3.4 -4.3 3.4 q-4.3 0 -4.3 -3.4 Z M49.2 32.4 h8.6 v2.6 q0 3.4 -4.3 3.4 q-4.3 0 -4.3 -3.4 Z M46.8 33.2 h2.4"/></g>' +
        '<path class="bd-nose" d="M46.6 40.4 L49.4 40.4 L48 42 Z"/>' +
        '<path class="bd-line" d="M48 42 q-1.6 2 -3.2 .7 M48 42 q1.6 2 3.2 .7"/>' +
        '<path class="bd-whisk" d="M39 40 L29 38.5 M39 42 L29.5 43.5 M57 40 L67 38.5 M57 42 L66.5 43.5"/>' +
        '<ellipse class="bd-fur" cx="42" cy="72" rx="4.2" ry="2.6"/><ellipse class="bd-fur" cx="54" cy="72" rx="4.2" ry="2.6"/>' +
      '</g>' +
      '<g class="bd-zzz"><text x="66" y="16">z</text><text x="72" y="8">z</text></g>' +
    '</g>' +
    // walking, side view facing right
    '<g class="bd-walk">' +
      '<g class="bd-tail"><path class="bd-tailp" d="M30 50 C 18 48, 13 37, 19 27"/></g>' +
      '<path class="bd-leg bd-legB" d="M37 54 L37 71"/><path class="bd-leg bd-legA" d="M60 54 L60 71"/>' +
      '<g class="bd-bob">' +
        '<ellipse class="bd-fur" cx="48" cy="51" rx="19" ry="9.5"/>' +
        '<path class="bd-cape" d="M33 44 C 43 39, 56 39, 63 44 L 60 51 C 52 49, 41 49, 31 54 Z"/>' +
        '<path class="bd-circuit" d="M40 52 h6 v3 h6"/>' +
        '<path class="bd-fur" d="M63 34 L63 22 L70 31 Z M71 31 L77 21 L77 34 Z"/>' +
        '<circle class="bd-fur" cx="70" cy="40" r="10.5"/>' +
        '<ellipse class="bd-eye" cx="74.5" cy="39" rx="2.3" ry="2.7"/>' +
        '<path class="bd-nose" d="M79 42 L80.6 42.6 L79 43.6 Z"/>' +
        '<path class="bd-whisk" d="M76 44 L86 43 M76 45.5 L85 47"/>' +
      '</g>' +
      '<path class="bd-leg bd-legA" d="M41 54 L41 71"/><path class="bd-leg bd-legB" d="M64 54 L64 71"/>' +
    '</g>' +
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
    sleepTimer = setTimeout(function () { if (root && !root.classList.contains("talking")) { stopWalk(); root.classList.add("sleep"); } }, 45000);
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
    var ex = r.left + r.width * 0.5, ey = r.top + r.height * 0.46;
    var dx = px - ex, dy = py - ey, d = Math.sqrt(dx * dx + dy * dy) || 1;
    var k = Math.min(1, d / 260);
    pupils.setAttribute("transform", "translate(" + (dx / d * 1.6 * k).toFixed(2) + " " + (dy / d * 1.3 * k).toFixed(2) + ")");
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

  // ---- 25. strolling ----
  var walkTimer, walking = false, hovered = false, x = 14;
  function vw() { return document.documentElement.clientWidth; }
  function place(nx) {
    x = nx;
    root.style.left = Math.round(x) + "px";
    root.classList.toggle("bubble-right", x > vw() - 280);
  }
  function stopWalk() {
    if (!walking) return;
    walking = false;
    var r = root.getBoundingClientRect();
    root.classList.remove("moving", "walking");
    place(r.left);
  }
  function pickSpot() {
    var w = vw(), max = w - 110, dockL = w / 2 - 150, dockR = w / 2 + 150, t;
    for (var i = 0; i < 6; i++) {
      t = 10 + Math.random() * Math.max(0, max - 10);
      if ((t + 96 < dockL || t > dockR) && Math.abs(t - x) > 120) return t;
    }
    return x < w / 2 ? Math.max(10, max) : 10;
  }
  function walkLoop() {
    clearTimeout(walkTimer);
    walkTimer = setTimeout(function () {
      if (!root) return;
      var busy = root.classList.contains("sleep") || root.classList.contains("talking") || hovered || document.hidden;
      if (!busy) {
        var to = pickSpot(), dist = Math.abs(to - x);
        walking = true;
        root.classList.toggle("face-left", to < x);
        root.style.setProperty("--walk", (dist / 55).toFixed(2) + "s");
        root.classList.add("walking", "moving");
        place(to);
      }
      walkLoop();
    }, 7000 + Math.random() * 9000);
  }
  function onWalkEnd(e) {
    if (e.propertyName !== "left" || !walking) return;
    walking = false;
    root.classList.remove("walking", "moving");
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
    root.addEventListener("transitionend", onWalkEnd);
    window.addEventListener("resize", function () { if (root && x > vw() - 100) place(Math.max(10, vw() - 110)); });
    root.querySelector(".bd-close").addEventListener("click", function () {
      say("fine. type 'pet' if you miss me.", 1800);
      setTimeout(unmount, 1500);
      store.set("buddyHidden", "1");
    });
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("scroll", wake, { passive: true });
    window.addEventListener("keydown", wake);
    place(x);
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
    window.removeEventListener("scroll", wake);
    window.removeEventListener("keydown", wake);
    clearTimeout(sleepTimer); clearTimeout(blinkTimer); clearTimeout(bubbleTimer); clearTimeout(walkTimer);
    walking = false;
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
