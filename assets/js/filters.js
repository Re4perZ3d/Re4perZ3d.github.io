// ---- 27. filters for writeup and cert lists ----
// Chips are OR inside a group and AND across groups. The choice is kept in
// the URL (?os=windows&diff=medium) so a filtered list can be shared.
(function () {
  document.querySelectorAll("[data-filters]").forEach(function (form, idx) {
    var grid = form.nextElementSibling;
    while (grid && !grid.hasAttribute("data-filter-grid")) grid = grid.nextElementSibling;
    if (!grid) return;
    var items = Array.prototype.slice.call(grid.querySelectorAll("[data-filter-item]"));
    var chips = Array.prototype.slice.call(form.querySelectorAll("[data-fk]"));
    var count = form.querySelector("[data-filter-count]");
    var clear = form.querySelector("[data-filter-clear]");
    var q = form.querySelector("[data-filter-q]");
    var empty = grid.nextElementSibling && grid.nextElementSibling.classList.contains("filter-empty") ? grid.nextElementSibling : null;
    var useUrl = idx === 0;

    function selected() {
      var sel = {};
      chips.forEach(function (c) {
        if (c.getAttribute("aria-pressed") === "true") (sel[c.dataset.fk] = sel[c.dataset.fk] || []).push(c.dataset.fv);
      });
      return sel;
    }
    function apply(push) {
      var sel = selected(), keys = Object.keys(sel), shown = 0;
      items.forEach(function (it) {
        var ok = keys.every(function (k) {
          var have = (it.getAttribute("data-f-" + k) || "").split(/\s+/);
          return sel[k].some(function (v) { return have.indexOf(v) > -1; });
        });
        it.hidden = !ok;
        if (ok) shown++;
      });
      if (count) count.textContent = keys.length ? shown + " of " + items.length + " shown" : items.length + " total";
      if (clear) clear.hidden = !keys.length;
      if (empty) empty.hidden = shown > 0;
      if (q) q.textContent = keys.map(function (k) { return "-" + k + " " + sel[k].join(","); }).join(" ");
      if (useUrl && push) {
        var u = new URL(location.href);
        chips.forEach(function (c) { u.searchParams.delete(c.dataset.fk); });
        keys.forEach(function (k) { u.searchParams.set(k, sel[k].join(",")); });
        history.replaceState(null, "", u.pathname + u.search + u.hash);
      }
    }
    chips.forEach(function (c) {
      c.addEventListener("click", function () {
        c.setAttribute("aria-pressed", c.getAttribute("aria-pressed") === "true" ? "false" : "true");
        apply(true);
      });
    });
    if (clear) clear.addEventListener("click", function () {
      chips.forEach(function (c) { c.setAttribute("aria-pressed", "false"); });
      apply(true);
    });
    if (useUrl) {
      var params = new URLSearchParams(location.search);
      chips.forEach(function (c) {
        var v = params.get(c.dataset.fk);
        if (v && v.split(",").indexOf(c.dataset.fv) > -1) c.setAttribute("aria-pressed", "true");
      });
    }
    apply(false);
  });
})();
