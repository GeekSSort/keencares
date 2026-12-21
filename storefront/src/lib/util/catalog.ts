// The product catalogue every category-style page shares (the Winter page, the category pages): one product shape, the filters, the
// sorting and the numbers beside the filters. Pure, so `catalog.check.mts` can run it without the shop.
// A page may add its own "kinds" of product (Winter: body lotions, creams...) by passing a list of `Kind`s; a page with none simply
// has no such filter.

/** a kind of product a page offers as a filter, with its names */
export type Kind = { key: string; en: string; bn: string }

export type CatalogItem = {
  id: string
  handle: string
  title: string
  thumbnail: string | null
  /** the price as shown (৳1,090) and as a number */
  price: string | null
  priceNumber: number
  /** the crossed-out price when on sale */
  original: string | null
  brand: { handle: string; title: string } | null
  inStock: boolean
  /** a single variant in stock can go straight into the bag */
  variantId: string | null
  created: number
  /** the keys of the kinds this product is (a product can be in more than one) */
  types: string[]
  /** the analytics item (lib/tracking/item.ts cardData), put on the card for list and add-to-bag events */
  track?: string
}

/** "picked" keeps the order the page was given (an offer page: the order the owner ticked the products in) */
export type CatalogSort = "picked" | "new" | "price_asc" | "price_desc"

export type CatalogFilter = {
  types: string[]
  brands: string[]
  /** the price range; `max` null means no top */
  min: number
  max: number | null
  inStock: boolean
}

export const NO_FILTER: CatalogFilter = { types: [], brands: [], min: 0, max: null, inStock: false }

/** a product matches when it is in any chosen type and any chosen brand, inside the price range, and in stock if asked */
export const matches = (i: CatalogItem, f: CatalogFilter) =>
  (!f.types.length || i.types.some((t) => f.types.includes(t))) &&
  (!f.brands.length || (!!i.brand && f.brands.includes(i.brand.handle))) &&
  i.priceNumber >= f.min &&
  (f.max == null || i.priceNumber <= f.max) &&
  (!f.inStock || i.inStock)

export function sortItems(items: CatalogItem[], sort: CatalogSort): CatalogItem[] {
  const by: Record<CatalogSort, (a: CatalogItem, z: CatalogItem) => number> = {
    picked: () => 0, // Array.prototype.sort is stable, so the given order stays
    new: (a, z) => z.created - a.created,
    price_asc: (a, z) => a.priceNumber - z.priceNumber,
    price_desc: (a, z) => z.priceNumber - a.priceNumber,
  }
  return [...items].sort(by[sort])
}

/** how many filters are switched on (the phone's Filter button shows it) */
export const activeCount = (f: CatalogFilter) => f.types.length + f.brands.length + (f.min > 0 || f.max != null ? 1 : 0) + (f.inStock ? 1 : 0)

/** the top of the price slider: the dearest product, rounded up to the next ৳1,000 */
export const priceCeiling = (items: CatalogItem[]) => Math.max(1000, Math.ceil(Math.max(0, ...items.map((i) => i.priceNumber)) / 1000) * 1000)

/** how many products each kind and each brand has, for the numbers beside the filters (only kinds that have a product are listed) */
export function counts(items: CatalogItem[], kinds: Kind[] = []) {
  const types = new Map<string, number>()
  const brands = new Map<string, { title: string; n: number }>()
  for (const i of items) {
    for (const t of i.types) types.set(t, (types.get(t) ?? 0) + 1)
    if (i.brand) brands.set(i.brand.handle, { title: i.brand.title, n: (brands.get(i.brand.handle)?.n ?? 0) + 1 })
  }
  return {
    types: kinds.filter((t) => types.has(t.key)).map((t) => ({ ...t, n: types.get(t.key)! })),
    brands: [...brands].map(([handle, b]) => ({ handle, title: b.title, n: b.n })).sort((a, z) => z.n - a.n || a.title.localeCompare(z.title)),
  }
}

export type Counts = ReturnType<typeof counts>

export const taka = (n: number) => `৳${n.toLocaleString("en-IN")}`
