import { HttpTypes } from "@medusajs/types"
import { Metadata } from "next"

import { listBundles } from "@lib/data/bundles"
import { getBaseURL } from "@lib/util/env"
import { SITE } from "@lib/site"
import { listCategories } from "@lib/data/categories"
import { getBanners, getPopularIds } from "@lib/data/kc"
import { listProducts } from "@lib/data/products"
import { getRegion } from "@lib/data/regions"
import { getTagIds } from "@lib/data/tags"
import { getT } from "@lib/i18n/server"
import { getProductPrice } from "@lib/util/get-product-price"
import AllProducts from "@modules/home/components/all-products"
import BlogTeaser from "@modules/home/components/blog-teaser"
import CategoryBento from "@modules/home/components/category-bento"
import DealRow from "@modules/home/components/deal-row"
import Hero, { pickHero } from "@modules/home/components/hero"
import FigmaRail from "@modules/home/components/figma-rail"
import { figmaCard, toCard } from "@modules/home/components/home-ui"
import { FIGMA_HOME } from "@modules/home/figma-content"
import { asDesigned, DealItem, designedDeal, designedLook, fromProduct, makeSync, searchHref, Slot } from "@modules/home/figma-sync"
import type { CardData } from "@modules/home/components/home-ui"
import { getRatingSummaries } from "@lib/data/pdp"
import ProductTabs, { type HomeTab } from "@modules/home/components/product-tabs"
import PromoBanners from "@modules/home/components/promo-banners"
import WhyKeenCares, { QuickAnswers } from "@modules/home/components/why-keencares"
import { publicPath } from "@lib/util/country-path"

// Order (Figma "KeenCares — Home (Desktop 1440)"): the hero, today's deal and a person to call, the four promises, the categories,
// the shop's shelves in one tabbed block (Top Products), every product with search / sort / filter, the two widest ranges,
// why us, the last objections (questions), and the blog.
const SHELVES = ["supplements", "beauty"]
/** a tab with fewer products than this is left out rather than shown thin */
const MIN_TAB = 3
/** products on a tab: one row of five on a wide screen, a longer swipe row on phones */
const TAB_SIZE = 10
/** how many of the newest products "All products" works through before sending the shopper on to the shop */
const ALL_POOL = 100

export const metadata: Metadata = {
  title: { absolute: "KeenCares | Original Healthcare, Supplements & Beauty in Bangladesh" },
  description:
    "Buy original imported supplements, healthcare, beauty and baby care products online in Bangladesh. Cash on delivery all over the country.",
  alternates: { canonical: "/" },
}

