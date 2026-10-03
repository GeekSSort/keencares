import { Bundle } from "@lib/data/bundles"
import { getProductPrice } from "@lib/util/get-product-price"
import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"
import MobileHero from "./mobile-hero"
import { themeFor } from "@lib/util/category-theme"
import HeroStage, { BundleTileData, CatSlide, DealTileData, FeaturedProduct, HeroProduct } from "./hero-stage"

const spotlightOk = (p: HttpTypes.StoreProduct) =>
  !!p.thumbnail &&
  // keep prescription-only and intimate products out of the home-page spotlight
  p.metadata?.kc_restricted !== true &&
  p.metadata?.kc_restricted !== "true" &&
  !p.categories?.some((c) => c.handle === "sexual-wellness")
const inStock = (p: HttpTypes.StoreProduct) => !!p.variants?.some((v: any) => !v.manage_inventory || v.allow_backorder || (v.inventory_quantity ?? 0) > 0)

/** Everything the hero needs to sell one product. `percent` is 0 when it is not on sale. Single-variant products can be added straight from the hero. */
function toTile(p: HttpTypes.StoreProduct): DealTileData | null {
  const price = getProductPrice({ product: p }).cheapestPrice
  if (!price || !p.thumbnail) return null
  const sale = price.price_type === "sale"
  return {
    handle: p.handle,
    title: p.title,
    brand: p.collection?.title || null,
    thumbnail: p.thumbnail,
    price: price.calculated_price,
    original: sale ? price.original_price : "",
    percent: sale ? Number(price.percentage_diff) || 0 : 0,
    save: sale ? convertToLocale({ amount: (price.original_price_number || 0) - (price.calculated_price_number || 0), currency_code: price.currency_code || "bdt" }) : "",
    variantId: p.variants?.length === 1 ? p.variants[0].id : null,
  }
}

/** The product with the biggest discount right now. */
function pickDeal(products: HttpTypes.StoreProduct[]): DealTileData | null {
  let best: DealTileData | null = null
  for (const p of products) {
    if (!spotlightOk(p) || !inStock(p)) continue
    const t = toTile(p)
    if (t && t.percent > 0 && (!best || t.percent > best.percent)) best = t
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

const heroProduct = (p: HttpTypes.StoreProduct): HeroProduct => ({ handle: p.handle, title: p.title, thumbnail: p.thumbnail!, price: getProductPrice({ product: p }).cheapestPrice?.calculated_price })

/** Today's deal. The page keeps it out of the rails below so nothing shows twice. */
export function pickHero(pool: HttpTypes.StoreProduct[]) {
  const seen = new Set<string>()
  const unique = pool.filter((p) => (seen.has(p.id) ? false : (seen.add(p.id), true)))
  const deal = pickDeal(unique)
  // the hero sells products: one best seller per slide (the pool starts with the best sellers), minus today's deal,
  // which has its own tile beside the hero
  const featured: FeaturedProduct[] = unique
    .filter((p) => spotlightOk(p) && inStock(p) && p.handle !== deal?.handle)
    .slice(0, 5)
    .flatMap((p) => {
      const t = toTile(p)
      return t ? [{ ...t, theme: themeFor(p.categories?.[0]?.handle), category: p.categories?.[0]?.name || null }] : []
    })
  return { deal, featured }
}

export default function Hero({
  pool,
  categories,
  bundles,
}: {
  /** every product loaded for the home page, used to find today's deal */
  pool: HttpTypes.StoreProduct[]
  categories: { handle: string; name: string; description?: string | null; products: HttpTypes.StoreProduct[] }[]
  bundles: Bundle[]
}) {
  const { deal, featured } = pickHero(pool)
  const bun = pickBundle(bundles)
  const cats: CatSlide[] = categories
    .filter((c) => c.handle !== "supplements" && c.products.filter((p) => p.thumbnail).length >= 3)
    .slice(0, 4)
    .map((c) => ({
      handle: c.handle,
      name: c.name,
      description: c.description,
      theme: themeFor(c.handle),
      products: c.products.filter((p) => p.thumbnail).slice(0, 3).map(heroProduct),
    }))
  return (
    <>
      <MobileHero
        featured={featured}
        deal={deal}
        bundle={bun}
      />
      <div className="hidden small:block">
        <HeroStage featured={featured} cats={cats} deal={deal} bundle={bun} />
      </div>
    </>
  )
}
