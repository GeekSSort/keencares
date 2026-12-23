"use server"

import { sdk } from "@lib/config"
import { divisionOf, isInsideDhaka, normalizeBdPhone } from "@lib/util/bd-districts"
import type { AdBlock, AdPack, AdPic, AdTestimonial } from "@lib/util/ad-page"
import { getAuthHeaders, setOrderAccess } from "./cookies"
import { savedAttribution, savedTracking } from "./checkout"
import { getRegion } from "./regions"

/**
 * The ad pages (Admin > Ad pages; backend lib/ad-pages.ts). An order from a page is placed on a cart of its own: the shopper's bag (the cart cookie)
 * is never read or changed, so a page opened from an ad cannot pick up or empty a bag filled on the shop.
 */
export type AdPage = {
  id: string; title: string; handle: string; subline: string | null; product_id: string; variant_id: string | null; image: string | null
  video_url: string | null; points: string[]; packs: AdPack[]; sections: string[]; lang: "bn" | "en"; active: true
  gallery: AdPic[]; blocks: AdBlock[]; testimonials: AdTestimonial[]
}
export type AdPageOff = { title: string; handle: string; active: false }

/** A page by its address: null when there is none, `active: false` when it is switched off. Kept 60 s, so a change shows within a minute. */
export async function getAdPage(handle: string): Promise<AdPage | AdPageOff | null> {
  try {
    const r = await sdk.client.fetch<{ ad_page: AdPage | AdPageOff }>(`/store/kc/ad-pages/${encodeURIComponent(handle)}`, { next: { revalidate: 60, tags: ["ad-pages"] }, cache: "force-cache" })
    return r.ad_page
  } catch (e: any) {
    if (e?.status === 404 || /not found/i.test(String(e?.message))) return null
    throw e
  }
}

/** The page was opened (once per visit). Never fails the page. */
export async function countAdVisit(handle: string): Promise<void> {
  await sdk.client.fetch(`/store/kc/ad-pages/${encodeURIComponent(handle)}/visit`, { method: "POST", cache: "no-store" }).catch(() => null)
}

/** What the shopper has typed so far, once the number is a valid one, so staff can call if no order follows. Never fails the form. */
export async function saveAdLead(handle: string, lead: { phone: string; name?: string; district?: string; address?: string; qty?: number }): Promise<void> {
  if (!normalizeBdPhone(lead.phone)) return
  await sdk.client.fetch(`/store/kc/ad-pages/${encodeURIComponent(handle)}/lead`, { method: "POST", body: lead, cache: "no-store" }).catch(() => null)
}

export type AdOrderInput = { handle: string; qty: number; name: string; phone: string; district: string; area: string; address: string; note?: string; again?: boolean; lang: "bn" | "en" }
export type AdOrderResult =
  | { ok: true; order: { id: string; display_id: number; total: number; product_ids: string[] } }
  | { ok: false; error: string; field?: string; duplicate?: number }

/**
 * One press: a new cart with the shopper's address, the chosen pack at the page's price, the delivery that matches the district, cash on
 * delivery, then the order. Each step is the same Store API call the checkout makes, so the shop's rules (stock, a valid mobile number,
 * hidden or prescription products, the owner's alerts, the Facebook purchase event) all apply.
 */
export async function placeAdOrder(input: AdOrderInput): Promise<AdOrderResult> {
  const t = (en: string, bn: string) => (input.lang === "bn" ? bn : en)
  const phone = normalizeBdPhone(input.phone)
  const name = input.name.trim()
  if (name.length < 2) return { ok: false, error: t("Please write your name", "আপনার নাম লিখুন"), field: "name" }
  if (!phone) return { ok: false, error: t("Please write a valid 11-digit mobile number (01XXXXXXXXX)", "১১ সংখ্যার সঠিক মোবাইল নম্বর লিখুন (01XXXXXXXXX)"), field: "phone" }
  if (!input.district) return { ok: false, error: t("Please choose your district", "আপনার জেলা বেছে নিন"), field: "district" }
  if (input.address.trim().length < 5) return { ok: false, error: t("Please write your full address (house, road, area)", "পুরো ঠিকানা লিখুন (বাসা, রোড, এলাকা)"), field: "address" }

  const headers = await getAuthHeaders()
  const fail = (e: any) => ({ ok: false as const, error: String(e?.message || "") || t("Something went wrong. Please try again, or call us.", "কিছু একটা সমস্যা হয়েছে। আবার চেষ্টা করুন, বা আমাদের ফোন করুন।") })
  const [first, ...rest] = name.split(/\s+/)
  const address = {
    first_name: first, last_name: rest.join(" "), phone,
    address_1: input.address.trim().slice(0, 250), address_2: input.area.trim().slice(0, 120),
    city: input.district, province: divisionOf(input.district), postal_code: "", country_code: "bd",
  }

  let cartId: string
  try {
    const region = await getRegion("bd")
    if (!region) throw new Error(t("The shop could not be reached. Please try again.", "দোকানের সাথে যোগাযোগ হয়নি। আবার চেষ্টা করুন।"))
    const { cart } = await sdk.store.cart.create({
      region_id: region.id,
      email: `${phone}@phone.invalid`,
      shipping_address: address,
      billing_address: address,
      metadata: { kc_note: (input.note || "").slice(0, 300), kc_phone: phone, kc_source: "web", kc_attr: await savedAttribution(), kc_track: await savedTracking() },
    }, {}, headers)
    cartId = cart.id
  } catch (e) {
    return fail(e)
  }

  try {
    await sdk.client.fetch(`/store/kc/ad-pages/${encodeURIComponent(input.handle)}/add`, { method: "POST", body: { cart_id: cartId, qty: input.qty, again: !!input.again }, headers, cache: "no-store" })
  } catch (e: any) {
    if (e?.status === 409 || /already ordered/i.test(String(e?.message))) {
      // the message ends with the earlier order's number ("... order #123"): the SDK's error carries the message, not the body
      const no = Number(/#(\d+)/.exec(String(e?.message))?.[1]) || 0
      return { ok: false, duplicate: no || -1, error: t("You already ordered this today. Order again?", "আপনি আজ এটি একবার অর্ডার করেছেন। আবার অর্ডার করবেন?") }
    }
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
    return { ok: true, order: { id: res.order.id, display_id: res.order.display_id ?? 0, total: Number(res.order.total), product_ids: (res.order.items || []).map((i) => i.product_id || "").filter(Boolean) } }
  } catch (e) {
    return fail(e)
  }
}
