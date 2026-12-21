// Re4perZ3d interactive footer terminal
(function () {
  var form = document.getElementById("term");
  var input = document.getElementById("term-in");
  var out = document.getElementById("term-out");
  var dataEl = document.getElementById("term-data");
  if (!form || !input || !out || !dataEl) return;

  var data = { pages: [] };
  try { data = JSON.parse(dataEl.textContent); } catch (e) {}

  var dirs = ["whoami", "writeups", "articles", "projects", "certs", "cheatsheets", "tags"];
  var sections = ["stats", "certs", "ctf", "projects", "latest"];
  var history = [], hIndex = 0;

  function print(text, cls) {
    var line = document.createElement("div");
    if (cls) line.className = cls;
    line.textContent = text;
    out.appendChild(line);
    out.scrollTop = out.scrollHeight;
  }
  function go(url) { if (url) window.location.href = url; }
  function ext(url, label) {
    if (!url) { print(label + ": not configured yet"); return; }
    print("opening " + label + "..."); window.open(url, "_blank", "noopener");
  }
  function base(p) { return "/" + p.replace(/^~?\/?/, "").replace(/\/$/, "") + "/"; }

  // HTB line for neofetch, read from data/stats.yaml so it never goes stale
  function htbLine() {
    var st = {};
    (data.htbStats || []).forEach(function (r) { st[r.key] = r.value; });
    return [st.rank, st.level && "lvl " + st.level, st.machines && st.machines + " machines", st.sherlocks && st.sherlocks + " sherlocks"]
      .filter(Boolean).join(" · ");
  }

  // 29. Edit these lines to change what whoami and cat cv.txt print.
  var WHOAMI = [
    "reaper (Mohamed Bayrem Bane)",
    "SOC analyst in Tunisia with a strong offensive-security side.",
    "I investigate attacks in the SOC, then run them in the lab:",
    "attack -> detect -> validate -> improve.",
    "",
    "more: 'cat cv.txt' · 'neofetch' · 'cd whoami'"
  ];
  var CV = [
    "== cv.txt ==",
    "",
    "NOW",
    "  SOC Analyst L1, Raise Guard (Nov 2025 ->)",
    "    Sentinel · Defender XDR · Elastic triage and investigation",
    "  Engineering student, Networks & Security, TEK-UP (2025-2028)",
    "  Tech team, Securinets TEK-UP (forensics/network challenges, workshops)",
    "",
    "BEFORE",
    "  Bachelor, Network Security, ISETCOM (2022-2025, high honors)",
    "  Final-year project at ANCS: open-source SOC",
    "    (Wazuh, OpenCTI, Shuffle, AI-assisted reporting)",
    "",
    "CERTS",
    "  eCDFP · eAIS · eCTHP · eCIR · CRTP · eCPPTv3 · eJPTv3",
    "",
    "CTF (team no!dea)",
    "  1st: CrackoutCTF 2025 · DarkNetsCTF 2025 · Darkest Hour CTF 2026",
    "  14 / 2,893: Hack The Boo 2025 (solo)",
    "",
    "full pdf: type 'resume'"
  ];

  var commands = {
    help: function () {
      print([
        "commands:",
        "  whoami · neofetch     who is behind this site",
        "  cat cv.txt            short CV (full page: cd whoami)",
        "  ls [dir] · cd <dir>   list / open a section",
        "  cat <name>            open a post by name",
        "  open <section>        jump here (ctf, projects, certs, stats)",
        "  ctf · certs           jump to that section",
        "  search <words>        search every writeup and article",
        "  matrix                enter the matrix",
        "  domain expansion      ...try it",
        "  pet · buddy off       nyx the cat",
        "  social · resume       links",
        "  banner · date · history · clear"
      ].join("\n"));
    },
    // 29. whoami / cat cv.txt print here; the wording lives in WHOAMI and CV below
    whoami: function () { print(WHOAMI.join("\n")); },
    neofetch: function () {
      print([
        "        ▄▄▄        reaper@re4perz3d",
        "      ▄█████▄      ----------------",
        "     ███▀ ▀███     role     SOC Analyst // Purple -> Red",
        "     ███   ███     employer Raise Guard",
        "     ▀███▄███▀     study    TEK-UP (eng., grad 2028)",
        "       ▀█▀         certs    eCDFP · eAIS · eCTHP · eCIR · CRTP · eCPPT · eJPT",
        "                   htb      " + htbLine(),
        "                   team     no!dea",
        "                   shell    type 'help'"
      ].join("\n"));
    },
    ls: function (a) {
      var dir = (a[0] || "").replace(/^~?\/?/, "").replace(/\/$/, "");
      if (!dir) { print(dirs.map(function (d) { return d + "/"; }).join("  ")); return; }
      if (dirs.indexOf(dir) === -1) { print("ls: cannot access '" + dir + "'", "err"); return; }
      var items = data.pages.filter(function (p) { return p.section === dir; });
      print(items.length ? items.map(function (p) { return "  " + p.title; }).join("\n") : "(empty)");
    },
    cd: function (a) {
      var dir = (a[0] || "").replace(/^~?\/?/, "").replace(/\/$/, "");
      if (!dir || dir === "~" || dir === "..") { go("/"); return; }
      if (dirs.indexOf(dir) === -1) { print("cd: " + dir + ": No such file or directory", "err"); return; }
      go(base(dir));
    },
    cat: function (a) {
      var q = a.join(" ").toLowerCase().replace(/\.md$/, "");
      if (!q) { print("usage: cat <name>"); return; }
      if (q === "cv.txt" || q === "cv" || q === "resume.txt") { print(CV.join("\n")); return; }
      var hit = data.pages.filter(function (p) { return p.title.toLowerCase().indexOf(q) > -1 || p.url.toLowerCase().indexOf(q) > -1; })[0];
      if (hit) go(hit.url); else print("cat: " + q + ": No such file", "err");
    },
    open: function (a) {
      var s = (a[0] || "").replace(/^#/, "");
      var el = s && document.getElementById(s);
      if (el) { el.scrollIntoView({ behavior: "smooth" }); print("-> " + s); }
      else if (dirs.indexOf(s) > -1) go(base(s));
      else print("open: unknown section '" + s + "' (try: " + sections.join(", ") + ")", "err");
    },
    ctf: function () { commands.open(["ctf"]); },
    certs: function () { commands.open(["certs"]); },
    projects: function () { commands.open(["projects"]); },
    search: function (a) {
      if (window.__siteSearch) window.__siteSearch(a.join(" "));
      else print("search: not available here", "err");
    },
    grep: function (a) { commands.search(a.filter(function (x) { return x.charAt(0) !== "-"; })); },
    domain: function (a) {
      var arg = (a[0] || "").toLowerCase();
      if (arg && arg !== "expansion") { print("domain: did you mean 'domain expansion'?", "err"); return; }
      print("Domain Expansion: Infinite Void.");
      if (window.__domainExpansion) {
        var r = input.getBoundingClientRect();
        window.__domainExpansion({ x: r.left + 40, y: r.top + r.height / 2 });
      }
    },
    pet: function () {
      if (window.__buddyCall) { window.__buddyCall(); print("*purr*"); }
    },
    buddy: function (a) {
      if ((a[0] || "").toLowerCase() === "off") { if (window.__buddyAway) window.__buddyAway(); print("nyx went to sleep somewhere else. 'pet' brings her back."); }
      else commands.pet();
    },
    expand: function () { commands.domain(["expansion"]); },
    matrix: function () {
      print("Wake up, Neo... the matrix has you.");
      if (window.__buddyNeo) window.__buddyNeo();
      if (window.__matrixBurst) window.__matrixBurst();
      else print("(reduced-motion is on -- matrix stays calm)");
    },
    social: function () {
      print("github    " + (data.github || "-"));
      print("linkedin  " + (data.linkedin || "-"));
      print("htb       " + (data.htb || "-"));
      print("email     " + (data.email || "-"));
    },
    resume: function () { go(data.resume); },
    github: function () { ext(data.github, "github"); },
    linkedin: function () { ext(data.linkedin, "linkedin"); },
    htb: function () { ext(data.htb, "hackthebox"); },
    banner: function () {
      print([
        "    ____       __ __                 _____  _____     __",
        "   / __ \\___  / // / ____  ___  ____/__  / |__  /____/ /",
        "  / /_/ / _ \\/ // /_/ __ \\/ _ \\/ ___/ / /   /_ </ __  /",
        " / _, _/  __/__  __/ /_/ /  __/ /    / /_____/ / /_/ /",
        "/_/ |_|\\___/  /_/ / .___/\\___/_/    /____/____/\\__,_/",
        "                 /_/"
      ].join("\n"));
    },
    history: function () { print(history.map(function (c, i) { return String(i + 1).padStart(4) + "  " + c; }).join("\n")); },
    clear: function () { out.textContent = ""; },
    sudo: function () { print("reaper is not in the sudoers file. This incident will be reported to the SOC."); },
    exit: function () { print("there is no escape. try 'help'."); },
    date: function () { print(new Date().toString()); },
    echo: function (a) { print(a.join(" ")); }
  };

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var raw = input.value.trim();
    input.value = "";
    if (!raw) return;
    history.push(raw); hIndex = history.length;
    print("$ " + raw, "echo");
    if (/^rm\s+-rf\s+\/?\*?$/.test(raw)) { print("nice try. EDR blocked the process and isolated the host."); return; }
    var parts = raw.split(/\s+/), cmd = parts[0].toLowerCase(), args = parts.slice(1);
    var fn = commands[cmd];
    if (fn) fn(args); else print(cmd + ": command not found. try 'help'", "err");
  });

  input.addEventListener("keydown", function (e) {
    if (e.key === "ArrowUp" && history.length) {
      e.preventDefault(); hIndex = Math.max(0, hIndex - 1); input.value = history[hIndex];
    } else if (e.key === "ArrowDown" && history.length) {
      e.preventDefault(); hIndex = Math.min(history.length, hIndex + 1); input.value = history[hIndex] || "";
    } else if (e.key === "Tab" && input.value) {
      e.preventDefault();
      var p = input.value.split(/\s+/), last = p[p.length - 1];
      var pool = p.length === 1 ? Object.keys(commands) : dirs.concat(sections);
      var m = pool.filter(function (x) { return x.indexOf(last) === 0; });
      if (m.length === 1) { p[p.length - 1] = m[0]; input.value = p.join(" ") + (p.length === 1 ? " " : ""); }
      else if (m.length > 1) print(m.join("  "));
    }
  });

  document.querySelectorAll("[data-term-run]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      input.value = btn.getAttribute("data-term-run");
      if (form.requestSubmit) form.requestSubmit();
      else form.dispatchEvent(new Event("submit", { cancelable: true }));
      input.focus();
    });
  });
})();

