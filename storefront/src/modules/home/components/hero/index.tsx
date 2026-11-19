import { Bundle } from "@lib/data/bundles"
import { getT } from "@lib/i18n/server"
import { getProductPrice } from "@lib/util/get-product-price"
import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"
import MobileHero from "./mobile-hero"
import { themeFor } from "@lib/util/category-theme"
import { BundleTileData, CatSlide, DealTileData, HeroProduct } from "./hero-stage"
import HomeHero, { HeroSlide } from "./home-hero"

/** the banner colour of a slide (Figma: Baby & Mom Care is #DCEFF8); other categories use their pale tint */
const HERO_BG: Record<string, string> = { "baby-mom": "#DCEFF8", brand: "#E3F4E8" }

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
}: {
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
  const cats = allCats.filter((c) => c.handle !== "supplements" && c.products.length >= 3).slice(0, 4)

  // the biggest discount in a category, for the pill above its headline
  const bestOff = (handle: string) =>
    Math.max(
      0,
      ...(categories.find((c) => c.handle === handle)?.products ?? []).map((p) => {
        const price = getProductPrice({ product: p }).cheapestPrice
        return price?.price_type === "sale" ? Math.round(Number(price.percentage_diff) || 0) : 0
      })
    )
  // the desktop hero (Figma frame "Hero"): the Figma slide first (Baby & Mom Care, its own artwork), then the slides the shop already
  // had (its own slide and one per category, with their product photos), sliding on by themselves
  const babyMom = categories.find((c) => c.handle === "baby-mom")
  const slides: HeroSlide[] = [
    ...(babyMom
      ? [
          {
            key: "baby-mom-figma",
            kicker: t("New season · Up to 30% off", "নতুন সিজন · 30% পর্যন্ত ছাড়"),
            lines: [t("Baby &", "বেবি &"), t("Mom Care", "মম কেয়ার")],
            sub: t("Gentle care for mothers and little ones.", "মা ও ছোট্ট সোনামণিদের জন্য কোমল যত্ন।"),
            href: "/categories/baby-mom",
            cta: t(`Shop ${babyMom.name}`, `${babyMom.name} কিনুন`),
            bg: HERO_BG["baby-mom"],
            images: [],
            image: "/home/hero-baby-mom.png",
          },
        ]
      : []),
    {
      key: "brand",
      kicker: t("100% original · Cash on delivery", "100% অরিজিনাল · ক্যাশ অন ডেলিভারি"),
      lines: t(["Right product,", "right care"], ["সঠিক পণ্য,", "সঠিক যত্ন"]),
      sub: t("Original supplements, health care and beauty from the USA, UK and Korea.", "আমেরিকা, ইংল্যান্ড ও কোরিয়ার অরিজিনাল সাপ্লিমেন্ট, হেলথকেয়ার ও বিউটি পণ্য।"),
      href: "#best-sellers",
      cta: t("Shop best sellers", "বেস্ট সেলার কিনুন"),
      bg: HERO_BG.brand,
      images: featured.map((p) => p.thumbnail),
    },
    ...cats.filter((c) => c.handle !== "baby-mom").map((c) => {
      const parts = c.name.split(" & ")
      const off = bestOff(c.handle)
      return {
        key: c.handle,
        kicker: off > 0 ? t(`New season · Up to ${off}% off`, `নতুন সিজন · ${off}% পর্যন্ত ছাড়`) : t("Original products · Cash on delivery", "আসল পণ্য · ক্যাশ অন ডেলিভারি"),
        lines: parts.length > 1 ? [parts[0] + " &", parts[1]] : [c.name],
        sub: c.description || "",
        href: `/categories/${c.handle}`,
        cta: t(`Shop ${c.name}`, `${c.name} কিনুন`),
        bg: HERO_BG[c.handle] || themeFor(c.handle).tint,
        images: c.products.map((p) => p.thumbnail),
      }
    }),
  ].filter((x) => x.image || x.images.length > 0)

  return (
    <>
      <MobileHero
        featured={featured}
        deal={deal}
        bundle={bun}
        cats={allCats}
        categories={categories.flatMap((c) => {
          const thumbnail = c.products.find((p) => p.thumbnail)?.thumbnail
          return thumbnail ? [{ handle: c.handle, name: c.name, thumbnail, tint: themeFor(c.handle).tint }] : []
        })}
      />
      <div className="hidden small:block">
        <HomeHero slides={slides} />
      </div>
    </>
  )
}
