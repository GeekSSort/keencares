import { Metadata } from "next"

import { listBundles } from "@lib/data/bundles"
import { getBaseURL } from "@lib/util/env"
import { SITE } from "@lib/site"
import { listCategories } from "@lib/data/categories"
import { getBanners, getHomeHighlights } from "@lib/data/kc"
import { listProducts } from "@lib/data/products"
import { getRegion } from "@lib/data/regions"
import { getTagIds } from "@lib/data/tags"
import { getT } from "@lib/i18n/server"
import BlogTeaser from "@modules/home/components/blog-teaser"
import CategoryBento from "@modules/home/components/category-bento"
import Hero, { pickHero } from "@modules/home/components/hero"
import OrderStory from "@modules/home/components/order-story"
import ProductSection from "@modules/home/components/product-section"
import PromoBanners from "@modules/home/components/promo-banners"
import ReviewHighlights from "@modules/home/components/review-highlights"
import WhyKeenCares, { QuickAnswers } from "@modules/home/components/why-keencares"

// Order follows the buying argument: products, then proof (why us, reviews), then more products, then the last
// objections (how it arrives, questions). Trust used to sit below twelve screens of shelves, where few visitors reach.
const SHELVES = ["supplements", "beauty"]

export const metadata: Metadata = {
  title: { absolute: "KeenCares | Original Healthcare, Supplements & Beauty in Bangladesh" },
  description:
    "Buy original imported supplements, healthcare, beauty and baby care products online in Bangladesh. Cash on delivery all over the country.",
  alternates: { canonical: `/${process.env.NEXT_PUBLIC_DEFAULT_REGION || "bd"}` },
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

  const [tagIds, categories] = await Promise.all([
    getTagIds(["best-seller", "trending"]),
    listCategories({ fields: "id,name,handle,description,rank,parent_category_id" }),
  ])

  const topCategories = categories
    .filter((c) => !c.parent_category_id)
    .sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0))

  const [bestSellers, trending, newest, perCategory, bundles, highlights, banners] = await Promise.all([
    tagIds["best-seller"] ? list({ tag_id: [tagIds["best-seller"]], limit: 10 }).then((r) => r.products) : [],
    tagIds["trending"] ? list({ tag_id: [tagIds["trending"]], limit: 12 }).then((r) => r.products) : [],
    list({ limit: 12, order: "-created_at" }).then((r) => r.products),
    Promise.all(
      topCategories.map(async (c) => {
        const r = await list({ category_id: [c.id], limit: 16 })
        return { handle: c.handle, name: c.name, description: c.description, products: r.products, count: r.count }
      })
    ),
    listBundles(countryCode),
    getHomeHighlights(),
    getBanners(),
  ])

  const featured = bestSellers.length ? bestSellers : newest
  // a shelf leaves out what Best sellers and Trending already show, unless that would leave it thin
  const seen = new Set([...bestSellers, ...trending].map((p) => p.id))
  const shelfProducts = <T extends { id: string }>(products: T[]) => {
    const fresh = products.filter((p) => !seen.has(p.id))
    return (fresh.length >= 4 ? fresh : products).slice(0, 8)
  }
  const heroPool = [...bestSellers, ...trending, ...newest, ...perCategory.flatMap((c) => c.products)]
  // the hero already features today's deal, so the rails below skip it
  const heroLead = bestSellers.length + trending.length
  const { deal } = pickHero(heroPool, heroLead)
  const inHero = new Set([deal?.handle])
  const bestSellerRail = featured.filter((p) => !inHero.has(p.handle))

  const base = getBaseURL()
  const ld = [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      "@id": `${base}/#org`,
      name: SITE.name,
      url: base,
      logo: `${base}/keencares-logo.svg`,
      sameAs: [SITE.facebook, SITE.instagram].filter(Boolean),
      contactPoint: [{ "@type": "ContactPoint", telephone: SITE.phone, email: SITE.email, contactType: "customer service", areaServed: "BD", availableLanguage: ["en", "bn"] }],
      address: { "@type": "PostalAddress", streetAddress: SITE.address, addressCountry: "BD" },
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      "@id": `${base}/#website`,
      url: `${base}/${countryCode}`,
      name: SITE.name,
      publisher: { "@id": `${base}/#org` },
      potentialAction: { "@type": "SearchAction", target: `${base}/${countryCode}/store?q={search_term_string}`, "query-input": "required name=search_term_string" },
    },
  ]

  // Promotional banners (Admin > Banners) can go after any section. There is deliberately no slot above the hero.
  const slot = (name: string) => <PromoBanners banners={banners.filter((b) => b.placement === name)} />

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <Hero
        pool={heroPool}
        lead={heroLead}
        categories={perCategory}
        bundles={bundles}
      />
      {slot("after_hero")}
      <ProductSection
        id="best-sellers"
        title={t("Best sellers", "বেস্ট সেলার")}
        subtitle={t("What our customers reorder most", "ক্রেতারা যা বারবার কেনেন")}
        href="/store"
        products={bestSellerRail}
        layout="carousel"
      />
      {slot("after_best_sellers")}
      <WhyKeenCares />
      {slot("after_why")}
      <CategoryBento
        categories={perCategory
          .filter((c) => c.count > 0)
          .map((c) => ({
            name: c.name,
            handle: c.handle,
            count: c.count,
            images: c.products.map((p) => p.thumbnail).filter(Boolean) as string[],
          }))}
      />
      {slot("after_categories")}
      <ReviewHighlights reviews={highlights.reviews} videos={highlights.videos} />
      {slot("after_reviews")}
      <ProductSection
        title={t("Trending now", "এখন জনপ্রিয়")}
        subtitle={t("Popular picks this week", "এই সপ্তাহে সবাই যা কিনছেন")}
        href="/store"
        products={trending}
        tone="dark"
        layout="carousel"
        autoplay
      />
      {slot("after_trending")}
      {/* only the two widest ranges get a shelf; every category is still in the tiles above and the nav */}
      {SHELVES.map((handle) => perCategory.find((c) => c.handle === handle))
        .filter((c) => !!c && c.products.length >= 4)
        .map((c) => (
          <ProductSection key={c!.handle} title={c!.name} subtitle={c!.description || undefined} href={`/categories/${c!.handle}`} products={shelfProducts(c!.products)} layout="carousel" />
        ))}
      {slot("after_shelves")}
      <OrderStory />
      {slot("after_order_story")}
      <ProductSection title={t("New arrivals", "নতুন এসেছে")} href="/store?sortBy=created_at" products={newest} layout="carousel" />
      {slot("after_new_arrivals")}
      <QuickAnswers />
      {slot("after_faq")}
      <BlogTeaser />
      {slot("after_blog")}
    </>
  )
}
