# Ads and analytics

This page is for the people who run KeenCares' ads and campaigns. It covers what the shop measures, where each number goes, how to connect the ad accounts, and how to check that it all works.

## In one minute

- **The website reports every step of a sale** (product seen, added to the bag, checkout steps, order) to Google Analytics 4, Google Ads, the Meta Pixel and, if you use it, Google Tag Manager. Every event has its own id.
- **The shop's server also sends Meta the order itself** (Conversions API), so an order still counts when the shopper's browser blocks the Pixel. Meta keeps one copy because both carry the same id (`purchase.KC1068` for order KC1068).
- **Cash on delivery is followed to the end.** When staff confirm an order, the courier delivers it, or it is cancelled or returned, the server tells Meta (`OrderConfirmed`, `OrderDelivered`, `OrderCancelled`, `OrderReturned`) and GA4 (`order_confirmed`, `order_delivered`, and a `refund` for cancelled or returned). This lets you optimise for orders that were paid for, not just orders placed.
- **A product feed** (`https://api.keencares.com/feeds/catalog`) keeps the Meta catalogue and Google Merchant Center up to date with prices and stock.
- **Customer lists** (hashed) for audiences and exclusions can be downloaded from the admin.
- **Sensitive products** (prescription-only and sexual-wellness products) are never named to Meta or Google: they are sent as "Product" in a general category, and they are left out of the feed.

## Connecting the accounts

Everything is in admin **Shop settings > Ads and analytics tags**. You only paste ids there, nobody needs to change code. A secret (an API token) is never shown again once it is saved. Leave a box empty to switch that part off.

| Box | Where to find it |
|---|---|
| Google Tag Manager | Optional. If you fill it in, the website loads **only** Tag Manager and sends every event to it (see "With Tag Manager" below). |
| GA4 measurement id | GA4 > Admin > Data streams > the website. Looks like `G-ABC123DEF4`. |
| GA4 Measurement Protocol secret | Same data stream > Measurement Protocol API secrets. Lets the server send purchases the browser missed, plus deliveries and refunds. |
| Google Ads conversion id, and the labels | Google Ads > Goals > the conversion > Tag setup. The id looks like `AW-123456789`; a label is the part after the slash. Labels: Purchase, Add to bag, Checkout started, Call / WhatsApp tap. |
| Meta Pixel (dataset) id | Events Manager > Data sources > the pixel. |
| Conversions API token | The same pixel > Settings > Conversions API > Generate access token. |
| Test code | Events Manager > Test events. **Only while checking**: while it is set, the server's events show under Test events and not in the real numbers. Empty it when you are done. |
| Send order stages from | Fills in the first time a token is saved. Orders placed before that date get no stage events. |
| Clarity project id | Microsoft Clarity > Settings > Setup. Checkout boxes are always hidden in its recordings, and it never records order, account, tracking or confirm pages. Keep its masking on **Strict**, and do not also add it in Tag Manager (it would load twice). |

After saving, press **Check the connections**. It checks the Meta token (it sends a test event only when a test code is set) and asks Google's debug service whether the GA4 setup is valid.

## What is measured

Each event below goes to GA4 under that name, to Tag Manager's `dataLayer`, and to Meta under the name shown.

| Event | When | Meta name |
|---|---|---|
| `virtual_page_view` (GA4: `page_view`) | every page, with the page type (home, category, product, cart, checkout...) | PageView |
| `view_item_list` | a row of products is on screen for a second (which list, which products) | |
| `select_item` | a product card is tapped; the product page then remembers the list it came from | |
| `view_item` | a product page, or an ad page | ViewContent |
| `add_to_cart` / `remove_from_cart` | with `add_method`: `list` (a card), `pdp` (product page), `buy_now`, `bundle`, `cross_sell` (bought together), `ad_page`, `reorder`, `cart_qty` (+ in the bag) | AddToCart |
| `view_cart` | the bag page or the bag drawer, with how far the bag is from free delivery | |
| `apply_promo_code` | a code typed, and whether it worked | |
| `begin_checkout` | checkout opens (from the bag, buy now, the quick-order sheet or an ad page) | InitiateCheckout |
| `add_contact_info` | name and mobile number filled in | AddContactInfo (custom) |
| `add_shipping_info` | district chosen: inside or outside Dhaka, and the delivery charge | |
| `add_payment_info` | Place order pressed: cash on delivery, bKash or card | AddPaymentInfo |
| `purchase` | the order is placed, with the order number `KC1068` as the transaction id | Purchase |
| `sms_opt_in` | the shopper ticked "Text me offers" | Subscribe |
| `view_promotion` / `select_promotion` | a banner or a big slider picture seen / tapped | |
| `search` | the word the shopper stopped on (phone numbers and e-mails are never sent) | Search |
| `contact_click` | a tap on call, WhatsApp, Messenger or e-mail | Contact |
| `sign_up` / `login` | an account made / signed in to | CompleteRegistration |
| `faq_open`, `order_track`, `review_submit`, `language_switch`, `share`, `form_error` | engagement: which question, a parcel tracked, a review written, Bangla / English, a share, the first wrong box in a form | |

**Value** is always the products after discounts, without the delivery charge, in BDT. **Product ids** are variant ids (`variant_...`): the same ids as the `id` column of the feed, so Meta and Google can match an event to a catalogue product. The search event names products only, so it uses the feed's `item_group_id` (Meta reads it as `product_group`).

