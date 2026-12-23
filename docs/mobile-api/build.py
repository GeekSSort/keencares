"""Builds docs/mobile-api/openapi.json and index.html (and, with a second argument, the TypeScript copy the API serves at /docs)
from one list of endpoints (facts taken from backend/src/api/store/**).
   python3 docs/mobile-api/build.py docs/mobile-api backend/src/api/docs/spec.ts"""
import json, html, sys, os

OUT = sys.argv[1]
LIVE = "http://13.140.141.131:4040"

# (method, path, group, auth, summary, params, body, returns, notes)
# params: [(name, where, required, description)]   body: [(field, type, required, description)]
E = []
def ep(method, path, group, auth, summary, params=(), body=(), returns="", notes="", multipart=False):
    E.append(dict(method=method, path=path, group=group, auth=auth, summary=summary, params=list(params), body=list(body), returns=returns, notes=notes, multipart=multipart))

P = "path"; Q = "query"
# ---- Sign in (Medusa's own, used by the shop today) --------------------------------------------------------------------
ep("POST", "/auth/customer/emailpass/register", "Sign in and account", "public", "Step 1 of creating an account: get a registration token",
   body=[("email", "string", True, "The customer's email"), ("password", "string", True, "At least 6 characters")],
   returns='{ "token": "<registration token>" }',
   notes="Send this token as `Authorization: Bearer <token>` to POST /store/customers (step 2), then log in (below) to get the real token. 401 with 'Identity with email already exists' means the email has an account.")
ep("POST", "/store/customers", "Sign in and account", "bearer", "Step 2 of creating an account: the customer's details",
   body=[("email", "string", True, "Same email as step 1"), ("first_name", "string", True, ""), ("last_name", "string", False, ""), ("phone", "string", False, "Bangladeshi mobile, 01XXXXXXXXX")],
   returns='{ "customer": { "id", "email", "first_name", "last_name", "phone" } }',
   notes="Use the registration token from step 1 as the Bearer token. Medusa's standard endpoint.")
ep("POST", "/auth/customer/emailpass", "Sign in and account", "public", "Sign in with email and password",
   body=[("email", "string", True, ""), ("password", "string", True, "")],
   returns='{ "token": "<JWT>" }',
   notes="Send the token as `Authorization: Bearer <token>` on every request that needs a signed-in customer. Wrong details give 401 'Invalid email or password'. Too many wrong tries give 429 'Too many attempts' (limited per address, and per account across addresses); wait a few minutes. Keep the token in secure storage (iOS Keychain / Android Keystore).")
ep("GET", "/store/customers/me", "Sign in and account", "bearer", "The signed-in customer's profile, addresses and orders",
   params=[("fields", Q, False, "e.g. `*orders` to include orders")], returns='{ "customer": { ... } }', notes="Medusa's standard endpoint. POST to the same path updates the profile; email changes are blocked.")
ep("POST", "/store/otp/request", "Mobile-number sign-in (off until an SMS provider is set up)", "public", "Text a 6-digit login code",
   body=[("phone", "string", True, "01XXXXXXXXX")], returns='{ "ok": true, "expires_in": 600, "retry_in": 60 }', notes="Rate limit: 8 per 10 minutes. Not used while the shop has no SMS provider.")
ep("POST", "/store/otp/verify", "Mobile-number sign-in (off until an SMS provider is set up)", "public", "Sign in with the SMS code",
   body=[("phone", "string", True, ""), ("code", "string", True, "6 digits"), ("name", "string", False, "")], returns='{ "token": "<JWT>", "created": false, "needs_name": false }', notes="Rate limit: 20 per 10 minutes.")
ep("POST", "/store/phone-auth/register", "Mobile-number sign-in (off until an SMS provider is set up)", "public", "Create an account with a phone number",
   body=[("phone", "string", True, ""), ("code", "string", True, "SMS code"), ("password", "string", True, "At least 6 characters"), ("name", "string", True, ""), ("email", "string", False, "")], returns='{ "token": "<JWT>" }')
ep("POST", "/store/phone-auth/login", "Mobile-number sign-in (off until an SMS provider is set up)", "public", "Sign in with phone and password",
   body=[("phone", "string", True, ""), ("password", "string", True, "")], returns='{ "token": "<JWT>" }', notes="Locked for a few minutes after repeated wrong passwords (429).")
ep("POST", "/store/phone-auth/reset", "Mobile-number sign-in (off until an SMS provider is set up)", "public", "Set a new password with an SMS code",
   body=[("phone", "string", True, ""), ("code", "string", True, ""), ("password", "string", True, "")], returns='{ "token": "<JWT>" }')

# ---- Shop content ------------------------------------------------------------------------------------------------------
ep("GET", "/store/banners", "Shop content", "public", "Promotional banners that are live now, in display order", returns='{ "banners": [ { "id", "title", "image", "image_mobile", "link", "placement" } ] }')
ep("GET", "/store/kc/app-home", "Shop content", "public", "The app's first screen in one request: live banners, top categories with a photo, the winter tag id and the Bangladesh region",
   returns='{ "banners": [ { "id", "title", "image", "image_mobile", "link", "placement" } ], "categories": [ { "id", "name", "handle", "description", "image" } ], "winter_tag_id": "ptag_..." | null, "region": { "id", "currency_code" } | null }',
   notes="A part that cannot be read comes back empty. Cached for a short while (Cache-Control). Load the products with GET /store/products as before.")
ep("GET", "/store/popups", "Shop content", "public", "Promo popups that are live now", returns='{ "popups": [ ... ] }', notes="The app decides which one to show and how often.")
ep("GET", "/store/home-highlights", "Shop content", "public", "Newest 4 and 5 star reviews and newest product videos for the home screen", returns='{ "reviews": [ { review fields + "product": { id, title, handle, thumbnail } } ], "videos": [ { "product": { id, title, handle, thumbnail }, "video": { "url", "title" } } ] }')
ep("GET", "/store/kc/popular", "Shop content", "public", "Best-selling product ids in the last N days",
   params=[("days", Q, False, "default 14"), ("limit", Q, False, "default 24"), ("category", Q, False, "category ids, comma separated: only products in any of them")], returns='{ "product_ids": ["prod_..."] }', notes="Cached for 10 minutes. Load the products with GET /store/products?id[]=…")
ep("GET", "/store/fast-products", "Shop content", "public", "A page of products with what a product card needs, from one fast query (price, was-price, in stock)",
   params=[("region_id", Q, True, "the shop's region id (GET /store/regions)"), ("limit", Q, False, "default 12, max 100"), ("offset", Q, False, ""), ("collection", Q, False, "collection handle"), ("category", Q, False, "category handle"), ("ids", Q, False, "up to 100 product ids, comma separated (the answer is in the database's order, not the order given)"), ("q", Q, False, "search words, at most 200 characters: the same products as GET /store/products?q= (every word must be in the title, subtitle or description, or a variant's title, SKU, barcode, EAN or UPC)"), ("order", Q, False, "`newest` (default) or `title`")],
   returns='{ "products": [ { "id", "handle", "title", "thumbnail", "collection": { "id", "title", "handle" } | null, "variants": [ { "id", "price", "original_price", "in_stock" } ], "price", "original_price", "currency_code", "on_sale", "in_stock", "restricted", "intimate", "showable", "showable_intimate" } ], "count", "limit", "offset" }',
   notes="Needs the publishable key like every /store route. Prices are whole taka for an anonymous shopper (no customer prices, no tax added): the bag and checkout still price everything through Medusa. `showable` is the website's rule (photo, in stock, not prescription-only, not intimate); `showable_intimate` is the same for the Sexual Wellness shelf. Kept for a minute and refreshed the moment a product, price or stock changes; the header `x-kc-fast` says `cache`, `built`, `uncached` or `fallback` (Medusa's own list answered). Unknown parameters are a 400. This does not replace GET /store/products, which has everything (images, tags, metadata, categories).")
ep("GET", "/store/fast-products/{handle}", "Shop content", "public", "One product, with the same fields as the list",
   params=[("handle", P, True, "product handle"), ("region_id", Q, True, "the shop's region id")], returns='{ "product": { ... as in the list } }', notes="404 for a handle or region nobody has.")
