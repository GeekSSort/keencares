import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { adMatch, type AdMatch } from "./ad-match"
import { timeoutSignal } from "./http-timeout"
import { sha256 } from "./tokens"
import { trackingConfig, type TrackingConfig } from "./tracking-settings"

/**
 * The server half of the shop's ad measurement (Analytics plan v1.1, sections 5 and 9). It sends:
 *   - Meta's Conversions API: the Purchase of every website order (from the order itself, so a blocked Pixel loses nothing), the
 *     cash-on-delivery stages OrderConfirmed / OrderDelivered / OrderCancelled / OrderReturned (so Meta can learn from orders that were
 *     really paid for), and the browser's own events relayed through the shop's address (/api/ev);
 *   - GA4's Measurement Protocol: the purchase when the browser's copy never came (30 minutes later), order_delivered, and a refund for a
 *     cancelled or returned order, so GA4's revenue is what the shop kept.
 * Ids are the same everywhere: Purchase `purchase.KC<n>`, transaction `KC<n>`, the stages `<stage>.KC<n>`, so Meta keeps one of each.
 * Value = the products after discounts, without delivery. Customer details are hashed (SHA-256) and only go to Meta; GA4 gets none.
 * A health-condition or intimate product (`kc_ad_sensitive`, prescription-only, Sexual Wellness) is never named to an ad platform.
 * Senders never throw: a failure is counted in `adHealth()` (shown on the admin screen) and logged. Pure parts are tested in
 * __tests__/ad-events.unit.spec.ts.
 */
const VERSION = () => process.env.META_GRAPH_VERSION || "v25.0"
export const CURRENCY = "BDT"
export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100
export const transactionId = (displayId: number | string) => `KC${displayId}`
export const purchaseEventId = (displayId: number | string) => `purchase.KC${displayId}`
export const subscribeEventId = (displayId: number | string) => `sub.KC${displayId}`
export const stageEventId = (stage: string, displayId: number | string) => `${stage}.KC${displayId}`

export type Stage = "confirmed" | "delivered" | "cancelled" | "returned"
export const STAGE_EVENT: Record<Stage, string> = { confirmed: "OrderConfirmed", delivered: "OrderDelivered", cancelled: "OrderCancelled", returned: "OrderReturned" }

/** What checkout saved on the cart (storefront lib/data/checkout.ts savedTracking), copied by Medusa onto the order as `kc_track`. */
export type SavedTrack = { m?: boolean; a?: boolean; fbp?: string; fbc?: string; ga_cid?: string; ga_sid?: string; gclid?: string; gbraid?: string; wbraid?: string; ua?: string; ip?: string; url?: string }

// ---------------------------------------------------------------- pure builders

/** Meta's user_data: every personal field SHA-256 hashed, as a one-element list; the browser ids and IP / agent as they are. */
export function metaUser(u: Partial<AdMatch>, extra: { ip?: string; ua?: string; fbp?: string; fbc?: string } = {}) {
  const h = (v?: string) => (v ? [sha256(v.trim().toLowerCase())] : undefined)
  const out: Record<string, unknown> = {
    ph: h(u.ph), em: h(u.em), fn: h(u.fn), ln: h(u.ln), ct: h(u.ct), st: h(u.st), country: h(u.country || "bd"), external_id: h(u.external_id),
    client_ip_address: extra.ip || undefined, client_user_agent: extra.ua || undefined, fbp: extra.fbp || undefined, fbc: extra.fbc || undefined,
  }
  for (const k of Object.keys(out)) if (out[k] === undefined) delete out[k]
  return out
}

export type OrderItem = { variant_id?: string | null; product_id?: string | null; title?: string | null; product_title?: string | null; quantity?: number | string | null; unit_price?: number | string | null; total?: number | string | null }
export type ProductFacts = { sensitive: boolean; category?: string; brand?: string }

export type AdOrder = {
  id: string; display_id: number; created_at: string | Date; total?: unknown; shipping_total?: unknown; discount_total?: unknown
  email?: string | null; customer_id?: string | null; metadata?: Record<string, any> | null
  shipping_address?: { first_name?: string | null; last_name?: string | null; phone?: string | null; city?: string | null; province?: string | null } | null
  items?: OrderItem[] | null
  payment_collections?: { payments?: { provider_id?: string | null }[] | null }[] | null
}

