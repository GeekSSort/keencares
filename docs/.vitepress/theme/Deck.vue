<script setup lang="ts">
// The home page as a pitch deck: one idea per screen, in the storefront's colour blocks and headline type.
// Arrow keys, Page Up/Down and Space move a slide at a time; the mouse wheel scrolls as usual.
import { onMounted, onUnmounted, ref } from "vue"
import "@fontsource-variable/anek-bangla/wdth.css"
import "@fontsource/hind-siliguri/400.css"
import "@fontsource/hind-siliguri/600.css"

import home from "../../screenshots/web/home.png"
import phoneHome from "../../screenshots/mobile/home.png"
import phoneProduct from "../../screenshots/mobile/product.png"
import till from "../../screenshots/admin/counter-sale.png"
import dashboard from "../../screenshots/admin/dashboard.png"
import shelf from "../../screenshots/app/android-shelf.png"
import appProduct from "../../screenshots/app/android-product.png"

const deck = ref<HTMLElement>()
const current = ref(1)
const total = ref(0)
let slides: HTMLElement[] = []
let watcher: IntersectionObserver | undefined

function go(step: number) {
  slides[Math.min(slides.length, Math.max(1, current.value + step)) - 1]?.scrollIntoView({
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
  })
}
function onKey(e: KeyboardEvent) {
  if (e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).closest("input, textarea, [contenteditable]")) return
  const step = { ArrowDown: 1, ArrowRight: 1, PageDown: 1, " ": 1, ArrowUp: -1, ArrowLeft: -1, PageUp: -1 }[e.key]
  if (!step) return
  e.preventDefault()
  go(step)
}

onMounted(() => {
  slides = [...deck.value!.querySelectorAll<HTMLElement>(".slide")]
  total.value = slides.length
  watcher = new IntersectionObserver(
    (seen) => seen.forEach((s) => s.isIntersecting && (current.value = slides.indexOf(s.target as HTMLElement) + 1)),
    { threshold: 0.5 }
  )
  slides.forEach((s) => watcher!.observe(s))
  addEventListener("keydown", onKey)
})
onUnmounted(() => {
  watcher?.disconnect()
  removeEventListener("keydown", onKey)
})
</script>