ep("GET", "/store/kc/products/{id}/together", "Shop content", "public", "Products customers bought together with this one",
   params=[("id", P, True, "product id")], returns='{ "product_ids": ["prod_..."], "sold": 42 }', notes="`sold` is how many pieces of this product were sold in total.")
ep("GET", "/store/kc/tax", "Shop content", "public", "What the shop calls its sales tax and whether shelf prices include it", returns='{ "tax": { "on": true, "name": "VAT", "rate": 15, "included": true } }', notes="Money is in whole taka (BDT), never in paisa or cents.")
ep("GET", "/store/kc/offers", "Shop content", "public", "The offer pages that are live now (made in the admin's Offer pages), newest first", returns='{ "offers": [ { "title", "handle", "in_menu" } ] }', notes="`in_menu` means the owner wants the title shown as a word in the shop menu. Open one with `/store/kc/offers/{handle}`.")
ep("GET", "/store/kc/offers/{handle}", "Shop content", "public", "One offer page: its title, a line under it, a wide picture, the chosen product ids in the owner's order, an optional category whose products also belong, and whether it is on now", returns='{ "offer": { "title", "handle", "state", "intro", "image", "product_ids", "category_id", "in_menu", "ends_at" } }', notes="`state` is live, scheduled, ended or off. Only a live page lists its products; any other state answers with the title, handle and state alone, so an old link can say the offer is over. 404 when no page has this address. Read the products with `/store/products?id[]=...` and, when `category_id` is set, that category's products too.")
ep("GET", "/store/kc/display", "Shop content", "public", "What the shop window shows today: whether the round \"% Off\" sticker is drawn over product pictures, and whether the small KeenCares logo is drawn in a corner of them", returns='{ "display": { "discount_pill": false, "photo_mark": true, "hero_image": "" } }', notes="`discount_pill` is off unless the owner turns it on in the admin (Shop settings > Banner picture, logo on photos, % sticker). It only says whether to draw the sticker; the new price and the crossed-out old price always show and are never changed by it. `photo_mark` is on unless the owner turns it off: draw the logo over the picture yourself (bottom-left); the picture files never carry it. `hero_image` is the home banner's first slide picture (empty: none).")
ep("GET", "/store/kc/delivery", "Shop content", "public", "The delivery charges and the order amount from which delivery is free", returns='{ "delivery": { "inside_fee": 70, "outside_fee": 130, "free_over": 5000 } }', notes="Whole taka (BDT). The two charges are what the checkout applies inside and outside Dhaka. `free_over` is on the items before delivery; `0` means there is no free delivery. The owner sets them in the admin (Shop settings > Delivery charge).")
ep("GET", "/store/kc/shop-details", "Shop content", "public", "Contact details and footer words the owner typed", returns='{ "shop_details": { "phone": "", "email": "", "hours_en": "" } }', notes="Every value is a string; empty means the app should show its own built-in value. Also: alt_phone, whatsapp, hours_bn, facebook, instagram, youtube, tiktok (both: no button when empty), tagline_en, tagline_bn, about_en, about_bn.")
ep("POST", "/store/kc/client-error", "Shop content", "public", "A page hit its error screen: tells the shop (the owner hears about it on Telegram)",
   body=[("path", "string", True, "the page's address, no query string"), ("message", "string", False, "short message, up to 300 characters"), ("digest", "string", False, "the error digest Next gives a server error")],
   returns="204, nothing", notes="Rate-limited to 10 per 10 minutes per IP. Nothing is stored. The same problem is sent to the owner at most once every 15 minutes, and at most 6 messages an hour in all. Send no personal data.")
ep("GET", "/store/blog-posts", "Blog", "public", "Published articles (without the body)",
   params=[("tag", Q, False, ""), ("lang", Q, False, "`en` or `bn`"), ("limit", Q, False, "default 12, max 50"), ("offset", Q, False, "")],
   returns='{ "posts": [ { "id", "title", "slug", "excerpt", "cover_image", "tags", "author", "lang", "published_at", "reading_minutes" } ], "count", "limit", "offset" }')
ep("GET", "/store/blog-posts/{slug}", "Blog", "public", "One published article with its Markdown body",
   params=[("slug", P, True, "URL-encoded; slugs can contain Bangla letters")], returns='{ "post": { ..., "content": "<Markdown>" } }', notes="Render `content` with a Markdown library. Images are absolute https URLs.")
ep("GET", "/store/bundles", "Bundles", "public", "Bundle offers (several products at a bundle price)",
   params=[("region_id", Q, False, ""), ("product_id", Q, False, "bundles that include this product"), ("handle", Q, False, "")], returns='{ "bundles": [ ... ] }', notes="Only bundles that really save the customer money are listed.")
ep("POST", "/store/bundles/{id}/add", "Bundles", "public", "Add every item of a bundle to a cart at the bundle price",
   params=[("id", P, True, "bundle id")], body=[("cart_id", "string", True, "")], returns='{ "ok": true, "group": "<bundle group id>", "bundle_total": 1450 }',
   notes="Re-read the cart after this. Bundle lines cannot have their quantity changed, and removing one removes the whole bundle. Rate limit: 30 per minute.")

ep("GET", "/store/kc/ad-pages/{handle}", "Ad pages", "public", "An ad page (one product, for a Facebook ad): headline, points, packs and sections",
   params=[("handle", P, True, "the page's address, as in /lp/{handle}")],
   returns='{ "ad_page": { "id", "title", "handle", "subline", "product_id", "variant_id", "image", "video_url", "points": [], "packs": [ { "qty": 2, "price": 1690, "label": "Best value" } ], "sections": [], "gallery": [ { "src", "w", "h" } ], "blocks": [ { "title", "text", "image": { "src", "w", "h" } } ], "testimonials": [ { "image", "name", "place", "text" } ], "lang": "bn", "active": true } }',
   notes="404 when there is no such page; a page switched off answers `{ title, handle, active: false }` only. A pack with `price: null` sells at the normal price (a running sale applies). Read the product itself with Medusa's product endpoints.")
ep("POST", "/store/kc/ad-pages/{handle}/add", "Ad pages", "public", "Put the chosen pack into a new, empty cart at the page's price",
   params=[("handle", P, True, "")], body=[("cart_id", "string", True, "a cart made for this order, with its shipping address (phone) set"), ("qty", "number", True, "one of the page's pack sizes"), ("again", "boolean", False, "`true` to order even when this number ordered the product in the last 24 hours")],
   returns="200 `{ ok: true }`; 409 `{ type: \"duplicate\", display_id }` when the same number already ordered this product today",
   notes="The cart must be empty and not completed; a pack at a deal price gets a line whose quantity cannot be changed. Then add delivery, start the `pp_system_default` payment and complete the cart as usual. Rate limit: 20 per 10 minutes.")
ep("POST", "/store/kc/ad-pages/{handle}/lead", "Ad pages", "public", "Keep what a shopper has typed on the order form, so staff can call if no order follows",
   params=[("handle", P, True, "")], body=[("phone", "string", True, "a Bangladeshi mobile number"), ("name", "string", False, ""), ("district", "string", False, ""), ("address", "string", False, ""), ("qty", "number", False, "")],
   returns="204, nothing", notes="One row per page and number; sending again updates it. The form must say the number is kept. Rate limit: 40 per 10 minutes and 150 a day per IP.")
ep("POST", "/store/kc/ad-pages/{handle}/visit", "Ad pages", "public", "Count one visit to an ad page", params=[("handle", P, True, "")], returns="204, nothing", notes="Send once per visit (the website sends it once per browser session). Rate limit: 30 per 10 minutes.")

# ---- Reviews -----------------------------------------------------------------------------------------------------------
ep("GET", "/store/reviews", "Reviews", "public", "Published reviews of a product with the rating summary",
   params=[("product_id", Q, True, ""), ("rating", Q, False, "1-5"), ("with_photos", Q, False, "`true` for reviews with photos only"), ("sort", Q, False, "`recent` (default), `helpful`, `high`, `low`"), ("limit", Q, False, "default 10, max 50"), ("offset", Q, False, "")],
   returns='{ "reviews": [...], "count", "summary": { "average", "count", "histogram": {"1":0,...,"5":0}, "photos" }, "photos": [ { "url", "review_id", "rating", "name" } ] }')
