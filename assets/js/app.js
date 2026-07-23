/* =========================================================================
   MYCLOTHINGBAZAR — APP
   No framework, no build step. Everything below is plain ES2019 so it runs
   on any phone browser in Pakistan without a polyfill.
   Sections: 1 config · 2 helpers · 3 cart · 4 whatsapp · 5 ui · 6 search
             7 shop filters · 8 product page · 9 boot
   ========================================================================= */
(function () {
  "use strict";

  /* ---------- 1. CONFIG -------------------------------------------------- */
  var CFG = window.SITE || {};
  var WA = CFG.whatsapp || "923330441552";
  var BASE = CFG.base || "";              // path prefix, set per page depth
  var IMG = BASE + "assets/img/p/";
  var STORE = "mcb_cart_v1";
  var FREE_KHI = true;

  /* ---------- 2. HELPERS ------------------------------------------------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function on(el, ev, fn, o) { if (el) el.addEventListener(ev, fn, o || false); }
  function rs(n) { return "Rs " + Number(n).toLocaleString("en-PK"); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c];
    });
  }
  function debounce(fn, ms) {
    var t; return function () {
      var a = arguments, c = this;
      clearTimeout(t); t = setTimeout(function () { fn.apply(c, a); }, ms);
    };
  }
  function byId(id) {
    var P = window.PRODUCTS || [];
    for (var i = 0; i < P.length; i++) if (P[i].id === id) return P[i];
    return null;
  }
  function url(p) { return BASE + "p/" + p.slug + "/"; }
  window.MCB = { rs: rs, $: $, $$: $$, url: url, IMG: IMG };

  /* ---------- 3. CART ---------------------------------------------------- */
  var cart = [];
  try { cart = JSON.parse(localStorage.getItem(STORE) || "[]") || []; } catch (e) { cart = []; }

  function save() {
    try { localStorage.setItem(STORE, JSON.stringify(cart)); } catch (e) { }
  }
  function cartCount() { return cart.reduce(function (s, i) { return s + i.q; }, 0); }
  function cartTotal() { return cart.reduce(function (s, i) { return s + i.price * i.q; }, 0); }
  function cartWas() { return cart.reduce(function (s, i) { return s + i.mrp * i.q; }, 0); }

  function addToCart(id, size, qty, silent) {
    var p = byId(id);
    if (!p) return;
    size = size || (p.sizes && p.sizes[0]) || "Standard";
    qty = qty || 1;
    var key = id + "|" + size;
    var hit = null;
    for (var i = 0; i < cart.length; i++) if (cart[i].key === key) hit = cart[i];
    if (hit) hit.q += qty;
    else cart.push({
      key: key, id: id, name: p.name, size: size, q: qty,
      price: p.price, mrp: p.mrp, img: p.img
    });
    save(); paintCart();
    if (!silent) {
      toast(p.name + " added &middot; size " + size, IMG + p.img + "_t.webp");
      openDrawer("cart");
    }
  }
  function setQty(key, d) {
    for (var i = 0; i < cart.length; i++) {
      if (cart[i].key === key) {
        cart[i].q += d;
        if (cart[i].q < 1) cart.splice(i, 1);
        break;
      }
    }
    save(); paintCart();
  }
  function removeItem(key) {
    cart = cart.filter(function (i) { return i.key !== key; });
    save(); paintCart();
  }

  function paintCart() {
    var n = cartCount();
    $$(".cart-count").forEach(function (b) {
      b.textContent = n;
      b.classList.toggle("on", n > 0);
    });
    var body = $("#cartBody"), foot = $("#cartFoot");
    if (!body) return;
    if (!cart.length) {
      body.innerHTML =
        '<div class="cart-empty">' +
        '<svg viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>' +
        "<h3>Your bag is empty</h3>" +
        "<p>Browse the collection and add a few pieces. Free delivery anywhere in Pakistan on every order.</p>" +
        '<a class="btn btn--sm" href="' + BASE + 'shop/">Start shopping</a></div>';
      if (foot) foot.classList.add("hide");
      return;
    }
    if (foot) foot.classList.remove("hide");
    body.innerHTML = cart.map(function (i) {
      return '<div class="citem">' +
        '<img src="' + IMG + i.img + '_t.webp" alt="' + esc(i.name) + '" loading="lazy" width="70" height="88">' +
        '<div><div class="citem-name">' + esc(i.name) + "</div>" +
        '<div class="citem-meta">Size ' + esc(i.size) + " &middot; " + rs(i.price) + "</div>" +
        '<div class="qty"><button data-q="-1" data-k="' + i.key + '" aria-label="Reduce quantity">&minus;</button>' +
        "<span>" + i.q + '</span><button data-q="1" data-k="' + i.key + '" aria-label="Increase quantity">+</button></div></div>' +
        '<div class="citem-right"><div class="citem-price">' + rs(i.price * i.q) + "</div>" +
        '<button class="citem-rm" data-rm="' + i.key + '">Remove</button></div></div>';
    }).join("");

    var tot = cartTotal(), was = cartWas();
    $("#cartTotal").textContent = rs(tot);
    $("#cartSave").innerHTML = was > tot ? "You save " + rs(was - tot) : "";
    $("#cartQty").textContent = cartCount() + (cartCount() === 1 ? " item" : " items");
  }

  /* ---------- 4. WHATSAPP CHECKOUT --------------------------------------- */
  function waLink(text) {
    return "https://wa.me/" + WA + "?text=" + encodeURIComponent(text);
  }
  function checkout() {
    if (!cart.length) { toast("Your bag is empty — add something first."); return; }
    var L = [];
    L.push("*New order — MyClothingBazar.com*");
    L.push("");
    cart.forEach(function (i, n) {
      L.push((n + 1) + ". " + i.name);
      L.push("   Code: " + i.id + " | Size: " + i.size + " | Qty: " + i.q);
      L.push("   " + rs(i.price) + " x " + i.q + " = " + rs(i.price * i.q));
    });
    var tot = cartTotal(), was = cartWas();
    L.push("");
    L.push("Items: " + cartCount());
    if (was > tot) L.push("You save: " + rs(was - tot));
    L.push("*Order total: " + rs(tot) + "*");
    L.push("Delivery: FREE anywhere in Pakistan");
    L.push("");
    L.push("My details —");
    L.push("Name: ");
    L.push("Full address: ");
    L.push("City: ");
    L.push("Phone: ");
    window.open(waLink(L.join("\n")), "_blank", "noopener");
  }
  function waSingle(id, size) {
    var p = byId(id); if (!p) return;
    var t = [
      "*Order enquiry — MyClothingBazar.com*", "",
      p.name, "Code: " + p.id,
      "Size: " + (size || (p.sizes && p.sizes[0]) || "Standard"),
      "Price: " + rs(p.price) + " (was " + rs(p.mrp) + ")",
      "Free delivery anywhere in Pakistan", "",
      "Is this available?"
    ].join("\n");
    window.open(waLink(t), "_blank", "noopener");
  }
  window.MCB.checkout = checkout;
  window.MCB.waLink = waLink;

  /* ---------- 5. UI: drawers, toast, reveal, ripple, counters ------------ */
  var scrim = null;
  function openDrawer(which) {
    var el = which === "cart" ? $("#cartDrawer") : $("#menuDrawer");
    if (!el) return;
    el.classList.add("on");
    el.setAttribute("aria-hidden", "false");
    if (scrim) scrim.classList.add("on");
    document.body.style.overflow = "hidden";
    var f = el.querySelector("button,a,input");
    if (f) setTimeout(function () { f.focus(); }, 300);
  }
  function closeDrawers() {
    $$(".drawer").forEach(function (d) { d.classList.remove("on"); d.setAttribute("aria-hidden", "true"); });
    if (scrim) scrim.classList.remove("on");
    $$(".burger").forEach(function (b) { b.classList.remove("on"); });
    var f = $("#filterPanel"); if (f) f.classList.remove("on");
    var fp2 = $("#findPanel"); if (fp2) fp2.classList.remove("on");
    var ftg = $("#findToggle"); if (ftg) ftg.setAttribute("aria-expanded", "false");
    var np = $("#navPanel"); if (np) np.setAttribute("data-open", "false");
    var nb = $("#navCollections"); if (nb) nb.setAttribute("aria-expanded", "false");
    document.body.style.overflow = "";
  }
  window.MCB.closeDrawers = closeDrawers;

  var toastHost;
  function toast(msg, img) {
    if (!toastHost) {
      toastHost = document.createElement("div");
      toastHost.className = "toast-wrap";
      document.body.appendChild(toastHost);
    }
    var t = document.createElement("div");
    t.className = "toast";
    t.setAttribute("role", "status");
    t.innerHTML = (img ? '<img src="' + img + '" alt="">' : "") + "<span>" + msg + "</span>";
    toastHost.appendChild(t);
    setTimeout(function () {
      t.classList.add("out");
      setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 380);
    }, 2600);
  }
  window.MCB.toast = toast;

  function reveal() {
    var els = $$(".rv:not(.in)");
    if (!("IntersectionObserver" in window)) {
      els.forEach(function (e) { e.classList.add("in"); }); return;
    }
    var io = new IntersectionObserver(function (ents) {
      ents.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
      });
    }, { threshold: 0.08, rootMargin: "0px 0px -40px" });
    els.forEach(function (e) { io.observe(e); });
  }
  window.MCB.reveal = reveal;

  function counters() {
    var els = $$("[data-count]");
    if (!els.length || !("IntersectionObserver" in window)) {
      els.forEach(function (e) { e.textContent = e.getAttribute("data-count"); }); return;
    }
    var io = new IntersectionObserver(function (ents) {
      ents.forEach(function (e) {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        var el = e.target, end = parseFloat(el.getAttribute("data-count")), suf = el.getAttribute("data-suffix") || "";
        var t0 = performance.now(), dur = 1500;
        (function step(now) {
          var k = Math.min(1, (now - t0) / dur);
          k = 1 - Math.pow(1 - k, 3);
          el.textContent = Math.round(end * k).toLocaleString("en-PK") + suf;
          if (k < 1) requestAnimationFrame(step);
        })(t0);
      });
    }, { threshold: 0.4 });
    els.forEach(function (e) { io.observe(e); });
  }

  function ripples() {
    on(document, "pointerdown", function (e) {
      var b = e.target.closest(".btn");
      if (!b) return;
      var r = b.getBoundingClientRect(), s = Math.max(r.width, r.height);
      var d = document.createElement("span");
      d.className = "rip";
      d.style.cssText = "width:" + s + "px;height:" + s + "px;left:" + (e.clientX - r.left - s / 2) + "px;top:" + (e.clientY - r.top - s / 2) + "px";
      b.appendChild(d);
      setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 620);
    });
  }

  function header() {
    var h = $(".hdr"), top = $("#toTop");
    if (!h) return;
    var last = 0;
    function upd() {
      var y = window.pageYOffset;
      h.classList.toggle("is-stuck", y > 12);
      if (top) top.classList.toggle("on", y > 600);
      last = y;
    }
    on(window, "scroll", upd, { passive: true });
    upd();
  }

  function countdown() {
    var host = $("#countdown");
    if (!host) return;
    // Deal resets every day at midnight PKT — no fake "hurry" beyond one real day.
    function tick() {
      var now = new Date();
      var end = new Date(now); end.setHours(24, 0, 0, 0);
      var s = Math.max(0, Math.floor((end - now) / 1000));
      var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
      host.innerHTML = [[h, "hrs"], [m, "min"], [sec, "sec"]].map(function (c) {
        return '<div class="cd-cell"><b>' + String(c[0]).padStart(2, "0") + "</b><span>" + c[1] + "</span></div>";
      }).join("");
    }
    tick(); setInterval(tick, 1000);
  }

  /* ---------- 6. SEARCH -------------------------------------------------- */
  function haystack(p) {
    return (p.name + " " + p.line + " " + p.color + " " + p.type + " " + p.cat + " " +
      (p.tags || []).join(" ") + " " + p.aud + " " + p.fabric + " " + p.id).toLowerCase();
  }
  function search(q, limit) {
    q = (q || "").trim().toLowerCase();
    if (!q) return [];
    var terms = q.split(/\s+/);
    var out = [];
    (window.PRODUCTS || []).forEach(function (p) {
      var hay = p._h || (p._h = haystack(p));
      var score = 0, ok = true;
      terms.forEach(function (t) {
        var i = hay.indexOf(t);
        if (i < 0) { ok = false; return; }
        score += t.length * 2;
        if (p.name.toLowerCase().indexOf(t) === 0) score += 30;
        else if (p.line.toLowerCase().indexOf(t) >= 0) score += 12;
        if (p.color.toLowerCase() === t) score += 10;
      });
      if (ok) { score += p.disc / 4; out.push([score, p]); }
    });
    out.sort(function (a, b) { return b[0] - a[0]; });
    return out.slice(0, limit || 8).map(function (x) { return x[1]; });
  }
  window.MCB.search = search;

  function wireSearch(box) {
    var input = box.querySelector("input"), panel = box.querySelector(".suggest");
    if (!input || !panel) return;
    var idx = -1, items = [];
    function render(list) {
      idx = -1;
      if (!input.value.trim()) { panel.classList.remove("on"); return; }
      if (!list.length) {
        panel.innerHTML = '<div class="sg-empty">Nothing matched &ldquo;' + esc(input.value) +
          '&rdquo;.<br><a class="link-ul" href="' + BASE + 'shop/">Browse everything instead</a></div>';
      } else {
        panel.innerHTML = '<div class="sg-head">' + list.length + " match" + (list.length > 1 ? "es" : "") + "</div>" +
          list.map(function (p) {
            return '<a class="sg-item" href="' + url(p) + '">' +
              '<img src="' + IMG + p.img + '_t.webp" alt="" loading="lazy" width="40" height="50">' +
              "<span><b>" + esc(p.name) + "</b><span>" + rs(p.price) +
              ' &middot; <s style="opacity:.6">' + rs(p.mrp) + "</s></span></span></a>";
          }).join("") +
          '<a class="sg-item" style="justify-content:center;font-weight:700;font-size:.8rem" href="' +
          BASE + "shop/?q=" + encodeURIComponent(input.value) + '">See all results &rarr;</a>';
      }
      items = $$(".sg-item", panel);
      panel.classList.add("on");
    }
    var go = debounce(function () { render(search(input.value, 6)); }, 130);
    on(input, "input", function () {
      box.classList.toggle("has", !!input.value);
      go();
    });
    on(input, "focus", function () { if (input.value) go(); });
    on(input, "keydown", function (e) {
      if (e.key === "Escape") { panel.classList.remove("on"); input.blur(); return; }
      if (!items.length) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        items[idx] && items[idx].classList.remove("hi");
        idx = e.key === "ArrowDown" ? (idx + 1) % items.length : (idx - 1 + items.length) % items.length;
        items[idx].classList.add("hi");
        items[idx].scrollIntoView({ block: "nearest" });
      } else if (e.key === "Enter") {
        if (idx >= 0) { e.preventDefault(); items[idx].click(); }
        else if (input.value.trim()) {
          e.preventDefault();
          location.href = BASE + "shop/?q=" + encodeURIComponent(input.value.trim());
        }
      }
    });
    var clr = box.querySelector(".s-clear");
    on(clr, "click", function () { input.value = ""; box.classList.remove("has"); panel.classList.remove("on"); input.focus(); });
    on(document, "click", function (e) { if (!box.contains(e.target)) panel.classList.remove("on"); });
  }

  /* ---------- 7. CARD RENDERER ------------------------------------------ */
  function card(p, eager) {
    var badges = (p.badges || []).slice(0, 2).map(function (b) {
      var cls = b === "Clearance" ? "sale" : b === "New Arrival" ? "new" : b === "Restocked" ? "restock" : "best";
      return '<span class="badge badge--' + cls + '">' + b + "</span>";
    }).join("");
    return '<article class="card rv">' +
      '<a class="card-media" href="' + url(p) + '" aria-label="' + esc(p.name) + '">' +
      '<img src="' + IMG + p.img + '_t.webp" alt="' + esc(p.name + " — " + p.type + " in " + p.color) +
      '" width="400" height="533" ' + (eager ? '' : 'loading="lazy" ') + 'decoding="async">' +
      '<span class="card-badges">' + badges + "</span>" +
      '<span class="card-disc"><b>' + p.disc + '%</b><span>OFF</span></span></a>' +
      '<div class="card-quick"><button class="btn btn--sm btn--block" data-add="' + p.id + '">Add to bag</button></div>' +
      '<div class="card-body">' +
      '<div class="card-cat">' + esc(p.type) + "</div>" +
      '<h3 class="card-name"><a href="' + url(p) + '"><span class="card-swatch" style="background:' + p.hex + '"></span>' + esc(p.name) + "</a></h3>" +
      '<div class="card-price"><span class="price-now">' + rs(p.price) + "</span>" +
      '<s class="price-was">' + rs(p.mrp) + "</s>" +
      '<span class="price-save">You save ' + rs(p.save) + "</span></div>" +
      '<div class="card-ship"><svg viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round"><path d="M1 3h15v13H1z"/><path d="M16 8h4l3 3v5h-7z"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>Free delivery in Pakistan</div>' +
      "</div></article>";
  }
  window.MCB.card = card;

  function renderInto(sel, list, eagerN) {
    var host = $(sel);
    if (!host) return;
    host.innerHTML = list.map(function (p, i) { return card(p, i < (eagerN || 0)); }).join("");
  }
  window.MCB.renderInto = renderInto;

  /* ---------- 8. GLOBAL DELEGATION -------------------------------------- */
  function delegate() {
    on(document, "click", function (e) {
      var t = e.target;
      var add = t.closest("[data-add]");
      if (add) { e.preventDefault(); addToCart(add.getAttribute("data-add"), add.getAttribute("data-size")); return; }
      var q = t.closest("[data-q]");
      if (q) { setQty(q.getAttribute("data-k"), parseInt(q.getAttribute("data-q"), 10)); return; }
      var rm = t.closest("[data-rm]");
      if (rm) { removeItem(rm.getAttribute("data-rm")); return; }
      if (t.closest("[data-open-cart]")) {
        e.preventDefault();
        var cd = $("#cartDrawer");
        if (cd && cd.classList.contains("on")) closeDrawers(); else openDrawer("cart");
        return;
      }
      if (t.closest("[data-open-menu]")) {
        e.preventDefault();
        var burger = t.closest("[data-open-menu]");
        var drawer = $("#menuDrawer");
        if (drawer && drawer.classList.contains("on")) { closeDrawers(); }
        else { burger.classList.add("on"); openDrawer("menu"); }
        return;
      }
      if (t.closest("[data-close]")) { e.preventDefault(); closeDrawers(); return; }
      if (t.closest("[data-checkout]")) { e.preventDefault(); checkout(); return; }
      if (t.closest("#toTop")) { e.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }); return; }
    });
    on(document, "keydown", function (e) {
      if (e.key === "Escape") closeDrawers();
      if (e.key === "/" && document.activeElement.tagName !== "INPUT") {
        var s = $(".searchbox input");
        if (s) { e.preventDefault(); s.focus(); }
      }
    });
  }

  /* ---------- 9. NEWSLETTER (no backend — routes to WhatsApp) ------------ */
  function newsletter() {
    var f = $("#newsForm");
    if (!f) return;
    on(f, "submit", function (e) {
      e.preventDefault();
      var v = f.querySelector("input").value.trim();
      if (!v) { toast("Add your number or email first."); return; }
      window.open(waLink("Hi! Please add me to the MyClothingBazar drop list.\nContact: " + v), "_blank", "noopener");
      f.reset();
      toast("Opening WhatsApp to confirm&hellip;");
    });
  }

  /* ---------- 10. BOOT --------------------------------------------------- */
  function boot() {
    scrim = $("#scrim");
    on(scrim, "click", closeDrawers);
    delegate(); header(); ripples(); reveal(); counters(); countdown(); newsletter();
    $$(".searchbox").forEach(wireSearch);
    // Collections dropdown — clickable (works on touch laptops), hover kept for mouse
    var navBtn = $("#navCollections"), navPanel = $("#navPanel");
    if (navBtn && navPanel) {
      var setNav = function (open) {
        navPanel.setAttribute("data-open", open ? "true" : "false");
        navBtn.setAttribute("aria-expanded", open ? "true" : "false");
      };
      on(navBtn, "click", function (ev) {
        ev.preventDefault(); ev.stopPropagation();
        setNav(navBtn.getAttribute("aria-expanded") !== "true");
      });
      on(document, "click", function (ev) {
        if (!navPanel.contains(ev.target) && !navBtn.contains(ev.target)) setNav(false);
      });
      on(document, "keydown", function (ev) { if (ev.key === "Escape") setNav(false); });
      var hm = navBtn.parentNode;
      on(hm, "mouseleave", function () { setNav(false); });
    }

    var ft = $("#findToggle"), fp = $("#findPanel");
    if (ft && fp) {
      on(ft, "click", function () {
        if ($("#menuDrawer") && $("#menuDrawer").classList.contains("on")) closeDrawers();
        var open = fp.classList.toggle("on");
        ft.setAttribute("aria-expanded", open ? "true" : "false");
        if (open) { var i = fp.querySelector("input"); if (i) setTimeout(function(){ i.focus(); }, 260); }
      });
      on(document, "click", function (ev) {
        if (fp.classList.contains("on") && !fp.contains(ev.target) && !ft.contains(ev.target)) {
          fp.classList.remove("on"); ft.setAttribute("aria-expanded", "false");
        }
      });
    }
    paintCart();
    document.documentElement.classList.add("ready");
    if (window.PAGE_INIT) window.PAGE_INIT();
    // re-run reveal after any page script injects cards
    setTimeout(reveal, 60);
  }
  // Deferred scripts run while readyState is "interactive", before DOMContentLoaded.
  // Waiting for that event guarantees page scripts have registered PAGE_INIT first.
  if (document.readyState === "complete") boot();
  else on(document, "DOMContentLoaded", boot);
})();
