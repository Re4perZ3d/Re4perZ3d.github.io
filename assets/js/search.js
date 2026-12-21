// ---- 21. site search (Pagefind index built in CI) ----
// Opens with the search button in the top bar, "/" or Ctrl/Cmd+K.
// The index and its JS load only on first open.
(function () {
  var dlg = document.getElementById("searchDlg");
  var openBtn = document.getElementById("searchOpen");
  var input = document.getElementById("searchIn");
  var list = document.getElementById("searchResults");
  var status = document.getElementById("searchStatus");
  var closeBtn = document.getElementById("searchClose");
  var me = document.currentScript || document.querySelector("script[data-pagefind]");
  if (!dlg || !openBtn || !input || typeof dlg.showModal !== "function") { if (openBtn) openBtn.hidden = true; return; }
  var src = me && me.getAttribute("data-pagefind");
  var pf = null, loading = null, seq = 0, active = -1;

  function load() {
    if (!loading) {
      loading = import(src).then(function (m) {
        pf = m;
        return pf.options({ excerptLength: 22 }).then(function () { return pf; });
      });
    }
    return loading;
  }
  function section(url) {
    var p = url.split("/").filter(Boolean);
    return p[0] ? p.slice(0, p.length > 2 ? 2 : 1).join("/") : "";
  }
  function setActive(i) {
    var items = list.querySelectorAll("a");
    if (!items.length) { active = -1; return; }
    active = (i + items.length) % items.length;
    items.forEach(function (a, k) { a.classList.toggle("active", k === active); });
    items[active].scrollIntoView({ block: "nearest" });
  }
  function render(results, q) {
    list.innerHTML = "";
    active = -1;
    if (!q) { status.textContent = ""; return; }
    status.textContent = results.length ? results.length + (results.length === 1 ? " match" : " matches") : "no match for \u201c" + q + "\u201d";
    results.forEach(function (r) {
      var li = document.createElement("li");
      var a = document.createElement("a");
      a.href = r.url;
      var top = document.createElement("span");
      top.className = "sr-top";
      var t = document.createElement("span");
      t.className = "sr-title";
      t.textContent = (r.meta && r.meta.title) || r.url;
      var s = document.createElement("span");
      s.className = "sr-path";
      s.textContent = "~/" + section(r.url);
      top.appendChild(t); top.appendChild(s);
      var ex = document.createElement("span");
      ex.className = "sr-excerpt";
      ex.innerHTML = r.excerpt; // Pagefind escapes page text and only adds <mark>
      a.appendChild(top); a.appendChild(ex);
      li.appendChild(a);
      list.appendChild(li);
    });
  }
  function run() {
    var q = input.value.trim(), my = ++seq;
    if (!q) { render([], ""); return; }
    status.textContent = "searching\u2026";
    load().then(function (p) { return p.debouncedSearch(q, {}, 150); }).then(function (res) {
      if (!res || my !== seq) return null; // superseded by a newer keystroke
      return Promise.all(res.results.slice(0, 10).map(function (r) { return r.data(); }));
    }).then(function (data) {
      if (data && my === seq) render(data, q);
    }).catch(function () {
      if (my === seq) status.textContent = "search isn't available on this build";
    });
  }
  function open() {
    if (dlg.open) return;
    dlg.showModal();
    input.focus();
    input.select();
    load().catch(function () {});
  }
  openBtn.addEventListener("click", open);
  closeBtn.addEventListener("click", function () { dlg.close(); });
  dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); }); // click on backdrop
  input.addEventListener("input", run);
  input.addEventListener("keydown", function (e) {
    if (e.key === "Escape") { e.preventDefault(); dlg.close(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); setActive(active + 1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive(active - 1); }
    else if (e.key === "Enter") {
      var a = list.querySelectorAll("a")[active < 0 ? 0 : active];
      if (a) { e.preventDefault(); window.location.href = a.href; }
    }
  });
  document.addEventListener("keydown", function (e) {
    var t = e.target, typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
    if ((e.key === "/" && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k")) {
      e.preventDefault();
      open();
    }
  });
  // let the terminal hand a query over: `search kerberos`
  window.__siteSearch = function (q) { open(); input.value = q || ""; run(); };
})();