ep("GET", "/store/reviews/summary", "Reviews", "public", "Star ratings for several products (for product cards)",
   params=[("product_ids", Q, True, "comma-separated")], returns='{ "summaries": { "<product id>": { "average", "count", "histogram", "photos" } } }')
ep("POST", "/store/reviews", "Reviews", "optional", "Write a review",
   body=[("product_id", "string", True, ""), ("name", "string", True, "2-60 characters"), ("phone", "string", True, "ignored when signed in: the account's phone is used"), ("rating", "integer", True, "1-5"), ("title", "string", False, "max 120"), ("body", "string", True, "10-2000 characters"), ("images", "string[]", False, "up to 4 URLs returned by /store/reviews/uploads")],
   returns='{ "review": { ... }, "published": true }',
   notes="A signed-in customer who bought the product gets a Verified badge and the review goes live at once; everyone else is moderated (`published: false`). At most 2 reviews per phone per product. Rate limit: 5 per 10 minutes.")
ep("POST", "/store/reviews/uploads", "Reviews", "public", "Upload review photos (multipart)",
   body=[("files", "file[]", True, "up to 4 images, 6 MB each")], returns='{ "files": [ { "id": "...", "url": "https://.../static/....jpg" } ] }', notes="Pass the returned URLs in `images` of POST /store/reviews. Rate limit: 10 per 10 minutes.", multipart=True)
ep("POST", "/store/reviews/{id}/helpful", "Reviews", "public", "Mark a review helpful",
   params=[("id", P, True, "review id")], returns='{ "helpful": 3 }', notes="Rate limit: 30 per 10 minutes.")

# ---- Orders and payment ------------------------------------------------------------------------------------------------
ep("POST", "/store/payments/bkash", "Payment", "public", "Start a bKash payment for a cart",
   body=[("cart_id", "string", True, "")], returns='{ "url": "<bKash approval page>" }',
   notes="Open `url` in an in-app browser. The server confirms the payment with bKash itself before the order is created, so never trust the redirect alone: after the browser returns, fetch the order. Needs the shop on HTTPS to work in production.")
ep("POST", "/store/payments/sslcommerz", "Payment", "public", "Start an SSLCommerz (card / mobile banking) payment for a cart",
   body=[("cart_id", "string", True, "")], returns='{ "url": "<SSLCommerz payment page>" }', notes="Same flow as bKash. If the cart is already paid, the response contains the order instead of `url`.")
ep("POST", "/store/kc/track", "Orders", "public", "Order status for a guest",
   body=[("phone", "string", True, "the delivery phone, 01XXXXXXXXX"), ("order", "string|integer", True, "order number, with or without the #")],
   returns='{ "order": { "display_id", "cancelled", "total", "currency_code", "steps": [ { "key": "placed|confirmed|shipped|delivered", "label", "at", "done" } ], "courier": { "name", "tracking_code", "tracking_url", "status" }, "items": [...] } }',
   notes="404 for both a wrong phone and a missing order (so numbers cannot be probed). Rate limit: 20 per 10 minutes.")
ep("GET", "/store/order-confirmations/{id}", "Orders", "token", "Show an order for confirmation (from the link in the SMS)",
   params=[("id", P, True, "order id"), ("t", Q, True, "the token in the SMS link")], returns='{ "order": { "id", "display_id", "status", "confirmation", "total", "items", "address", "shipped" } }', notes="403 when the token is wrong.")
ep("POST", "/store/order-confirmations/{id}", "Orders", "token", "Confirm or cancel a cash-on-delivery order",
   params=[("id", P, True, "order id"), ("t", Q, True, "token")], body=[("decision", "string", True, "`confirm` or `cancel`")], returns='{ "order": { ... } }', notes="Rate limit: 10 per 10 minutes.")
ep("GET", "/store/kc/orders/{id}/invoice", "Orders", "bearer", "A signed-in customer's invoice for their order",
   params=[("id", P, True, "order id")], returns="an HTML invoice page (open it in an in-app browser or share it as a PDF)", notes="403 unless the order belongs to the signed-in customer.")
ep("POST", "/store/stock-alerts", "Orders", "public", "Ask for an SMS when a product is back in stock",
   body=[("product_id", "string", True, ""), ("variant_id", "string", False, ""), ("phone", "string", True, "")], returns='{ "ok": true }', notes="Rate limit: 10 per 10 minutes.")

# ---- Loyalty and support -----------------------------------------------------------------------------------------------
ep("GET", "/store/kc/loyalty", "Loyalty", "bearer", "The signed-in customer's points, the rules and the latest movements", returns='{ "on": true, "balance": 340, "value_taka": 34, "can_redeem": true, "settings": { "earn_per_taka", "point_taka", "min_redeem" }, "entries": [ ...latest 30 ] }', notes="Points are kept against the customer's mobile number, so the profile needs a phone. Without one the answer is { on: false, reason: 'no_phone', balance: 0 }.")
ep("POST", "/store/kc/loyalty/redeem", "Loyalty", "bearer", "Turn the whole balance into a single-use voucher code", returns='{ "code": "KCL-...", "points": 340, "taka": 34 }',
   notes="The points are spent when the code is made. The customer types the code into the cart as a discount code. Rate limit: 3 per 10 minutes.")
ep("POST", "/store/support-tickets", "Support", "public", "Send a message to the shop (creates a support ticket)",
   body=[("name", "string", True, "2-80"), ("phone", "string", True, ""), ("email", "string", False, ""), ("order_number", "string", False, ""), ("topic", "string", False, "`order`, `delivery`, `product`, `refund`, `other` (default)"), ("message", "string", True, "10-3000")],
   returns='{ "number": "KC-T261101-AB12", "reply_hours": 72 }', notes="The customer gets an SMS with the ticket number. Rate limit: 5 per 30 minutes.")
ep("POST", "/store/analytics", "Analytics", "public", "Send usage events",
   body=[("events", "object[]", True, "up to 50 events per request")], returns='{ "success": true, "count": 12 }', notes="Rate limit: 120 per minute.")


# ---- Admin app (staff): the same server, /admin routes, a staff login ---------------------------------------------------
def adm(method, path, group, summary, params=(), body=(), returns="", notes="", multipart=False):
    ep(method, path, group, "admin", summary, params, body, returns, notes, multipart)
OWNER = "Owner only (a cashier login gets 403)."
G = "Admin app: "
ep("POST", "/auth/user/emailpass", G + "sign in and roles", "public", "Staff sign in with email and password",
   body=[("email", "string", True, "the staff login's email"), ("password", "string", True, "")], returns='{ "token": "<JWT>" }',
   notes="Send it as `Authorization: Bearer <token>` on every /admin request. No publishable key is needed for /admin. Too many wrong tries give 429 'Too many attempts' (limited per address, and per account across addresses). Keep it in secure storage.")
adm("GET", "/admin/users/me", G + "sign in and roles", "Who is signed in, and their role",
    returns='{ "user": { "id", "email", "first_name", "last_name", "metadata": { "kc_role": "cashier" } } }',
    notes="`metadata.kc_role` is `cashier` for a till-only login; absent means owner. A cashier can only use the till routes, printing, and a few read-only routes; every other /admin route answers 403. Show only the till to a cashier.")
adm("GET", "/admin/kc/dashboard", G + "dashboard", "The numbers behind the Dashboard: sales today / 7 / 30 days, a 14-day chart, what is waiting for staff, best sellers, products running low, money owed",
    notes="Owner. Money is in whole taka. The response lists everything the Dashboard shows; open it with Try it out to see the fields.")