<template>
  <div ref="deck" class="deck">
    <section class="slide green">
      <div class="words">
        <p class="bn" lang="bn">সুস্থতার সঙ্গী</p>
        <h1>One shop. Online, at the counter, on the phone.</h1>
        <p class="lead">KeenCares sells original health and beauty products across Bangladesh, on a system the shop owns.</p>
      </div>
      <img class="screen" :src="home" alt="The KeenCares home page" />
    </section>

    <section class="slide paper">
      <div class="words wide">
        <h2>Shopify was not built for a shop in Dhaka.</h2>
        <ul class="points">
          <li>Customers pay cash on delivery or by bKash, rarely by card.</li>
          <li>They are known by a mobile number and reached by SMS, not e-mail.</li>
          <li>Delivery is priced Inside Dhaka or Outside Dhaka, across 64 districts.</li>
          <li>Every missing piece was another app with another monthly fee.</li>
        </ul>
      </div>
    </section>

    <section class="slide lime">
      <div class="words wide">
        <h2>So KeenCares runs on its own system.</h2>
        <div class="four">
          <div><h3>Website</h3><p>The shop customers order from, in Bangla or English.</p></div>
          <div><h3>Counter</h3><p>The till for walk-in customers, sharing the same stock.</p></div>
          <div><h3>Books</h3><p>Sales, profit, cash, dues and VAT, kept as each sale happens.</p></div>
          <div><h3>App</h3><p>What a customer bought, and when it will run out.</p></div>
        </div>
      </div>
    </section>

    <section class="slide paper">
      <div class="words">
        <h2>A website that feels like an app.</h2>
        <ul class="points">
          <li>Cash on delivery first, with bKash and SSLCommerz beside it.</li>
          <li>An SMS link confirms each order, which cuts fake ones.</li>
          <li>One tap books the courier and texts the tracking code.</li>
        </ul>
      </div>
      <div class="phones">
        <img class="screen" :src="phoneHome" alt="The shop's home page on a phone" />
        <img class="screen" :src="phoneProduct" alt="A product page on a phone" />
      </div>
    </section>

    <section class="slide ink">
      <div class="words">
        <h2>The same stock, sold across the counter.</h2>
        <ul class="points">
          <li>Scan a barcode, take cash, bKash, card or credit, print the receipt.</li>
          <li>Staff work from the keyboard and the scanner, not the mouse.</li>
          <li>When the internet goes down, the desktop app keeps selling and sends the sales later.</li>
        </ul>
      </div>
      <img class="screen" :src="till" alt="The counter sale screen in the admin" />
    </section>

    <section class="slide paper">
      <div class="words">
        <h2>The owner opens one page in the morning.</h2>
        <ul class="points">
          <li>Today's sales and profit, website and counter together.</li>
          <li>Cash that should be in the drawer, and who still owes money.</li>
          <li>What has expired, what is running out and what is not selling.</li>
        </ul>
      </div>
      <img class="screen" :src="dashboard" alt="The admin dashboard" />
    </section>

    <section class="slide green">
      <div class="words">
        <h2>It knows when the bottle runs out.</h2>
        <ul class="points">
          <li>Every product a customer buys counts down the days it has left.</li>
          <li>The customer sees it on their shelf and refills with one tap.</li>
          <li>The shop sees who is about to run out and reminds them by SMS or WhatsApp.</li>
        </ul>
      </div>
      <div class="phones">
        <img class="screen" :src="shelf" alt="The customer's shelf in the mobile app" />
        <img class="screen" :src="appProduct" alt="A product in the mobile app, showing how many days it lasts" />
      </div>
    </section>

    <section class="slide lime">
      <div class="words wide">
        <h2>One server. No monthly software fees.</h2>
        <p class="lead">
          Medusa 2 runs the shop and Next.js 16 the website, with PostgreSQL and Redis behind them. All of it sits in
          Docker on a single Contabo VPS, and the shop's data stays on that server.
        </p>
      </div>
    </section>

    <section class="slide paper">
      <div class="words wide">
        <h2>Where it stands.</h2>
        <div class="two">
          <div>
            <h3>Working today</h3>
            <ul class="points">
              <li>The website, the admin and the counter till, running on the server for review.</li>
              <li>The desktop app for the counter PC, with its offline till.</li>
              <li>The mobile app on Android and iPhone, with cash on delivery.</li>
            </ul>
          </div>
          <div>
            <h3>Before launch</h3>
            <ul class="points">
              <li>bKash, SSLCommerz and courier booking have not yet run with real keys.</li>
              <li>The server answers over plain http on its IP address; it still needs the domain and HTTPS.</li>
              <li>The abandoned-bag SMS needs a link that opens the bag on any device.</li>
            </ul>
          </div>
        </div>
      </div>
    </section>

    <section class="slide ink">
      <div class="words wide">
        <h2>The rest is in the manual.</h2>
        <p class="actions">
          <a class="button" href="/solution/">See everything it does</a>
          <a class="button plain" href="/screenshots">See every screen</a>
          <a class="button plain" href="/guide/run-locally">Set it up</a>
        </p>
      </div>
    </section>

    <nav class="pager" aria-label="Slides">
      <button type="button" :disabled="current === 1" aria-label="Previous slide" @click="go(-1)">↑</button>
      <span aria-live="polite">{{ current }} / {{ total }}</span>
      <button type="button" :disabled="current === total" aria-label="Next slide" @click="go(1)">↓</button>
    </nav>
  </div>
</template>

