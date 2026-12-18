/**
 * The left menu on a computer, short: the screens used every day, then "More" for the rest (the choice is remembered on this computer).
 * In Bangla it also writes the menu's names in Bangla (the names are Medusa's own text, which has no Bangla for the shop's pages).
 * Which links stay is CSS in keencares.css ("a short menu"); this only keeps the class on <html> and puts the button at the end of
 * Medusa's list. Inlined into the admin page by medusa-config.ts, like the phone shell. Phones have their own tab bar.
 */
(function () {
  var KEY = "kc-menu", root = document.documentElement
  var all = function () { try { return localStorage.getItem(KEY) === "all" } catch (e) { return false } }
  var bangla = function () { try { return localStorage.getItem("kc-lang") === "bn" } catch (e) { return false } }
  var button = document.createElement("button")
  button.type = "button"
  button.className = "kc-more"
  button.setAttribute("data-kc-more", "")

  // the menu's names, by the last part of the address
  var NAMES = {
    dashboard: "ড্যাশবোর্ড", "shop-settings": "দোকানের সেটিং", "cod-queue": "অর্ডার ডেস্ক", counter: "কাউন্টার বিক্রি", orders: "সব অর্ডার", support: "সাপোর্ট", reminders: "রিমাইন্ডার",
    stock: "স্টক", purchases: "ক্রয়", products: "পণ্য", "shop-categories": "ক্যাটাগরি", brands: "ব্র্যান্ড", "import": "পণ্য ইমপোর্ট", bundles: "বান্ডেল",
    expenses: "খরচ", tax: "ট্যাক্স", history: "ইতিহাস",
    customers: "ক্রেতা", ads: "বিজ্ঞাপন", "ad-pages": "অ্যাড পেজ", "order-map": "অর্ডার ম্যাপ", loyalty: "লয়ালটি", discounts: "ডিসকাউন্ট কোড", reviews: "রিভিউ", banners: "ব্যানার", offers: "অফার পেজ", popups: "পপআপ", blog: "ব্লগ", emails: "ই-মেইল",
    couriers: "কুরিয়ার সেটিংস", settings: "সেটিংস"
  }
  function names() {
    var bn = bangla()
    root.classList.toggle("kc-bn", bn)
    Array.prototype.forEach.call(document.querySelectorAll("aside a[href], aside nav button"), function (a) {
      // the search button has no address; it is known by its English word
      var name = a.tagName === "BUTTON" ? (a.hasAttribute("data-kc-en") || /^Search/.test(a.textContent) ? "খুঁজুন" : "") : NAMES[String(a.getAttribute("href")).split("?")[0].split("/").pop()]
      if (!name) return
      // change the text itself, not the element: React keeps hold of the text it drew
      var walk = document.createTreeWalker(a, NodeFilter.SHOW_TEXT), text
      while ((text = walk.nextNode())) {
        if (!text.nodeValue.trim()) continue
        if (bn) { if (text.nodeValue !== name) { a.setAttribute("data-kc-en", text.nodeValue); text.nodeValue = name } }
        else if (text.nodeValue === name && a.hasAttribute("data-kc-en")) text.nodeValue = a.getAttribute("data-kc-en")
        break
      }
    })
  }

  function draw() {
    var open = all()
    root.classList.toggle("kc-short", !open)
    var label = open ? (bangla() ? "কম দেখান ▴" : "Less ▴") : (bangla() ? "আরও ▾" : "More ▾")
    if (button.textContent !== label) button.textContent = label
    if (button.getAttribute("aria-expanded") !== String(open)) button.setAttribute("aria-expanded", String(open))
  }
  button.addEventListener("click", function () {
    try { localStorage.setItem(KEY, all() ? "short" : "all") } catch (e) { /* private mode: the menu stays short */ }
    draw()
  })
  // the list is Medusa's (React): it comes after the page loads and can be rebuilt, so look again now and then
  function place() {
    var dash = document.querySelector('aside nav a[href$="/dashboard"]')
    var list = dash && dash.closest(".gap-y-1")
    if (list && button.parentNode !== list) list.appendChild(button)
    draw()
    names()
  }
  draw()
  setInterval(place, 500)
})()
