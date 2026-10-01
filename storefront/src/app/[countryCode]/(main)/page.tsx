import { Metadata } from "next"

import { listBundles } from "@lib/data/bundles"
import { listCategories } from "@lib/data/categories"
import { listCollections } from "@lib/data/collections"
import { listProducts } from "@lib/data/products"
import { getRegion } from "@lib/data/regions"
import { getTagIds } from "@lib/data/tags"
import BlogTeaser from "@modules/home/components/blog-teaser"
import BrandMarquee from "@modules/home/components/brand-marquee"
import CategoryBento from "@modules/home/components/category-bento"
import Hero from "@modules/home/components/hero"
import NeedShelf from "@modules/home/components/need-shelf"
import ProductSection from "@modules/home/components/product-section"
import Stats from "@modules/home/components/stats"

export const metadata: Metadata = {
  title: "KeenCares | Original Healthcare, Supplements & Beauty in Bangladesh",
  description:
    "Buy original imported supplements, healthcare, beauty and baby care products online in Bangladesh. Cash on delivery all over the country.",
}

export default async function Home(props: { params: Promise<{ countryCode: string }> }) {
  const { countryCode } = await props.params
  const region = await getRegion(countryCode)
  if (!region) return null

  const list = (queryParams: Record<string, unknown>) =>
    listProducts({ regionId: region.id, queryParams })
      .then(({ response }) => response)
      .catch(() => ({ products: [], count: 0 }))

  const [tagIds, categories, { collections }] = await Promise.all([
    getTagIds(["best-seller", "trending"]),
    listCategories({ fields: "id,name,handle,description,rank,parent_category_id" }),
    listCollections({ fields: "id,handle,title", limit: "50" }),
  ])

  const topCategories = categories
    .filter((c) => !c.parent_category_id)
    .sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0))

  const [bestSellers, trending, newest, all, perCategory, bundles] = await Promise.all([
    tagIds["best-seller"] ? list({ tag_id: [tagIds["best-seller"]], limit: 10 }).then((r) => r.products) : [],
    tagIds["trending"] ? list({ tag_id: [tagIds["trending"]], limit: 12 }).then((r) => r.products) : [],
    list({ limit: 12, order: "-created_at" }).then((r) => r.products),
    list({ limit: 1, fields: "id" }),
    Promise.all(
      topCategories.map(async (c) => {
        const r = await list({ category_id: [c.id], limit: 8 })
        return { handle: c.handle, name: c.name, description: c.description, products: r.products, count: r.count }
      })
    ),
    listBundles(countryCode),
  ])

  const featured = bestSellers.length ? bestSellers : newest

  return (
    <>
      <Hero
        featured={featured}
        pool={[...bestSellers, ...trending, ...newest, ...perCategory.flatMap((c) => c.products)]}
        categories={perCategory}
        bundles={bundles}
      />
      <BrandMarquee brands={collections.map((c) => ({ title: c.title, handle: c.handle }))} />
      <ProductSection
        id="best-sellers"
        title="Best sellers"
        subtitle="What our customers reorder most"
        href="/store"
        products={featured}
      />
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
      <NeedShelf categories={perCategory} />
      <Stats products={all.count} brands={collections.length} />
      <ProductSection
        title="Trending now"
        subtitle="Popular picks this week"
        href="/store"
        products={trending}
        tone="dark"
        layout="carousel"
      />
      <ProductSection title="New arrivals" href="/store?sortBy=created_at" products={newest} layout="carousel" />
      <BlogTeaser />
    </>
  )
}
