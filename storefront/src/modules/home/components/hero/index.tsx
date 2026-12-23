import { Bundle } from "@lib/data/bundles"
import { cardData } from "@lib/tracking/item"
import { getDisplay } from "@lib/data/kc"
import { getRatingSummaries } from "@lib/data/pdp"
import { getProductPrice } from "@lib/util/get-product-price"
import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"
import { getImageProps } from "next/image"
import type { NavPill } from "@lib/data/promo-pills"
import MobileHero from "./mobile-hero"
import { themeFor } from "@lib/util/category-theme"
import HeroStage from "./hero-stage"
import { canOptimise } from "@lib/util/banner-image"
import type { PromoBanner } from "@lib/data/kc"
import type { BundleTileData, CatSlide, CustomSlide, DealTileData, HeroPicture, HeroProduct, PosterSlide } from "./types"

const pictureOf = (src?: string | null): HeroPicture | null => (src ? { src, optimise: canOptimise(src) } : null)

/** A picture of the whole big slider with its resized addresses (a picture on an address /_next/image may not resize is used as it is). */
const SIZES = "(min-width: 1024px) 1392px, 100vw"
const posterOf = (b: PromoBanner): PosterSlide => {
  const prep = (src: string, width: number, height: number) =>
    canOptimise(src) ? getImageProps({ src, alt: "", width, height, sizes: SIZES }).props.srcSet : undefined
  const phone = b.image_mobile || undefined
  return {
    id: b.id,
    title: b.title,
    src: b.image,
    srcSet: prep(b.image, 1600, 600),
    phoneSrc: phone,
    phoneSrcSet: phone ? prep(phone, 800, 400) : undefined,
    link: b.link,
  }
}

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
      track: cardData(p),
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
  slides,
  posters,
  pills,
}: {
  /** how many products at the front of the pool are best sellers / trending */
  lead?: number
  /** every product loaded for the home page, used to find today's deal */
  pool: HttpTypes.StoreProduct[]
  categories: { handle: string; name: string; description?: string | null; heroImage?: string; products: HttpTypes.StoreProduct[] }[]
  bundles: Bundle[]
  /** the live banners placed as "Slide in the big slider" */
  slides?: PromoBanner[]
  /** the live banners placed as "The whole big slider": when there are any, they replace the shop's own slides */
  posters?: PromoBanner[]
  /** the promo pills (Winter, menu pills from admin Banners): the computer header shows them, so the phone home must too */
  pills?: NavPill[]
}) {
  const { deal, featured } = pickHero(pool, lead)
  const display = await getDisplay()
  if (deal) deal.showPill = display.discount_pill
  // the deal card shows the product's stars; a failed or empty lookup just leaves them out
  if (deal) deal.rating = (await getRatingSummaries([deal.id]))[deal.id] ?? null
  const bun = pickBundle(bundles)
  // the owner's own slides, in the order they set (at most 6, so the slider stays short); a slide with no picture is skipped
  const customSlides: CustomSlide[] = (slides ?? [])
    .filter((b) => b.image)
    .slice(0, 6)
    .map((b) => ({ id: b.id, title: b.title, picture: pictureOf(b.image) as HeroPicture, link: b.link, button: b.button_label || "" }))
  // the owner's own pictures for the whole slider, in the order they set (at most 6)
  const posterSlides: PosterSlide[] = (posters ?? []).filter((b) => b.image).slice(0, 6).map(posterOf)
  // every category that has photos gets a banner; the desktop stage shows the first four
  const allCats: CatSlide[] = categories
    // a slide needs two products to draw, or a finished picture of its own
    .filter((c) => c.handle !== "sexual-wellness" && (c.heroImage || c.products.filter((p) => p.thumbnail).length >= 2))
    .map((c) => ({
      handle: c.handle,
      name: c.name,
      description: c.description,
      theme: themeFor(c.handle),
      products: c.products.filter((p) => p.thumbnail).slice(0, 3).map(heroProduct),
      picture: pictureOf(c.heroImage),
    }))
  const cats = allCats.filter((c) => c.handle !== "supplements" && (c.picture || c.products.length >= 3)).slice(0, 4)
  return (
    <>
      <MobileHero
        customSlides={customSlides}
        posters={posterSlides}
        featuredPicture={pictureOf(display.hero_image)}
        featured={featured}
        deal={deal}
        bundle={bun}
        cats={allCats}
        pills={pills}
        categories={categories.flatMap((c) => {
          const thumbnail = c.products.find((p) => p.thumbnail)?.thumbnail
          return thumbnail ? [{ handle: c.handle, name: c.name, thumbnail, tint: themeFor(c.handle).tint }] : []
        })}
      />
      <div className="hidden small:block">
        <HeroStage customSlides={customSlides} posters={posterSlides} featuredPicture={pictureOf(display.hero_image)} featured={featured} cats={cats} deal={deal} bundle={bun} />
      </div>
    </>
  )
}