<style scoped>
/* The storefront's four colours. The blocks keep these inks in dark mode too, as they do in the shop. */
.deck {
  --paper: #f3f6f1;
  --ink: #10201a;
  --green: #00873f;
  --lime: #bdeb3b;
  font-family: "Hind Siliguri", system-ui, sans-serif;
}
.slide {
  min-height: calc(100vh - var(--vp-nav-height));
  scroll-margin-top: var(--vp-nav-height);
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 6fr);
  align-items: center;
  gap: clamp(24px, 5vw, 80px);
  padding: clamp(32px, 6vw, 96px);
  background: var(--paper);
  color: var(--ink);
}
.slide:has(.wide) { grid-template-columns: minmax(0, 1fr); }
.green { background: var(--green); color: #fff; }
.lime { background: var(--lime); }
.ink { background: var(--ink); color: var(--paper); }

h1, h2 {
  font-family: "Anek Bangla Variable", "Hind Siliguri", system-ui, sans-serif;
  font-weight: 800;
  font-stretch: 80%;
  line-height: 0.92;
  letter-spacing: -0.03em;
  word-spacing: 0.12em;
  text-wrap: balance;
  margin: 0;
  border: 0;
  padding: 0;
}
h1 { font-size: clamp(48px, 7vw, 112px); }
h2 { font-size: clamp(40px, 6vw, 96px); }
.wide h2 { max-width: 14em; }
h3 { font-size: 24px; font-weight: 600; margin: 0 0 8px; }
.bn { font-family: "Anek Bangla Variable", sans-serif; font-weight: 700; font-size: 28px; color: var(--lime); margin: 0 0 16px; }
.lead { font-size: clamp(18px, 1.7vw, 24px); line-height: 1.5; max-width: 34em; margin: 32px 0 0; }

.points { list-style: none; margin: 40px 0 0; padding: 0; max-width: 34em; }
.points li { font-size: clamp(18px, 1.5vw, 22px); line-height: 1.45; padding: 14px 0; border-top: 2px solid currentColor; }
.points li:last-child { border-bottom: 2px solid currentColor; }
h3 + .points { margin-top: 0; }

.four { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; margin-top: 48px; }
.four > div { background: var(--paper); border: 2px solid var(--ink); border-radius: 28px; box-shadow: 6px 6px 0 var(--ink); padding: 24px; }
.four p { font-size: 18px; line-height: 1.45; margin: 0; }
.two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(24px, 5vw, 80px); margin-top: 48px; }

.screen { width: 100%; border: 2px solid var(--ink); border-radius: 20px; box-shadow: 10px 10px 0 var(--ink); background: #fff; }
.ink .screen { box-shadow: 10px 10px 0 var(--lime); }
.phones { display: flex; justify-content: center; align-items: flex-start; gap: 24px; }
.phones .screen { width: auto; max-width: calc(50% - 12px); max-height: 70vh; border-radius: 28px; }
.phones .screen + .screen { margin-top: 48px; }

.actions { display: flex; flex-wrap: wrap; gap: 16px; margin: 48px 0 0; }
.button { font-size: 20px; font-weight: 600; text-decoration: none; padding: 16px 32px; border-radius: 999px; border: 2px solid var(--lime); background: var(--lime); color: var(--ink); }
.button.plain { background: none; color: var(--paper); border-color: var(--paper); }
.button:hover { background: #fff; border-color: #fff; color: var(--ink); }

.pager { position: fixed; right: 20px; bottom: 20px; z-index: 10; display: flex; align-items: center; gap: 4px; padding: 4px; border-radius: 999px; border: 2px solid var(--ink); background: var(--paper); color: var(--ink); font-weight: 600; font-variant-numeric: tabular-nums; }
.pager span { min-width: 4.5ch; text-align: center; }
.pager button { width: 36px; height: 36px; border-radius: 50%; font-size: 18px; }
.pager button:hover:not(:disabled) { background: var(--lime); }
.pager button:disabled { opacity: 0.3; }
.deck :focus-visible { outline: 3px solid var(--ink); outline-offset: 3px; }
.ink :focus-visible, .green :focus-visible { outline-color: #fff; }

@media (max-width: 860px) {
  .slide { grid-template-columns: minmax(0, 1fr); min-height: 0; padding: 48px 16px; }
  .four { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .two { grid-template-columns: minmax(0, 1fr); }
  .phones .screen { max-height: 60vh; }
  .pager { display: none; } /* no keys on a phone, and it covered the text */
}
@media (max-width: 480px) {
  .four { grid-template-columns: minmax(0, 1fr); }
}
</style>