export default async function Home(props: { params: Promise<{ countryCode: string }> }) {
  const { countryCode } = await props.params
  const region = await getRegion(countryCode)
  if (!region) return null
  const t = await getT()

  const list = (queryParams: Record<string, unknown>) =>
    listProducts({ regionId: region.id, queryParams })
      .then(({ response }) => response)
      .catch(() => ({ products: [] as HttpTypes.StoreProduct[], count: 0 }))

  const [tagIds, categories] = await Promise.all([
    getTagIds(["best-seller", "trending"]),
    listCategories({ fields: "id,name,handle,description,rank,parent_category_id" }),
  ])

  const topCategories = categories
    .filter((c) => !c.parent_category_id)
    .sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0))

  // what the home page may show: in stock, with a photo, and not prescription-only or intimate
  const showable = (p: HttpTypes.StoreProduct) =>
    !!p.thumbnail &&
    p.metadata?.kc_restricted !== true &&
    p.metadata?.kc_restricted !== "true" &&
    !p.categories?.some((c) => c.handle === "sexual-wellness") &&
    !!p.variants?.some((v: any) => !v.manage_inventory || v.allow_backorder || (v.inventory_quantity ?? 0) > 0)
  // Trending and Best sellers: the products the owner tagged; with no tags, the ones that really sold (last 14 and 90 days)
  const bySales = async (ids: string[]) => {
    if (!ids.length) return []
    const found = await list({ id: ids, limit: ids.length }).then((r) => r.products)
    return ids.map((id) => found.find((p) => p.id === id)).filter((p): p is HttpTypes.StoreProduct => !!p)
  }
  const tagged = (tag: string, fallbackDays: number) =>
    (tagIds[tag] ? list({ tag_id: [tagIds[tag]], limit: 24 }).then((r) => r.products) : Promise.resolve([] as HttpTypes.StoreProduct[])).then(async (ps) =>
      ps.filter(showable).length ? ps : bySales(await getPopularIds(fallbackDays, 24))
    )

  // the products the Figma design shows: when one is in this shop, its Add button puts it in the bag
  const F = FIGMA_HOME
  const figmaHandles = [...new Set([F.deal, ...F.top, ...F.all, ...F.supplements, ...F.beauty].map((p) => p.handle))]

  const [bestSellers, trending, newest, everything, figmaFound, perCategory, bundles, banners] = await Promise.all([
    tagged("best-seller", 90),
    tagged("trending", 14),
    list({ limit: 30, order: "-created_at" }).then((r) => r.products),
    list({ limit: ALL_POOL, order: "-created_at" }),
    list({ handle: figmaHandles, limit: figmaHandles.length }).then((r) => r.products),
    Promise.all(
      topCategories.map(async (c) => {
        const r = await list({ category_id: [c.id], limit: 16 })
        return { handle: c.handle, name: c.name, description: c.description, products: r.products, count: r.count }
      })
    ),
    listBundles(countryCode),
    getBanners(),
  ])

  // the Figma design meets Medusa: on the live shop every section is built from real products (designed ones first); locally, as designed
  const sync = makeSync(figmaFound, showable)
  const variants: Record<string, string> = {}
  const heroPool = [...bestSellers, ...trending, ...newest, ...perCategory.flatMap((c) => c.products)]
  // the hero row already features today's deal, so the shelves below skip it
  const heroLead = bestSellers.length + trending.length
  const { deal } = pickHero(heroPool, heroLead)
  const inHero = new Set([deal?.handle])
  const shelf = (ps: HttpTypes.StoreProduct[]) => ps.filter((p) => showable(p) && !inHero.has(p.handle)).slice(0, TAB_SIZE)

  const onSale = everything.products
    .map((p) => ({ p, price: getProductPrice({ product: p }).cheapestPrice }))
    .filter((x) => x.price?.price_type === "sale")
    .sort((a, z) => (Number(z.price?.percentage_diff) || 0) - (Number(a.price?.percentage_diff) || 0))
    .map((x) => x.p)

  // Trending is the Figma row; the other tabs are the shop's live lists
  const shelves: (HomeTab & { products: HttpTypes.StoreProduct[] })[] = [
    { key: "new", label: t("New arrivals", "নতুন এসেছে"), href: "/store?sortBy=created_at", seeAll: t("See all new arrivals", "সব নতুন পণ্য দেখুন"), products: shelf(newest) },
    { key: "best", hash: "best-sellers", label: t("Best sellers", "বেস্ট সেলার"), href: "/store", seeAll: t("See all best sellers", "সব বেস্ট সেলার দেখুন"), products: shelf(bestSellers) },
    { key: "sale", label: t("On sale", "অফারে"), href: "/store", seeAll: t("See all offers", "সব অফার দেখুন"), products: shelf(onSale) },
  ].filter((x) => x.products.length >= MIN_TAB)

  // a card from Medusa, wearing the design's photo when the design shows that product
  const looked = (designed: typeof F.top) => (c: CardData): CardData => {
    const d = designedLook({ handle: c.handle, image: c.thumbnail || "", tint: c.tint }, designed)
    return d ? { ...c, thumbnail: d.image, tint: d.tint, art: true } : c
  }
  // a shelf slot as a card: from Medusa (with the design's photo when designed), or as designed linking to the shop's search
  const slotCard = (designed: typeof F.top) => (sl: Slot, i: number): CardData =>
    sl.p ? looked(designed)(toCard(sl.p)) : { ...figmaCard(sl.d, i, {}), href: searchHref(sl.d.title) }
  // as designed (a shop without these products, e.g. a local sample database): a product the shop lacks opens the search, never "not found"
  const designedCard = (p: typeof F.top[number], i: number): CardData => ({ ...figmaCard(p, i, {}), ...(sync.has(p.handle) ? {} : { href: searchHref(p.title) }) })
  const topLive = sync.pick(F.top, trending, TAB_SIZE)
  const tabs = [
    { key: "trending", label: t("Trending", "জনপ্রিয়"), href: "/store", seeAll: t("See all products", "সব পণ্য দেখুন"), cards: topLive ? topLive.map(slotCard(F.top)) : F.top.map(designedCard) },
    ...shelves.map(({ products, ...tab }) => ({ ...tab, cards: products.map(toCard) })),
  ].filter((x) => x.cards.length > 0)

  // the deal row: the designed deal when the shop has it in stock, else the shop's biggest discount today
  const dealProduct = sync.live ? sync.resolve([F.deal])[0] ?? heroPool.find((p) => p.handle === deal?.handle) : undefined
  const dealRating = dealProduct ? (await getRatingSummaries([dealProduct.id]))[dealProduct.id] : undefined
  const dealItem: DealItem | null = !sync.live
    ? { ...designedDeal(F.deal), ...(sync.has(F.deal.handle) ? {} : { href: searchHref(F.deal.title) }) }
    : !sync.has(F.deal.handle)
      ? { ...designedDeal(F.deal), href: searchHref(F.deal.title) }
      : dealProduct
      ? {
          ...fromProduct(dealProduct),
          // the designed deal keeps its Figma photo
          ...(dealProduct.handle === F.deal.handle ? { image: F.deal.image, real: false } : {}),
          rating: dealRating?.count ? dealRating.average.toFixed(1) : null,
          reviews: dealRating?.count ? t(`(${dealRating.count} reviews)`, `(${dealRating.count}টি রিভিউ)`) : null,
        }
      : null

  // categories: the design's nine cards and pictures; on the live shop with their real product counts (an empty one is left out)
  const countOf = new Map(perCategory.map((c) => [c.handle, c.count]))
  const categoryCards = sync.live
    ? F.categories.filter((c) => (countOf.get(c.handle) ?? 0) > 0).map((c) => ({ ...c, count: t(`${countOf.get(c.handle)} products`, `${countOf.get(c.handle)}টি পণ্য`) }))
    : F.categories

  // All products: the designed ten first, then everything else the shop sells; chips are the shop's categories
  const allLive = sync.pick(F.all, everything.products, ALL_POOL)
  const allChips = allLive
    ? topCategories.filter((c) => c.handle !== "sexual-wellness" && allLive.some((sl) => sl.p?.categories?.some((x) => x.handle === c.handle))).slice(0, 4).map((c) => ({ handle: c.handle, name: c.name }))
    : F.allChips.map((c) => ({ handle: c.key, name: c.name }))

  // the two rails: the designed products, then the rest of the category
  const catProducts = (h: string) => perCategory.find((c) => c.handle === h)?.products ?? []
  const rail = (designed: typeof F.supplements, handle: string) => {
    const ps = sync.pick(designed, catProducts(handle), 8)
    return ps
      ? ps.map((sl) => {
          if (!sl.p) return { ...asDesigned(sl.d), href: searchHref(sl.d.title) }
          const it = fromProduct(sl.p)
          const d = designedLook(it, designed)
          return d ? { ...d, real: false } : it
        })
      : designed.map((d) => ({ ...asDesigned(d), ...(sync.has(d.handle) ? {} : { href: searchHref(d.title) }) }))
  }

  // the product cards and rails, with each real product's reviews (phones show the stars when there are any)
  const allCards0 = allLive ? allLive.map(slotCard(F.all)) : F.all.map(designedCard)
  const supp0 = rail(F.supplements, "supplements")
  const beauty0 = rail(F.beauty, "beauty")
  const realIds = [
    ...new Set([...tabs.flatMap((x) => x.cards), ...allCards0].map((c) => c.id).concat([...supp0, ...beauty0].map((i) => i.id ?? "")).filter((id) => id.startsWith("prod_"))),
  ]
  const ratings = realIds.length ? await getRatingSummaries(realIds).catch(() => ({}) as Awaited<ReturnType<typeof getRatingSummaries>>) : ({} as Awaited<ReturnType<typeof getRatingSummaries>>)
  const rated = <T extends { id?: string }>(x: T) => ({ ...x, rating: (x.id && ratings[x.id]) || null })
  const tabsRated = tabs.map((x) => ({ ...x, cards: x.cards.map(rated) }))
  const allCards = allCards0.map(rated)
  const suppItems = supp0.map(rated)
  const beautyItems = beauty0.map(rated)

  const base = getBaseURL()
  const ld = [
    {
      "@context": "https://schema.org",
      // a shop with a street address and opening hours: a Store is an Organization that search engines can show as a local business
      "@type": ["Organization", "Store"],
      "@id": `${base}/#org`,
      name: SITE.name,
      url: base,
      logo: `${base}/keencares-logo.svg`,
      image: `${base}/opengraph-image.jpg`,
      description: "Original imported healthcare, supplements, beauty and baby care in Bangladesh. Cash on delivery all over the country.",
      currenciesAccepted: "BDT",
      paymentAccepted: "Cash on delivery, bKash, Nagad, card",
      areaServed: { "@type": "Country", name: "Bangladesh" },
      openingHoursSpecification: [{ "@type": "OpeningHoursSpecification", dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"], opens: SITE.openingHours.opens, closes: SITE.openingHours.closes }],
      sameAs: [SITE.facebook, SITE.instagram].filter(Boolean),
      contactPoint: [{ "@type": "ContactPoint", telephone: SITE.phone, email: SITE.email, contactType: "customer service", areaServed: "BD", availableLanguage: ["en", "bn"] }],
      address: { "@type": "PostalAddress", streetAddress: SITE.address, addressLocality: "Dhaka", addressCountry: "BD" },
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      "@id": `${base}/#website`,
      url: `${base}${publicPath(countryCode, "")}`,
      name: SITE.name,
      publisher: { "@id": `${base}/#org` },
      potentialAction: { "@type": "SearchAction", target: `${base}${publicPath(countryCode, "/store")}?q={search_term_string}`, "query-input": "required name=search_term_string" },
    },
  ]

  // Promotional banners (Admin > Banners) the owner places after a section still show there. There is deliberately no slot above the hero.
  const slot = (name: string, priority = false) => <PromoBanners banners={banners.filter((b) => b.placement === name)} priority={priority} />

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <Hero pool={heroPool} lead={heroLead} categories={perCategory} bundles={bundles} tiles={categoryCards} />
      {dealItem && <DealRow deal={dealItem} />}
      {slot("after_hero", true)}
      <CategoryBento categories={categoryCards} />
      {slot("after_categories")}
      <ProductTabs id="best-sellers" title={t("Top Products", "সেরা পণ্য")} soldOutLabel={t("Sold out", "স্টক শেষ")} tabs={tabsRated} />
      {slot("after_best_sellers")}
      {slot("after_trending")}
      {slot("after_new_arrivals")}
      <AllProducts cards={allCards} categories={allChips} total={allLive ? everything.count : F.all.length} />
      <FigmaRail title={t("Supplements", "সাপ্লিমেন্ট")} href="/categories/supplements" seeAll={t("See all supplements", "সব সাপ্লিমেন্ট দেখুন")} products={suppItems} />
      <FigmaRail title={t("Beauty", "বিউটি")} href="/categories/beauty" seeAll={t("See all beauty", "সব বিউটি দেখুন")} products={beautyItems} />
      {slot("after_shelves")}
      <WhyKeenCares />
      {slot("after_why")}
      {slot("after_reviews")}
      {slot("after_order_story")}
      <QuickAnswers />
      {slot("after_faq")}
      <BlogTeaser />
      {slot("after_blog")}
    </>
  )
}
