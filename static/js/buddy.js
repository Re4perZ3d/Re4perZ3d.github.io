// ---- 23. Nyx, the cat buddy ----
// Sits in the bottom-left corner, follows the cursor with her eyes, blinks,
// falls asleep when you go quiet, and talks when you pet her (click). The ×
// sends her away for good on this browser; `pet` in the terminal calls her back.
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
    "*knocks your payload off the table*"
  ];
  var SECTION_HELLO = {
    writeups: "good pick. grab a coffee, this one's long.",
    certs: "all of these were earned. I watched.",
    projects: "he built these. I supervised.",
    cheatsheets: "copy the commands, not the typos.",
    articles: "reading? I'll keep watch."
  };

  var svg = '' +
    '<svg viewBox="0 0 80 72" aria-hidden="true">' +
    '<ellipse class="bd-shadow" cx="40" cy="68" rx="22" ry="3"/>' +
    '<g class="bd-tail"><path d="M54 60 C 68 60, 74 48, 67 37"/></g>' +
    '<g class="bd-cat">' +
      '<ellipse class="bd-body" cx="40" cy="55" rx="18" ry="12"/>' +
      '<g class="bd-head">' +
        '<path class="bd-fur" d="M27.5 27 L26 12.5 L36.5 21.5 Z M52.5 27 L54 12.5 L43.5 21.5 Z"/>' +
        '<path class="bd-ear-in" d="M28.6 23.5 L28 16.5 L33.5 21.3 Z M51.4 23.5 L52 16.5 L46.5 21.3 Z"/>' +
        '<circle class="bd-fur" cx="40" cy="34" r="14"/>' +
        '<g class="bd-eyes">' +
          '<ellipse class="bd-eye" cx="34.5" cy="33.5" rx="3.1" ry="3.7"/>' +
          '<ellipse class="bd-eye" cx="45.5" cy="33.5" rx="3.1" ry="3.7"/>' +
          '<g class="bd-pupils"><ellipse cx="34.5" cy="33.5" rx="1.15" ry="2.7"/><ellipse cx="45.5" cy="33.5" rx="1.15" ry="2.7"/></g>' +
        '</g>' +
        '<path class="bd-shut" d="M31.4 34 q3.1 2.2 6.2 0 M42.4 34 q3.1 2.2 6.2 0"/>' +
        '<path class="bd-nose" d="M38.5 39.2 L41.5 39.2 L40 40.9 Z"/>' +
        '<path class="bd-line" d="M40 40.9 q-1.7 2.1 -3.4 0.7 M40 40.9 q1.7 2.1 3.4 0.7"/>' +
        '<path class="bd-whisk" d="M30 39 L20 37.5 M30 41 L20.5 42.5 M50 39 L60 37.5 M50 41 L59.5 42.5"/>' +
        '<path class="bd-collar" d="M30 45.5 q10 5 20 0"/><circle class="bd-tag" cx="40" cy="48.6" r="1.9"/>' +
      '</g>' +
      '<ellipse class="bd-paw" cx="33" cy="65.5" rx="4.2" ry="2.6"/><ellipse class="bd-paw" cx="47" cy="65.5" rx="4.2" ry="2.6"/>' +
    '</g>' +
    '<g class="bd-zzz"><text x="58" y="18">z</text><text x="64" y="10">z</text></g>' +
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
    sleepTimer = setTimeout(function () { if (root && !root.classList.contains("talking")) root.classList.add("sleep"); }, 25000);
  }

  function blinkLoop() {
    clearTimeout(blinkTimer);
    blinkTimer = setTimeout(function () {
      if (!root) return;
      root.classList.add("blink");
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
    catBtn.addEventListener("click", pet);
    root.querySelector(".bd-close").addEventListener("click", function () {
      say("fine. type 'pet' if you miss me.", 1800);
      setTimeout(unmount, 1500);
      store.set("buddyHidden", "1");
    });
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("scroll", wake, { passive: true });
    window.addEventListener("keydown", wake);
    if (!reduce) blinkLoop();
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
    clearTimeout(sleepTimer); clearTimeout(blinkTimer); clearTimeout(bubbleTimer);
    root.remove();
    root = null;
  }

  // hooks for the terminal and the Domain Expansion
  window.__buddySay = function (text) { if (root) { wake(); say(text); } };
  window.__buddyCall = function () {
    store.set("buddyHidden", "0");
    if (!root) { mount(); setTimeout(function () { say("you called? meow."); }, 400); } else pet();
  };
  window.__buddyAway = function () { store.set("buddyHidden", "1"); unmount(); };

  if (store.get("buddyHidden") !== "1") mount();
})();
