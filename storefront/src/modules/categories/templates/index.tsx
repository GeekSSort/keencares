import { notFound } from "next/navigation"

import { listCollections } from "@lib/data/collections"
import { listEveryProduct } from "@lib/data/products"
import { getT } from "@lib/i18n/server"
import { toCatalogItem } from "@lib/util/catalog-item"
import { publicPath } from "@lib/util/country-path"
import { getBaseURL } from "@lib/util/env"
import { jsonLd } from "@lib/util/json-ld"
import type { CatalogSort } from "@lib/util/catalog"
import { themeFor } from "@lib/util/category-theme"
import { HttpTypes } from "@medusajs/types"
import Catalog from "@modules/catalog/catalog"
import CatalogHero from "@modules/catalog/hero"
import { categoryCatalogTheme, themeStyle } from "@modules/catalog/theme"

/** an old `?sortBy=` link keeps working: the names the shop's old sort menu used */
const SORTS: Record<string, CatalogSort> = { created_at: "new", price_asc: "price_asc", price_desc: "price_desc" }

/**
 * A category page: the shared catalogue page (`modules/catalog`), the same one the Winter page uses, in the category's colour. The
 * hero says what the category is; the catalogue below has the filter sidebar, sort, grid / list and the phone sheets. All the
 * category's products are loaded and filtered in the browser, so there are no page numbers.
 */
export default async function CategoryTemplate({
  category,
  sortBy,
  brand,
  countryCode,
}: {
  category: HttpTypes.StoreProductCategory
  sortBy?: string
  brand?: string
  countryCode: string
}) {
  if (!category || !countryCode) notFound()
  const t = await getT()
  const theme = themeFor(category.handle)

  const parents = [] as HttpTypes.StoreProductCategory[]
  for (let c = category; c.parent_category; c = c.parent_category) parents.push(c.parent_category)

  const products = await listEveryProduct({ countryCode, queryParams: { category_id: [category.id] } }).catch(() => [] as HttpTypes.StoreProduct[])
  const rows = products.map((p) => toCatalogItem(p))
  const items = rows.map((r) => r.item)
  const sale = Math.round(Math.max(0, ...rows.map((r) => r.saving)))

  // an old `?brand=` link: the brand (a collection) is a filter now
  const brandHandle = brand ? await listCollections({ fields: "id,handle", limit: "100" }).then(({ collections }) => collections.find((c) => c.handle === brand)?.handle).catch(() => undefined) : undefined

  // search engines: this page is a list of products (the first 24 are named; the sitemap reaches the rest)
  const origin = getBaseURL().replace(/\/$/, "")
  const url = (path: string) => `${origin}${publicPath(countryCode, path)}`
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        name: category.name,
        url: url(`/categories/${category.handle}`),
        ...(category.description ? { description: category.description } : {}),
        mainEntity: {
          "@type": "ItemList",
          numberOfItems: items.length,
          itemListElement: items.slice(0, 24).map((i, n) => ({ "@type": "ListItem", position: n + 1, url: url(`/products/${i.handle}`), name: i.title })),
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [...[...parents].reverse(), category].map((c, n) => ({ "@type": "ListItem", position: n + 1, name: c.name, item: url(`/categories/${c.handle}`) })),
      },
    ],
  }

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(ld) }} />
      <CatalogHero
        countryCode={countryCode}
        crumbs={[...[...parents].reverse().map((p) => ({ label: p.name, href: `/categories/${p.handle}` })), { label: category.name, href: `/categories/${category.handle}` }]}
        title={category.name}
        blurb={category.description}
        count={items.length}
        sale={sale}
        images={items.filter((i) => i.thumbnail).slice(0, 3).map((i) => ({ src: i.thumbnail!, alt: i.title }))}
        bg={theme.bg}
        fg={theme.fg}
        links={(category.category_children ?? []).map((c) => ({ href: `/categories/${c.handle}`, label: c.name }))}
      />
      <Catalog
        key={category.id}
        items={items}
        initialBrands={brandHandle ? [brandHandle] : []}
        initialSort={SORTS[sortBy ?? ""] ?? "new"}
        theme={themeStyle(categoryCatalogTheme(category.handle))}
        testId="category-container"
        text={{
          title: category.name,
          crumbHref: "/store",
          crumbHint: t("See every product", "সব পণ্য দেখুন"),
          empty: t("No products match these filters.", "এই ফিল্টারে কোনো পণ্য নেই।"),
          done: t("That's all {n} products", "এই {n}টিই পণ্য"),
        }}
      />
    </>
  )
}
