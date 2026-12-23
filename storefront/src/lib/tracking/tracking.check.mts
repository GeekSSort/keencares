import assert from "node:assert/strict"
import { adEmail, adMatch, adName, adPhone, adPlace } from "./match.ts"
import { faqId, metaEvent, pageType, purchaseEventId, ga4Params, type Item } from "./events.ts"
import { isSensitive, lineItem, productItem } from "./item.ts"
import { purchasePayload } from "./order.ts"
import { parseConsent, consentValue } from "./consent.ts"
import { gtmPushes } from "./gtm.ts"

// ---- matching: what Meta / Google hash
assert.equal(adPhone("01712345678"), "8801712345678")
assert.equal(adPhone("+880 1712-345678"), "8801712345678")
assert.equal(adPhone("০১৭১২৩৪৫৬৭৮"), "8801712345678")
assert.equal(adPhone("12345"), undefined)
assert.equal(adEmail("01712345678@phone.invalid"), undefined)
assert.equal(adEmail(" Rahim@Example.com "), "rahim@example.com")
assert.deepEqual(adName("Md. Abdur Rahim"), { fn: "abdur", ln: "rahim" })
assert.equal(adPlace("Cox's Bazar"), "coxsbazar")
assert.equal(adPlace("Dhaka City"), "dhaka")
assert.equal(adMatch({ phone: "01712345678" }).external_id, "8801712345678")

// ---- Meta's names and a sensitive product never named
const item: Item = { item_id: "variant_1", item_name: "Vitamin D3", item_category: "Supplements", price: 630, quantity: 2 }
const add = metaEvent("add_to_cart", { add_method: "pdp", ecommerce: { currency: "BDT", value: 1260, items: [item] } })!
assert.equal(add.name, "AddToCart")
assert.deepEqual((add.data as any).content_ids, ["variant_1"])
assert.equal((add.data as any).content_name, "Vitamin D3")
const hidden = metaEvent("view_item", { ecommerce: { currency: "BDT", value: 500, items: [{ ...item, item_name: "Intimate gel", sensitive: true }] } })!
assert.equal((hidden.data as any).content_name, "Product")
assert.ok(!JSON.stringify(hidden.data).includes("Intimate"))
// the browser never relays a purchase: the server sends it from the order
assert.equal(metaEvent("purchase", { ecommerce: { currency: "BDT", value: 1, items: [item], transaction_id: "KC1", affiliation: "x", tax: 0, shipping: 0, payment_type: "cod", shipping_tier: "free" }, user_data: {} })!.mirror, false)
// GA4 never gets the person
assert.ok(!("user_data" in ga4Params("add_payment_info", { payment_type: "cod", ecommerce: { currency: "BDT", value: 1, items: [item] }, user_data: { ph: "8801712345678" } })))
assert.equal(purchaseEventId(1042), "purchase.KC1042")
assert.equal(pageType("/products/x"), "product")
assert.equal(pageType("/?utm_source=facebook&fbclid=X"), "home")
assert.equal(pageType("/cart?step=1"), "cart")
assert.equal(pageType("/store?q=vitamin"), "search")
assert.equal(pageType("/store/?sortBy=price"), "category")
assert.equal(faqId("Is it original?", 0), "is_it_original")
assert.equal(faqId("এটা কি আসল?", 2), "q3")

// ---- items: variant id, sensitive rule
assert.equal(isSensitive({ metadata: {}, categories: [{ handle: "sexual-wellness" }] } as any), true)
assert.equal(isSensitive({ metadata: { kc_ad_sensitive: false }, categories: [{ handle: "sexual-wellness" }] } as any), false)
assert.equal(isSensitive({ metadata: { kc_restricted: true } } as any), true)
const line = lineItem({ variant_id: "variant_1", product_id: "prod_1", product_title: "Vitamin D3", quantity: 2, unit_price: 630 } as any)!
assert.equal(line.item_id, "variant_1")
assert.equal(line.item_group_id, "prod_1")
assert.equal(lineItem({ product_id: "p" } as any), null)
assert.equal(productItem({ id: "p", title: "x", variants: [{ id: "v", calculated_price: { calculated_amount: 100 } }] } as any)!.item_id, "v")

// ---- the order page's purchase: value without delivery, the shared ids
const { eventId, payload } = purchasePayload({
  display_id: 1042, total: 1330, shipping_total: 70, email: "01712345678@phone.invalid",
  items: [{ variant_id: "variant_1", product_id: "prod_1", product_title: "Vitamin D3", quantity: 2, unit_price: 630, adjustments: [{ code: "EID10" }] }],
  shipping_address: { first_name: "Rahim", phone: "01712345678", city: "Dhaka City" },
  payment_collections: [{ payments: [{ provider_id: "pp_system_default" }] }],
})
assert.equal(eventId, "purchase.KC1042")
assert.equal(payload.ecommerce.transaction_id, "KC1042")
assert.equal(payload.ecommerce.value, 1260)
assert.equal(payload.ecommerce.shipping, 70)
assert.equal(payload.ecommerce.shipping_tier, "inside_dhaka")
assert.equal(payload.ecommerce.payment_type, "cod")
assert.equal(payload.ecommerce.coupon, "EID10")
assert.equal(payload.user_data.em, undefined)

// ---- consent cookie
assert.deepEqual(parseConsent(undefined), { analytics: true, marketing: true, chosen: false })
assert.deepEqual(parseConsent("v1.a1.m0"), { analytics: true, marketing: false, chosen: true })
assert.equal(consentValue({ analytics: false, marketing: true }), "v1.a0.m1")
assert.equal(parseConsent("v0.a0.m0").chosen, false)

console.log("tracking: ok")
// a variant named like its product is not a variant name
assert.equal(productItem({ id: "p", title: "Vitamin D3", variants: [{ id: "v", title: "Vitamin D3", calculated_price: { calculated_amount: 1 } }] } as any)!.item_variant, undefined)
assert.equal(productItem({ id: "p", title: "Vitamin D3", variants: [{ id: "v", title: "60 tablets", calculated_price: { calculated_amount: 1 } }] } as any)!.item_variant, "60 tablets")
console.log("variant names: ok")
// a search names products, not packs: Meta must read its ids as the feed's item_group_id
assert.equal(metaEvent("search", { search_term: "vitamin", results_count: 1, search_location: "header", content_ids: ["prod_1"] } as any)!.data.content_type, "product_group")
console.log("search ids: ok")
// Tag Manager remembers fields: an event must not carry the ones of the event before it
const sent = new Set<string>()
assert.deepEqual(gtmPushes(sent, { event: "share", method: "whatsapp", item_id: "x" }), [{ ecommerce: null }, { event: "share", method: "whatsapp", item_id: "x" }])
const [reset, tap] = gtmPushes(sent, { event: "contact_click", method: "phone" })
assert.ok("item_id" in reset && reset.item_id === undefined && reset.ecommerce === null && !("event" in reset))
assert.deepEqual(tap, { event: "contact_click", method: "phone" })
// what the page view said about the page stays for the events on that page
gtmPushes(sent, { event: "virtual_page_view", page_type: "product", language: "bn", login_status: "guest", page_title: "X" })
const [afterView] = gtmPushes(sent, { event: "search" })
assert.ok("page_title" in afterView && !("page_type" in afterView) && !("language" in afterView) && !("login_status" in afterView))
console.log("tag manager fields: ok")
