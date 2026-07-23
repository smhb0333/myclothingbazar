/* =========================================================================
   PRODUCT PAGE — gallery, hover/tap zoom, size choice, related pieces
   ========================================================================= */
window.PAGE_INIT = function () {
  "use strict";
  var $ = window.MCB.$, $$ = window.MCB.$$, IMG = window.MCB.IMG;
  var P = window.PRODUCT;
  if (!P) return;

  /* ---------- gallery ---------------------------------------------------- */
  var main = $("#pdMain"), mainImg = main && main.querySelector("img");
  $$(".pd-thumb").forEach(function (t) {
    t.addEventListener("click", function () {
      $$(".pd-thumb").forEach(function (x) { x.classList.remove("on"); });
      t.classList.add("on");
      var src = t.getAttribute("data-full");
      mainImg.style.opacity = "0";
      var pre = new Image();
      pre.onload = function () { mainImg.src = src; mainImg.style.opacity = "1"; };
      pre.src = src;
    });
  });

  /* ---------- zoom: follow the pointer on desktop, tap to toggle on touch */
  if (main && window.matchMedia("(hover:hover)").matches) {
    main.addEventListener("mouseenter", function () { main.classList.add("zoom"); });
    main.addEventListener("mouseleave", function () {
      main.classList.remove("zoom");
      mainImg.style.transformOrigin = "center";
    });
    main.addEventListener("mousemove", function (e) {
      var r = main.getBoundingClientRect();
      mainImg.style.transformOrigin =
        ((e.clientX - r.left) / r.width * 100) + "% " + ((e.clientY - r.top) / r.height * 100) + "%";
    });
  } else if (main) {
    main.addEventListener("click", function () { main.classList.toggle("zoom"); });
  }

  /* ---------- sizes ------------------------------------------------------ */
  var size = (P.sizes && P.sizes[0]) || "Standard";
  var addBtn = $("#addBtn"), waBtn = $("#waBtn");
  $$(".size").forEach(function (b) {
    b.addEventListener("click", function () {
      $$(".size").forEach(function (x) { x.classList.remove("on"); x.setAttribute("aria-pressed", "false"); });
      b.classList.add("on"); b.setAttribute("aria-pressed", "true");
      size = b.getAttribute("data-size");
      if (addBtn) addBtn.setAttribute("data-size", size);
      var lbl = $("#sizePicked"); if (lbl) lbl.textContent = size;
    });
  });
  if (addBtn) addBtn.setAttribute("data-size", size);

  if (waBtn) {
    waBtn.addEventListener("click", function (e) {
      e.preventDefault();
      var t = [
        "*Order enquiry — MyClothingBazar.com*", "",
        P.name, "Code: " + P.id, "Size: " + size,
        "Price: " + window.MCB.rs(P.price) + "  (was " + window.MCB.rs(P.mrp) + ")",
        "Free delivery anywhere in Pakistan", "",
        "Please confirm availability."
      ].join("\n");
      window.open(window.MCB.waLink(t), "_blank", "noopener");
    });
  }

  /* ---------- share ------------------------------------------------------ */
  var share = $("#shareBtn");
  if (share) {
    share.addEventListener("click", function () {
      var data = { title: P.name + " — MyClothingBazar", text: P.name + " for " + window.MCB.rs(P.price), url: location.href };
      if (navigator.share) { navigator.share(data).catch(function () { }); }
      else if (navigator.clipboard) {
        navigator.clipboard.writeText(location.href).then(function () { window.MCB.toast("Link copied to clipboard"); });
      }
    });
  }

  /* ---------- related: same line first, then same category -------------- */
  var all = window.PRODUCTS || [];
  var pool = all.filter(function (x) { return x.id !== P.id; });
  var sameLine = pool.filter(function (x) { return x.line === P.line; });
  var sameCat = pool.filter(function (x) { return x.cat === P.cat && x.line !== P.line; });
  var rel = sameLine.slice(0, 4);
  if (rel.length < 4) rel = rel.concat(sameCat.slice(0, 4 - rel.length));
  window.MCB.renderInto("#related", rel);

  var alsoHost = document.querySelector("#alsoLike");
  if (alsoHost) {
    var also = pool.filter(function (x) { return x.cat !== P.cat; })
      .sort(function (a, b) { return b.disc - a.disc; }).slice(0, 4);
    window.MCB.renderInto("#alsoLike", also);
  }
  window.MCB.reveal();
};
