import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { kc } from "./kc-service"
import { countsAsSale } from "./finance"
import { metaOf } from "./order-meta"
import { readOrders } from "./order-feed"
import { orderPhone } from "./orders"

/**
 * Ad pages (Admin > Ad pages): one product on a page of its own at /lp/<handle>, made for Facebook and other ads, with the order form on the
 * page. The rules are plain functions (`__tests__/ad-pages.unit.spec.ts`); the database reads are at the end.
 *
 * An order from a page is a normal website order (a fresh cart, never the shopper's bag): the page's id is on its metadata as `kc_ad_page`,
 * and a pack sold at a deal price carries `kc_ad_pack` on its line (that line's quantity is then locked, like a bundle's).
 */
export type AdPack = { qty: number; price: number | null; label: string | null }
export type AdPageRow = {
  id: string; title: string; handle: string; subline: string | null; product_id: string; variant_id: string | null
  image: string | null; video_url: string | null; points: string[] | null; packs: AdPack[] | null; sections: string[] | null
  gallery?: unknown; blocks?: unknown; testimonials?: unknown
  lang: string; active: boolean; visits: number; created_at?: Date | string
}

/** A typed mobile number in the shop's form (01XXXXXXXXX), or null. Through `orderPhone` so lib/phone.ts keeps its importer count down. */
export const adPhone = (raw?: string | null) => orderPhone({ shipping_address: { phone: raw || "" } } as any)

/** The product's own parts a page can show under the order button. */
export const AD_SECTIONS = ["how_to_use", "ingredients", "reviews", "faq"] as const
export const DEFAULT_SECTIONS = ["how_to_use", "reviews", "faq"]

/** The end of the page's address from its headline: "Pure Sundarban Honey!" -> "pure-sundarban-honey". A Bangla-only headline gets "page". */
export function adHandle(title: string, fallback = ""): string {
  const slug = (x: string) => x.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50).replace(/-+$/, "")
  // a Bangla headline has no Latin letters: the page then takes the product's own address (its handle), never a bare "page"
  return slug(title) || slug(fallback) || "page"
}

/** The first of handle, handle-2, handle-3... that no other page uses. */
export function freeAdHandle(wanted: string, taken: string[]): string {
  const used = new Set(taken)
  if (!used.has(wanted)) return wanted
  let n = 2
  while (used.has(`${wanted}-${n}`)) n++
  return `${wanted}-${n}`
}

/**
 * The packs a shopper chooses from: 1 to 10 pieces each, at most 4, one per size, smallest first. A pack price is the whole pack in whole
 * taka; empty, zero or not a number means the normal price. With nothing usable the page sells one piece at the normal price.
 */
/** The most pieces one ad page order may hold: the packs the owner typed, or any count up to this at the normal price. */
export const AD_MAX_QTY = 20

/**
 * What an order of `qty` pieces is: the owner's pack of that size (its own price), else, for a whole number from 1 to AD_MAX_QTY, that
 * many at the normal price (a shopper who wants more than the biggest pack). Anything else is null and the order is refused.
 */
export function orderPack(packs: AdPack[], qty: unknown): AdPack | null {
  const n = Number(qty)
  const pack = packs.find((p) => p.qty === n)
  if (pack) return pack
  return Number.isInteger(n) && n >= 1 && n <= AD_MAX_QTY ? { qty: n, price: null, label: null } : null
}

export function cleanPacks(raw: unknown): AdPack[] {
  const out = new Map<number, AdPack>()
  for (const p of Array.isArray(raw) ? raw : []) {
    const qty = Math.floor(Number((p as any)?.qty))
    if (!(qty >= 1 && qty <= 10) || out.has(qty)) continue
    const price = Math.round(Number((p as any)?.price))
    const label = typeof (p as any)?.label === "string" ? (p as any).label.trim().slice(0, 24) : ""
    out.set(qty, { qty, price: price > 0 ? price : null, label: label || null })
    if (out.size === 4) break
  }
  const packs = [...out.values()].sort((a, b) => a.qty - b.qty)
  return packs.length ? packs : [{ qty: 1, price: null, label: null }]
}

