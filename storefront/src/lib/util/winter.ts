// The winter page's filters (Figma "KeenCares — Winter Care"): what kind of product each one is, worked out from its name,
// and the filtering and sorting of the list. Pure, so `winter.check.mts` can run it without the shop.

export type WinterType = "body-lotions" | "creams" | "baby" | "hair" | "bath"

/** The product types in the order the filters show them, with the hero's own wording for the same groups. */
export const WINTER_TYPES: { key: WinterType; en: string; bn: string; heroEn: string; heroBn: string }[] = [
  { key: "body-lotions", en: "Body Lotions", bn: "বডি লোশন", heroEn: "Body Lotions", heroBn: "বডি লোশন" },
  { key: "creams", en: "Moisturising Creams", bn: "ময়েশ্চারাইজিং ক্রিম", heroEn: "Face & Body Creams", heroBn: "ফেস ও বডি ক্রিম" },
  { key: "baby", en: "Baby Care", bn: "বেবি কেয়ার", heroEn: "Baby Winter Care", heroBn: "বেবি শীতের যত্ন" },
  { key: "hair", en: "Hair Care", bn: "হেয়ার কেয়ার", heroEn: "Hair Care", heroBn: "হেয়ার কেয়ার" },
  { key: "bath", en: "Bath & Soap", bn: "বাথ ও সাবান", heroEn: "Bath & Soap", heroBn: "বাথ ও সাবান" },
]

export const isWinterType = (v: string | undefined | null): v is WinterType => WINTER_TYPES.some((t) => t.key === v)

/**
 * The groups a product belongs to, from its name. A product can be in more than one (a baby lotion is a lotion and baby care);
 * a soap is only a soap, even when its name says "cream" ("Dove Beauty Cream Bar").
 */
export function typesOf(title: string): WinterType[] {
  const t = title.toLowerCase()
  const out: WinterType[] = []
  const bath = /\bsoap\b|beauty bar|cream bar|body wash|shower|\bbath\b/.test(t)
  if (bath) out.push("bath")
  if (/\blotion\b/.test(t)) out.push("body-lotions")
  if (!bath && /cr[eè]me|cream|butter|\bbalm\b/.test(t)) out.push("creams")
  if (/\bbaby\b|johnson'?s|\bkids?\b|infant/.test(t)) out.push("baby")
  // hair products, not a supplement "for hair, skin and nails"
  if (/shampoo|conditioner|\bhair (oil|care|serum|mask|spray|lotion|cream|pack)\b|oils? in one/.test(t)) out.push("hair")
  return out
}

export type WinterItem = {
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
  types: WinterType[]
}

export type WinterSort = "new" | "price_asc" | "price_desc"

export type WinterFilter = {
  types: WinterType[]
  brands: string[]
  /** the price range; `max` null means no top */
  min: number
  max: number | null
  inStock: boolean
}

export const NO_FILTER: WinterFilter = { types: [], brands: [], min: 0, max: null, inStock: false }

/** a product matches when it is in any chosen type and any chosen brand, inside the price range, and in stock if asked */
export const matches = (i: WinterItem, f: WinterFilter) =>
  (!f.types.length || i.types.some((t) => f.types.includes(t))) &&
  (!f.brands.length || (!!i.brand && f.brands.includes(i.brand.handle))) &&
  i.priceNumber >= f.min &&
  (f.max == null || i.priceNumber <= f.max) &&
  (!f.inStock || i.inStock)

export function sortItems(items: WinterItem[], sort: WinterSort): WinterItem[] {
  const by: Record<WinterSort, (a: WinterItem, z: WinterItem) => number> = {
    new: (a, z) => z.created - a.created,
    price_asc: (a, z) => a.priceNumber - z.priceNumber,
    price_desc: (a, z) => z.priceNumber - a.priceNumber,
  }
  return [...items].sort(by[sort])
}

/** how many filters are switched on (the phone's Filter button shows it) */
export const activeCount = (f: WinterFilter) => f.types.length + f.brands.length + (f.min > 0 || f.max != null ? 1 : 0) + (f.inStock ? 1 : 0)

/** the top of the price slider: the dearest product, rounded up to the next ৳1,000 */
export const priceCeiling = (items: WinterItem[]) => Math.max(1000, Math.ceil(Math.max(0, ...items.map((i) => i.priceNumber)) / 1000) * 1000)

/** how many products each type and each brand has, for the numbers beside the filters */
export function counts(items: WinterItem[]) {
  const types = new Map<WinterType, number>()
  const brands = new Map<string, { title: string; n: number }>()
  for (const i of items) {
    for (const t of i.types) types.set(t, (types.get(t) ?? 0) + 1)
    if (i.brand) brands.set(i.brand.handle, { title: i.brand.title, n: (brands.get(i.brand.handle)?.n ?? 0) + 1 })
  }
  return {
    types: WINTER_TYPES.filter((t) => types.has(t.key)).map((t) => ({ ...t, n: types.get(t.key)! })),
    brands: [...brands].map(([handle, b]) => ({ handle, title: b.title, n: b.n })).sort((a, z) => z.n - a.n || a.title.localeCompare(z.title)),
  }
}
