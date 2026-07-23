/* =========================================================================
   SHOP — filters, sort, URL state, progressive rendering
   Filter state lives in the query string so any view is shareable and
   the back button behaves the way people expect.
   ========================================================================= */
window.PAGE_INIT = function () {
  "use strict";
  var $ = window.MCB.$, $$ = window.MCB.$$, rs = window.MCB.rs;
  var P = window.PRODUCTS || [], C = window.CATS || {};
  var PAGE = 24, pageNo = 1;

  var state = { q: "", cat: [], size: [], color: [], price: [], badge: [], sort: "featured" };

  /* ---------- url <-> state -------------------------------------------- */
  function readURL() {
    var u = new URLSearchParams(location.search);
    state.q = u.get("q") || "";
    ["cat", "size", "color", "price", "badge"].forEach(function (k) {
      var v = u.get(k);
      state[k] = v ? v.split(",").filter(Boolean) : [];
    });
    state.sort = u.get("sort") || "featured";
    pageNo = Math.max(1, parseInt(u.get("page"), 10) || 1);
  }
  function writeURL(push) {
    var u = new URLSearchParams();
    if (state.q) u.set("q", state.q);
    ["cat", "size", "color", "price", "badge"].forEach(function (k) {
      if (state[k].length) u.set(k, state[k].join(","));
    });
    if (state.sort !== "featured") u.set("sort", state.sort);
    if (pageNo > 1) u.set("page", pageNo);
    var s = u.toString();
    var next = location.pathname + (s ? "?" + s : "");
    history[push ? "pushState" : "replaceState"](null, "", next);
  }

  /* ---------- price bands ---------------------------------------------- */
  var BANDS = {
    "u1500": ["Under Rs 1,500", function (p) { return p.price < 1500; }],
    "1500-2500": ["Rs 1,500 – 2,500", function (p) { return p.price >= 1500 && p.price < 2500; }],
    "2500-3500": ["Rs 2,500 – 3,500", function (p) { return p.price >= 2500 && p.price < 3500; }],
    "o3500": ["Rs 3,500 +", function (p) { return p.price >= 3500; }]
  };
  var BADGES = {
    "new": ["New arrivals", function (p) { return p.new; }],
    "best": ["Best sellers", function (p) { return p.bestseller; }],
    "sale": ["On clearance", function (p) { return p.clearance; }],
    "deal": ["25% off or more", function (p) { return p.disc >= 25; }]
  };

  /* ---------- filtering -------------------------------------------------- */
  function matches(p, skip) {
    if (state.q) {
      var hay = (p.name + " " + p.line + " " + p.color + " " + p.type + " " + p.fabric + " " + p.id).toLowerCase();
      var terms = state.q.toLowerCase().split(/\s+/);
      for (var i = 0; i < terms.length; i++) if (hay.indexOf(terms[i]) < 0) return false;
    }
    if (skip !== "cat" && state.cat.length &&
      !state.cat.some(function (c) { return p.cat === c || (p.tags || []).indexOf(c) >= 0; })) return false;
    if (skip !== "size" && state.size.length &&
      !state.size.some(function (s) { return (p.sizes || []).indexOf(s) >= 0; })) return false;
    if (skip !== "color" && state.color.length && state.color.indexOf(p.color) < 0) return false;
    if (skip !== "price" && state.price.length &&
      !state.price.some(function (b) { return BANDS[b] && BANDS[b][1](p); })) return false;
    if (skip !== "badge" && state.badge.length &&
      !state.badge.some(function (b) { return BADGES[b] && BADGES[b][1](p); })) return false;
    return true;
  }

  var SORTS = {
    featured: function (a, b) { return (b.bestseller - a.bestseller) || (b.disc - a.disc); },
    newest: function (a, b) { return (b.date > a.date ? 1 : b.date < a.date ? -1 : 0) || b.disc - a.disc; },
    "price-asc": function (a, b) { return a.price - b.price; },
    "price-desc": function (a, b) { return b.price - a.price; },
    discount: function (a, b) { return b.disc - a.disc; },
    name: function (a, b) { return a.name.localeCompare(b.name); }
  };

  function results() {
    return P.filter(function (p) { return matches(p); }).sort(SORTS[state.sort] || SORTS.featured);
  }

  /* ---------- facet counts (respect every other filter) ----------------- */
  function countFor(kind, value) {
    return P.filter(function (p) {
      if (!matches(p, kind)) return false;
      if (kind === "cat") return p.cat === value || (p.tags || []).indexOf(value) >= 0;
      if (kind === "size") return (p.sizes || []).indexOf(value) >= 0;
      if (kind === "color") return p.color === value;
      if (kind === "price") return BANDS[value][1](p);
      if (kind === "badge") return BADGES[value][1](p);
      return false;
    }).length;
  }

  /* ---------- build the facet panel ------------------------------------- */
  var ALL_SIZES = (function () {
    var seen = {}, order = [];
    P.forEach(function (p) {
      (p.sizes || []).forEach(function (s) { if (!seen[s]) { seen[s] = 1; order.push(s); } });
    });
    var pref = ["M", "L", "XL", "XXL", "Free Size", "Standard", "As marked"];
    return order.sort(function (a, b) {
      var ia = pref.indexOf(a), ib = pref.indexOf(b);
      if (ia >= 0 || ib >= 0) return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
      return a.localeCompare(b, undefined, { numeric: true });
    });
  })();
  var ALL_COLORS = (function () {
    var m = {};
    P.forEach(function (p) { if (!m[p.color]) m[p.color] = p.hex; });
    return Object.keys(m).sort().map(function (k) { return [k, m[k]]; });
  })();

  function opt(kind, value, label) {
    var n = countFor(kind, value);
    var on = state[kind].indexOf(value) >= 0;
    if (!n && !on) return "";
    return '<label class="fopt"><input type="checkbox" data-k="' + kind + '" value="' + value + '"' +
      (on ? " checked" : "") + '><span>' + label + '</span><span class="n">' + n + "</span></label>";
  }

  function paintFacets() {
    var host = $("#facets");
    if (!host) return;
    var catHTML = Object.keys(C).map(function (k) { return opt("cat", k, C[k].name); }).join("");
    var badgeHTML = Object.keys(BADGES).map(function (k) { return opt("badge", k, BADGES[k][0]); }).join("");
    var priceHTML = Object.keys(BANDS).map(function (k) { return opt("price", k, BANDS[k][0]); }).join("");
    var sizeHTML = ALL_SIZES.map(function (s) {
      var n = countFor("size", s), on = state.size.indexOf(s) >= 0;
      if (!n && !on) return "";
      return '<button class="fchip' + (on ? " on" : "") + '" data-k="size" data-v="' + s + '">' + s + "</button>";
    }).join("");
    var colHTML = ALL_COLORS.map(function (c) {
      var n = countFor("color", c[0]), on = state.color.indexOf(c[0]) >= 0;
      if (!n && !on) return "";
      return '<button class="fsw' + (on ? " on" : "") + '" data-k="color" data-v="' + c[0] +
        '" style="background:' + c[1] + '" title="' + c[0] + " (" + n + ')" aria-label="' + c[0] + '"></button>';
    }).join("");

    host.innerHTML =
      '<details class="fgroup" open><summary>Category</summary><div class="fbody">' + catHTML + "</div></details>" +
      '<details class="fgroup" open><summary>Price</summary><div class="fbody">' + priceHTML + "</div></details>" +
      '<details class="fgroup" open><summary>Size</summary><div class="fchips">' + sizeHTML + "</div></details>" +
      '<details class="fgroup" open><summary>Colour</summary><div class="fswatches">' + colHTML + "</div></details>" +
      '<details class="fgroup" open><summary>Highlights</summary><div class="fbody">' + badgeHTML + "</div></details>";
  }

  function paintChips() {
    var host = $("#activeChips");
    if (!host) return;
    var chips = [];
    if (state.q) chips.push(['q|' + state.q, '&ldquo;' + state.q + '&rdquo;']);
    state.cat.forEach(function (v) { chips.push(["cat|" + v, (C[v] || {}).name || v]); });
    state.price.forEach(function (v) { chips.push(["price|" + v, BANDS[v][0]]); });
    state.size.forEach(function (v) { chips.push(["size|" + v, "Size " + v]); });
    state.color.forEach(function (v) { chips.push(["color|" + v, v]); });
    state.badge.forEach(function (v) { chips.push(["badge|" + v, BADGES[v][0]]); });
    host.innerHTML = chips.length
      ? chips.map(function (c) {
        return '<span class="achip">' + c[1] + '<button data-clear="' + c[0] + '" aria-label="Remove filter">&times;</button></span>';
      }).join("") + '<button class="achip" data-clear="all" style="cursor:pointer"><b>Clear all</b></button>'
      : "";
  }

  /* ---------- render ----------------------------------------------------- */
  function paint() {
    var list = results();
    var grid = $("#grid");
    $("#count").textContent = list.length + (list.length === 1 ? " piece" : " pieces");

    var showing = Math.min(list.length, pageNo * PAGE);
    if (!list.length) {
      grid.className = "";
      grid.innerHTML =
        '<div class="empty"><svg viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>' +
        "<h3>No pieces match that</h3><p>Try removing a filter, or search a colour like &ldquo;beige&rdquo; or a type like &ldquo;frock&rdquo;.</p>" +
        '<button class="btn btn--sm" data-clear="all">Clear all filters</button></div>';
    } else {
      grid.className = "p-grid";
      grid.innerHTML = list.slice(0, showing)
        .map(function (p, i) { return window.MCB.card(p, i < 6); }).join("");
      var more = $("#more");
      more.classList.toggle("hide", showing >= list.length);
      $("#moreLeft").textContent = Math.min(PAGE, Math.max(0, list.length - showing));
      var note = $("#pagerNote");
      if (note) note.textContent = "Showing 1\u2013" + showing + " of " + list.length;
    }
    paintFacets(); paintChips();
    window.MCB.reveal();
  }

  function apply(push) { pageNo = 1; writeURL(push); paint(); }

  /* ---------- events ----------------------------------------------------- */
  $("#facets").addEventListener("change", function (e) {
    var i = e.target.closest("input[data-k]");
    if (!i) return;
    var k = i.getAttribute("data-k"), v = i.value;
    var at = state[k].indexOf(v);
    if (i.checked && at < 0) state[k].push(v);
    if (!i.checked && at >= 0) state[k].splice(at, 1);
    apply(true);
  });
  $("#facets").addEventListener("click", function (e) {
    var b = e.target.closest("[data-k][data-v]");
    if (!b) return;
    var k = b.getAttribute("data-k"), v = b.getAttribute("data-v");
    var at = state[k].indexOf(v);
    if (at < 0) state[k].push(v); else state[k].splice(at, 1);
    apply(true);
  });
  document.addEventListener("click", function (e) {
    var c = e.target.closest("[data-clear]");
    if (c) {
      var val = c.getAttribute("data-clear");
      if (val === "all") {
        state = { q: "", cat: [], size: [], color: [], price: [], badge: [], sort: state.sort };
        var si = $("#shopSearch"); if (si) si.value = "";
      } else {
        var parts = val.split("|"), k = parts[0], v = parts.slice(1).join("|");
        if (k === "q") { state.q = ""; var s2 = $("#shopSearch"); if (s2) s2.value = ""; }
        else state[k] = state[k].filter(function (x) { return x !== v; });
      }
      apply(true);
    }
    if (e.target.closest("#openFilters")) { $("#filterPanel").classList.add("on"); $("#scrim").classList.add("on"); document.body.style.overflow = "hidden"; }
    if (e.target.closest(".filters-close")) { window.MCB.closeDrawers(); }
    if (e.target.closest("#more")) {
      pageNo += 1;
      writeURL(false);          // keeps the URL shareable without flooding history
      paint();
      // keep the newly loaded row in view rather than jumping
      var cards = $$("#grid .card");
      var first = cards[(pageNo - 1) * PAGE];
      if (first) first.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });
  $("#sort").addEventListener("change", function (e) { state.sort = e.target.value; apply(true); });

  var si = $("#shopSearch");
  if (si) {
    var t;
    si.addEventListener("input", function () {
      clearTimeout(t);
      t = setTimeout(function () { state.q = si.value.trim(); apply(false); }, 220);
    });
  }
  window.addEventListener("popstate", function () {
    readURL();
    if (si) si.value = state.q;
    var so = $("#sort"); if (so) so.value = state.sort;
    paint();
  });

  /* ---------- go --------------------------------------------------------- */
  readURL();
  if (si) si.value = state.q;
  var so = $("#sort"); if (so) so.value = state.sort;
  paint();
};