/** One line of a pack in the cart: this many pieces at this price each (whole taka). */
export type PackPart = { qty: number; each: number }

/**
 * How a pack at a deal price goes into the cart, so the order's total is exactly the price typed. A price that divides evenly is one
 * line (৳1,690 for 2 = 2 x ৳845); one that does not is two lines of the same product a taka apart (৳2,450 for 3 = 2 x ৳817 + 1 x ৳816),
 * because a line has one price per piece and the books stay in whole taka. Null when the pack is at the normal price (no price typed,
 * or one not below buying them one by one): the shop's own price, and any sale on it, applies.
 */
export function packDeal(pack: AdPack, regular: number): PackPart[] | null {
  if (!pack.price || !(regular > 0) || pack.qty < 1) return null
  const price = Math.round(pack.price)
  const base = Math.floor(price / pack.qty)
  if (base < 1 || price >= regular * pack.qty) return null
  const extra = price - base * pack.qty
  return extra ? [{ qty: extra, each: base + 1 }, { qty: pack.qty - extra, each: base }] : [{ qty: pack.qty, each: base }]
}

/** A picture the owner uploaded, with its size so the page keeps its space before it loads (no jump). */
export type AdPic = { src: string; w: number; h: number }
export type AdBlock = { title: string; text: string; image: AdPic | null }
export type AdTestimonial = { image: AdPic | null; name: string; place: string; text: string }

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "")
const side = (v: unknown) => { const n = Math.round(Number(v)); return n >= 1 && n <= 10000 ? n : 1080 }
/** A picture: an http(s) address (an upload) with a width and height; anything else is null. */
export function cleanPic(raw: unknown): AdPic | null {
  const r = (typeof raw === "string" ? { src: raw } : raw) as Record<string, unknown> | null
  const src = text(r?.src, 500)
  if (!/^https?:\/\/\S+$/.test(src)) return null
  return { src, w: side(r?.w), h: side(r?.h) }
}
/** The extra pictures: up to 12, in the order given, each once. */
export function cleanGallery(raw: unknown): AdPic[] {
  const seen = new Set<string>()
  return (Array.isArray(raw) ? raw : []).map(cleanPic).filter((p): p is AdPic => !!p && !seen.has(p.src) && !!seen.add(p.src)).slice(0, 12)
}
/** Information blocks: up to 8, each with a heading, a text or a picture (an empty one is dropped). */
export function cleanBlocks(raw: unknown): AdBlock[] {
  return (Array.isArray(raw) ? raw : [])
    .map((b: any) => ({ title: text(b?.title, 120), text: text(b?.text, 2000), image: cleanPic(b?.image) }))
    .filter((b) => b.title || b.text || b.image).slice(0, 8)
}
/** Testimonials: up to 20, each a screenshot or the customer's words (one with neither is dropped). */
export function cleanTestimonials(raw: unknown): AdTestimonial[] {
  return (Array.isArray(raw) ? raw : [])
    .map((x: any) => ({ image: cleanPic(x?.image), name: text(x?.name, 60), place: text(x?.place, 60), text: text(x?.text, 600) }))
    .filter((x) => x.image || x.text).slice(0, 20)
}

/** The benefit points: one per line, trimmed, at most 8 of 160 characters each. */
export function cleanPoints(raw: unknown): string[] {
  const list = Array.isArray(raw) ? raw : typeof raw === "string" ? raw.split("\n") : []
  return list.map((s) => String(s ?? "").trim().slice(0, 160)).filter(Boolean).slice(0, 8)
}

export function cleanSections(raw: unknown): string[] {
  const list = Array.isArray(raw) ? raw : []
  return (AD_SECTIONS as readonly string[]).filter((s) => list.includes(s))
}