adm("GET", "/admin/kc/cod-queue", G + "orders (the Order desk)", "Orders waiting for a phone call to confirm, and confirmed orders waiting for a courier")
adm("GET", "/admin/kc/orders/{id}/risk", G + "orders (the Order desk)", "Everything the order screen needs: stage, next step, money, customer, risk and courier, in plain words", params=[("id", P, True, "order id")])
adm("POST", "/admin/kc/orders/{id}/confirmation", G + "orders (the Order desk)", "Confirm or cancel an order",
    params=[("id", P, True, "order id")], body=[("decision", "string", True, "`confirmed` or `cancelled`"), ("note", "string", False, "max 500")], returns='{ "ok": true, "confirmation": "confirmed" }', notes="Texts the customer. A value outside the two is refused (400).")
adm("POST", "/admin/kc/orders/{id}/courier", G + "orders (the Order desk)", "Book the parcel with a courier, mark the order shipped and text the tracking number",
    params=[("id", P, True, "order id")], body=[("courier", "string", False, "`carrybee` (default). `steadfast` and `pathao` only when the server's KC_COURIERS lists them"), ("note", "string", False, "max 300")])
adm("POST", "/admin/kc/orders/{id}/delivered", G + "orders (the Order desk)", "Mark an order delivered by hand (a parcel booked in the courier's own panel)",
    params=[("id", P, True, "order id")], body=[("courier", "string", False, ""), ("tracking", "string", False, "")], notes="Delivered orders earn the customer loyalty points.")
adm("GET", "/admin/kc/print", G + "orders (the Order desk)", "Printable pages (HTML) for orders",
    params=[("doc", Q, True, "`invoice`, `slip`, `label` or `receipt`"), ("ids", Q, True, "order ids, comma-separated"), ("auto", Q, False, "`1` opens the print dialog")], returns="an HTML page", notes="Open it in an in-app browser and print or share it. A cashier may use it.")

adm("GET", "/admin/kc/counter/items", G + "till (counter sale)", "Find products to sell: a scanned barcode or SKU, part of a name, a list of ids, or the product grid",
    params=[("q", Q, False, "a barcode / SKU (exact) or part of a name"), ("ids", Q, False, "variant ids, comma-separated (the Recent tab)"), ("category_id", Q, False, "the grid for one category"), ("offset", Q, False, ""), ("limit", Q, False, "")], notes="Prices and stock are today's. A cashier may use it.")
adm("POST", "/admin/kc/counter/sales", G + "till (counter sale)", "Ring up a sale",
    body=[("items", "object[]", True, "[{ variant_id, quantity }], 1 to 100 lines"), ("payment", "string", True, "`cash`, `bkash`, `card` or `due` (credit: the customer's phone is then required)"), ("also", "object", False, "{ method, amount }: part of the sale paid another way; `payment` takes the rest"), ("phone", "string", False, ""), ("name", "string", False, ""), ("promo_code", "string", False, ""), ("discount", "integer", False, "whole taka taken off at the till; a cashier is limited by the shop rules"), ("transaction_id", "string", False, "the bKash TrxID, required when payment is bkash")],
   notes="Creates a normal order, captures it and marks it delivered. A bKash TrxID can pay for one sale only. A cashier may use it.")
adm("GET", "/admin/kc/counter/sales", G + "till (counter sale)", "Today's counter sales and totals per payment type")
adm("GET", "/admin/kc/counter/customer", G + "till (counter sale)", "Who a mobile number is: name and past orders", params=[("phone", Q, True, "01XXXXXXXXX")])
adm("GET", "/admin/kc/counter/returns", G + "till (counter sale)", "The order a scanned receipt belongs to, and what can still come back; or a number's latest sales", params=[("code", Q, False, "e.g. `KC209` from the receipt's barcode"), ("phone", Q, False, "instead of `code`: the customer's latest sales, for someone without the receipt")])
adm("POST", "/admin/kc/counter/returns", G + "till (counter sale)", "Take products back: refunds the money and restocks counted products",
    body=[("order_id", "string", True, ""), ("items", "object[]", True, "[{ id (the order line), quantity, damaged? }]; a damaged piece is written off instead of going back on the shelf"), ("refund_by", "string", True, "`cash`, `bkash`, `card`, or `due` (takes it off what the customer owes)"), ("note", "string", False, "max 200")])
adm("GET", "/admin/kc/counter/dues", G + "till (counter sale)", "Customers who bought on credit and what each still owes")
adm("POST", "/admin/kc/counter/dues", G + "till (counter sale)", "Collect money a customer owes (oldest sale first)",
    body=[("phone", "string", True, ""), ("amount", "number", True, "taka"), ("by", "string", True, "`cash`, `bkash` or `card`"), ("request_key", "string", False, "one per attempt: sending the same key again within 10 minutes does not save twice")])
adm("GET", "/admin/kc/counter/held", G + "till (counter sale)", "Sales put aside at any till, oldest first")
adm("POST", "/admin/kc/counter/held", G + "till (counter sale)", "Put the current sale aside", notes="Send the sale as the till holds it. Sales are kept on the server so every till sees them.")
adm("DELETE", "/admin/kc/counter/held/{id}", G + "till (counter sale)", "Take a held sale back, or throw it away", params=[("id", P, True, "")])
adm("GET", "/admin/kc/counter/closing", G + "till (counter sale)", "What the drawer should hold now, and the last closings")
adm("POST", "/admin/kc/counter/closing", G + "till (counter sale)", "Close the day: count the cash",
    body=[("counted", "integer", True, "whole taka counted"), ("carried", "integer", True, "whole taka left for tomorrow"), ("note", "string", False, "")], notes="The expected figure is worked out on the server again when you save. Texts the owner a daily summary.")
adm("GET", "/admin/kc/counter/loyalty", G + "till (counter sale)", "A customer's points, for the till's customer card", params=[("phone", Q, True, "")])

adm("GET", "/admin/kc/stock", G + "stock and products", "Every product with its status and shelf count",
    params=[("q", Q, False, ""), ("status", Q, False, "`in`, `low`, `out`, `uncounted`"), ("category", Q, False, "category id"), ("missing", Q, False, "`cost`, `barcode` or `expiry`"), ("website", Q, False, "`hidden` or `shown`"), ("offset", Q, False, ""), ("limit", Q, False, "")], notes=OWNER)
adm("POST", "/admin/kc/counter/stock", G + "stock and products", "Set the shelf count of one product (turns stock tracking on)",
    body=[("variant_id", "string", True, ""), ("quantity", "integer", True, "0 to 100000")])
adm("POST", "/admin/kc/counter/price", G + "stock and products", "Change the selling price, or the old crossed-out price (one per call)",
    body=[("variant_id", "string", True, ""), ("price", "integer", False, "whole taka"), ("was", "integer", False, "the old price, whole taka")], notes=OWNER)
adm("POST", "/admin/kc/counter/cost", G + "stock and products", "What one unit cost the shop to buy (null clears it)",
    body=[("variant_id", "string", True, ""), ("cost", "number|null", True, "taka")])
adm("POST", "/admin/kc/counter/expiry", G + "stock and products", "The expiry month printed on the pack",
    body=[("product_id", "string", True, ""), ("expiry", "string|null", True, "`YYYY-MM`, null clears")], notes=OWNER)
adm("POST", "/admin/kc/counter/barcode", G + "stock and products", "Remember a barcode on a product's pack",
    body=[("variant_id", "string", True, ""), ("barcode", "string", True, "at least 4 characters")], notes="A barcode already used by another product is refused.")
adm("POST", "/admin/kc/products", G + "stock and products", "Add a product (live on the shop and at the till at once)",
    body=[("title", "string", True, "2-200"), ("price", "integer", True, "whole taka"), ("cost", "number", False, ""), ("quantity", "integer", False, "empty = sells without a limit until counted"), ("barcode", "string", False, ""), ("category_id", "string", False, ""), ("collection_id", "string", False, "the brand"), ("images", "string[]", False, "up to 8; the first is the main photo"), ("mrp", "integer", False, "old price, kept only when above the price"), ("description", "string", False, "a pasted description is sorted into benefits, how to use, who can use, ingredients, warnings and questions"), ("details", "object", False, "highlights, how, ingredients, warnings, who, origin, importer, net_qty, batch"), ("expiry", "string", False, "`YYYY-MM`"), ("hide_without_photo", "boolean", False, "keep it off the website until a photo is added")],
    returns='{ "product_id", "variant_id", "title", "handle", "organised": ["2 benefits", ...] }', notes=OWNER)
