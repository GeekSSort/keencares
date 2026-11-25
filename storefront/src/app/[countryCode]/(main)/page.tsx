import { HttpTypes } from "@medusajs/types"
import { Metadata } from "next"

import { listBundles } from "@lib/data/bundles"
import { getBaseURL } from "@lib/util/env"
import { SITE } from "@lib/site"
import { listCategories } from "@lib/data/categories"
import { getBanners, getPopularIds } from "@lib/data/kc"
import { getPills } from "@lib/data/promo-pills"
import { listProducts } from "@lib/data/products"
import { getRegion } from "@lib/data/regions"
import { getTagIds } from "@lib/data/tags"
import { getT } from "@lib/i18n/server"
import { getProductPrice } from "@lib/util/get-product-price"
import AllProducts from "@modules/home/components/all-products"
import BlogTeaser from "@modules/home/components/blog-teaser"
import CategoryBento from "@modules/home/components/category-bento"
import Hero, { pickHero } from "@modules/home/components/hero"
import ProductSection from "@modules/home/components/product-section"
import ProductPreview from "@modules/products/components/product-preview"
import ProductTabs, { type HomeTab } from "@modules/home/components/product-tabs"
import { TAB_ITEM, TAB_LIST } from "@modules/home/components/product-tabs/styles"
import PromoBanners from "@modules/home/components/promo-banners"
import WhyKeenCares, { QuickAnswers } from "@modules/home/components/why-keencares"
import { publicPath } from "@lib/util/country-path"
import { jsonLd } from "@lib/util/json-ld"

