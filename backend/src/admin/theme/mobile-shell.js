/*
 * Phone / tablet shell for the admin: a bottom tab bar and a "More" sheet, so the admin works like an app.
 * Plain script (not React): Medusa has no slot for a global layout piece, so this is inlined into the admin page
 * by the vite hook in medusa-config.ts, next to keencares.css, which hides all of it on wide screens.
 * Navigation uses the history API and a popstate event, which Medusa's router follows without a page reload.
 */
(function () {
  var ICON = {
    today: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h5v-6h4v6h5V10"/>',
    orders: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4h6v3H9z"/><path d="M9 12h6M9 16h4"/>',
    counter: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 9v.01M18 15v.01"/>',
    stock: '<path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/>',
    more: '<rect x="4" y="4" width="6" height="6" rx="1.5"/><rect x="14" y="4" width="6" height="6" rx="1.5"/><rect x="4" y="14" width="6" height="6" rx="1.5"/><rect x="14" y="14" width="6" height="6" rx="1.5"/>',
  };
  var TABS = [
    { id: "today", href: "/app/dashboard", en: "Today", bn: "আজ" },
    { id: "orders", href: "/app/cod-queue", en: "Orders", bn: "অর্ডার" },
    { id: "counter", href: "/app/counter", en: "Counter", bn: "কাউন্টার" },
    { id: "stock", href: "/app/stock", en: "Inventory", bn: "ইনভেন্টরি" },
  ];
  var MORE = [
    { en: "Today", bn: "আজকের কাজ", items: [
      ["/app/shop-settings", "Shop settings", "দোকানের সেটিং"], ["/app/orders", "All orders", "সব অর্ডার"], ["/app/support", "Support", "সাপোর্ট"], ["/app/reminders", "Reminders", "রিমাইন্ডার"] ] },
    { en: "Stock and products", bn: "স্টক ও পণ্য", items: [
      ["/app/purchases", "Purchases", "ক্রয়"], ["/app/products", "Products", "পণ্য"], ["/app/shop-categories", "Categories", "ক্যাটাগরি"], ["/app/brands", "Brands", "ব্র্যান্ড"], ["/app/import", "Import products", "পণ্য ইমপোর্ট"], ["/app/bundles", "Bundles", "বান্ডেল"] ] },
    { en: "Money", bn: "টাকাপয়সা", items: [
      ["/app/expenses", "Expenses", "খরচ"], ["/app/tax", "Tax", "ট্যাক্স"], ["/app/history", "History", "ইতিহাস"] ] },
    { en: "Customers and marketing", bn: "ক্রেতা ও মার্কেটিং", items: [
      ["/app/customers", "Customers", "ক্রেতা"], ["/app/ads", "Ads", "বিজ্ঞাপন"], ["/app/ad-pages", "Ad pages", "অ্যাড পেজ"], ["/app/order-map", "Order map", "অর্ডার ম্যাপ"], ["/app/loyalty", "Loyalty", "লয়ালটি"], ["/app/discounts", "Discount codes", "ডিসকাউন্ট কোড"],
      ["/app/reviews", "Reviews", "রিভিউ"], ["/app/banners", "Banners", "ব্যানার"], ["/app/offers", "Offer pages", "অফার পেজ"], ["/app/popups", "Popups", "পপআপ"], ["/app/blog", "Blog", "ব্লগ"], ["/app/emails", "E-mails", "ই-মেইল"] ] },
    { en: "Setup", bn: "সেটআপ", items: [["/app/couriers", "Courier settings", "কুরিয়ার সেটিংস"], ["/app/settings", "Settings", "সেটিংস"]] },
  ];
  // one small icon per More page (stroke icons, drawn in the sheet's colours)
  var PAGE_ICON = {
    'shop-settings': '<circle cx="12" cy="12" r="3"/><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    couriers: '<path d="M3 7h11v9H3z"/><path d="M14 10h4l3 3v3h-7"/><circle cx="7" cy="18" r="1.6"/><circle cx="17" cy="18" r="1.6"/>',
    orders: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 9h6M9 13h6M9 17h3"/>',
    support: '<path d="M4 5h16v11H9l-5 4z"/>',
    reminders: '<path d="M6 9a6 6 0 0112 0c0 6 2 7 2 7H4s2-1 2-7"/><path d="M10 20a2 2 0 004 0"/>',
    expenses: '<path d="M4 7h16v12H4z"/><path d="M4 11h16M8 15h3"/>',
    tax: '<path d="M6 18L18 6"/><circle cx="8" cy="8" r="2"/><circle cx="16" cy="16" r="2"/>',
    history: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
    products: '<path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4"/>',
    'shop-categories': '<path d="M4 4h7l9 9-7 7-9-9z"/><circle cx="8.5" cy="8.5" r="1.3"/>',
    brands: '<path d="M4 10l8-6 8 6v10H4z"/><path d="M9 20v-6h6v6"/>',
    import: '<path d="M12 4v11"/><path d="M8 11l4 4 4-4"/><path d="M5 19h14"/>',
    purchases: '<path d="M4 5h2l2 10h9l2-7H7"/><circle cx="10" cy="19" r="1.4"/><circle cx="17" cy="19" r="1.4"/>',
    bundles: '<rect x="4" y="9" width="16" height="11" rx="1.5"/><path d="M4 13h16M12 9v11"/><path d="M12 9c-2-4-6-3-5 0M12 9c2-4 6-3 5 0"/>',
    reviews: '<path d="M12 4l2.5 5 5.5.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.5-.8z"/>',
    customers: '<circle cx="9" cy="9" r="3"/><path d="M3 19c0-3 3-5 6-5s6 2 6 5"/><path d="M16 6a3 3 0 010 6M18 14c2 .5 3 2 3 5"/>',
    ads: '<path d="M5 20V10M12 20V4M19 20v-7"/>',
    'ad-pages': '<path d="M4 14l12-6v12L4 14z"/><path d="M4 14v3a2 2 0 002 2h1"/><path d="M16 10a3 3 0 010 6"/>',
    'order-map': '<path d="M12 21s-6-5.5-6-11a6 6 0 0112 0c0 5.5-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/>',
    loyalty: '<path d="M12 20s-7-4.5-7-10a4 4 0 017-2.5A4 4 0 0119 10c0 5.5-7 10-7 10z"/>',
    discounts: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8" r="1.2"/>',
    banners: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 15l5-4 4 3 3-2 6 4"/>',
    offers: '<path d="M20 12l-8 8-9-9V3h8z"/><path d="M9 15l6-6"/><circle cx="9.5" cy="9.5" r=".8"/><circle cx="14.5" cy="14.5" r=".8"/>',
    popups: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M4 9h16"/>',
    blog: '<path d="M6 4h9l4 4v12H6z"/><path d="M9 12h7M9 16h7"/>',
    emails: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 8l9 6 9-6"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>',
    shop: '<path d="M4 9l1-5h14l1 5"/><path d="M5 9v11h14V9"/><path d="M9 20v-6h6v6"/>',
  };
  var SVG = function (inner, cls) { return '<svg class="' + cls + '" viewBox="0 0 24 24" aria-hidden="true">' + inner + '</svg>' };
  var iconFor = function (href) { return PAGE_ICON[href.replace(/^\/app\//, "")] || '<circle cx="12" cy="12" r="8"/>' };
  // the last More pages opened, shown as chips at the top of the sheet
  var recent = function () { try { return JSON.parse(localStorage.getItem("kc-more-recent") || "[]") } catch (e) { return [] } };
  var remember = function (href) {
    var known = MORE.some(function (g) { return g.items.some(function (i) { return i[0] === href }) });
    if (!known) return;
    try { localStorage.setItem("kc-more-recent", JSON.stringify([href].concat(recent().filter(function (h) { return h !== href })).slice(0, 4))) } catch (e) { /* not kept */ }
  };
  var AUTH = /\/(login|invite|reset-password)/;
  var root = document.documentElement;
  var bn = function () { try { return localStorage.getItem("kc-lang") === "bn" } catch (e) { return false } };
  var tabbar, sheet, topbar, last = "";

  // an open More sheet has a history entry of its own, so the phone's Back closes the sheet instead of leaving the page
  var sheetEntry = false;
  function go(href) {
    var fromSheet = sheetEntry;
    sheetEntry = false;
    remember(href);
    hideSheet();
    if (location.pathname === href) { if (fromSheet) history.back(); return }
    // from the sheet the new page takes the sheet's place in the history
    history[fromSheet ? "replaceState" : "pushState"]({}, "", href);
    window.dispatchEvent(new PopStateEvent("popstate", { state: history.state }));
  }
  function link(href, html, cls) {
    var a = document.createElement("a");
    a.href = href; a.className = cls; a.innerHTML = html;
    if (/^https?:/.test(href)) return a; // another address: a normal link
    a.addEventListener("click", function (e) { if (navigator.vibrate) navigator.vibrate(6); if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); go(href) });
    return a;
  }
  function hideSheet() { sheet.classList.remove("open"); root.classList.remove("kc-sheet-open") }
  function filterSheet() {
    var q = sheet.querySelector(".kc-q").value.trim().toLowerCase(), any = false;
    sheet.querySelectorAll(".kc-group").forEach(function (g) {
      var n = 0;
      g.querySelectorAll(".kc-item").forEach(function (a) { var hit = !q || a.dataset.k.indexOf(q) >= 0; a.hidden = !hit; if (hit) n++ });
      g.hidden = !n; if (n) any = true;
    });
    sheet.querySelector(".kc-none").hidden = any;
    renderRecent(!!q);
  }
  function renderRecent(searching) {
    var box = sheet.querySelector(".kc-recent"), chips = box.querySelector(".kc-chips"), b = bn();
    var hrefs = recent().filter(function (h) { return location.pathname.indexOf(h) !== 0 });
    chips.innerHTML = "";
    hrefs.forEach(function (h) {
      MORE.forEach(function (g) { g.items.forEach(function (i) {
        if (i[0] !== h) return;
        var a = link(h, "", "kc-chip"); a.textContent = b ? i[2] : i[1]; chips.appendChild(a);
      }) });
    });
    box.hidden = searching || !chips.children.length;
  }
  function openSheet() {
    var q = sheet.querySelector(".kc-q"); q.value = ""; filterSheet();
    sheet.querySelector(".kc-groups").scrollTop = 0;
    sheet.classList.add("open"); root.classList.add("kc-sheet-open");
    if (!sheetEntry) { history.pushState({ kcSheet: 1 }, ""); sheetEntry = true }
  }
  function closeSheet() {
    hideSheet();
    if (sheetEntry) { sheetEntry = false; history.back() }
  }

  function isTabRoute(p) { return TABS.some(function (t) { return p.indexOf(t.href) === 0 }) || p.indexOf("/app/inventory") === 0 }
  // the title of the screen: a step the page is showing, else the page's name from the lists above, else the tab title
  function titleFor(p, b) {
    if (window.__KC_TITLE__) return window.__KC_TITLE__;
    var best = null;
    TABS.map(function (t) { return [t.href, t.en, t.bn] }).concat([].concat.apply([], MORE.map(function (g) { return g.items }))).forEach(function (i) {
      if (/^\//.test(i[0]) && p.indexOf(i[0]) === 0 && (!best || i[0].length > best[0].length)) best = i;
    });
    if (best) return b ? best[2] : best[1];
    return document.title.replace(/ - KeenCares Admin$/, "") || "KeenCares";
  }
  // back: a step the page has open closes first; otherwise the browser's Back, or Today when there is nothing to go back to
  function back() {
    if (typeof window.__KC_BACK__ === "function") return window.__KC_BACK__();
    if (history.length > 1) history.back(); else go("/app/dashboard");
  }
  function updateBar(p, b) {
    var deep = !isTabRoute(p) || typeof window.__KC_BACK__ === "function";
    var btn = topbar.querySelector(".kc-back");
    if (btn.hidden === deep) btn.hidden = !deep;
    var t = titleFor(p, b), el = topbar.querySelector(".kc-title");
    if (el.textContent !== t) el.textContent = t;
    root.classList.toggle("kc-flow", typeof window.__KC_BACK__ === "function");
  }

  function build() {
    topbar = document.createElement("header");
    topbar.id = "kc-topbar";
    topbar.innerHTML = '<button type="button" class="kc-back" hidden aria-label="Back"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></button><h1 class="kc-title"></h1>';
    topbar.querySelector(".kc-back").addEventListener("click", function () { if (navigator.vibrate) navigator.vibrate(6); back() });
    document.body.appendChild(topbar);
    // inside the KeenCares phone app, a way back to the shop (another address, so a real page load); the address is set after this script runs
    var SHOP = /KeenCaresApp/.test(navigator.userAgent) && window.__KC_SHOP_URL__;
    tabbar = document.createElement("nav");
    tabbar.id = "kc-tabbar";
    TABS.forEach(function (t) {
      tabbar.appendChild(link(t.href, '<span class="kc-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + ICON[t.id] + '</svg></span><span class="kc-lbl"></span>', "kc-tab")).dataset.tab = t.id;
    });
    var more = document.createElement("button");
    more.type = "button"; more.className = "kc-tab"; more.dataset.tab = "more";
    more.innerHTML = '<span class="kc-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + ICON.more + '</svg></span><span class="kc-lbl"></span>';
    more.addEventListener("click", function () { sheet.classList.contains("open") ? closeSheet() : openSheet() });
    tabbar.appendChild(more);

    sheet = document.createElement("div");
    sheet.id = "kc-sheet";
    sheet.innerHTML = '<div class="kc-scrim"></div><div class="kc-panel" role="dialog" aria-modal="true" aria-labelledby="kc-sheet-title">' +
      '<div class="kc-top"><div class="kc-grab"></div><div class="kc-head"><div class="kc-who"><p class="kc-sheet-title" id="kc-sheet-title" data-en="More" data-bn="আরও"></p><p class="kc-email"></p></div>' +
      '<button type="button" class="kc-x" aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>' +
      '<label class="kc-find"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/></svg><input type="search" class="kc-q" autocomplete="off" enterkeyhint="search"></label></div>' +
      '<div class="kc-groups"><div class="kc-recent" hidden><p class="kc-gh" data-en="Recent" data-bn="সাম্প্রতিক"></p><div class="kc-chips"></div></div><div class="kc-list"></div><p class="kc-none" hidden data-en="No page matches that." data-bn="এই নামে কোনো পেজ নেই।"></p></div>' +
      '<div class="kc-foot"></div></div>';
    sheet.querySelector(".kc-scrim").addEventListener("click", closeSheet);
    sheet.querySelector(".kc-x").addEventListener("click", closeSheet);
    sheet.querySelector(".kc-q").addEventListener("input", filterSheet);
    // swipe the top of the sheet down to close it
    var panel = sheet.querySelector(".kc-panel"), y0 = 0, dy = 0;
    var top = sheet.querySelector(".kc-top");
    top.addEventListener("touchstart", function (e) { y0 = e.touches[0].clientY; dy = 0; panel.style.transition = "none" }, { passive: true });
    top.addEventListener("touchmove", function (e) { dy = Math.max(0, e.touches[0].clientY - y0); panel.style.transform = "translateY(" + dy + "px)" }, { passive: true });
    top.addEventListener("touchend", function () { panel.style.transition = ""; panel.style.transform = ""; if (dy > 90) closeSheet() });
    // who is signed in (a phone may be shared)
    fetch("/admin/users/me", { credentials: "include" }).then(function (r) { return r.json() }).then(function (j) {
      var e = j && j.user && j.user.email; if (e) sheet.querySelector(".kc-email").textContent = e;
    }).catch(function () { /* no line, nothing lost */ });
    var list = sheet.querySelector(".kc-list");
    MORE.forEach(function (g) {
      var box = document.createElement("div"); box.className = "kc-group";
      var h = document.createElement("p"); h.className = "kc-gh"; h.dataset.en = g.en; h.dataset.bn = g.bn; box.appendChild(h);
      var grid = document.createElement("div"); grid.className = "kc-grid";
      g.items.forEach(function (i) {
        var a = link(i[0], SVG(iconFor(i[0]), "kc-ii") + '<span class="kc-it" data-en="' + i[1] + '" data-bn="' + i[2] + '"></span>', "kc-item");
        a.dataset.k = (i[1] + " " + i[2]).toLowerCase(); grid.appendChild(a);
      });
      box.appendChild(grid); list.appendChild(box);
    });
    // always in reach at the bottom: back to the shop (inside the app) and sign out
    var foot = sheet.querySelector(".kc-foot");
    if (SHOP) { var shop = link(SHOP, SVG(PAGE_ICON.shop, "kc-ii") + '<span data-en="Open the shop" data-bn="দোকান খুলুন"></span>', "kc-btn"); foot.appendChild(shop) }
    var out = document.createElement("button");
    out.type = "button"; out.className = "kc-btn kc-out"; out.innerHTML = '<span data-en="Sign out" data-bn="সাইন আউট"></span>';
    out.addEventListener("click", function () { fetch("/auth/session", { method: "DELETE", credentials: "include" }).finally(function () { location.href = "/app/login" }) });
    foot.appendChild(out);
    document.body.appendChild(sheet);
    document.body.appendChild(tabbar);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeSheet() });
    window.addEventListener("popstate", function () { if (sheetEntry) { sheetEntry = false; hideSheet() } });
    // the keyboard is up: the bar would float over it
    document.addEventListener("focusin", function (e) { if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) root.classList.add("kc-typing") });
    document.addEventListener("focusout", function () { root.classList.remove("kc-typing") });
  }

  // A table of rows (Medusa's Orders, Products, Customers, Inventory and Settings lists, and any list built the same way) reads
  // as a list of cards on a phone: every cell gets its column's heading as data-label, and the phone CSS (.kc-cards) does the
  // rest. Tables that already have their own phone layout (kc-rows, kc-orders) and tables with fewer than 3 columns are left alone.
  function cardTables() {
    document.querySelectorAll("#medusa main table").forEach(function (t) {
      if (t.classList.contains("kc-rows") || t.classList.contains("kc-orders") || t.closest("[data-kc-nocards]")) return;
      if (!t.dataset.kcHeads) {
        var heads = [].map.call(t.querySelectorAll("thead th"), function (th) { return th.textContent.replace(/\s+/g, " ").trim() });
        if (heads.length < 3) { t.dataset.kcHeads = "[]"; return }
        t.dataset.kcHeads = JSON.stringify(heads); t.classList.add("kc-cards");
      }
      var hs = JSON.parse(t.dataset.kcHeads);
      if (!hs.length) return;
      t.querySelectorAll("tbody tr").forEach(function (tr) {
        if (tr.dataset.kcL) return;
        tr.dataset.kcL = "1";
        [].forEach.call(tr.children, function (td, i) {
          if (hs[i]) td.setAttribute("data-label", hs[i]);
          if (!td.textContent.trim() && !td.querySelector("img, button, input, svg, [role=checkbox]")) td.classList.add("kc-empty");
        });
      });
    });
  }

  function tick() {
    var p = location.pathname;
    var show = !AUTH.test(p);
    root.classList.toggle("kc-shell", show);
    if (!show) return;
    cardTables();
    var b = bn();
    updateBar(p, b);
    var key = p + "|" + b;
    if (key === last) return;
    var routeChanged = last.split("|")[0] !== p;
    last = key;
    var onTab = false;
    TABS.forEach(function (t) {
      var el = tabbar.querySelector('[data-tab="' + t.id + '"]');
      el.querySelector(".kc-lbl").textContent = b ? t.bn : t.en;
      var on = p.indexOf(t.href) === 0 || (t.id === "stock" && p.indexOf("/app/inventory") === 0);
      el.classList.toggle("on", on); if (on) onTab = true;
      if (on) el.setAttribute("aria-current", "page"); else el.removeAttribute("aria-current");
    });
    var m = tabbar.querySelector('[data-tab="more"]');
    m.querySelector(".kc-lbl").textContent = b ? "আরও" : "More";
    m.classList.toggle("on", !onTab);
    sheet.querySelectorAll("[data-en]").forEach(function (el) { el.textContent = b ? el.dataset.bn : el.dataset.en });
    sheet.querySelector(".kc-q").placeholder = b ? "পেজ খুঁজুন" : "Search pages";
    sheet.querySelectorAll("a.kc-item").forEach(function (a) { a.classList.toggle("on", p.indexOf(a.getAttribute("href")) === 0) });
    if (routeChanged) {
      hideSheet();
      var main = document.querySelector("main");
      if (main) { main.classList.remove("kc-enter"); void main.offsetWidth; main.classList.add("kc-enter") }
    }
  }

  function start() { build(); tick(); setInterval(tick, 300) }
  if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);
})();
