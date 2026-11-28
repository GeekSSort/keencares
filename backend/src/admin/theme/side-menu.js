/**
 * The left menu on a computer, short: the screens used every day, then "More" for the rest (the choice is remembered on this computer).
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
  }
  draw()
  setInterval(place, 500)
})()