// Order: the hero, the category tiles, Top Products (the tabbed block: Trending, New arrivals, Best sellers, On sale), All products (the
// newest, with category chips), the Supplements, Sexual Wellness and Beauty shelves, Why KeenCares, the quick answers (FAQ),
// the blog and the footer. Admin banners can go after any of them.
const SHELVES = ["supplements", "sexual-wellness", "beauty"]
/** "All products": how many of the newest products (the ones Top Products does not already show) it holds, and the least that is worth a section */
const ALL_SIZE = 20
const MIN_ALL = 6
/** a category shelf needs at least this many products to be shown */
const MIN_SHELF = 3
/** a tab with fewer products than this is left out rather than shown thin */
const MIN_TAB = 3
/** products on a tab: two full rows on a wide screen */
const TAB_SIZE = 10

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
      .catch(() => ({ products: [], count: 0 }))

  const [tagIds, categories, pills] = await Promise.all([
    getTagIds(["best-seller", "trending"]),
    listCategories({ fields: "id,name,handle,description,rank,parent_category_id,metadata" }),
    getPills(t("Winter", "শীত")),
  ])

  const topCategories = categories
    .filter((c) => !c.parent_category_id)
    .sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0))

  // what the home page may show: in stock, with a photo, and not prescription-only. Intimate products (Sexual Wellness) stay out of the
  // mixed rows (hero, tabs) and appear only on their own shelf, which asks for them with `intimate`.
  const isShowable = (p: HttpTypes.StoreProduct, intimate: boolean) =>
    !!p.thumbnail &&
    p.metadata?.kc_restricted !== true &&
    p.metadata?.kc_restricted !== "true" &&
    (intimate || !p.categories?.some((c) => c.handle === "sexual-wellness")) &&
    !!p.variants?.some((v: any) => !v.manage_inventory || v.allow_backorder || (v.inventory_quantity ?? 0) > 0)
  const showable = (p: HttpTypes.StoreProduct) => isShowable(p, false)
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

  const [bestSellers, trending, newest, onSalePool, perCategory, bundles, banners] = await Promise.all([
    tagged("best-seller", 90),
    tagged("trending", 14),
    list({ limit: 30, order: "-created_at" }).then((r) => r.products),
    list({ limit: 100, order: "-created_at" }).then((r) => r.products),
    Promise.all(
      topCategories.map(async (c) => {
        const r = await list({ category_id: [c.id], limit: 16 })
        return { handle: c.handle, name: c.name, description: c.description, image: typeof c.metadata?.kc_image === "string" ? c.metadata.kc_image : "", heroImage: typeof c.metadata?.kc_hero_image === "string" ? c.metadata.kc_hero_image : "", products: r.products, count: r.count }
      })
    ),
    listBundles(countryCode),
    getBanners(),
  ])

  // a shelf leaves out what the tabs already show, unless that would leave it thin
  const seen = new Set([...bestSellers, ...trending].map((p) => p.id))
  const shelfProducts = <T extends { id: string }>(products: T[]) => {
    const fresh = products.filter((p) => !seen.has(p.id))
    return (fresh.length >= 4 ? fresh : products).slice(0, 8)
  }
  const heroPool = [...bestSellers, ...trending, ...newest, ...perCategory.flatMap((c) => c.products)]
  // the hero already features today's deal, so the shelves below skip it
  const heroLead = bestSellers.length + trending.length
  const { deal } = pickHero(heroPool, heroLead)
  const inHero = new Set([deal?.handle])
  const shelf = (ps: HttpTypes.StoreProduct[]) => ps.filter((p) => showable(p) && !inHero.has(p.handle)).slice(0, TAB_SIZE)


  const onSale = onSalePool
    .map((p) => ({ p, price: getProductPrice({ product: p }).cheapestPrice }))
    .filter((x) => x.price?.price_type === "sale")
    .sort((a, z) => (Number(z.price?.percentage_diff) || 0) - (Number(a.price?.percentage_diff) || 0))
    .map((x) => x.p)

  const shelves: (HomeTab & { products: HttpTypes.StoreProduct[] })[] = [
    { key: "trending", label: t("Trending", "জনপ্রিয়"), hint: t("What everyone is buying this week", "এই সপ্তাহে সবাই যা কিনছেন"), href: "/store", seeAll: t("See all products", "সব পণ্য দেখুন"), products: shelf(trending) },
    { key: "new", label: t("New arrivals", "নতুন এসেছে"), hint: t("Just landed on our shelf", "সবে আমাদের শেল্ফে এসেছে"), href: "/store?sortBy=created_at", seeAll: t("See all new arrivals", "সব নতুন পণ্য দেখুন"), products: shelf(newest) },
    { key: "best", hash: "best-sellers", label: t("Best sellers", "বেস্ট সেলার"), hint: t("What our customers reorder most", "ক্রেতারা যা বারবার কেনেন"), href: "/store", seeAll: t("See all best sellers", "সব বেস্ট সেলার দেখুন"), products: shelf(bestSellers) },
    { key: "sale", label: t("On sale", "অফারে"), hint: t("Original products at a lower price", "আসল পণ্য, কম দামে"), href: "/store", seeAll: t("See all offers", "সব অফার দেখুন"), products: shelf(onSale) },
  ].filter((x) => x.products.length >= MIN_TAB)

  // "All products": the newest showable products with the categories they are in (for the chips); the chips are the categories that have one
  // it leaves out what Top Products already shows (the same cards twice made the page long); only when that would leave it thin does it repeat them
  const inTabs = new Set(shelves.flatMap((x) => x.products.map((p) => p.id)))
  const unseen = newest.filter((p) => showable(p) && !inTabs.has(p.id))
  const allPool = (unseen.length >= MIN_ALL ? unseen : newest.filter(showable)).slice(0, ALL_SIZE)
  const allItems = allPool.map((p) => ({
    key: p.id,
    cats: (p.categories ?? []).map((c) => c.handle).filter((h): h is string => !!h),
    node: <ProductPreview product={p} hoverAdd />,
  }))
  const allChips = topCategories.filter((c) => allItems.some((i) => i.cats.includes(c.handle))).map((c) => ({ handle: c.handle, name: c.name }))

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

  // The cards of a Top Products tab that is not on screen yet, drawn when the shopper opens it. A server action may use plain values from
  // here only (the region id), never helper functions.
  const regionId = region.id
  async function tabCards(ids: string[]) {
    "use server"
    const wanted = ids.slice(0, 12)
    const { response } = await listProducts({ regionId, queryParams: { id: wanted, limit: wanted.length } })
    const byId = new Map(response.products.map((p) => [p.id, p]))
    return wanted
      .map((id) => byId.get(id))
      .filter((p): p is HttpTypes.StoreProduct => !!p)
      .map((p) => (
        <li key={p.id} className={TAB_ITEM}>
          <ProductPreview product={p} hoverAdd />
        </li>
      ))
  }

  // Promotional banners (Admin > Banners) can go after any section. There is deliberately no slot above the hero.
  const slot = (name: string) => <PromoBanners banners={banners.filter((b) => b.placement === name)} />
  // the other layouts: a thin strip, and headed grids of tiles (placements `app` and `pill` are for the phone app and the menu, never the page body)
  const only = (name: string) => banners.filter((b) => b.placement === name)

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(ld) }} />
      <Hero
        pool={heroPool}
        lead={heroLead}
        categories={perCategory}
        bundles={bundles}
        slides={banners.filter((b) => b.placement === "slide")}
        pills={pills}
      />
      {slot("after_hero")}
      <PromoBanners banners={only("strip")} layout="strip" />
      <PromoBanners banners={only("deals").slice(0, 4)} layout="grid" cols={4} scroll title={t("Deals you cannot miss", "এই অফারগুলো মিস করবেন না")} />
      <CategoryBento
        categories={perCategory.map((c) => ({
          name: c.name,
          handle: c.handle,
          count: c.count,
          image: c.image,
          images: c.products.map((p) => p.thumbnail).filter(Boolean) as string[],
        }))}
      />
      {slot("after_categories")}
      {shelves.length > 0 && (
        <ProductTabs
          id="best-sellers"
          title={t("Top Products", "সেরা পণ্য")}
          subtitle={t("Trending, new and best-selling originals in one place", "জনপ্রিয়, নতুন ও বেস্ট সেলার আসল পণ্য এক জায়গায়")}
          tabs={shelves.map(({ products, ...tab }) => ({ ...tab, ids: products.map((p) => p.id) }))}
          // only the first tab is drawn with the page; the others are drawn when opened (see ProductTabs)
          panels={{
            [shelves[0].key]: (
              <ul className={TAB_LIST}>
                {shelves[0].products.map((p, pi) => (
                  <li key={p.id} className={TAB_ITEM}>
                    <ProductPreview product={p} eager={pi < 5} hoverAdd />
                  </li>
                ))}
              </ul>
            ),
          }}
          loadTab={tabCards}
        />
      )}
      {slot("after_best_sellers")}
      {slot("after_trending")}
      {slot("after_new_arrivals")}
      {allItems.length >= MIN_ALL && (
        <AllProducts
          title={t("All products", "সব পণ্য")}
          allLabel={t("All", "সব")}
          moreLabel={t("Show more", "আরও দেখুন")}
          seeAllLabel={t("See all products", "সব পণ্য দেখুন")}
          groupLabel={t("Categories", "ক্যাটাগরি")}
          chips={allChips}
          items={allItems}
        />
      )}
      <PromoBanners banners={only("brands").slice(0, 6)} layout="grid" cols={3} phone={1} scroll tile="poster" title={t("Top brands and offers", "সেরা ব্র্যান্ড ও অফার")} />
      <PromoBanners banners={only("offers").slice(0, 4)} layout="grid" cols={4} scroll title={t("Limited time offers", "সীমিত সময়ের অফার")} />
      {/* the two shelves under All products: Sexual Wellness, then Beauty (every other category is in the tiles above and the nav) */}
      {SHELVES.map((handle) => perCategory.find((c) => c.handle === handle))
        .filter((c) => !!c && c.products.length >= MIN_SHELF)
        .map((c) => (
          <ProductSection key={c!.handle} title={c!.name} subtitle={c!.description || undefined} href={`/categories/${c!.handle}`} products={shelfProducts(c!.products.filter((p) => isShowable(p, true)))} layout="carousel" />
        ))}
      {slot("after_shelves")}
      <PromoBanners banners={only("concerns").slice(0, 8)} layout="grid" cols={only("concerns").length <= 6 ? 6 : 4} scroll title={t("Shop by concern", "সমস্যা অনুযায়ী কিনুন")} />
      <WhyKeenCares />
      {slot("after_why")}
      <QuickAnswers />
      {slot("after_faq")}
      <BlogTeaser />
      {slot("after_blog")}
    </>
  )
}
