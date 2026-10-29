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
      ["/app/couriers", "Courier settings", "কুরিয়ার সেটিংস"], ["/app/orders", "All orders", "সব অর্ডার"], ["/app/support", "Support", "সাপোর্ট"],
      ["/app/reminders", "Reminders", "রিমাইন্ডার"], ["/app/expenses", "Expenses", "খরচ"], ["/app/tax", "Tax", "ট্যাক্স"], ["/app/history", "History", "ইতিহাস"] ] },
    { en: "Catalogue", bn: "পণ্য", items: [
      ["/app/products", "Products", "পণ্য"], ["/app/import", "Import products", "পণ্য ইমপোর্ট"], ["/app/purchases", "Purchases", "ক্রয়"],
      ["/app/bundles", "Bundles", "বান্ডেল"], ["/app/reviews", "Reviews", "রিভিউ"] ] },
    { en: "Customers and marketing", bn: "ক্রেতা ও মার্কেটিং", items: [
      ["/app/customers", "Customers", "ক্রেতা"], ["/app/loyalty", "Loyalty", "লয়ালটি"], ["/app/discounts", "Discount codes", "ডিসকাউন্ট কোড"],
      ["/app/banners", "Banners", "ব্যানার"], ["/app/popups", "Popups", "পপআপ"], ["/app/blog", "Blog", "ব্লগ"], ["/app/emails", "E-mails", "ই-মেইল"] ] },
    { en: "Shop", bn: "দোকান", items: [["/app/settings", "Settings", "সেটিংস"]] },
  ];
  var AUTH = /\/(login|invite|reset-password)/;
  var root = document.documentElement;
  var bn = function () { try { return localStorage.getItem("kc-lang") === "bn" } catch (e) { return false } };
  var tabbar, sheet, topbar, last = "";

  // an open More sheet has a history entry of its own, so the phone's Back closes the sheet instead of leaving the page
  var sheetEntry = false;
  function go(href) {
    var fromSheet = sheetEntry;
    sheetEntry = false;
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
  function openSheet() {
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
    if (SHOP) MORE[MORE.length - 1].items.push([SHOP, "Open the shop", "দোকান খুলুন"]);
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
    sheet.innerHTML = '<div class="kc-scrim"></div><div class="kc-panel" role="dialog" aria-modal="true"><div class="kc-grab"></div><div class="kc-groups"></div></div>';
    sheet.querySelector(".kc-scrim").addEventListener("click", closeSheet);
    var groups = sheet.querySelector(".kc-groups");
    MORE.forEach(function (g) {
      var h = document.createElement("p"); h.className = "kc-gh"; h.dataset.en = g.en; h.dataset.bn = g.bn; groups.appendChild(h);
      var grid = document.createElement("div"); grid.className = "kc-grid";
      g.items.forEach(function (i) { var a = link(i[0], "", "kc-item"); a.dataset.en = i[1]; a.dataset.bn = i[2]; grid.appendChild(a) });
      groups.appendChild(grid);
    });
    var out = document.createElement("button");
    out.type = "button"; out.className = "kc-item kc-out"; out.dataset.en = "Sign out"; out.dataset.bn = "সাইন আউট";
    out.addEventListener("click", function () { fetch("/auth/session", { method: "DELETE", credentials: "include" }).finally(function () { location.href = "/app/login" }) });
    groups.appendChild(out);
    document.body.appendChild(sheet);
    document.body.appendChild(tabbar);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeSheet() });
    window.addEventListener("popstate", function () { if (sheetEntry) { sheetEntry = false; hideSheet() } });
    // the keyboard is up: the bar would float over it
    document.addEventListener("focusin", function (e) { if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) root.classList.add("kc-typing") });
    document.addEventListener("focusout", function () { root.classList.remove("kc-typing") });
  }

  function tick() {
    var p = location.pathname;
    var show = !AUTH.test(p);
    root.classList.toggle("kc-shell", show);
    if (!show) return;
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
    sheet.querySelectorAll("[data-en]").forEach(function (el) {
      el.textContent = b ? el.dataset.bn : el.dataset.en;
      if (el.tagName === "A") el.classList.toggle("on", p.indexOf(el.getAttribute("href")) === 0);
    });
    if (routeChanged) {
      hideSheet();
      var main = document.querySelector("main");
      if (main) { main.classList.remove("kc-enter"); void main.offsetWidth; main.classList.add("kc-enter") }
    }
  }

  function start() { build(); tick(); setInterval(tick, 300) }
  if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);
})();
