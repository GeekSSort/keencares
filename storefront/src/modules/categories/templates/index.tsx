import { notFound } from "next/navigation"
import { Suspense } from "react"

import InteractiveLink from "@modules/common/components/interactive-link"
import SkeletonProductGrid from "@modules/skeletons/templates/skeleton-product-grid"
import RefinementList from "@modules/store/components/refinement-list"
import { SortOptions } from "@modules/store/components/refinement-list/sort-products"
import PaginatedProducts from "@modules/store/templates/paginated-products"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { HttpTypes } from "@medusajs/types"
import { themeFor } from "@lib/util/category-theme"
import { listProducts } from "@lib/data/products"
import { LargeTitle } from "@modules/mobile/list"
import MobileSortBar from "@modules/store/components/refinement-list/mobile-sort-bar"

export default async function CategoryTemplate({
  category,
  sortBy,
  page,
  countryCode,
}: {
  category: HttpTypes.StoreProductCategory
  sortBy?: SortOptions
  page?: string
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

  return (
    <>
    {/* Phone: large title (the top bar has the back button) */}
    <LargeTitle
      title={category.name}
      sub={count != null ? `${count} ${count === 1 ? "product" : "products"}` : undefined}
    />
    {/* Desktop: colour-block banner in the category's colour */}
    <section className="hidden border-b-2 border-blk-ink small:block" style={{ background: theme.bg, color: theme.fg }}>
      <div className="content-container py-12 small:py-16">
        {parents.length > 0 && (
          <p className="mb-3 text-[14px] font-bold opacity-80">
            {parents.map((p) => (
              <LocalizedClientLink key={p.id} href={`/categories/${p.handle}`} className="mr-2 hover:underline">
                {p.name} /
              </LocalizedClientLink>
            ))}
          </p>
        )}
        <h1 className="kc-shout text-[64px] small:text-[128px] motion-safe:animate-kc-fade-up" data-testid="category-page-title">
          {category.name}
        </h1>
        {category.description && (
          <p className="mt-4 max-w-prose text-[17px] font-medium opacity-85">{category.description}</p>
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
      />
      <RefinementList sortBy={sort} data-testid="sort-by-container" />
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
            countryCode={countryCode}
          />
        </Suspense>
      </div>
    </div>
  </>
  )
}