adm("GET", "/admin/kc/products/{id}", G + "stock and products", "What the Edit product form shows: name, photos, category, brand, barcode, old price, description and sections", params=[("id", P, True, "product id")])
adm("POST", "/admin/kc/products/{id}", G + "stock and products", "Edit a product's name, photos, category, brand, barcode, old price and text",
    params=[("id", P, True, "")], body=[("title", "string", True, ""), ("category_id", "string", False, ""), ("collection_id", "string", False, ""), ("barcode", "string", False, ""), ("images", "string[]", False, "the whole list; the first is the main photo"), ("mrp", "integer", False, ""), ("description", "string", False, ""), ("details", "object", False, "same fields as when adding")],
    notes="Prices, quantity and expiry are changed with the endpoints above, not here.")
adm("POST", "/admin/kc/products/{id}/website", G + "stock and products", "Hide a product from the website, or show it again (Inventory and the till keep it either way)",
    params=[("id", P, True, "product id")], body=[("visible", "boolean", True, "false hides it")], returns='{ "on_website": false }', notes=OWNER)
adm("GET", "/admin/kc/writeoffs", G + "stock and products", "Stock written off in the last 30 days and what it cost")
adm("POST", "/admin/kc/writeoffs", G + "stock and products", "Take damaged, expired or lost pieces off the shelf (the loss comes off profit)",
    body=[("variant_id", "string", True, ""), ("quantity", "integer", True, ""), ("reason", "string", True, "`damaged`, `expired`, `lost`, `own_use`, `other`"), ("note", "string", False, ""), ("request_key", "string", False, "one per attempt: sending the same key again within 10 minutes does not save twice")])
adm("DELETE", "/admin/kc/writeoffs/{id}", G + "stock and products", "Undo a write-off entered by mistake (the pieces go back on the shelf)", params=[("id", P, True, "")])

adm("GET", "/admin/kc/purchases", G + "purchases and expenses", "A month's purchases and what is owed to each supplier", params=[("month", Q, False, "`YYYY-MM`")])
adm("POST", "/admin/kc/purchases", G + "purchases and expenses", "Record a delivery from a supplier (adds to the shelf, updates the average cost)",
    body=[("supplier", "string", True, ""), ("bought_on", "string", True, "`YYYY-MM-DD`"), ("invoice_no", "string", False, ""), ("items", "object[]", True, "[{ variant_id, quantity, cost, price?, expiry? }]"), ("paid", "integer", True, "whole taka paid now"), ("tax", "number", False, "tax on the supplier's invoice"), ("note", "string", False, ""), ("from_drawer", "boolean", False, "paid with cash out of the till, so the day's closing expects that much less"), ("request_key", "string", False, "one per attempt: sending the same key again within 10 minutes does not save twice")], notes=OWNER)
adm("POST", "/admin/kc/purchases/{id}/pay", G + "purchases and expenses", "Money paid to the supplier against one purchase", params=[("id", P, True, "")], body=[("amount", "integer", True, "whole taka"), ("from_drawer", "boolean", False, "paid with cash out of the till, so the day's closing expects that much less"), ("request_key", "string", False, "one per attempt: sending the same key again within 10 minutes does not save twice")])
adm("POST", "/admin/kc/purchases/pay-supplier", G + "purchases and expenses", "Money paid to a supplier (taken off their oldest unpaid purchases first)", body=[("supplier", "string", True, ""), ("amount", "integer", True, "whole taka"), ("from_drawer", "boolean", False, "paid with cash out of the till, so the day's closing expects that much less"), ("request_key", "string", False, "one per attempt: sending the same key again within 10 minutes does not save twice")])
adm("GET", "/admin/kc/purchases/reorder", G + "purchases and expenses", "What is running out, grouped by the supplier it last came from")
adm("GET", "/admin/kc/expenses", G + "purchases and expenses", "A month's running costs, newest first, with the total per category", params=[("month", Q, False, "`YYYY-MM`")])
adm("POST", "/admin/kc/expenses", G + "purchases and expenses", "Add an expense",
    body=[("spent_on", "string", True, "`YYYY-MM-DD`"), ("category", "string", True, "`rent`, `salaries`, `ads`, `courier`, `packaging`, `utilities`, `payment_fees`, `stock_purchase_other`, `other`"), ("amount", "integer", True, "whole taka"), ("note", "string", False, ""), ("from_drawer", "boolean", False, "paid with cash out of the till, so the day's closing expects that much less"), ("request_key", "string", False, "one per attempt: sending the same key again within 10 minutes does not save twice")], notes=OWNER)
adm("POST", "/admin/kc/expenses/{id}", G + "purchases and expenses", "Correct an expense (same fields as adding)", params=[("id", P, True, "")])
adm("DELETE", "/admin/kc/expenses/{id}", G + "purchases and expenses", "Delete an expense", params=[("id", P, True, "")])
adm("GET", "/admin/kc/report", G + "reports", "The month's books as an Excel workbook (or CSV)", params=[("month", Q, True, "`YYYY-MM`"), ("format", Q, False, "`csv` for plain CSV; the default is .xlsx")], returns="a file download", notes=OWNER)
adm("GET", "/admin/kc/ads", G + "reports", "Which ads brought which orders, and what they returned for the money spent", params=[("days", Q, False, "7, 30 or 90")], notes=OWNER)

adm("GET", "/admin/kc/support-tickets", G + "customers and support", "Support tickets", params=[("status", Q, False, "`open`, `resolved`, `overdue`, `all`"), ("q", Q, False, ""), ("limit", Q, False, ""), ("offset", Q, False, "")])
adm("POST", "/admin/kc/support-tickets/{id}", G + "customers and support", "Resolve a ticket or add a staff note", params=[("id", P, True, "")], body=[("status", "string", False, "`open` or `resolved`"), ("staff_note", "string", False, "")])
adm("GET", "/admin/kc/reviews", G + "customers and support", "Reviews to moderate", params=[("status", Q, False, "`pending`, `published`, `hidden`"), ("rating", Q, False, "1-5"), ("q", Q, False, ""), ("limit", Q, False, ""), ("offset", Q, False, "")])
adm("POST", "/admin/kc/reviews/{id}", G + "customers and support", "Approve or hide a review, or post the shop's public reply", params=[("id", P, True, "")], body=[("status", "string", False, "`pending`, `published`, `hidden`"), ("reply", "string|null", False, "max 1000; null clears")], notes="The review text itself is never edited.")
adm("GET", "/admin/kc/crm", G + "customers and support", "Refill reminders: who is about to run out of what",
    params=[("tab", Q, False, "`now`, `reminded`, `later`, `customers`"), ("q", Q, False, ""), ("where", Q, False, "`website`, `counter`, `repeat`"), ("sort", Q, False, "`spent`, `orders`"), ("offset", Q, False, ""), ("limit", Q, False, "")], notes=OWNER)
adm("GET", "/admin/kc/crm/customer", G + "customers and support", "One customer: spend, shelf, last orders, notes", params=[("phone", Q, True, "")], notes=OWNER)
adm("GET", "/admin/kc/loyalty", G + "customers and support", "Loyalty settings, every customer's balance and the latest ledger rows", notes=OWNER)
adm("POST", "/admin/kc/loyalty/adjust", G + "customers and support", "Add or take off points by hand", body=[("phone", "string", True, ""), ("points", "integer", True, "positive adds, negative takes off; not 0"), ("note", "string", True, "max 300")], notes=OWNER)

