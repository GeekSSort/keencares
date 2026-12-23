import { getDisplay } from "@lib/data/kc"
import { listEveryProduct } from "@lib/data/products"
import { getT } from "@lib/i18n/server"
import { toCatalogItem } from "@lib/util/catalog-item"
import type { CatalogSort } from "@lib/util/catalog"
import { themeFor } from "@lib/util/category-theme"
import { shopSubcategories } from "@lib/util/subcategories"
import { HttpTypes } from "@medusajs/types"
import Catalog from "@modules/catalog/catalog"
import CatalogHero from "@modules/catalog/hero"
import HubInfo from "@modules/catalog/hub-info"
import { categoryCatalogTheme, themeStyle } from "@modules/catalog/theme"

/** an old `?sortBy=` link keeps working: the names the shop's old sort menu used */
const SORTS: Record<string, CatalogSort> = { created_at: "new", price_asc: "price_asc", price_desc: "price_desc" }

/**
 * A brand page (a Medusa collection): the same shared catalogue page the categories and Winter use, so a brand has the filters, sort, grid and
 * list, the phone sheets and a hero, then the summary and questions under the products. All the brand's products are loaded and filtered in
 * the browser, so there are no page numbers.
 */
export default async function CollectionTemplate({
  sortBy,
  collection,
  countryCode,
}: {
  sortBy?: string
  collection: HttpTypes.StoreCollection
  /** an old `?page=` link: the list has no pages now */
  page?: string
  countryCode: string
}) {
  const [t, display] = await Promise.all([getT(), getDisplay()])
  const products = await listEveryProduct({ countryCode, queryParams: { collection_id: [collection.id] } })
  const rows = products.map((p) => toCatalogItem(p))
  const items = rows.map((r) => r.item)
  const sale = Math.round(Math.max(0, ...rows.map((r) => r.saving)))
  const theme = themeFor(undefined)

  // the categories this brand's products are in, most products first: links a shopper (and a search engine) can follow from the brand.
  // a product still names a hidden category it is in, and that page is a 404, so the hidden ones are left out
  const byCategory = new Map<string, { handle: string; name: string; n: number }>()
  for (const p of products) for (const c of shopSubcategories(p.categories)) {
    if (!c.name) continue
    byCategory.set(c.handle, { handle: c.handle, name: c.name, n: (byCategory.get(c.handle)?.n ?? 0) + 1 })
  }
  const categories = [...byCategory.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)).slice(0, 12)

  return (
    <>
      <CatalogHero
        countryCode={countryCode}
        crumbs={[{ label: collection.title, href: `/collections/${collection.handle}` }]}
        title={collection.title}
        blurb={t(`Original ${collection.title} products in Bangladesh, with cash on delivery.`, `বাংলাদেশে ${collection.title}-এর আসল পণ্য, ক্যাশ অন ডেলিভারিতে।`)}
        count={items.length}
        sale={sale}
        images={items.filter((i) => i.thumbnail).slice(0, 3).map((i) => ({ src: i.thumbnail!, alt: i.title }))}
        bg={theme.bg}
        fg={theme.fg}
      />
      <Catalog
        listId={`brand_${collection.handle}`}
        key={collection.id}
        items={items}
        kinds={[]}
        initialBrands={[]}
        initialSort={SORTS[sortBy ?? ""] ?? "new"}
        theme={themeStyle(categoryCatalogTheme(undefined))}
        testId="category-container"
        mark={display.photo_mark}
        text={{
          title: collection.title,
          crumbHref: "/store",
          crumbHint: t("See every product", "সব পণ্য দেখুন"),
          empty: t("No products match these filters.", "এই ফিল্টারে কোনো পণ্য নেই।"),
          done: t("That's all {n} products", "এই {n}টিই পণ্য"),
        }}
      />
      <HubInfo
        name={collection.title}
        items={items}
        related={categories.map((c) => ({ href: `/categories/${c.handle}`, label: c.name, n: c.n }))}
        relatedLabel={t(`${collection.title} by category`, `ক্যাটাগরি অনুযায়ী ${collection.title}`)}
      />
    </>
  )
}
