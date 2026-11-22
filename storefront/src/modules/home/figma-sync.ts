import { themeFor } from "@lib/util/category-theme"
import { getProductPrice } from "@lib/util/get-product-price"
import { HttpTypes } from "@medusajs/types"
import { isSoldOut } from "./components/home-ui"
import { FIGMA_HOME, FigmaHome, FigmaProduct } from "./figma-content"

/**
 * How the Figma home page meets the shop's real data (Medusa).
 *
 * The design names its products by handle. When the shop has them (the live store), every section is built from Medusa: the
 * designed products first, with their real price, photo, stock and rating, then the rest of the shelf from the shop's own
 * lists (tags, categories, newest), so prices, stock and counts are always current and a sold-out product drops out.
 * When the shop does not have them (a fresh local database with sample products), the page shows the Figma content as designed.
 */

type P = HttpTypes.StoreProduct

/** a product the design shows, as the home page draws it: from Medusa (`real`) or as designed */
export type HomeItem = FigmaProduct & { real: boolean; variantId: string | null; id?: string; href?: string; rating?: { average: number; count: number } | null }

/** the variant Add puts in the bag: only a single-variant product that is in stock (a sold-out one opens its page) */
const firstVariant = (p: P) => (p.variants?.length === 1 && !isSoldOut(p) ? p.variants[0].id : null)

export function fromProduct(p: P): HomeItem {
  const price = getProductPrice({ product: p }).cheapestPrice
  return {
    id: p.id,
    title: p.title,
    price: price?.calculated_price ?? "",
    old: price?.price_type === "sale" ? price.original_price : null,
    tint: themeFor(p.categories?.[0]?.handle).tint,
    image: p.thumbnail || p.images?.[0]?.url || "",
    handle: p.handle,
    brand: p.collection?.title ? p.collection.title.toUpperCase() : null,
    real: true,
    variantId: firstVariant(p),
  }
}

/** where a designed product the shop does not carry links to: the shop's search for its name, never a missing page */
export const searchHref = (title: string) => `/store?q=${encodeURIComponent(title.split(/\s+/).slice(0, 3).join(" "))}`

export const asDesigned = (p: FigmaProduct): HomeItem => ({ ...p, real: false, variantId: null })

/** one place on a shelf: a product from Medusa, or a designed product the shop does not carry (shown as designed) */
export type Slot = { p: P; d?: undefined } | { p?: undefined; d: FigmaProduct }

export function makeSync(found: P[], showable: (p: P) => boolean) {
  const byHandle = new Map(found.map((p) => [p.handle, p]))
  const designed = [FIGMA_HOME.deal, ...FIGMA_HOME.top, ...FIGMA_HOME.all, ...FIGMA_HOME.supplements, ...FIGMA_HOME.beauty]
  const handles = new Set(designed.map((p) => p.handle))
  /** the shop carries (most of) the designed products: build from Medusa */
  const live = [...handles].filter((h) => byHandle.has(h)).length >= handles.size / 2

  /** the designed products the shop has and can sell right now, in the design's order */
  const resolve = (ps: { handle: string }[]) => ps.map((p) => byHandle.get(p.handle)).filter((p): p is P => !!p && showable(p))

  /**
   * A shelf on the live shop: every designed product keeps its place (from Medusa when the shop has it, sold out included, so its
   * price and stock are true; as designed when it does not), then `fill` (the shop's own list) up to `n`.
   * Null when the shop is not the designed one (a local sample database): the page then shows the design as it is.
   */
  const pick = (ps: FigmaProduct[], fill: P[], n: number): Slot[] | null => {
    if (!live) return null
    const seen = new Set<string>()
    const slots: Slot[] = []
    for (const d of ps) {
      const p = byHandle.get(d.handle)
      if (p && seen.has(p.id)) continue
      if (p) seen.add(p.id)
      slots.push(p ? { p } : { d })
    }
    for (const p of fill) {
      if (slots.length >= n) break
      if (!seen.has(p.id) && showable(p)) {
        seen.add(p.id)
        slots.push({ p })
      }
    }
    return slots.slice(0, Math.max(n, ps.length))
  }

  return { live, resolve, pick, has: (handle: string) => byHandle.has(handle) }
}

/**
 * The design's photo for a product it shows (exported from Figma, shipped in /public/home), so the home page looks as designed on
 * the live shop too. Only the picture and its card colour come from the design; price, stock and Add still come from Medusa, and
 * Medusa's own product photos are never changed.
 */
export function designedLook<T extends { handle: string }>(item: T, designed: { handle: string; image: string; tint: string }[]) {
  const d = designed.find((x) => x.handle === item.handle)
  return d ? { ...item, image: d.image, tint: d.tint } : null
}

/** the deal row: the designed deal when the shop has it in stock, else the shop's biggest discount today */
export type DealItem = { href?: string; title: string; image: string; price: string; old: string | null; handle: string; rating: string | null; reviews: string | null; variantId: string | null; real: boolean }

export const designedDeal = (d: FigmaHome["deal"]): DealItem => ({ ...d, variantId: null, real: false })
