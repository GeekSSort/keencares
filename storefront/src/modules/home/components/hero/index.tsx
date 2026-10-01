import { Bundle } from "@lib/data/bundles"
import { themeFor } from "@lib/util/category-theme"
import { getProductPrice } from "@lib/util/get-product-price"
import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"
import MobileHero from "./mobile-hero"
import HeroStage, { BundleTileData, DealTileData, Slide } from "./hero-stage"

const toItem = (p: HttpTypes.StoreProduct) => ({
  handle: p.handle,
  title: p.title,
  thumbnail: p.thumbnail!,
  price: getProductPrice({ product: p }).cheapestPrice?.calculated_price,
})

/** The product with the biggest discount right now (single-variant products can be added straight from the tile). */
function pickDeal(products: HttpTypes.StoreProduct[]): DealTileData | null {
  let best: DealTileData | null = null
  for (const p of products) {
    if (!p.thumbnail) continue
    // keep prescription-only and intimate products out of the home-page spotlight
    if (p.metadata?.kc_restricted === true || p.metadata?.kc_restricted === "true") continue
    if (p.categories?.some((c) => c.handle === "sexual-wellness")) continue
    const price = getProductPrice({ product: p }).cheapestPrice
    if (!price || price.price_type !== "sale") continue
    const off = Number(price.percentage_diff) || 0
    const inStock = p.variants?.some((v: any) => !v.manage_inventory || v.allow_backorder || (v.inventory_quantity ?? 0) > 0)
    if (!inStock || (best && off <= best.percent)) continue
    best = {
      handle: p.handle,
      title: p.title,
      brand: p.collection?.title || null,
      thumbnail: p.thumbnail,
      price: price.calculated_price,
      original: price.original_price,
      percent: off,
      save: convertToLocale({ amount: (price.original_price_number || 0) - (price.calculated_price_number || 0), currency_code: price.currency_code || "bdt" }),
      variantId: p.variants?.length === 1 ? p.variants[0].id : null,
    }
  }
  return best
}

function pickBundle(bundles: Bundle[]): BundleTileData | null {
  const b = bundles.filter((x) => x.available && x.saving > 0).sort((a, z) => z.saving_percent - a.saving_percent)[0]
  if (!b) return null
  const fmt = (n: number) => convertToLocale({ amount: n, currency_code: "bdt" })
  return {
    title: b.title,
    percent: Math.round(b.saving_percent),
    total: fmt(b.bundle_total),
    original: fmt(b.original_total),
    images: b.lines.map((l) => l.thumbnail).filter(Boolean).slice(0, 3) as string[],
    count: bundles.filter((x) => x.available && x.saving > 0).length,
  }
}

export default function Hero({
  featured,
  pool,
  categories,
  bundles,
}: {
  featured: HttpTypes.StoreProduct[]
  /** every product loaded for the home page — used to find today's deal */
  pool: HttpTypes.StoreProduct[]
  categories: { handle: string; name: string; description?: string | null; products: HttpTypes.StoreProduct[] }[]
  bundles: Bundle[]
}) {
  const slides: Slide[] = [
    {
      key: "brand",
      label: "KeenCares",
      lines: ["সঠিক পণ্য,", "সঠিক যত্ন"],
      sub: "Original supplements, health care and beauty from the USA, UK and Korea — with batch and expiry on every product. Pay in cash when it arrives.",
      cta: { label: "Shop best sellers", href: "#best-sellers" },
      theme: themeFor("supplements"),
      products: featured.filter((p) => p.thumbnail).slice(0, 3).map(toItem),
    },
    ...categories
      .filter((c) => c.handle !== "supplements" && c.products.filter((p) => p.thumbnail).length >= 2)
      .slice(0, 4)
      .map((c) => {
        const parts = c.name.split(" & ")
        return {
          key: c.handle,
          label: c.name,
          lines: parts.length > 1 ? [parts[0] + " &", parts[1]] : [c.name],
          sub: c.description || "",
          cta: { label: `Shop ${c.name}`, href: `/categories/${c.handle}` },
          theme: themeFor(c.handle),
          products: c.products.filter((p) => p.thumbnail).slice(0, 3).map(toItem),
        }
      }),
  ]

  const seen = new Set<string>()
  const unique = pool.filter((p) => (seen.has(p.id) ? false : (seen.add(p.id), true)))

  const deal = pickDeal(unique)
  const bun = pickBundle(bundles)
  return (
    <>
      <MobileHero
        slides={slides}
        deal={deal}
        bundle={bun}
        categories={categories.map((c) => ({ handle: c.handle, name: c.name, thumbnail: c.products.find((p) => p.thumbnail)?.thumbnail }))}
      />
      <div className="hidden small:block">
        <HeroStage slides={slides} deal={deal} bundle={bun} />
      </div>
    </>
  )
}