/** The products' value after discounts, without delivery (plan 7.3). */
export const orderValue = (o: AdOrder) => round2(Math.max(0, (Number(o.total) || 0) - (Number(o.shipping_total) || 0)))
export const paymentType = (o: AdOrder) => {
  const p = (o.payment_collections || []).flatMap((c) => c.payments || [])[0]?.provider_id || ""
  return p.includes("bkash") ? "bkash" : p.includes("sslcommerz") ? "card" : "cod"
}
export const orderMatch = (o: AdOrder) =>
  adMatch({
    phone: o.shipping_address?.phone || (o.metadata?.kc_phone as string | undefined),
    email: o.email,
    name: [o.shipping_address?.first_name, o.shipping_address?.last_name].filter(Boolean).join(" "),
    district: o.shipping_address?.city,
    division: o.shipping_address?.province,
    customerId: o.customer_id,
  })

/** Meta's contents for an order (variant ids, the same ids as the catalogue feed); a sensitive product is never named. */
export function metaContents(o: AdOrder, facts: Map<string, ProductFacts>) {
  const items = (o.items || []).filter((i) => i.variant_id)
  const sensitive = items.some((i) => facts.get(i.product_id || "")?.sensitive)
  const first = items[0]
  return {
    content_type: "product",
    content_ids: items.map((i) => i.variant_id!),
    contents: items.map((i) => ({ id: i.variant_id!, quantity: Number(i.quantity) || 1, item_price: round2(Number(i.unit_price) || 0) })),
    num_items: items.reduce((s, i) => s + (Number(i.quantity) || 1), 0),
    ...(items.length === 1 && first && !sensitive
      ? { content_name: first.product_title || first.title || "", ...(facts.get(first.product_id || "")?.category ? { content_category: facts.get(first.product_id || "")!.category } : {}) }
      : sensitive
        ? { content_name: "Product", content_category: "General" }
        : {}),
  }
}

/** GA4's items for an order: a sensitive product goes as "Product" with no category (GA4 data feeds Google Ads audiences). */
export function ga4Items(o: AdOrder, facts: Map<string, ProductFacts>) {
  return (o.items || []).filter((i) => i.variant_id).map((i) => {
    const f = facts.get(i.product_id || "")
    return {
      item_id: i.variant_id!,
      item_name: f?.sensitive ? "Product" : i.product_title || i.title || "",
      ...(f?.brand && !f.sensitive ? { item_brand: f.brand } : {}),
      ...(f?.category && !f.sensitive ? { item_category: f.category } : {}),
      price: round2(Number(i.unit_price) || 0),
      quantity: Number(i.quantity) || 1,
    }
  })
}

export function purchaseCapi(o: AdOrder, facts: Map<string, ProductFacts>, shopUrl: string) {
  const t: SavedTrack = (o.metadata?.kc_track as SavedTrack) || {}
  return {
    event_name: "Purchase",
    event_time: Math.floor(new Date(o.created_at).getTime() / 1000),
    event_id: purchaseEventId(o.display_id),
    action_source: "website",
    event_source_url: t.url || `${shopUrl}/checkout`,
    user_data: metaUser(orderMatch(o), { ip: t.ip, ua: t.ua, fbp: t.fbp, fbc: t.fbc }),
    custom_data: { ...metaContents(o, facts), currency: CURRENCY, value: orderValue(o), order_id: transactionId(o.display_id), shipping: round2(Number(o.shipping_total) || 0), payment_type: paymentType(o) },
  }
}

