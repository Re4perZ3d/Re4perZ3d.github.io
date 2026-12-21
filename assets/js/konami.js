// ---- 26. Konami code: a hidden root shell with a flag to find ----
// ↑ ↑ ↓ ↓ ← → ← → B A anywhere on the site opens it. Self-contained: to remove
// it, delete this file, its <script> line in baseof.html and the "26." block
// in assets/css/fun.css.
(function () {
  var SEQ = ["arrowup", "arrowup", "arrowdown", "arrowdown", "arrowleft", "arrowright", "arrowleft", "arrowright", "b", "a"];
  var FLAG = "RZ{k0nam1_c0d3_gr4nts_r00t}";
  var pos = 0, open = false;

  var files = {
    "notes.txt": "TODO:\n - rotate the DA password (again)\n - stop leaving flags in home dirs\n - feed nyx",
    ".bash_history": "whoami\nid\nsudo -l\nls -la\nbase64 flag.txt > flag.b64\nrm flag.txt\nhistory -c   # oops",
    "flag.b64": btoa(FLAG)
  };

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function shell() {
    if (open) return;
    open = true;
    var prevFocus = document.activeElement;
    var root = el("div", "kc");
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-label", "Root shell");
    var box = el("div", "kc-box");
    var bar = el("div", "kc-bar");
    bar.appendChild(el("span", "kc-dot r")); bar.appendChild(el("span", "kc-dot y")); bar.appendChild(el("span", "kc-dot g"));
    bar.appendChild(el("span", "kc-title", "root@re4perz3d: ~ (konami)"));
    var close = el("button", "kc-close", "exit");
    close.type = "button";
    bar.appendChild(close);
    var out = el("div", "kc-out");
    out.setAttribute("aria-live", "polite");
    var form = el("form", "kc-line");
    var ps = el("span", "kc-ps", "root@re4perz3d:~#");
    var input = el("input");
    input.type = "text"; input.autocomplete = "off"; input.spellcheck = false;
    input.setAttribute("aria-label", "Root shell command");
    form.appendChild(ps); form.appendChild(input);
    box.appendChild(bar); box.appendChild(out); box.appendChild(form);
    root.appendChild(box);
    document.body.appendChild(root);
    requestAnimationFrame(function () { root.classList.add("on"); input.focus(); });

    function print(t, cls) { var d = el("div", cls || "", t); out.appendChild(d); out.scrollTop = out.scrollHeight; }
    [
      "[!] konami sequence accepted",
      "[+] spawning privileged shell... uid=0(root) gid=0(root)",
      "",
      "welcome, root. somewhere in here is a flag.",
      "type 'help' if you're lost. 'exit' to leave."
    ].forEach(function (l) { print(l, l.charAt(0) === "[" ? "kc-ok" : ""); });

    var cmds = {
      help: function () { print("ls [-la] · cat <file> · base64 -d <file> · whoami · id · submit <flag> · clear · exit"); },
      whoami: function () { print("root"); },
      id: function () { print("uid=0(root) gid=0(root) groups=0(root),27(sudo),1337(reapers)"); },
      ls: function (a) {
        var all = a.join(" ").indexOf("a") > -1;
        print(Object.keys(files).filter(function (f) { return all || f.charAt(0) !== "."; }).join("  "));
      },
      cat: function (a) {
        var f = a[0];
        if (!f) { print("usage: cat <file>"); return; }
        if (f === "flag.txt") { print("cat: flag.txt: No such file or directory", "kc-err"); return; }
        if (files[f] == null) { print("cat: " + f + ": No such file or directory", "kc-err"); return; }
        print(files[f]);
      },
      base64: function (a) {
        var f = a.filter(function (x) { return x.charAt(0) !== "-"; })[0];
        if (a.indexOf("-d") === -1 && a.indexOf("--decode") === -1) { print("base64: only decoding is allowed on this box. try -d", "kc-err"); return; }
        if (!f || files[f] == null) { print("base64: " + (f || "") + ": No such file or directory", "kc-err"); return; }
        try { print(atob(files[f].trim())); } catch (e) { print("base64: invalid input", "kc-err"); }
      },
      submit: function (a) {
        if (a.join(" ").trim() === FLAG) {
          print("[+] correct. root dance unlocked.", "kc-ok");
          try { localStorage.setItem("rootFlag", "1"); } catch (e) {}
          root.classList.add("win");
          if (window.__buddySay) window.__buddySay("you got root?! I'm telling the SOC.");
        } else print("[-] nope. read the history.", "kc-err");
      },
      sudo: function () { print("you are already root. power has gone to your head."); },
      clear: function () { out.textContent = ""; },
      exit: function () { finish(); }
    };

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var raw = input.value.trim(); input.value = "";
      if (!raw) return;
      print("root@re4perz3d:~# " + raw, "kc-echo");
      var parts = raw.split(/\s+/), c = parts[0].toLowerCase();
      if (cmds[c]) cmds[c](parts.slice(1)); else print(c + ": command not found", "kc-err");
    });
    function onKey(e) {
      if (e.key === "Escape") { e.preventDefault(); finish(); }
      else if (e.key === "Tab") { e.preventDefault(); (document.activeElement === input ? close : input).focus(); }
    }
    document.addEventListener("keydown", onKey, true);
    close.addEventListener("click", finish);
    root.addEventListener("mousedown", function (e) { if (e.target === root) finish(); });

    function finish() {
      document.removeEventListener("keydown", onKey, true);
      root.classList.remove("on");
      setTimeout(function () { root.remove(); open = false; }, 250);
      if (prevFocus && prevFocus.focus) prevFocus.focus({ preventScroll: true });
    }
  }

  document.addEventListener("keydown", function (e) {
    if (open) return;
    var k = (e.key || "").toLowerCase();
    if (k === SEQ[pos]) pos++;
    else if (k === "arrowup") pos = pos === 2 ? 2 : 1; // extra ups keep the start
    else pos = 0;
    if (pos === SEQ.length) { pos = 0; shell(); }
  });
  window.__konami = shell;
})();