### Lists you can target

`item_list_id` says where a product was seen. Use them in GA4 reports ("which shelf sells") and in audiences.

- Home page: `home_trending`, `home_new`, `home_best`, `home_sale`, `home_all_products`, and a shelf per category, `home_shelf_<category>` (for example `home_shelf_supplements`).
- Category pages `cat_<category>`, offer pages `offer_<offer>`, the winter page `winter`, brands `brand`, all products `store_all`, search results `search_results`, "Popular right now" on empty pages `suggestions`.
- Product page: `pdp_also_bought`, `pdp_related`. Ad pages: `ad_page`.

## Campaign links (UTM)

The shop keeps where a shopper came from for 30 days, and the order carries it. Admin **Ads** shows orders and cancellations by channel and campaign. Tag every ad link the same way:

```
?utm_source=facebook&utm_medium=paid&utm_campaign=<campaign name>&utm_content=<ad name>
```

- `utm_source`: `facebook`, `instagram`, `google`, `tiktok`, `sms`, `whatsapp`.
- `utm_medium`: `paid` for ads, `organic` or `social` for free posts. A Facebook link with `organic` or `social` is counted as free Facebook, not paid.
- `utm_campaign`: **exactly the campaign's name in Meta Ads Manager.** The Ads page matches Meta's spend to real orders by this name.
- `utm_content`: the ad or creative name, so you can compare creatives.
- `utm_term`: the keyword (Google search ads).

Meta adds `fbclid` and Google adds `gclid` / `gbraid` / `wbraid` by themselves. Keep auto-tagging switched on in Google Ads.

## Optimising for orders that were paid for

Cash on delivery makes "Purchase" a weak signal: some orders are cancelled or refused at the door. The server's stage events fix this:

1. In Meta Events Manager, make **custom conversions** from `OrderConfirmed` and `OrderDelivered`. Once each one gets enough events a week (Meta asks for about 50), test campaigns optimised for them against Purchase.
2. In GA4, mark `order_delivered` as a key event. Cancelled and returned orders come back as `refund`, so GA4's revenue drops to what was really paid.
3. In Google Ads, upload **Shop settings > For the ad team > Download adjustments** once a week (Goals > Uploads). It retracts the Purchase conversions of cancelled and returned orders. The conversion action must be named `Purchase`.

The stage events are sent every 10 minutes. An order placed before "Send order stages from" gets none.

## Audiences

Under **For the ad team**, six hashed customer lists of the last 180 days (phones in the `880...` form, e-mails, names; hashed with SHA-256 before they leave the shop, and every download is written to History):

- **Received and paid** (Meta / Google): customers whose order was delivered. Use as a seed for lookalikes and for repeat-purchase campaigns.
- **Cancelled or refused** (Meta / Google): **exclude** these from acquisition campaigns.
- **Every buyer** (Meta / Google): exclude from first-order offers.

Website audiences can be built from the events: for example `add_to_cart` without `purchase` in 7 days, or `view_item` from `home_shelf_beauty` in 14 days.

## Product feed

`https://api.keencares.com/feeds/catalog` is a CSV in the format both Meta and Google read. Add it as a **scheduled feed, every hour**, in the Meta catalogue (Commerce Manager > Data sources) and in Google Merchant Center. It has one row per variant: id, item_group_id, title, description, availability, condition, price, sale price, link and photo. Prescription-only and sensitive products are left out. A product can be named or hidden by hand on its admin page (**Product page details > Name it to ad platforms?**).

## With Tag Manager

When a Tag Manager id is saved, the website loads only Tag Manager. Every event above is pushed to `dataLayer` as `{ event, event_id, ...fields }`; e-commerce events carry `ecommerce` in GA4's own shape, and checkout events carry `user_data` (phone, e-mail, name, district) for enhanced conversions. In Tag Manager:

- Make one **Custom Event** trigger per event name.
- Pass `event_id` to every Meta tag as the event id, or Meta counts the server's copy twice.
- Do **not** fire Meta's Purchase or Subscribe from both Tag Manager and somewhere else: the server already sends them.
- Respect consent: the website sets Google consent mode itself (see below).

Without Tag Manager the website loads GA4, Google Ads and the Pixel directly. Do not do both.

## Consent

Shoppers in Bangladesh are opted in by default, and the banner lets them switch analytics or marketing off (**Cookie settings** in the footer brings it back). Visitors from Europe, the UK and Switzerland start opted out (Google consent mode). With marketing off, nothing goes to Meta or Google Ads, from the browser or from the server for that order.

## Checking that it works

- **In the browser:** open the shop, then the browser's developer console, and type `kcEvents`. It lists the last 100 events with their fields, as sent.
- **Meta:** set the test code, place a test order, and watch Events Manager > Test events. The Purchase should appear twice (browser and server) and be marked as deduplicated. Empty the test code afterwards.
- **GA4:** DebugView, or Realtime.
- **Google Ads:** Goals > Conversions > the action's status after a day.

## What is not done

- TikTok is not connected (its pixel and events API could be added the same way).
- Google Ads offline conversion import by click id (gclid), and Meta's offline order upload, are not automated; the weekly adjustments upload covers cancellations.
- A customer's points, wishlist and reorders are not sent as events.