OWNER_SETUP = [
 ("GET", "/admin/blog-posts", "Blog posts (`?q=&status=&limit=&offset=`); POST creates one. `/admin/blog-posts/{id}`: GET, POST (edit), DELETE."),
 ("GET", "/admin/kc/banners", "Promotional banners; POST creates one. `/admin/kc/banners/{id}`: POST (edit), DELETE."),
 ("GET", "/admin/kc/popups", "Promo popups; POST creates one. `/admin/kc/popups/{id}`: POST, DELETE."),
 ("GET", "/admin/kc/bundles", "Bundle offers; POST creates one. `/admin/kc/bundles/{id}`: GET, POST, DELETE."),
 ("GET", "/admin/kc/sales", "Automatic sales (a % or taka off, between two dates); POST creates one. `/admin/kc/sales/{id}`: POST, DELETE; `/admin/kc/sales/{id}/refresh` works the sale prices out again."),
 ("GET", "/admin/kc/tax", "Tax settings and what is owed this month and last; POST saves them. Also `/admin/kc/tax/category`, `/admin/kc/tax/products`."),
 ("GET", "/admin/kc/couriers", "Courier connection status and settings (never the secrets); POST saves; `/admin/kc/couriers/check` checks the keys; POST `/admin/kc/courier-sync` checks courier updates now."),
 ("GET", "/admin/kc/rules", "Shop rules (the cashier's discount limit, the owner's number for the daily SMS); POST saves."),
 ("GET", "/admin/kc/display", "What the shop window shows (the \"% off\" sticker over products on or off, off by default); POST saves."),
 ("GET", "/admin/kc/staff", "Who can sign in to the admin (`staff`, and `me`); POST `{ name, email, role }` adds a login (role `cashier` by default) and returns its password once. Owner only."),
 ("POST", "/admin/kc/staff/{id}", "Set a login's role `{ role: owner|cashier }`; DELETE removes the login. Never your own."),
 ("POST", "/admin/kc/staff/{id}/password", "A new password for a staff login, returned once."),
 ("GET", "/admin/kc/customers", "Customer accounts matching `?q=` (name, e-mail or phone, 3 characters or more). Owner only."),
 ("POST", "/admin/kc/customers/{id}/password", "A new password for a customer who forgot theirs, returned once; their old logins stop working."),
 ("POST", "/admin/kc/orders/{id}/restock", "A returned parcel is back: add its counted pieces to stock (once). DELETE takes them off again."),
 ("GET", "/admin/kc/delivery", "Delivery charges inside and outside Dhaka, the free-delivery amount (0 = none) and the shop's address; POST any of `{ inside_fee, outside_fee, free_over }` saves it and updates the shipping prices at once."),
 ("POST", "/admin/kc/staff/{id}", "The owner sets a staff login's role `{ role }` (`cashier` or owner)."),
 ("GET", "/admin/kc/activity", "The history of changes, newest first (`?q=&group=&actor=&from=&to=&offset=&limit=`)."),
 ("GET", "/admin/kc/meta", "Meta (Facebook) ads connection status; POST saves; `/admin/kc/meta/check` checks it."),
 ("POST", "/admin/kc/import/preview", "Preview a Shopify products CSV (multipart `file`); then POST `/admin/kc/import/start`; GET `/admin/kc/import` shows progress."),
 ("GET", "/admin/kc/email-preview", "An e-mail as customers see it (`?template=placed|shipped|delivered|welcome`)."),
]
ADMIN_STD = [
 ("GET", "/admin/orders", "Orders (Medusa). `/admin/orders/{id}` for one. Use `fields=` to choose what comes back."),
 ("GET", "/admin/products", "Products (Medusa). `/admin/products/{id}` for one."),
 ("GET", "/admin/customers", "Customers (Medusa)."),
 ("GET", "/admin/product-categories", "Categories (Medusa)."),
 ("GET", "/admin/collections", "Brands (Medusa collections)."),
]

# ---- Medusa's standard shopping API (not custom; listed so the whole flow is in one place) ------------------------------
STD = [
 ("GET", "/store/regions", "Find the Bangladesh region and its currency (bdt). Call once and keep the id."),
 ("GET", "/store/product-categories", "Categories (Supplements, Beauty, ...). Add `?include_descendants_tree=true` for nesting."),
 ("GET", "/store/collections", "Brands (Medusa calls them collections)."),
 ("GET", "/store/products", "Product list. Useful query: `limit`, `offset`, `category_id[]`, `collection_id[]`, `q` (search), `region_id`, `fields=*variants.calculated_price,+metadata`."),
 ("GET", "/store/products/{id}", "One product. Extra shop fields are in `metadata`: `kc_highlights`, `kc_who`, `kc_how_to_use`, `kc_ingredients`, `kc_warnings`, `kc_faq`, `kc_mrp` (old price), `kc_origin`, `kc_importer`, `kc_expiry`, `kc_videos`, `kc_restricted` (true = cannot be ordered online)."),
 ("POST", "/store/carts", "Create a cart with `region_id` (and `sales_channel_id` if your key has several)."),
 ("GET", "/store/carts/{id}", "Read a cart."),
 ("POST", "/store/carts/{id}", "Update the cart: `email`, `shipping_address`, `billing_address`, `promo_codes`, `metadata`."),
 ("POST", "/store/carts/{id}/line-items", "Add `{ variant_id, quantity }`. Restricted (prescription) products are refused."),
 ("POST", "/store/carts/{id}/line-items/{line_id}", "Change a quantity `{ quantity }`."),
 ("DELETE", "/store/carts/{id}/line-items/{line_id}", "Remove a line."),
 ("GET", "/store/shipping-options", "Delivery options for a cart (`?cart_id=`): Inside Dhaka and Outside Dhaka."),
 ("POST", "/store/carts/{id}/shipping-methods", "Choose one `{ option_id }`."),
 ("POST", "/store/payment-collections", "Start paying: `{ cart_id }`."),
 ("POST", "/store/payment-collections/{id}/payment-sessions", "Choose how to pay `{ provider_id }`: `pp_system_default` is cash on delivery."),
 ("POST", "/store/carts/{id}/complete", "Place the order (cash on delivery). Online payments (bKash, SSLCommerz) complete on the server after the gateway confirms."),
 ("GET", "/store/orders", "The signed-in customer's orders. `GET /store/orders/{id}` for one."),
]

ORDER = ["Sign in and account", "Mobile-number sign-in (off until an SMS provider is set up)", "Shop content", "Blog", "Bundles", "Reviews", "Payment", "Orders", "Loyalty", "Support", "Analytics", "Admin app: sign in and roles", "Admin app: dashboard", "Admin app: orders (the Order desk)", "Admin app: till (counter sale)", "Admin app: stock and products", "Admin app: purchases and expenses", "Admin app: reports", "Admin app: customers and support"]

# ================= OpenAPI =======================================================================================================
def schema_for(fields):
    props = {}; req = []
    for n, t, r, d in fields:
        base = t.replace("[]", "")
        ty = {"string": "string", "integer": "integer", "object": "object", "file": "string", "string|integer": "string"}.get(base, "string")
        s = {"type": "array", "items": {"type": ty}} if t.endswith("[]") else {"type": ty}
        if t.startswith("file"): s = {"type": "array", "items": {"type": "string", "format": "binary"}}
        if d: s["description"] = d
        props[n] = s
        if r: req.append(n)
    out = {"type": "object", "properties": props}
    if req: out["required"] = req
    return out

paths = {}
for e in E:
    op = {"tags": [e["group"]], "summary": e["summary"], "description": (e["notes"] + ("\n\n**Returns:** `" + e["returns"] + "`" if e["returns"] else "")).strip(), "responses": {"200": {"description": "OK"}, "400": {"description": "Missing or invalid input. Body: { message }"}}}
    ps = [{"name": n, "in": w, "required": (w == "path") or r, "schema": {"type": "string"}, **({"description": d} if d else {})} for n, w, r, d in e["params"]]
    if ps: op["parameters"] = ps
    if e["body"]:
        ct = "multipart/form-data" if e["multipart"] else "application/json"
        op["requestBody"] = {"required": True, "content": {ct: {"schema": schema_for(e["body"])}}}
    if e["auth"] == "bearer": op["security"] = [{"publishableKey": [], "customerToken": []}]; op["responses"]["401"] = {"description": "Not signed in"}
    elif e["auth"] == "admin": op["security"] = [{"adminToken": []}]; op["responses"]["401"] = {"description": "Not signed in"}; op["responses"]["403"] = {"description": "This login may not use this route (a cashier outside the till)"}
    elif e["auth"] == "optional": op["security"] = [{"publishableKey": []}, {"publishableKey": [], "customerToken": []}]
    else: op["security"] = [{"publishableKey": []}] if e["path"].startswith("/store") else []
    paths.setdefault(e["path"], {})[e["method"].lower()] = op

