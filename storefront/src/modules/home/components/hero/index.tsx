import { Bundle } from "@lib/data/bundles"
import { getT } from "@lib/i18n/server"
import { getProductPrice } from "@lib/util/get-product-price"
import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"
import MobileHero from "./mobile-hero"
import { themeFor } from "@lib/util/category-theme"
import { BundleTileData, CatSlide, DealTileData, HeroProduct } from "./hero-stage"
import HomeHero, { FigmaSlide } from "./home-hero"

/** the banner colour of a slide (Figma: Baby & Mom Care is #DCEFF8); other categories use their pale tint */
const HERO_BG: Record<string, string> = { "baby-mom": "#DCEFF8" }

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
      id: p.id,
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

const spotlightOk = (p: HttpTypes.StoreProduct) =>
  !!p.thumbnail &&
  p.metadata?.kc_restricted !== true &&
  p.metadata?.kc_restricted !== "true" &&
  !p.categories?.some((c) => c.handle === "sexual-wellness")
const heroProduct = (p: HttpTypes.StoreProduct): HeroProduct => ({
  handle: p.handle,
  title: p.title,
  thumbnail: p.thumbnail!,
  price: getProductPrice({ product: p }).cheapestPrice?.calculated_price,
  // only single-variant products in stock can be added straight from the hero
  variantId:
    p.variants?.length === 1 && [p.variants[0] as any].some((v) => !v.manage_inventory || v.allow_backorder || (v.inventory_quantity ?? 0) > 0)
      ? p.variants[0].id
      : null,
})

/**
 * Today's deal. The page keeps it out of the rails below so nothing shows twice.
 * `lead` = how many products at the front of the pool are the shop's own picks (best sellers, trending):
 * a discounted pick beats a bigger discount on something nobody was looking for.
 */
export function pickHero(pool: HttpTypes.StoreProduct[], lead = 0) {
  const seen = new Set<string>()
  const unique = pool.filter((p) => (seen.has(p.id) ? false : (seen.add(p.id), true)))
  const deal = pickDeal(pool.slice(0, lead)) || pickDeal(unique)
  // the first slide is about products: the first three of the pool (best sellers come first), minus today's deal
  const featured = unique.filter((p) => spotlightOk(p) && p.handle !== deal?.handle).slice(0, 3).map(heroProduct)
  return { deal, featured }
}

export default async function Hero({
  pool,
  lead = 0,
  categories,
  bundles,
  tiles,
}: {
  /** the phone's category tiles: the design's category pictures (the same set as the desktop "Shop by category") */
  tiles?: { handle: string; name: string; image: string; fill: string }[]
  /** how many products at the front of the pool are best sellers / trending */
  lead?: number
  /** every product loaded for the home page, used to find today's deal */
  pool: HttpTypes.StoreProduct[]
  categories: { handle: string; name: string; description?: string | null; products: HttpTypes.StoreProduct[] }[]
  bundles: Bundle[]
}) {
  const t = await getT()
  const { deal, featured } = pickHero(pool, lead)
  const bun = pickBundle(bundles)
  // every category that has photos gets a banner; the desktop hero shows the first four
  const allCats: CatSlide[] = categories
    .filter((c) => c.handle !== "sexual-wellness" && c.products.filter((p) => p.thumbnail).length >= 2)
    .map((c) => ({
      handle: c.handle,
      name: c.name,
      description: c.description,
      theme: themeFor(c.handle),
      products: c.products.filter((p) => p.thumbnail).slice(0, 3).map(heroProduct),
    }))

  // the desktop hero: only the Figma frame "Hero" (Baby & Mom Care, its own artwork) for now. HomeHero can still show the shop's
  // own slides after it (`live`), drawn as they always were; pass them again to bring them back.
  const babyMom = categories.find((c) => c.handle === "baby-mom")
  const figma: FigmaSlide = {
    key: "baby-mom-figma",
    // no pill above the headline (the owner asked to drop "New season · Up to 30% off")
    kicker: "",
    lines: [t("Baby &", "বেবি &"), t("Mom Care", "মম কেয়ার")],
    sub: t("Gentle care for mothers and little ones.", "মা ও ছোট্ট সোনামণিদের জন্য কোমল যত্ন।"),
    href: "/categories/baby-mom",
    cta: t(`Shop ${babyMom?.name ?? "Baby & Mom Care"}`, `${babyMom?.name ?? "বেবি ও মম কেয়ার"} কিনুন`),
    bg: HERO_BG["baby-mom"],
    image: "/home/hero-baby-mom.png",
  }

  return (
    <>
      <MobileHero
        figma={figma}
        featured={featured}
        deal={deal}
        bundle={bun}
        cats={allCats}
        categories={tiles?.length ? tiles.map((c) => ({ handle: c.handle, name: c.name, thumbnail: c.image, tint: c.fill })) : categories.flatMap((c) => {
          const thumbnail = c.products.find((p) => p.thumbnail)?.thumbnail
          return thumbnail ? [{ handle: c.handle, name: c.name, thumbnail, tint: themeFor(c.handle).tint }] : []
        })}
      />
      <div className="hidden small:block">
        <HomeHero figma={figma} live={[]} />
      </div>
    </>
  )
}
