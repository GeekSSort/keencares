<script setup lang="ts">
// The GeekSSort case study for KeenCares, in the shape of geekssort.com/case-study-details/*: summary, challenge,
// how we worked, what we built, capabilities, engineering, what changed. The "before" column is the Shopify store
// at keencares.com as it was on 5 October 2026 (screenshots in docs/screenshots/shopify).
import "@fontsource-variable/anek-bangla/wdth.css"
import "@fontsource/hind-siliguri/400.css"
import "@fontsource/hind-siliguri/600.css"

import oldHome from "../../screenshots/shopify/home.png"
import newHome from "../../screenshots/web/home.png"
import oldProduct from "../../screenshots/shopify/product.png"
import newProduct from "../../screenshots/web/product.png"
import oldCheckout from "../../screenshots/shopify/checkout.png"
import newCheckout from "../../screenshots/web/checkout.png"
import oldPhone from "../../screenshots/shopify/product-phone.png"
import newPhone from "../../screenshots/mobile/product.png"
import till from "../../screenshots/admin/counter-sale.png"
import dashboard from "../../screenshots/admin/dashboard.png"
import shelf from "../../screenshots/app/android-shelf.png"

const contents = [
  ["challenge", "The challenge"],
  ["before-after", "Before and after"],
  ["how", "How we worked"],
  ["built", "What we built"],
  ["capabilities", "Capabilities"],
  ["engineering", "Engineering"],
  ["changed", "What changed"],
]

const pairs = [
  { what: "Home page", before: oldHome, after: newHome },
  { what: "Product page", before: oldProduct, after: newProduct },
  { what: "Checkout", before: oldCheckout, after: newCheckout },
]

// Left column: what the live Shopify store showed. Right column: what the new system does.
const compare = [
  ["Checkout asks for", "E-mail first, then country, name, address, city, postal code, phone and a billing address", "Name, mobile number, district and address. E-mail is optional"],
  ["Who the customer is", "An e-mail address", "A mobile number, signed in with an SMS code"],
  ["Ways to pay", "Cash on delivery", "Cash on delivery, with bKash and SSLCommerz built and waiting for the shop's accounts"],
  ["Fake cash-on-delivery orders", "Nothing in the checkout to stop them", "SMS confirmation link, a risk score per number, call-to-confirm for staff"],
  ["Product facts", "Description, and a shipping note that says the fee depends on weight", "Importer, batch, expiry, MRP beside the price, how to use, and how many days it lasts"],
  ["Add-ons loaded on every page", "Six apps from other companies: two for reviews, upsell, cart drawer, SEO and sale badges", "None. Reviews, bundles, popups and banners are part of the shop"],
  ["Selling at the counter", "Outside the website", "A till in the same system, sharing stock, prices and customers"],
  ["Stock, purchases and expiry", "Outside the website", "Inventory, supplier purchases, expiry dates per delivery, write-offs"],
  ["Profit, expenses and VAT", "Outside the website", "Kept by the system as each sale happens, with a monthly report"],
  ["Bringing customers back", "A reminder e-mail for an unfinished cart", "A countdown on every product bought, and refill reminders by SMS or WhatsApp"],
  ["Mobile app", "None", "Android and iPhone, built around the customer's shelf"],
]

const steps = [
  ["Study the shop", "We went through the Shopify store and its apps, and how the shop sells day to day."],
  ["Design for the market", "Mobile number instead of e-mail, cash on delivery first, Bangla beside English, phones before desktops."],
  ["Build the shop", "The website and checkout, with the catalogue brought over from Shopify."],
  ["Build the back office", "Order desk, till, inventory, purchases, expenses, tax and the dashboard, one job per screen."],
  ["Build the apps", "A desktop app for the counter PC that keeps selling offline, and a shopping app for Android and iPhone."],
  ["Test and review", "Automatic tests for the money rules and the order flow, then the whole system on a server for the client to try."],
]

const capabilities = [
  ["Online shop", "Products, search, reviews with photos, bundles, a blog, order tracking."],
  ["Checkout for Bangladesh", "One page, 64 districts, Inside and Outside Dhaka fees, free delivery above a set amount."],
  ["Order desk", "Confirm or cancel from the row, book Steadfast or Pathao in one click, tracking by SMS."],
  ["Counter till", "Scan, take cash, bKash, card or credit, print the receipt, handle returns, close the day."],
  ["Offline selling", "The counter keeps selling when the internet is down and sends the sales later."],
  ["Inventory", "Shelf count, cost price and selling price in one row. Barcode labels on demand."],
  ["Purchases", "Record a delivery in three steps. Stock, average cost and supplier dues update themselves."],
  ["Expiry control", "A date per delivery, and a daily list of what has expired or soon will."],
  ["Books", "Sales, profit, expenses, cash in the drawer, customer credit and VAT, exact to the paisa."],
  ["Refill reminders", "Who is about to run out of what, with SMS, WhatsApp or a call, and whether they bought again."],
  ["Marketing", "Scheduled banners and popups, discount codes, Google Analytics and Meta tracking."],
  ["Staff control", "Owner and cashier logins, a discount limit, and a history of every change."],
]

