import { notFound } from "next/navigation"
import { Suspense } from "react"

import InteractiveLink from "@modules/common/components/interactive-link"
import SkeletonProductGrid from "@modules/skeletons/templates/skeleton-product-grid"
import { getT } from "@lib/i18n/server"
import RefinementList from "@modules/store/components/refinement-list"
import { SortOptions } from "@modules/store/components/refinement-list/sort-products"
import PaginatedProducts from "@modules/store/templates/paginated-products"
import { HttpTypes } from "@medusajs/types"
import { themeFor } from "@lib/util/category-theme"
import { listCollections } from "@lib/data/collections"
import { listProducts } from "@lib/data/products"
import { LargeTitle } from "@modules/mobile/list"
import Breadcrumbs from "@modules/common/components/breadcrumbs"
import MobileSortBar from "@modules/store/components/refinement-list/mobile-sort-bar"

export default async function CategoryTemplate({
  category,
  sortBy,
  page,
  brand,
  countryCode,
}: {
  category: HttpTypes.StoreProductCategory
  sortBy?: SortOptions
  page?: string
  brand?: string
  countryCode: string
}) {
  const pageNumber = page ? parseInt(page) : 1
  const sort = sortBy || "created_at"

  if (!category || !countryCode) notFound()

  const parents = [] as HttpTypes.StoreProductCategory[]

  const getParents = (category: HttpTypes.StoreProductCategory) => {
    if (category.parent_category) {
      parents.push(category.parent_category)
      getParents(category.parent_category)
    }
  }

  getParents(category)
  const theme = themeFor(category.handle)

  // product count for the phone large title
  const count = await listProducts({ countryCode, queryParams: { category_id: [category.id], limit: 1, fields: "id" } })
    .then(({ response }) => response.count)
    .catch(() => null)
  const children = category.category_children ?? []
  // brands that actually have products in this category
  const brands = await listProducts({ countryCode, queryParams: { category_id: [category.id], limit: 100, fields: "id,*collection" } })
    .then(({ response }) => {
      const seen = new Map<string, string>()
      response.products.forEach((p) => p.collection && seen.set(p.collection.handle, p.collection.title))
      return Array.from(seen, ([handle, title]) => ({ handle, title })).sort((a, b) => a.title.localeCompare(b.title))
    })
    .catch(() => [])
  const activeBrand = brands.length ? await listCollections({ fields: "id,handle", limit: "100" }).then(({ collections }) => collections.find((c) => c.handle === brand)).catch(() => undefined) : undefined

  const t = await getT()

  return (
    <>
    <div className="content-container pt-3 small:hidden [&_ol]:justify-center">
      <Breadcrumbs countryCode={countryCode} items={[...[...parents].reverse().map((p) => ({ label: p.name, href: `/categories/${p.handle}` })), { label: category.name, href: `/categories/${category.handle}` }]} />
    </div>
    {/* Phone: large title (the top bar has the back button) */}
    <LargeTitle
      title={category.name}
      sub={count != null ? t(`${count} ${count === 1 ? "product" : "products"}`, `${count}টি পণ্য`) : undefined}
    />
    {/* Desktop: colour-block banner in the category's colour */}
    <section className="hidden border-b-2 border-blk-ink small:block" style={{ background: theme.bg, color: theme.fg }}>
      <div className="content-container py-12 small:py-16">
        <Breadcrumbs schema={false} className="mb-3 !text-inherit [&_[aria-current]]:!text-inherit [&_a:hover]:!text-inherit" countryCode={countryCode} items={[...[...parents].reverse().map((p) => ({ label: p.name, href: `/categories/${p.handle}` })), { label: category.name, href: `/categories/${category.handle}` }]} />
        {/* not an <h1>: the phone title above is the page's one <h1>; this is the same title for wide screens */}
        <p role="heading" aria-level={1} className="kc-shout text-[64px] small:text-[128px] motion-safe:animate-kc-fade-up" data-testid="category-page-title">
          {category.name}
        </p>
        {category.description && (
          <p className="mt-4 max-w-prose text-[16px] font-medium">{category.description}</p>
        )}
      </div>
    </section>
    <div
      className="flex flex-col small:flex-row small:items-start pb-6 small:py-6 content-container"
      data-testid="category-container"
    >
      <MobileSortBar
        sortBy={sort}
        links={children.map((c) => ({ href: `/categories/${c.handle}`, label: c.name }))}
        brands={brands}
        activeBrand={activeBrand?.handle}
      />
      <RefinementList sortBy={sort} brands={brands} activeBrand={activeBrand?.handle} data-testid="sort-by-container" />
      <div className="w-full">
        {category.category_children && (
          <div className="mb-8 hidden text-base-large small:block">
            <ul className="grid grid-cols-1 gap-2">
              {category.category_children?.map((c) => (
                <li key={c.id}>
                  <InteractiveLink href={`/categories/${c.handle}`}>
                    {c.name}
                  </InteractiveLink>
                </li>
              ))}
            </ul>
          </div>
        )}
        <Suspense
          fallback={
            <SkeletonProductGrid
              numberOfProducts={category.products?.length ?? 8}
            />
          }
        >
          <PaginatedProducts
            sortBy={sort}
            page={pageNumber}
            categoryId={category.id}
            collectionId={activeBrand?.id}
            countryCode={countryCode}
          />
        </Suspense>
      </div>
    </div>
  </>
  )
}
