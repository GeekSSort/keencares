import { notFound } from "next/navigation"

import { getDisplay } from "@lib/data/kc"
import { listCollections } from "@lib/data/collections"
import { listEveryProduct } from "@lib/data/products"
import { getT } from "@lib/i18n/server"
import { toCatalogItem } from "@lib/util/catalog-item"
import { publicPath } from "@lib/util/country-path"
import { getBaseURL } from "@lib/util/env"
import { jsonLd } from "@lib/util/json-ld"
import type { CatalogSort } from "@lib/util/catalog"
import { themeFor } from "@lib/util/category-theme"
import { shopSubcategories } from "@lib/util/subcategories"
import { HttpTypes } from "@medusajs/types"
import Catalog from "@modules/catalog/catalog"
import CatalogHero from "@modules/catalog/hero"
import HubInfo from "@modules/catalog/hub-info"
import { brandsOf } from "@lib/util/brands"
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
  const [t, display] = await Promise.all([getT(), getDisplay()])
  const theme = themeFor(category.handle)

  const parents = [] as HttpTypes.StoreProductCategory[]
  for (let c = category; c.parent_category; c = c.parent_category) parents.push(c.parent_category)

  // a category shows its own products and those of its subcategories (one level down); the subcategories are the "Product type"
  // filter, so a shopper can narrow to one of them without leaving the page
  // a hidden subcategory is not named on the page, though its products still belong to the category
  const children = shopSubcategories(category.category_children)
  const childHandles = new Set(children.map((c) => c.handle))
  const kinds = children.map((c) => ({ key: c.handle, en: c.name, bn: c.name }))
  const products = await listEveryProduct({ countryCode, queryParams: { category_id: [category.id, ...(category.category_children ?? []).map((c) => c.id)] } }) // no `.catch`: a failed list is an error page (never cached, reported), not an empty category
  const rows = products.map((p) => toCatalogItem(p, () => (p.categories ?? []).map((c) => c.handle).filter((h) => childHandles.has(h))))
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
        links={children.map((c) => ({ href: `/categories/${c.handle}`, label: c.name }))}
      />
      <Catalog listId={`cat_${category.handle}`}
        key={category.id}
        items={items}
        kinds={kinds}
        initialBrands={brandHandle ? [brandHandle] : []}
        initialSort={SORTS[sortBy ?? ""] ?? "new"}
        theme={themeStyle(categoryCatalogTheme(category.handle))}
        testId="category-container"
        mark={display.photo_mark}
        text={{
          title: category.name,
          crumbHref: "/store",
          crumbHint: t("See every product", "সব পণ্য দেখুন"),
          empty: t("No products match these filters.", "এই ফিল্টারে কোনো পণ্য নেই।"),
          done: t("That's all {n} products", "এই {n}টিই পণ্য"),
        }}
      />
      <HubInfo
        name={category.name}
        items={items}
        related={brandsOf(products).slice(0, 12).map((b) => ({ href: `/collections/${b.handle}`, label: b.title, n: products.filter((p) => p.collection?.handle === b.handle).length }))}
        relatedLabel={t("Popular brands in this category", "এই ক্যাটাগরির জনপ্রিয় ব্র্যান্ড")}
      />
    </>
  )
}
