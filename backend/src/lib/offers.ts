import { MedusaContainer } from "@medusajs/framework/types"
import { kc } from "./kc-service"

/**
 * Offer pages (Admin > Offer pages): a page of chosen products at /offers/<handle>. The rules here are plain functions
 * (`__tests__/offers.unit.spec.ts`); the database reads are the two at the end.
 */
export type OfferRow = {
  id: string; title: string; handle: string; intro: string | null; image: string | null
  product_ids: string[] | null; category_id: string | null; in_menu: boolean; active: boolean
  starts_at: Date | string | null; ends_at: Date | string | null
}
export type OfferState = "live" | "scheduled" | "ended" | "off"

/** What the shop does with the page right now: switched off, not started, over, or live (an empty start or end is open). */
export function offerState(o: Pick<OfferRow, "active" | "starts_at" | "ends_at">, now = Date.now()): OfferState {
  if (!o.active) return "off"
  if (o.starts_at && new Date(o.starts_at).getTime() > now) return "scheduled"
  if (o.ends_at && new Date(o.ends_at).getTime() < now) return "ended"
  return "live"
}

/** The end of the page's address from its title: "Eid Sale 2026!" -> "eid-sale-2026". A title with no Latin letters or digits (Bangla) gets "offer". */
export function offerHandle(title: string): string {
  const h = title.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/, "")
  return h || "offer"
}

/** The first of handle, handle-2, handle-3... that no other page uses. */
export function freeHandle(wanted: string, taken: string[]): string {
  const used = new Set(taken)
  if (!used.has(wanted)) return wanted
  for (let n = 2; ; n++) if (!used.has(`${wanted}-${n}`)) return `${wanted}-${n}`
}

/** A stored product list, cleaned: strings only, no repeats, in the order chosen, at most 300. */
export const cleanIds = (ids: unknown): string[] => [...new Set((Array.isArray(ids) ? ids : []).filter((x): x is string => typeof x === "string" && !!x))].slice(0, 300)

/** What the shop's pages need of an offer page. */
export const publicOffer = (o: OfferRow) => ({
  title: o.title, handle: o.handle, intro: o.intro, image: o.image, product_ids: cleanIds(o.product_ids), category_id: o.category_id,
  in_menu: o.in_menu, ends_at: o.ends_at ? new Date(o.ends_at).toISOString() : null, state: offerState(o),
})

const all = (container: MedusaContainer) => kc(container).listOfferPages({}, { order: { created_at: "DESC" }, take: 500 }) as Promise<OfferRow[]>

/** The pages that are live now (for the menu words and the sitemap), newest first. */
export async function liveOffers(container: MedusaContainer) {
  return (await all(container)).filter((o) => offerState(o) === "live").map((o) => ({ title: o.title, handle: o.handle, in_menu: o.in_menu }))
}

/** One page by its address, live or not (an ended page still answers, so its old links can say so), or null. */
export async function offerByHandle(container: MedusaContainer, handle: string) {
  const [o] = (await kc(container).listOfferPages({ handle }, { take: 1 })) as OfferRow[]
  return o ? publicOffer(o) : null
}