const stack = [
  ["Website", "Next.js 16, React 19"],
  ["Shop engine and admin", "Medusa 2"],
  ["Mobile app", "React Native (Expo)"],
  ["Desktop app", "Electron"],
  ["Data", "PostgreSQL 16, Redis 7"],
  ["Hosting", "Docker on one Contabo VPS"],
]
</script>

<template>
  <article class="case">
    <header class="hero">
      <p class="client">KeenCares, built by GeekSSort</p>
      <h1>Moving a health and beauty shop off Shopify, onto a system built for Bangladesh.</h1>
      <dl class="facts">
        <div><dt>Industry</dt><dd>Health, supplements and beauty retail</dd></div>
        <div><dt>Business</dt><dd>One shop in Bangladesh, selling online and at the counter</dd></div>
        <div><dt>Replaces</dt><dd>A Shopify store with six add-on apps</dd></div>
        <div><dt>Status</dt><dd>On the server for the client's review</dd></div>
      </dl>
      <p class="actions">
        <a class="button" href="https://geekssort.com/">Start a similar project</a>
        <a class="button plain" href="#before-after">See before and after</a>
      </p>
    </header>

    <section class="summary">
      <div>
        <h2>The problem</h2>
        <p>The Shopify store took orders, but it was built for card payments and e-mail. The counter, the stock and the books lived outside it.</p>
      </div>
      <div>
        <h2>What we built</h2>
        <p>One system for the website, the counter till, stock, the books and customer follow-up, with a shopping app and a counter app.</p>
      </div>
      <div>
        <h2>What changed</h2>
        <p>The shop asks for a mobile number instead of an e-mail, sells from one stock everywhere, and knows its profit every day.</p>
      </div>
    </section>

    <nav class="toc" aria-label="In this case study">
      <h2>In this case study</h2>
      <ol>
        <li v-for="[id, text] in contents" :key="id"><a :href="`#${id}`">{{ text }}</a></li>
      </ol>
    </nav>

    <section class="prose">
      <p>
        KeenCares sells original healthcare products, supplements, beauty and baby-care items in Bangladesh, from a
        physical shop and from keencares.com. The website ran on Shopify with a bought theme and six apps added on top.
      </p>
      <p>
        Shopify did its job as a catalogue with a cart. What it could not do was fit how people in Bangladesh buy, or
        run the rest of the shop. Each gap meant another app or another notebook.
      </p>
    </section>

    <section id="challenge" class="block">
      <h2>The challenge</h2>
      <p class="lead">The shop needed one place to run the whole business, shaped around its own customers.</p>
      <div class="two">
        <div>
          <h3>What was in the way</h3>
          <ul>
            <li>A checkout that asks for an e-mail address first, when customers use a mobile number</li>
            <li>Cash on delivery as the only way to pay, with nothing to filter out fake orders</li>
            <li>Product pages with no room for importer, batch or expiry, which is what buyers of supplements ask about</li>
            <li>Reviews, upsells, the cart and sale badges each supplied by a different company's app</li>
            <li>Counter sales, stock and the books kept apart from the website</li>
            <li>No way to know when a customer was about to run out of a product</li>
          </ul>
        </div>
        <div>
          <h3>What it had to do</h3>
          <ul>
            <li>Take an order with a name, a mobile number and an address</li>
            <li>Support cash on delivery, bKash and cards, and cut fake orders</li>
            <li>Sell from the same stock online and at the counter</li>
            <li>Keep the books by itself: profit, expenses, cash, credit and VAT</li>
            <li>Be simple enough for shop staff, in English or Bangla</li>
            <li>Run on one low-cost server, with no monthly software fees</li>
          </ul>
        </div>
      </div>
    </section>

    <section id="before-after" class="block tinted">
      <h2>Before and after</h2>
      <p class="lead">The Shopify store as it was at keencares.com on 5 October 2026, beside the new system.</p>

      <div v-for="p in pairs" :key="p.what" class="pair">
        <figure>
          <img :src="p.before" :alt="`${p.what} on the Shopify store`" loading="lazy" />
          <figcaption><b>Before.</b> {{ p.what }} on Shopify</figcaption>
        </figure>
        <figure>
          <img :src="p.after" :alt="`${p.what} on the new system`" loading="lazy" />
          <figcaption><b>After.</b> {{ p.what }} on the new system</figcaption>
        </figure>
      </div>

      <div class="pair phones">
        <figure>
          <img :src="oldPhone" alt="Product page on a phone, on the Shopify store" loading="lazy" />
          <figcaption><b>Before.</b> Product page on a phone</figcaption>
        </figure>
        <figure>
          <img :src="newPhone" alt="Product page on a phone, on the new system" loading="lazy" />
          <figcaption><b>After.</b> Product page on a phone</figcaption>
        </figure>
      </div>

      <div class="scroll">
        <table>
          <thead>
            <tr><th></th><th>Shopify store</th><th>New system</th></tr>
          </thead>
          <tbody>
            <tr v-for="[what, before, after] in compare" :key="what">
              <th scope="row">{{ what }}</th><td>{{ before }}</td><td>{{ after }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="note">
        The Shopify column describes what the public store showed. "Outside the website" means the store itself did
        not do it; on Shopify it would take Shopify POS or further apps.
      </p>
    </section>

    <section id="how" class="block">
      <h2>How we worked</h2>
      <p class="lead">We started from how the shop really runs, then built the parts in the order the shop would need them.</p>
      <ol class="steps">
        <li v-for="[title, text] in steps" :key="title"><h3>{{ title }}</h3><p>{{ text }}</p></li>
      </ol>
    </section>

    <section id="built" class="block">
      <h2>What we built</h2>
      <p class="lead">
        A complete shop system. The website, the counter and the apps all read and write the same products, stock,
        customers and money, so nothing is entered twice.
      </p>
      <div class="shots">
        <figure><img :src="till" alt="The counter till" loading="lazy" /><figcaption>The counter till</figcaption></figure>
        <figure><img :src="dashboard" alt="The owner's dashboard" loading="lazy" /><figcaption>The owner's dashboard</figcaption></figure>
        <figure class="phone"><img :src="shelf" alt="The customer's shelf in the mobile app" loading="lazy" /><figcaption>The customer's shelf</figcaption></figure>
      </div>
    </section>

    <section id="capabilities" class="block">
      <h2>Capabilities</h2>
      <div class="grid">
        <div v-for="[title, text] in capabilities" :key="title"><h3>{{ title }}</h3><p>{{ text }}</p></div>
      </div>
      <p><a href="/solution/">Read about each part in the docs</a></p>
    </section>

    <section id="engineering" class="block">
      <h2>Engineering</h2>
      <p class="lead">
        Open-source parts the shop owns outright, on one server. KeenCares features are added beside the shop engine,
        not inside it, so the engine can still be upgraded.
      </p>
      <dl class="stack">
        <div v-for="[part, tech] in stack" :key="part"><dt>{{ part }}</dt><dd>{{ tech }}</dd></div>
      </dl>
    </section>

    <section id="changed" class="block dark">
      <h2>What changed</h2>
      <ul class="changes">
        <li>Six add-on apps replaced by features that are part of the shop</li>
        <li>An order now needs a mobile number, not an e-mail address</li>
        <li>One stock for the website and the counter, so nothing is sold twice</li>
        <li>Profit, cash, credit and VAT known every day, without a spreadsheet</li>
        <li>Every product sold starts a countdown to the customer's next order</li>
        <li>The counter keeps selling when the internet is down</li>
        <li>The shop's data sits on its own server, with no monthly software fees</li>
      </ul>
      <p class="note">
        The new system is with the client for review and has not opened to the public, so there are no sales figures
        to report yet. bKash, SSLCommerz and courier booking still need a first run with the shop's real accounts.
      </p>
      <p class="actions"><a class="button" href="https://geekssort.com/">Start a similar project</a></p>
    </section>
  </article>
</template>

<style scoped>
.case {
  --paper: #f3f6f1;
  --ink: #10201a;
  --green: #00873f;
  --lime: #bdeb3b;
  font-family: "Hind Siliguri", system-ui, sans-serif;
  font-size: 18px;
  line-height: 1.55;
  color: var(--ink);
  background: #fff;
}
.case > * { padding: clamp(40px, 6vw, 88px) max(16px, calc((100% - 1120px) / 2)); }
h1, h2 {
  font-family: "Anek Bangla Variable", "Hind Siliguri", system-ui, sans-serif;
  font-weight: 800;
  font-stretch: 80%;
  letter-spacing: -0.03em;
  word-spacing: 0.12em;
  line-height: 0.95;
  text-wrap: balance;
  margin: 0;
  padding: 0;
  border: 0;
}
h1 { font-size: clamp(40px, 5.6vw, 80px); max-width: 16em; }
h2 { font-size: clamp(32px, 4vw, 56px); }
h3 { font-size: 20px; font-weight: 600; margin: 0 0 8px; }
p { margin: 16px 0 0; max-width: 42em; }
.lead { font-size: clamp(18px, 1.6vw, 22px); margin-top: 20px; }
ul { margin: 0; padding-left: 20px; }
li { margin: 8px 0; }
a { color: inherit; }
img { display: block; width: 100%; }
figure { margin: 0; }
figcaption { font-size: 16px; margin-top: 8px; }
.note { font-size: 16px; opacity: 0.8; }

.hero { background: var(--green); color: #fff; }
.client { font-weight: 600; font-size: 20px; margin: 0 0 20px; color: var(--lime); }
.facts { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 24px; margin: 48px 0 0; }
.facts dt { font-size: 16px; opacity: 0.85; }
.facts dd { margin: 4px 0 0; font-weight: 600; }
.actions { display: flex; flex-wrap: wrap; gap: 16px; margin-top: 40px; max-width: none; }
.button { font-weight: 600; text-decoration: none; padding: 14px 28px; border-radius: 999px; border: 2px solid var(--lime); background: var(--lime); color: var(--ink); }
.button.plain { background: none; color: #fff; border-color: #fff; }
.button:hover { background: #fff; border-color: #fff; color: var(--ink); }

.summary { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; background: var(--paper); }
.summary > div { background: #fff; border: 2px solid var(--ink); border-radius: 28px; box-shadow: 6px 6px 0 var(--ink); padding: 28px; }
.summary h2 { font-size: 28px; }

.toc { padding-top: 0; padding-bottom: 40px; background: var(--paper); }
.toc h2 { font-family: inherit; font-stretch: normal; letter-spacing: 0; font-size: 20px; font-weight: 600; }
.toc ol { display: flex; flex-wrap: wrap; gap: 8px; list-style: none; margin: 16px 0 0; padding: 0; }
.toc li { margin: 0; }
.toc a { display: block; text-decoration: none; padding: 8px 16px; border: 2px solid var(--ink); border-radius: 999px; background: #fff; }
.toc a:hover { background: var(--lime); }

.prose { padding-bottom: 0; }
.prose p { font-size: 20px; }
.tinted { background: var(--paper); }
.dark { background: var(--ink); color: var(--paper); }
.two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(24px, 5vw, 72px); margin-top: 40px; }
.two h3 { padding-bottom: 12px; border-bottom: 2px solid var(--ink); margin-bottom: 16px; }

.pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px; margin-top: 40px; }
.pair img, .shots img { border: 2px solid var(--ink); border-radius: 16px; background: #fff; }
.pair figure:last-child img { box-shadow: 8px 8px 0 var(--green); }
.pair.phones { max-width: 560px; }

.scroll { overflow-x: auto; margin-top: 56px; }
table { width: 100%; min-width: 720px; border-collapse: collapse; background: #fff; border: 2px solid var(--ink); }
th, td { text-align: left; vertical-align: top; padding: 14px 16px; border-bottom: 1px solid #c9d3cc; }
thead th { background: var(--ink); color: var(--paper); font-weight: 600; }
tbody th { width: 22%; font-weight: 600; }
tbody td:last-child { background: #eaf7d0; }

.steps { list-style: none; counter-reset: step; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; margin: 40px 0 0; padding: 0; }
.steps li { counter-increment: step; margin: 0; padding: 24px; border: 2px solid var(--ink); border-radius: 28px; }
.steps li::before { content: counter(step); display: grid; place-items: center; width: 40px; height: 40px; margin-bottom: 16px; border-radius: 50%; background: var(--lime); border: 2px solid var(--ink); font-weight: 600; }
.steps p, .grid p { margin: 0; font-size: 16px; }

.shots { display: grid; grid-template-columns: 5fr 5fr 2fr; gap: 24px; align-items: start; margin-top: 40px; }
.grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0 32px; margin: 32px 0; }
.grid > div { padding: 20px 0; border-top: 2px solid var(--ink); }

.stack { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; margin: 40px 0 0; }
.stack > div { padding: 20px; border-radius: 20px; background: var(--paper); }
.stack dt { font-size: 16px; opacity: 0.8; }
.stack dd { margin: 4px 0 0; font-weight: 600; }

.changes { list-style: none; padding: 0; margin: 40px 0 0; max-width: 46em; }
.changes li { margin: 0; padding: 16px 0; border-top: 2px solid currentColor; font-size: clamp(18px, 1.6vw, 22px); }
.changes li:last-child { border-bottom: 2px solid currentColor; }
.case :focus-visible { outline: 3px solid var(--ink); outline-offset: 3px; }
.hero :focus-visible, .dark :focus-visible { outline-color: #fff; }

@media (max-width: 860px) {
  .facts, .steps, .grid, .stack { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .summary, .two, .pair { grid-template-columns: minmax(0, 1fr); }
  .pair.phones { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .shots { grid-template-columns: minmax(0, 1fr); }
  .shots .phone { max-width: 200px; }
}
@media (max-width: 480px) {
  .facts, .steps, .grid, .stack { grid-template-columns: minmax(0, 1fr); }
}
</style>