/** A lead is listed as "didn't finish" once nobody has touched it for this long: a shopper may still be typing before that. */
export const LEAD_QUIET_MS = 10 * 60_000
export const leadIsQuiet = (updatedAt: Date | string, now = Date.now()) => now - new Date(updatedAt).getTime() >= LEAD_QUIET_MS

type OrderLite = { id: string; display_id?: number; status?: string; created_at?: string | Date; metadata?: Record<string, any> | null; shipping_address?: { phone?: string | null } | null; items?: { product_id?: string | null }[] | null; total?: number | string }

/**
 * The same number already ordered this product within a day (and it was not cancelled): the page asks "order again?" instead of making
 * a second parcel at once. Returns that order, newest first, or null.
 */
export function recentSameOrder(orders: OrderLite[], phone: string, productId: string, now = Date.now()): OrderLite | null {
  const dayAgo = now - 24 * 3_600_000
  const hit = orders
    .filter((o) => !o.created_at || new Date(o.created_at).getTime() >= dayAgo)
    .filter((o) => countsAsSale(o))
    .filter((o) => (metaOf(o).kc_phone || o.shipping_address?.phone) === phone)
    .filter((o) => (o.items || []).some((i) => i.product_id === productId))
    .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime())
  return hit[0] || null
}

/** Orders and sales (orders not cancelled, their totals) per page id, from website orders. */
export function pageResults(orders: OrderLite[]): Record<string, { orders: number; sales: number }> {
  const out: Record<string, { orders: number; sales: number }> = {}
  for (const o of orders) {
    const id = metaOf(o).kc_ad_page
    if (!id || !countsAsSale(o)) continue
    const r = (out[id] ||= { orders: 0, sales: 0 })
    r.orders++
    r.sales += Number(o.total || 0)
  }
  return out
}

/** What the shop sends a shopper about a page: everything but the counters. */
export const publicAdPage = (p: AdPageRow) => ({
  id: p.id, title: p.title, handle: p.handle, subline: p.subline, product_id: p.product_id, variant_id: p.variant_id,
  image: p.image, video_url: p.video_url, points: p.points || [], packs: cleanPacks(p.packs), sections: p.sections ?? DEFAULT_SECTIONS,
  gallery: cleanGallery(p.gallery), blocks: cleanBlocks(p.blocks), testimonials: cleanTestimonials(p.testimonials),
  lang: p.lang === "en" ? "en" : "bn",
})

export async function adPageByHandle(container: MedusaContainer, handle: string): Promise<AdPageRow | null> {
  const [row] = (await kc(container).listAdPages({ handle }, { take: 1 })) as AdPageRow[]
  return row || null
}

const ORDER_FIELDS = ["id", "display_id", "status", "created_at", "total", "metadata", "shipping_address.phone", "items.product_id"]

/** Every order of the last `days`: the duplicate check reads them all (a shopper may have ordered the same product on the shop). */
export async function adOrders(container: MedusaContainer, days: number): Promise<OrderLite[]> {
  const since = new Date(Date.now() - days * 86_400_000)
  return (await readOrders(container, { fields: ORDER_FIELDS, filters: { created_at: { $gte: since } } })) as OrderLite[]
}

/**
 * Only the orders an ad page placed in the last `days`, for the list's figures. Reading every order of 90 days took 2.5 s on 2,300 local
 * orders, so the ids are picked first with one read-only query on the order table (`metadata->>'kc_ad_page'`), then read the usual way.
 */
export async function adPageOrders(container: MedusaContainer, days: number): Promise<OrderLite[]> {
  const since = new Date(Date.now() - days * 86_400_000)
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const rows: { id: string }[] = await pg("order").select("id").whereNotNull(pg.raw("metadata->>'kc_ad_page'")).andWhere("created_at", ">=", since).whereNull("deleted_at")
  if (!rows.length) return []
  const out: OrderLite[] = []
  for (let i = 0; i < rows.length; i += 500) {
    out.push(...((await readOrders(container, { fields: ORDER_FIELDS, filters: { id: rows.slice(i, i + 500).map((r) => r.id) } })) as OrderLite[]))
  }
  return out
}