/** A cash-on-delivery stage: sent by the shop's own system, not by a browser (action_source system_generated, plan 9.4). */
export function stageCapi(o: AdOrder, stage: Stage, facts: Map<string, ProductFacts>, at = new Date()) {
  const t: SavedTrack = (o.metadata?.kc_track as SavedTrack) || {}
  return {
    event_name: STAGE_EVENT[stage],
    event_time: Math.floor(at.getTime() / 1000),
    event_id: stageEventId(stage, o.display_id),
    action_source: "system_generated",
    user_data: metaUser(orderMatch(o), { fbp: t.fbp, fbc: t.fbc }),
    custom_data: { ...metaContents(o, facts), currency: CURRENCY, value: orderValue(o), order_id: transactionId(o.display_id), payment_type: paymentType(o) },
  }
}

/** GA4 needs the browser's client id to join the session; without one (an app order, cookies refused) a stable id made from the order. */
export const gaClientId = (o: AdOrder) => ((o.metadata?.kc_track as SavedTrack)?.ga_cid || `${parseInt(sha256(o.id).slice(0, 8), 16)}.${Math.floor(new Date(o.created_at).getTime() / 1000)}`)

export function purchaseGa4(o: AdOrder, facts: Map<string, ProductFacts>) {
  const t: SavedTrack = (o.metadata?.kc_track as SavedTrack) || {}
  return {
    client_id: gaClientId(o),
    ...(o.customer_id ? { user_id: o.customer_id } : {}),
    timestamp_micros: new Date(o.created_at).getTime() * 1000,
    events: [{
      name: "purchase",
      params: {
        transaction_id: transactionId(o.display_id), affiliation: "KeenCares Online", currency: CURRENCY, value: orderValue(o), tax: 0,
        shipping: round2(Number(o.shipping_total) || 0), payment_type: paymentType(o), items: ga4Items(o, facts), source: "server",
        ...(t.ga_sid ? { session_id: t.ga_sid } : {}),
      },
    }],
  }
}

export function stageGa4(o: AdOrder, stage: Stage, facts: Map<string, ProductFacts>) {
  const base = { client_id: gaClientId(o), ...(o.customer_id ? { user_id: o.customer_id } : {}) }
  const params = { transaction_id: transactionId(o.display_id), currency: CURRENCY, value: orderValue(o), payment_type: paymentType(o) }
  if (stage === "delivered") return { ...base, events: [{ name: "order_delivered", params }] }
  if (stage === "cancelled" || stage === "returned") return { ...base, events: [{ name: "refund", params: { ...params, items: ga4Items(o, facts), reason: stage } }] }
  return { ...base, events: [{ name: "order_confirmed", params }] }
}

/** Which stages an order has reached that have not been sent yet. Cancelled before shipping and returned exclude each other and delivered. */
export function stagesDue(stage: string, sent: Partial<Record<Stage, string>>): Stage[] {
  const reached: Stage[] =
    stage === "delivered" ? ["confirmed", "delivered"]
    : stage === "returned" ? ["confirmed", "returned"]
    : stage === "cancelled" ? ["cancelled"]
    : stage === "confirmed" || stage === "booked" || stage === "in_transit" ? ["confirmed"]
    : []
  return reached.filter((s) => !sent[s])
}

/** The facts about a product an ad platform may see (product metadata and categories). */
export function productFacts(p: { metadata?: Record<string, unknown> | null; categories?: { handle?: string | null; name?: string | null; parent_category_id?: string | null }[] | null; collection?: { title?: string | null } | null }): ProductFacts {
  const yes = (v: unknown) => v === true || v === "true" || v === "1" || v === 1
  const no = (v: unknown) => v === false || v === "false" || v === "0" || v === 0
  const flag = p.metadata?.kc_ad_sensitive
  const sensitive = yes(flag) ? true : no(flag) ? false : yes(p.metadata?.kc_restricted) || !!p.categories?.some((c) => c?.handle === "sexual-wellness")
  const top = (p.categories || []).find((c) => c?.name && !c.parent_category_id) || (p.categories || []).find((c) => c?.name)
  return { sensitive, ...(top?.name ? { category: top.name } : {}), ...(p.collection?.title ? { brand: p.collection.title.toUpperCase() } : {}) }
}

// ---------------------------------------------------------------- senders