for m, p, d in STD:
    op = {"tags": ["Medusa standard shopping API"], "summary": d.split(".")[0], "description": d, "security": [{"publishableKey": []}], "responses": {"200": {"description": "OK"}}}
    if "{" in p:
        op["parameters"] = [{"name": x.strip("{}"), "in": "path", "required": True, "schema": {"type": "string"}} for x in [s for s in p.split("/") if s.startswith("{")]]
    if p in ("/store/orders",) or p.startswith("/store/orders"): op["security"] = [{"publishableKey": [], "customerToken": []}]
    paths.setdefault(p, {})[m.lower()] = op

for m, pth, d in OWNER_SETUP + ADMIN_STD:
    op = {"tags": ["Admin app: settings and content (owner)" if pth in [x[1] for x in OWNER_SETUP] else "Medusa standard admin API"], "summary": d.split(". ")[0].split(";")[0][:90], "description": d, "security": [{"adminToken": []}], "responses": {"200": {"description": "OK"}, "401": {"description": "Not signed in"}, "403": {"description": "Owner only"}}}
    if "{" in pth: op["parameters"] = [{"name": x.strip("{}"), "in": "path", "required": True, "schema": {"type": "string"}} for x in pth.split("/") if x.startswith("{")]
    paths.setdefault(pth, {})[m.lower()] = op

spec = {
    "openapi": "3.0.3",
    "info": {"title": "KeenCares shop API for mobile apps", "version": "2026-11", "description": "The API behind keencares.com, for the iOS and Android apps. All money is in whole taka (BDT). Phone numbers are Bangladeshi mobiles, 01XXXXXXXXX (+88 / 88 prefixes are accepted). Errors are JSON `{ \"message\": \"...\" }`. Every /store request needs the publishable key header; signed-in requests also need the customer token."},
    "servers": [{"url": LIVE, "description": "Live server (plain http for now; becomes https://api.keencares.com when the domain is connected)"}, {"url": "http://localhost:9000", "description": "Local development"}],
    "components": {"securitySchemes": {
        "publishableKey": {"type": "apiKey", "in": "header", "name": "x-publishable-api-key", "description": "Admin > Settings > Publishable API Keys. It is public: it ships inside the app."},
        "customerToken": {"type": "http", "scheme": "bearer", "description": "The token from POST /auth/customer/emailpass"},
        "adminToken": {"type": "http", "scheme": "bearer", "description": "The staff token from POST /auth/user/emailpass (the admin app)"}}},
    "tags": [{"name": g} for g in ORDER] + [{"name": "Admin app: settings and content (owner)"}, {"name": "Medusa standard shopping API"}, {"name": "Medusa standard admin API"}],
    "paths": paths,
}
os.makedirs(OUT, exist_ok=True)
json.dump(spec, open(os.path.join(OUT, "openapi.json"), "w"), ensure_ascii=False, indent=1)
# the API serves the same spec at /docs (Swagger UI): a TypeScript module, so the production build always compiles it in
if len(sys.argv) > 2:
    open(sys.argv[2], "w", encoding="utf8").write("// Generated by docs/mobile-api/build.py from the same list as openapi.json. Do not edit by hand; rebuild.\n// eslint-disable-next-line @typescript-eslint/no-explicit-any\nconst spec: Record<string, any> = " + json.dumps(spec, ensure_ascii=False, separators=(",", ":")) + "\n\nexport default spec\n")

# ================= HTML ==========================================================================================================
esc = html.escape
def code(s): return "<code>" + esc(s) + "</code>"
AUTH = {"public": ("Public", "pub"), "bearer": ("Signed-in customer", "tok"), "optional": ("Public, better when signed in", "opt"), "admin": ("Staff login", "tok"), "token": ("Link token", "pub")}

def fields_table(rows, head):
    if not rows: return ""
    r = "".join(f"<tr><td>{code(n)}</td><td>{esc(t)}</td><td>{'yes' if q else ''}</td><td>{esc(d).replace(chr(96), '')}</td></tr>" for n, t, q, d in rows)
    return f"<table><thead><tr><th>{head}</th><th>Type</th><th>Required</th><th>Notes</th></tr></thead><tbody>{r}</tbody></table>"

def curl(e):
    url = LIVE + e["path"].replace("{", "{").replace("}", "}")
    parts = [f"curl -X {e['method']} '{url}'"]
    if e["path"].startswith("/store"): parts.append("  -H 'x-publishable-api-key: pk_...'")
    if e["auth"] in ("bearer", "optional", "admin"): parts.append("  -H 'Authorization: Bearer <token>'")
    if e["body"] and not e["multipart"]:
        sample = {n: (1 if t == "integer" else ["..."] if t.endswith("[]") else "...") for n, t, q, d in e["body"] if q}
        parts.append("  -H 'Content-Type: application/json'"); parts.append("  -d '" + json.dumps(sample, ensure_ascii=False) + "'")
    if e["multipart"]: parts.append("  -F 'files=@photo.jpg'")
    return " \\\n".join(parts)

secs = []
for g in ORDER:
    items = [e for e in E if e["group"] == g]
    if not items: continue
    cards = ""
    for e in items:
        aid = AUTH[e["auth"]]
        pr = fields_table([(n, w, r, d) for n, w, r, d in e["params"]], "Parameter").replace("<th>Type</th>", "<th>In</th>")
        cards += f"""<article class="ep" id="{esc(e['method'] + e['path'])}"><header><span class="m {e['method']}">{e['method']}</span><code class="path">{esc(e['path'])}</code><span class="auth {aid[1]}">{aid[0]}</span></header>
<p class="sum">{esc(e['summary'])}</p>{pr}{fields_table(e['body'], 'Body field')}
{('<p class="ret"><b>Returns</b> ' + code(e['returns']) + '</p>') if e['returns'] else ''}{('<p class="note">' + esc(e['notes']).replace('`', '') + '</p>') if e['notes'] else ''}
<details><summary>Example request</summary><pre>{esc(curl(e))}</pre></details></article>"""
    secs.append(f'<section id="{esc(g)}"><h2>{esc(g)}</h2>{cards}</section>')

osetup = "".join(f"<tr><td><span class='m {m}'>{m}</span></td><td>{code(p)}</td><td>{esc(d).replace(chr(96), '')}</td></tr>" for m, p, d in OWNER_SETUP)
astd = "".join(f"<tr><td><span class='m {m}'>{m}</span></td><td>{code(p)}</td><td>{esc(d).replace(chr(96), '')}</td></tr>" for m, p, d in ADMIN_STD)
std = "".join(f"<tr><td><span class='m {m}'>{m}</span></td><td>{code(p)}</td><td>{esc(d).replace('`', '')}</td></tr>" for m, p, d in STD)
nav = "".join(f'<a href="#{esc(g)}">{esc(g.split(" (")[0])}</a>' for g in ORDER if any(e["group"] == g for e in E)) + '<a href="#admin-setup">Admin: settings (owner)</a><a href="#admin-standard">Admin API (Medusa)</a><a href="#standard">Shopping API (Medusa)</a>'