// copy-link buttons on writeup/article pages
document.querySelectorAll("[data-copy-url]").forEach(function (btn) {
  btn.addEventListener("click", function () {
    var url = btn.getAttribute("data-copy-url");
    var done = function () {
      var old = btn.textContent;
      btn.textContent = "copied!";
      btn.classList.add("copied");
      setTimeout(function () { btn.textContent = old; btn.classList.remove("copied"); }, 1600);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(done).catch(function () { prompt("Copy this link:", url); });
    } else {
      prompt("Copy this link:", url);
    }
  });
});

// ---- 13. the terminal bar stays folded away until asked for ----
// The >_ button in the top bar, or the ` key, opens it; Esc closes it.
// The open state carries over between pages for the rest of the visit.
(function () {
  var wrap = document.getElementById("termWrap");
  var btn = document.getElementById("termToggle");
  var input = document.getElementById("term-in");
  if (!wrap || !btn) return;
  function set(open, focus) {
    wrap.hidden = !open;
    btn.setAttribute("aria-expanded", open ? "true" : "false");
    btn.classList.toggle("on", open);
    try { sessionStorage.setItem("termOpen", open ? "1" : "0"); } catch (e) {}
    if (open && focus && input) input.focus();
    if (!open && focus) btn.focus();
  }
  set(!wrap.hidden, false);
  btn.addEventListener("click", function () { set(wrap.hidden, true); });
  document.addEventListener("keydown", function (e) {
    var t = e.target, typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
    if (e.key === "`" && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); set(true, true); }
    else if (e.key === "Escape" && !wrap.hidden && (t === input || wrap.contains(t))) { set(false, true); }
  });
})();
