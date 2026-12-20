import { believableWas } from "../util/old-price.ts"
import { AFFILIATION, type Item } from "./events.ts"

/**
 * Builds the plan's item object (7.4) from what the storefront already has: a Medusa product with its variants (any field list the
 * shop uses: FIELDS_LIST, FIELDS_ONE or a cart line's product), and a cart line. Pure, checked by item.check.mts.
 */

type Cat = { name?: string | null; handle?: string | null; parent_category_id?: string | null }
type Variant = { id?: string; title?: string | null; manage_inventory?: boolean | null; allow_backorder?: boolean | null; inventory_quantity?: number | null; calculated_price?: { calculated_amount?: number | null; original_amount?: number | null } | null }
type Product = {
  id?: string
  title?: string | null
  metadata?: Record<string, unknown> | null
  collection?: { title?: string | null } | null
  categories?: Cat[] | null
  variants?: Variant[] | null
}

const yes = (v: unknown) => v === true || v === "true"
const no = (v: unknown) => v === false || v === "false"

/**
 * A product whose name tells a health condition or is intimate (plan 6.4). The owner decides per product with `kc_ad_sensitive`
 * (admin: Product page details); without a choice, Sexual Wellness and prescription-only products are sensitive.
 */
export function isSensitive(p: Product | null | undefined): boolean {
  const flag = p?.metadata?.kc_ad_sensitive
  if (yes(flag)) return true
  if (no(flag)) return false
  return yes(p?.metadata?.kc_restricted) || !!p?.categories?.some((c) => c?.handle === "sexual-wellness")
}

/** Top category, then subcategory (the shop shows one level). */
export function categoryPath(cats: Cat[] | null | undefined): { item_category?: string; item_category2?: string } {
  const list = (cats || []).filter((c) => c?.name)
  const top = list.find((c) => !c.parent_category_id)
  const sub = list.find((c) => !!c.parent_category_id)
  if (top && sub) return { item_category: top.name!, item_category2: sub.name! }
  const one = top || sub
  return one ? { item_category: one.name! } : {}
}

/** Brand names are typed by hand: "OLAY", "Olay" and " olay " are one brand. */
export const brandName = (s?: string | null) => {
  const t = (s || "").trim().replace(/\s+/g, " ")
  return t ? t.toUpperCase() : undefined
}

const inStock = (v?: Variant | null) => !v || !v.manage_inventory || !!v.allow_backorder || (v.inventory_quantity ?? 0) > 0

/** The variant's own name; nothing for a default variant or one that just repeats the product's name (most imported products). */
const variantLabel = (v?: Variant | null, productTitle?: string | null) => {
  const t = (v?.title || "").trim()
  return t && !/^(default|default variant|default title|pack: default)$/i.test(t) && t.toLowerCase() !== (productTitle || "").trim().toLowerCase() ? t : undefined
}

export type ListRef = { item_list_id: string; item_list_name: string; index?: number }

/** The item for one product (and one of its variants: the given one, else the cheapest priced one). */
export function productItem(p: Product, opts: { variantId?: string; quantity?: number; list?: ListRef; price?: number; packLabel?: string } = {}): Item | null {
  const priced = (p.variants || []).filter((v) => v?.calculated_price?.calculated_amount != null)
  const v =
    (opts.variantId && (p.variants || []).find((x) => x?.id === opts.variantId)) ||
    priced.sort((a, b) => (a.calculated_price!.calculated_amount ?? 0) - (b.calculated_price!.calculated_amount ?? 0))[0] ||
    p.variants?.[0]
  if (!v?.id || !p.id) return null
  const now = Number(opts.price ?? v.calculated_price?.calculated_amount ?? 0)
  const was = believableWas(v.calculated_price?.original_amount, now)
  return {
    item_id: v.id,
    item_group_id: p.id,
    item_name: (p.title || "").trim(),
    ...(brandName(p.collection?.title) ? { item_brand: brandName(p.collection?.title) } : {}),
    ...categoryPath(p.categories),
    ...(opts.packLabel || variantLabel(v, p.title) ? { item_variant: opts.packLabel || variantLabel(v, p.title) } : {}),
    price: now,
    ...(was ? { discount: Math.round((was - now) * 100) / 100 } : {}),
    quantity: Math.max(1, Math.round(opts.quantity ?? 1)),
    ...(opts.list ? { item_list_id: opts.list.item_list_id, item_list_name: opts.list.item_list_name, ...(opts.list.index != null ? { index: opts.list.index } : {}) } : {}),
    affiliation: AFFILIATION,
    in_stock: inStock(v),
    sensitive: isSensitive(p),
  }
}

/** A bag line: price is what the line charges per piece (bundle and ad-page prices included). The list it was added from is kept in the
 * browser (track.ts `rememberList`) and added there, so no shop key has to be written onto the line. */
type Line = {
  variant_id?: string | null
  product_id?: string | null
  product_title?: string | null
  title?: string | null
  variant_title?: string | null
  unit_price?: number | null
  compare_at_unit_price?: number | null
  quantity?: number | null
  metadata?: Record<string, unknown> | null
  variant?: (Variant & { product?: Product | null }) | null
  product?: Product | null
}

export function lineItem(l: Line, quantity?: number): Item | null {
  const p: Product = l.product || l.variant?.product || { id: l.product_id || undefined, title: l.product_title || l.title }
  const id = l.variant_id || l.variant?.id
  if (!id) return null
  const price = Number(l.unit_price ?? 0)
  const was = believableWas(l.compare_at_unit_price ?? l.variant?.calculated_price?.original_amount, price)
  return {
    item_id: id,
    ...(l.product_id || p.id ? { item_group_id: (l.product_id || p.id)! } : {}),
    item_name: (l.product_title || p.title || l.title || "").trim(),
    ...(brandName(p.collection?.title) ? { item_brand: brandName(p.collection?.title) } : {}),
    ...categoryPath(p.categories),
    ...(variantLabel({ title: l.variant_title }, l.product_title || p.title) ? { item_variant: variantLabel({ title: l.variant_title }, l.product_title || p.title) } : {}),
    price,
    ...(was ? { discount: Math.round((was - price) * 100) / 100 } : {}),
    quantity: Math.max(1, Math.round(quantity ?? l.quantity ?? 1)),
    affiliation: AFFILIATION,
    sensitive: isSensitive(p),
  }
}

export const lineItems = (lines: Line[] | null | undefined) => (lines || []).map((l) => lineItem(l)).filter((i): i is Item => !!i)

/** The item a product card carries in its `data-track-item` attribute: a list wrapper reads the cards in order (view_item_list, select_item)
 * and the card's Add button reads its own card (add_to_cart). Short on purpose: it is in the page's HTML once per card. */
export function cardData(p: Product): string | undefined {
  const i = productItem(p)
  if (!i) return undefined
  const { affiliation: _a, ...short } = i
  return JSON.stringify(short)
}

/** view_cart from the bag's lines (plan 8.5): free_shipping_gap is how much more until delivery is free (0 when there is no such amount). */
export function viewCartPayload(lines: Line[] | null | undefined, freeOver: number) {
  const items = lineItems(lines)
  const value = Math.round(items.reduce((s, i) => s + i.price * i.quantity, 0) * 100) / 100
  return { free_shipping_gap: freeOver > 0 ? Math.max(0, Math.round(freeOver - value)) : 0, ecommerce: { currency: "BDT" as const, value, items } }
}
