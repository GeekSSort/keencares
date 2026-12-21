"use server"

import { sdk } from "@lib/config"
import type { HttpTypes } from "@medusajs/types"
import { getT } from "@lib/i18n/server"
import { divisionOf, normalizeBdPhone } from "@lib/util/bd-districts"
import { hasOnlyDelivery } from "@lib/util/delivery"
import { revalidateTag } from "next/cache"
import { cookies as nextCookies, headers as nextHeaders } from "next/headers"
import { CONSENT_COOKIE, parseConsent } from "@lib/tracking/consent"
import { gaClientId, gaSessionId } from "@lib/tracking/fb-cookies"
import { getAuthHeaders, getCacheTag, getCartId, removeCartId, setOrderAccess } from "./cookies"

/** Which ad brought this visitor: the `kc_attr` cookie written by modules/layout/components/attribution, kept to short plain strings. */
export async function savedAttribution() {
  try {
    const raw = (await nextCookies()).get("kc_attr")?.value
    if (!raw) return undefined
    let parsed: Record<string, unknown>
    try { parsed = JSON.parse(raw) } catch { parsed = JSON.parse(decodeURIComponent(raw)) }
    const out: Record<string, string> = {}
    for (const k of ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid", "gclid", "gbraid", "wbraid", "ttclid", "ref"]) if (typeof parsed[k] === "string" && parsed[k]) out[k] = (parsed[k] as string).slice(0, 200)
    return Object.keys(out).length ? out : undefined
  } catch {
    return undefined
  }
}

/**
 * What the server needs to send this order's Purchase to Meta and GA4 itself (backend lib/ad-events.ts), kept on the cart as `kc_track`
 * and copied by Medusa onto the order: Meta's browser ids, GA4's client and session, Google's click ids, the shopper's browser and IP
 * address, the page, and whether the shopper allowed ads / statistics. Nothing about the person: that comes from the order's address.
 */
export async function savedTracking() {
  try {
    const jar = await nextCookies()
    const h = await nextHeaders()
    const c = parseConsent(jar.get(CONSENT_COOKIE)?.value)
    const gaSession = jar.getAll().find((x) => x.name.startsWith("_ga_"))?.value
    const attr = (await savedAttribution()) || {}
    const ip = (h.get("cf-connecting-ip") || h.get("x-forwarded-for")?.split(",")[0] || "").trim()
    let url = ""
    try { const r = new URL(h.get("referer") || ""); url = `${r.origin}${r.pathname}` } catch { /* no page */ }
    const out: Record<string, string | boolean> = {
      m: c.marketing,
      a: c.analytics,
      ...(jar.get("_fbp")?.value ? { fbp: jar.get("_fbp")!.value.slice(0, 200) } : {}),
      ...(jar.get("_fbc")?.value ? { fbc: jar.get("_fbc")!.value.slice(0, 600) } : {}),
      ...(gaClientId(jar.get("_ga")?.value) ? { ga_cid: gaClientId(jar.get("_ga")?.value)! } : {}),
      ...(gaSessionId(gaSession) ? { ga_sid: gaSessionId(gaSession)! } : {}),
      ...(attr.gclid ? { gclid: attr.gclid } : {}),
      ...(attr.gbraid ? { gbraid: attr.gbraid } : {}),
      ...(attr.wbraid ? { wbraid: attr.wbraid } : {}),
      ...(h.get("user-agent") ? { ua: h.get("user-agent")!.slice(0, 400) } : {}),
      ...(ip ? { ip: ip.slice(0, 64) } : {}),
      ...(url ? { url: url.slice(0, 300) } : {}),
    }
    return out
  } catch {
    return undefined
  }
}

export type CheckoutInput = {
  name: string
  phone: string
  email?: string
  district: string
  area: string
  address: string
  note?: string
  shipping_option_id: string
  provider_id: string
  sms_ok?: boolean
  countryCode: string
  /** the browser saved exactly these details in the background (`saveCheckoutDetails`): check the bag instead of writing them again */
  saved?: boolean
}
export type CheckoutResult = { ok: boolean; redirect?: string; external?: boolean; error?: string; field?: string }

const PAY_ROUTE: Record<string, string> = {
  pp_bkash_bkash: "/store/payments/bkash",
  pp_sslcommerz_sslcommerz: "/store/payments/sslcommerz",
}

async function refresh() {
  revalidateTag(await getCacheTag("carts"), { expire: 0 })
  revalidateTag(await getCacheTag("fulfillment"), { expire: 0 })
}

/** Called when the district changes: pick the matching delivery option so totals update live. */
export async function chooseDelivery(optionId: string) {
  const cartId = await getCartId()
  if (!cartId || !optionId) return
  await sdk.store.cart.addShippingMethod(cartId, { option_id: optionId }, {}, await getAuthHeaders()).catch(() => null)
  await refresh()
}

type Details = {
  email: string
  shipping_address: Record<string, string>
  billing_address: Record<string, string>
  metadata: Record<string, unknown>
}

/** What the checkout writes on the bag: the address (shipping and billing), the e-mail (a placeholder when none) and the shop's own notes. */
async function detailsFor(input: { name: string; phone: string; email: string; district: string; area: string; address: string; note?: string; sms_ok?: boolean; countryCode: string }): Promise<Details> {
  const [first, ...rest] = input.name.split(/\s+/)
  const address = {
    first_name: first,
    last_name: rest.join(" "),
    phone: input.phone,
    address_1: input.address.trim().slice(0, 250),
    address_2: input.area.trim().slice(0, 120),
    city: input.district,
    province: divisionOf(input.district),
    postal_code: "",
    country_code: input.countryCode || "bd",
  }
  return {
    // no email? use a clearly undeliverable placeholder so orders still group by phone
    email: input.email || `${input.phone}@phone.invalid`,
    shipping_address: address,
    billing_address: address,
    metadata: { kc_note: (input.note || "").slice(0, 300), kc_sms_ok: !!input.sms_ok, kc_phone: input.phone, kc_source: "web", kc_attr: await savedAttribution(), kc_track: await savedTracking() },
  }
}

/** Whether the bag already holds exactly these details (so Place order need not write them again). */
function sameDetails(cart: HttpTypes.StoreCart, d: Details): boolean {
  const a: any = cart.shipping_address || {}
  const m: any = cart.metadata || {}
  const same = (x: unknown, y: unknown) => (x ?? "") === (y ?? "")
  return (
    cart.email === d.email &&
    Object.entries(d.shipping_address).every(([k, v]) => same(a[k], v)) &&
    ["kc_note", "kc_sms_ok", "kc_phone", "kc_source"].every((k) => (m[k] ?? "") === (d.metadata[k] ?? "")) &&
    JSON.stringify(m.kc_attr ?? null) === JSON.stringify(d.metadata.kc_attr ?? null)
  )
}

export type SaveDetailsInput = { name: string; phone: string; email?: string; district: string; area: string; address: string; note?: string; sms_ok?: boolean; countryCode: string }

/**
 * Writes the checkout's details on the bag while the shopper is still on the form (the checkout calls it a moment after typing stops, once
 * every box is valid, through `POST /api/checkout/save` so it never queues behind the page's server actions). Place order then only checks
 * them. Says nothing on failure: Place order writes them itself.
 */
export async function saveCheckoutDetails(input: SaveDetailsInput): Promise<boolean> {
  const cartId = await getCartId()
  const phone = normalizeBdPhone(input.phone)
  const name = (input.name || "").trim()
  const email = (input.email || "").trim()
  if (!cartId || !phone || name.length < 2 || !input.district || (input.address || "").trim().length < 5) return false
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return false
  try {
    await sdk.store.cart.update(cartId, await detailsFor({ ...input, phone, name, email }), { fields: "id" }, await getAuthHeaders())
    return true
  } catch {
    return false
  }
}

/** One-page checkout: save details, delivery, payment — then place the COD order or send to the gateway. */
export async function placeKcOrder(input: CheckoutInput): Promise<CheckoutResult> {
  const t = await getT()
  const cartId = await getCartId()
  if (!cartId) return { ok: false, error: t("Your bag has expired. Please add the items again.", "আপনার ব্যাগের সময় শেষ হয়ে গেছে। পণ্যগুলো আবার যোগ করুন।") }
  const phone = normalizeBdPhone(input.phone)
  const name = input.name.trim()
  if (name.length < 2) return { ok: false, error: t("Please enter your name", "আপনার নাম লিখুন"), field: "name" }
  if (!phone) return { ok: false, error: t("Please enter a valid 11-digit mobile number (01XXXXXXXXX)", "11 সংখ্যার সঠিক মোবাইল নম্বর লিখুন (01XXXXXXXXX)"), field: "phone" }
  if (!input.district) return { ok: false, error: t("Please choose your district", "আপনার জেলা বেছে নিন"), field: "district" }
  if (input.address.trim().length < 5) return { ok: false, error: t("Please write your full address (house, road, area)", "পুরো ঠিকানা লিখুন (বাসা, রোড, এলাকা)"), field: "address" }
  const email = (input.email || "").trim()
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: t("That email doesn't look right", "ইমেইলটি ঠিক নেই"), field: "email" }

  const headers = await getAuthHeaders()
  const details = await detailsFor({ ...input, phone, name, email })
  try {
    // The address is usually already on the bag: the checkout sends it in the background while the shopper types (`saveCheckoutDetails`,
    // through /api/checkout/save). Then one read confirms it instead of a write (a Medusa workflow, about 440 ms on the live shop). Anything
    // that differs (a box changed after the last save) is written as before. The write answers with the bag, so it needs no read after it.
    const fields = "id,total,email,metadata,*shipping_address,*shipping_methods,*payment_collection,*payment_collection.payment_sessions"
    let cart: HttpTypes.StoreCart | null = null
    if (input.saved) {
      const r = await sdk.store.cart.retrieve(cartId, { fields }, headers)
      if (sameDetails(r.cart, details)) cart = r.cart
    }
    if (!cart) ({ cart } = await sdk.store.cart.update(cartId, details, { fields }, headers))
    // The delivery method was already put on the bag when the district was chosen (`chooseDelivery`); adding it again cost a second
    // Medusa workflow (about 380 ms of the roughly 1,200 ms behind this button). Add it only when it is not there (the shopper pressed
    // Place order before that call landed, or the address change removed it).
    if (!hasOnlyDelivery(cart.shipping_methods, input.shipping_option_id)) {
      await sdk.store.cart.addShippingMethod(cartId, { option_id: input.shipping_option_id }, {}, headers)
      ;({ cart } = await sdk.store.cart.retrieve(cartId, { fields }, headers))
    }
    await sdk.store.payment.initiatePaymentSession(cart, { provider_id: input.provider_id }, {}, headers)
  } catch (e: any) {
    await refresh()
    return { ok: false, error: e?.message || t("Something went wrong. Please try again.", "কিছু একটা সমস্যা হয়েছে। আবার চেষ্টা করুন।") }
  }

  // Online payment: hand over to bKash / SSLCommerz
  if (PAY_ROUTE[input.provider_id]) {
    try {
      const { url } = await sdk.client.fetch<{ url: string }>(PAY_ROUTE[input.provider_id], { method: "POST", body: { cart_id: cartId }, headers })
      return { ok: true, redirect: url, external: true }
    } catch (e: any) {
      return { ok: false, error: e?.message || t("The payment gateway is not responding. Try again or choose Cash on Delivery.", "পেমেন্ট গেটওয়ে সাড়া দিচ্ছে না। আবার চেষ্টা করুন অথবা ক্যাশ অন ডেলিভারি বেছে নিন।") }
    }
  }

  // Cash on delivery: place the order now
  try {
    const res = await sdk.store.cart.complete(cartId, {}, headers)
    await refresh()
    if (res.type === "order") {
      await setOrderAccess(res.order.id, cartId)
      revalidateTag(await getCacheTag("orders"), { expire: 0 })
      await removeCartId()
      return { ok: true, redirect: `/${input.countryCode}/order/${res.order.id}/confirmed` }
    }
    return { ok: false, error: (res as any).error?.message || t("We couldn't place the order. Please check the details and try again.", "অর্ডারটি করা যায়নি। তথ্যগুলো দেখে আবার চেষ্টা করুন।") }
  } catch (e: any) {
    return { ok: false, error: e?.message || t("We couldn't place the order. Please try again.", "অর্ডারটি করা যায়নি। আবার চেষ্টা করুন।") }
  }
}