page = f"""<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>KeenCares mobile API</title>
<style>
:root{{--bg:#f3f6f1;--card:#fff;--ink:#10201a;--muted:#52605a;--line:#d9e1d6;--green:#00873f;--code:#eef3ec}}
@media(prefers-color-scheme:dark){{:root{{--bg:#0e1612;--card:#16211b;--ink:#e8f3e4;--muted:#9db0a4;--line:#2a3a31;--code:#0a110d}}}}
*{{box-sizing:border-box}}body{{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 system-ui,-apple-system,"Segoe UI",sans-serif}}
.wrap{{display:grid;grid-template-columns:240px minmax(0,1fr);max-width:1180px;margin:0 auto}}
nav{{position:sticky;top:0;align-self:start;height:100vh;overflow:auto;padding:24px 16px;border-right:1px solid var(--line)}}nav b{{display:block;margin-bottom:12px}}nav a{{display:block;padding:6px 8px;border-radius:8px;color:var(--ink);text-decoration:none;font-size:14px}}nav a:hover{{background:var(--code)}}
main{{padding:32px 24px 80px;min-width:0}}h1{{font-size:30px;margin:0 0 6px}}h2{{font-size:22px;margin:40px 0 12px;padding-top:8px}}h3{{font-size:17px;margin:24px 0 8px}}
p{{margin:0 0 12px}}.muted{{color:var(--muted)}}code,pre{{font:13px/1.5 ui-monospace,Menlo,Consolas,monospace}}code{{background:var(--code);padding:1px 6px;border-radius:6px;word-break:break-word}}pre{{background:var(--code);padding:14px;border-radius:12px;overflow:auto;margin:8px 0 0}}
.card,.ep{{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:16px 18px;margin:12px 0}}
.ep header{{display:flex;flex-wrap:wrap;gap:10px;align-items:center}}.path{{font-weight:600;background:none;padding:0}}.sum{{margin:8px 0 10px}}
.m{{display:inline-block;min-width:54px;text-align:center;padding:2px 8px;border-radius:6px;color:#fff;font:700 12px system-ui}}.GET{{background:#2563eb}}.POST{{background:#00873f}}.DELETE{{background:#c2410c}}
.auth{{margin-left:auto;font-size:12px;font-weight:600;padding:2px 10px;border-radius:999px;border:1px solid var(--line)}}.auth.tok{{background:#fde68a;color:#422006;border-color:#fcd34d}}.auth.pub{{background:var(--code)}}.auth.opt{{background:#dcfce7;color:#14532d;border-color:#86efac}}
table{{width:100%;border-collapse:collapse;font-size:14px;margin:8px 0}}th,td{{text-align:left;padding:6px 8px;border-bottom:1px solid var(--line);vertical-align:top}}th{{color:var(--muted);font-weight:600}}
.note{{font-size:14px;color:var(--muted);border-left:3px solid var(--green);padding-left:10px}}.ret{{font-size:14px}}summary{{cursor:pointer;font-weight:600;font-size:14px;margin-top:6px}}
ol li,ul li{{margin:4px 0}}@media(max-width:820px){{.wrap{{grid-template-columns:1fr}}nav{{position:static;height:auto;border:0}}}}
</style></head><body><div class="wrap"><nav><b>KeenCares API</b><a href="#start">Getting started</a><a href="#flow">Order flow</a>{nav}</nav><main>
<h1>KeenCares mobile API</h1><p class="muted">For the iOS and Android apps. Base URL <code>{LIVE}</code> (plain http for now; it becomes <code>https://api.keencares.com</code> when the domain is connected, so keep the base URL in one place in the app). The same facts as <a href="openapi.json">openapi.json</a>, which you can import into Postman or Insomnia.</p>

<section id="start"><h2>Getting started</h2>
<div class="card"><h3>1. The publishable key (every <code>/store</code> request)</h3><p>Send it in the header <code>x-publishable-api-key: pk_...</code>. Get it from the admin: <b>Settings &rarr; Publishable API Keys</b>. It is public by design, so it can ship inside the app. A request without it is refused: <code>{{"type":"not_allowed","message":"A valid publishable key is required..."}}</code>.</p></div>
<div class="card"><h3>2. Signed-in customers</h3><ol><li><code>POST /auth/customer/emailpass/register</code> with email and password gives a registration token.</li><li><code>POST /store/customers</code> with that token as Bearer and the customer's name and phone creates the account.</li><li><code>POST /auth/customer/emailpass</code> with email and password gives the real token.</li><li>Send <code>Authorization: Bearer &lt;token&gt;</code> on requests marked "Signed-in customer". Store the token in the Keychain / Keystore.</li></ol><p class="muted">The mobile-number and SMS-code sign-in exists in the API but is switched off until an SMS provider is set up.</p></div>
<div class="card"><h3>Admin app (staff)</h3><p>The same server serves a staff app. Sign in with <code>POST /auth/user/emailpass</code> and send <code>Authorization: Bearer &lt;token&gt;</code> on every <code>/admin</code> request (no publishable key). Ask <code>GET /admin/users/me</code> for the role: <code>metadata.kc_role</code> is <code>cashier</code> for a till-only login (only the till, printing and a few read-only routes work for it; the rest answer 403); no role means owner. The staff sections of this page are marked <b>Staff login</b>. Responses of the admin endpoints are JSON; field lists are given where they were checked, otherwise use Try it out in Swagger (<code>/docs</code>) to see them.</p></div>
<div class="card"><h3>3. Things to know</h3><ul><li><b>Money</b> is whole taka (BDT), never paisa or cents. Format with a locale.</li><li><b>Phone numbers</b> are Bangladeshi mobiles <code>01XXXXXXXXX</code>; <code>+88</code> and <code>88</code> prefixes are accepted.</li><li><b>Errors</b> are JSON <code>{{"message": "..."}}</code> with a 4xx status. <code>429</code> means a rate limit; wait and retry.</li><li><b>Language</b>: the API answers in English; the app translates its own text. Blog posts have a <code>lang</code> of <code>en</code> or <code>bn</code>.</li><li><b>Prescription products</b> have <code>metadata.kc_restricted = true</code> and cannot be added to a cart; show a call-us message instead.</li><li><b>HTTPS</b>: iOS and Android block plain http by default. Until the domain is connected the app needs an exception for the server address, and bKash / SSLCommerz payments only work on HTTPS.</li></ul></div></section>

<section id="flow"><h2>Order flow</h2><div class="card"><ol><li>Find the region once: <code>GET /store/regions</code> (Bangladesh, <code>bdt</code>).</li><li>Browse: <code>/store/product-categories</code>, <code>/store/products</code>, <code>/store/products/{{id}}</code>; ratings for cards from <code>/store/reviews/summary</code>.</li><li>Create a cart <code>POST /store/carts</code>, add lines <code>/line-items</code>, set email and address with <code>POST /store/carts/{{id}}</code>.</li><li>Delivery: <code>GET /store/shipping-options?cart_id=</code>, then <code>POST /store/carts/{{id}}/shipping-methods</code>.</li><li><b>Cash on delivery</b>: <code>POST /store/payment-collections</code>, payment session <code>pp_system_default</code>, then <code>POST /store/carts/{{id}}/complete</code>. The shop confirms by SMS or phone; the customer can also confirm from the link.</li><li><b>bKash or card</b>: <code>POST /store/payments/bkash</code> (or <code>/sslcommerz</code>) returns a page URL. Open it in an in-app browser, then fetch the order when it closes. The server checks the payment itself.</li><li>After the order: <code>GET /store/orders</code> (signed in) or <code>POST /store/kc/track</code> with phone and order number (guest).</li></ol></div></section>

{''.join(secs)}

<section id="admin-setup"><h2>Admin app: settings and content (owner only)</h2><p class="muted">Setup screens. Fields are not listed here: open an endpoint with Try it out in Swagger (/docs), or copy what the admin screen sends.</p><div class="card"><table><tbody>{osetup}</tbody></table></div></section>
<section id="admin-standard"><h2>Admin API (Medusa's own)</h2><p class="muted">Standard Medusa admin endpoints; they accept the same staff token.</p><div class="card"><table><tbody>{astd}</tbody></table></div></section>
<section id="standard"><h2>Shopping API (Medusa's own)</h2><p class="muted">These are Medusa's standard endpoints, used by the web shop too. Full details: Medusa Store API documentation. All need the publishable key.</p><div class="card"><table><tbody>{std}</tbody></table></div></section>
</main></div></body></html>"""
open(os.path.join(OUT, "index.html"), "w", encoding="utf8").write(page)
# the manual site (VitePress, behind its login) serves docs/public as it is: the same two files go there, at /api/
import shutil
public = os.path.join(os.path.dirname(os.path.abspath(OUT)), "public", "api")
if os.path.isdir(os.path.dirname(public)):
    os.makedirs(public, exist_ok=True)
    for name in ("index.html", "openapi.json"): shutil.copy(os.path.join(OUT, name), os.path.join(public, name))
print("custom endpoints:", len(E), "| standard listed:", len(STD), "| openapi paths:", len(paths))