type Health = { ok: number; failed: number; last_ok?: string; last_error?: string; last_error_at?: string }
const health: Record<"meta" | "ga4", Health> = { meta: { ok: 0, failed: 0 }, ga4: { ok: 0, failed: 0 } }
/** For the admin screen: how the server's sending has gone since the backend started. */
export const adHealth = () => JSON.parse(JSON.stringify(health)) as typeof health
const fail = (k: "meta" | "ga4", msg: string) => { health[k].failed++; health[k].last_error = msg.slice(0, 300); health[k].last_error_at = new Date().toISOString() }
const okay = (k: "meta" | "ga4", n = 1) => { health[k].ok += n; health[k].last_ok = new Date().toISOString() }

export async function sendMeta(c: TrackingConfig, data: unknown[], log?: { warn: (m: string) => void }): Promise<boolean> {
  if (!c.pixel || !c.capiToken || !data.length) return false
  try {
    const res = await fetch(`https://graph.facebook.com/${VERSION()}/${c.pixel}/events`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ data, access_token: c.capiToken, ...(c.testCode ? { test_event_code: c.testCode } : {}) }),
      signal: timeoutSignal(10_000),
    })
    if (!res.ok) {
      const msg = `Meta ${res.status}: ${(await res.text().catch(() => "")).slice(0, 200)}`
      fail("meta", msg)
      log?.warn(`[ad-events] ${msg}`)
      return false
    }
    okay("meta", data.length)
    return true
  } catch (e: any) {
    fail("meta", e?.message || "network")
    log?.warn(`[ad-events] Meta: ${e?.message}`)
    return false
  }
}

/** GA4 Measurement Protocol. It answers 2xx even for a malformed hit, so the debug endpoint is the way to check by hand (admin "Test"). */
export async function sendGa4(c: TrackingConfig, body: Record<string, unknown>, log?: { warn: (m: string) => void }, debug = false): Promise<{ ok: boolean; messages?: unknown }> {
  if (!c.ga4 || !c.ga4Secret) return { ok: false }
  try {
    const url = `https://www.google-analytics.com/${debug ? "debug/" : ""}mp/collect?measurement_id=${encodeURIComponent(c.ga4)}&api_secret=${encodeURIComponent(c.ga4Secret)}`
    const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: timeoutSignal(10_000) })
    if (!res.ok) { fail("ga4", `GA4 ${res.status}`); log?.warn(`[ad-events] GA4 ${res.status}`); return { ok: false } }
    if (debug) return { ok: true, messages: await res.json().catch(() => null) }
    okay("ga4")
    return { ok: true }
  } catch (e: any) {
    fail("ga4", e?.message || "network")
    log?.warn(`[ad-events] GA4: ${e?.message}`)
    return { ok: false }
  }
}

// ---------------------------------------------------------------- reading orders

export const AD_ORDER_FIELDS = [
  "id", "display_id", "created_at", "status", "total", "shipping_total", "discount_total", "email", "customer_id", "metadata",
  "shipping_address.first_name", "shipping_address.last_name", "shipping_address.phone", "shipping_address.city", "shipping_address.province",
  "items.id", "items.variant_id", "items.product_id", "items.title", "items.product_title", "items.quantity", "items.unit_price",
  "fulfillments.id", "fulfillments.delivered_at",
  "payment_collections.payments.provider_id",
]

export async function factsFor(container: MedusaContainer, orders: AdOrder[]): Promise<Map<string, ProductFacts>> {
  const ids = [...new Set(orders.flatMap((o) => (o.items || []).map((i) => i.product_id).filter(Boolean) as string[]))]
  const out = new Map<string, ProductFacts>()
  if (!ids.length) return out
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  for (let i = 0; i < ids.length; i += 200) {
    const { data } = await query.graph({ entity: "product", fields: ["id", "metadata", "categories.handle", "categories.name", "categories.parent_category_id", "collection.title"], filters: { id: ids.slice(i, i + 200) } })
    for (const p of data as any[]) out.set(p.id, productFacts(p))
  }
  return out
}

export async function readAdOrder(container: MedusaContainer, id: string): Promise<AdOrder | undefined> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "order", fields: AD_ORDER_FIELDS, filters: { id } })
  return data[0] as unknown as AdOrder | undefined
}

export { trackingConfig }
