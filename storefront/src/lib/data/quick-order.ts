"use server"

import { sdk } from "@lib/config"
import { getT } from "@lib/i18n/server"
import { divisionOf, isInsideDhaka, normalizeBdPhone } from "@lib/util/bd-districts"
import { publicPath } from "@lib/util/country-path"
import { savedAttribution, savedTracking } from "./checkout"
import { getAuthHeaders, setOrderAccess } from "./cookies"
import { getRegion } from "./regions"

export type QuickOrderInput = {
  variantId: string
  qty: number
  name: string
  phone: string
  district: string
  area: string
  address: string
  countryCode: string
}
export type QuickOrderResult = { ok: true; redirect: string } | { ok: false; error: string; field?: string }

/**
 * Buy now on a phone, in one sheet on the product page (`quick-order-sheet.tsx`): a cart of its own with this one product and the address,
 * the delivery that matches the district, cash on delivery, then the order, and on to the usual "order confirmed" page. The shopper's bag
 * (the cart cookie) is never read or changed, so "Buy now" buys just this product, as its name says. Each step is the Store API call the
 * checkout makes, so the shop's rules (stock, a valid mobile number, hidden or prescription products, the owner's alerts) all apply.
 * bKash, card and promo codes stay on the full checkout, which the sheet links to.
 */
export async function placeQuickOrder(input: QuickOrderInput): Promise<QuickOrderResult> {
  const t = await getT()
  const phone = normalizeBdPhone(input.phone)
  const name = (input.name || "").trim()
  const qty = Math.max(1, Math.min(20, Math.floor(Number(input.qty) || 1)))
  if (!phone) return { ok: false, error: t("Please enter a valid 11-digit mobile number (01XXXXXXXXX)", "11 সংখ্যার সঠিক মোবাইল নম্বর লিখুন (01XXXXXXXXX)"), field: "phone" }
  if (name.length < 2) return { ok: false, error: t("Please enter your name", "আপনার নাম লিখুন"), field: "name" }
  if (!input.district) return { ok: false, error: t("Please choose your district", "আপনার জেলা বেছে নিন"), field: "district" }
  if ((input.address || "").trim().length < 5) return { ok: false, error: t("Please write your full address (house, road, area)", "পুরো ঠিকানা লিখুন (বাসা, রোড, এলাকা)"), field: "address" }
  if (!input.variantId) return { ok: false, error: t("Choose an option first", "আগে একটি অপশন বেছে নিন") }

  const headers = await getAuthHeaders()
  const fail = (e: any): QuickOrderResult => ({ ok: false, error: String(e?.message || "") || t("Something went wrong. Please try again, or call us.", "কিছু একটা সমস্যা হয়েছে। আবার চেষ্টা করুন, বা আমাদের ফোন করুন।") })
  const [first, ...rest] = name.split(/\s+/)
  const address = {
    first_name: first, last_name: rest.join(" "), phone,
    address_1: input.address.trim().slice(0, 250), address_2: (input.area || "").trim().slice(0, 120),
    city: input.district, province: divisionOf(input.district), postal_code: "", country_code: input.countryCode || "bd",
  }

  let cartId: string
  try {
    const region = await getRegion(input.countryCode || "bd")
    if (!region) throw new Error(t("The shop could not be reached. Please try again.", "দোকানের সাথে যোগাযোগ হয়নি। আবার চেষ্টা করুন।"))
    const { cart } = await sdk.store.cart.create(
      {
        region_id: region.id,
        email: `${phone}@phone.invalid`,
        shipping_address: address,
        billing_address: address,
        items: [{ variant_id: input.variantId, quantity: qty }],
        metadata: { kc_phone: phone, kc_source: "web", kc_attr: await savedAttribution(), kc_track: await savedTracking() },
      },
      { fields: "id" },
      headers
    )
    cartId = cart.id
  } catch (e) {
    return fail(e)
  }

  try {
    const { shipping_options } = await sdk.client.fetch<{ shipping_options: { id: string; name: string }[] }>("/store/shipping-options", { query: { cart_id: cartId }, headers, cache: "no-store" })
    const want = isInsideDhaka(input.district) ? "inside" : "outside"
    const option = shipping_options.find((o) => o.name.toLowerCase().includes(want)) || shipping_options[0]
    if (!option) throw new Error(t("Delivery is not set up just now. Please call us to order.", "এখন ডেলিভারি চালু নেই। অর্ডার করতে আমাদের ফোন করুন।"))
    await sdk.store.cart.addShippingMethod(cartId, { option_id: option.id }, {}, headers)
    const { cart } = await sdk.store.cart.retrieve(cartId, { fields: "id,total,*payment_collection,*payment_collection.payment_sessions" }, headers)
    await sdk.store.payment.initiatePaymentSession(cart, { provider_id: "pp_system_default" }, {}, headers)
    const res = await sdk.store.cart.complete(cartId, {}, headers)
    if (res.type !== "order") return fail((res as any).error)
    await setOrderAccess(res.order.id, cartId)
    return { ok: true, redirect: publicPath(input.countryCode || "bd", `/order/${res.order.id}/confirmed`) }
  } catch (e) {
    return fail(e)
  }
}
