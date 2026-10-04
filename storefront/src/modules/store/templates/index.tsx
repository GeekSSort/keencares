import { Suspense } from "react"

import SkeletonProductGrid from "@modules/skeletons/templates/skeleton-product-grid"
import RefinementList from "@modules/store/components/refinement-list"
import { SortOptions } from "@modules/store/components/refinement-list/sort-products"

import { listCategories } from "@lib/data/categories"
import { listCollections } from "@lib/data/collections"
import { listProducts } from "@lib/data/products"
import { getT } from "@lib/i18n/server"
import { LargeTitle } from "@modules/mobile/list"
import MobileSortBar from "@modules/store/components/refinement-list/mobile-sort-bar"

import PaginatedProducts from "./paginated-products"

const StoreTemplate = async ({
  sortBy,
  page,
  q,
  brand,
  countryCode,
}: {
  sortBy?: SortOptions
  page?: string
  q?: string
  brand?: string
  countryCode: string
}) => {
  const pageNumber = page ? parseInt(page) : 1
  const sort = sortBy || "created_at"
  const t = await getT()
  const title = q ? t(`Results for “${q}”`, `“${q}” খুঁজে যা পাওয়া গেছে`) : t("All products", "সব পণ্য")

  // phone: product count under the large title + category chips
  const [count, categories, { collections }] = await Promise.all([
    listProducts({ countryCode, queryParams: { limit: 1, fields: "id", ...(q ? { q } : {}) } })
      .then(({ response }) => response.count)
      .catch(() => null),
    q
      ? Promise.resolve([])
      : listCategories({ fields: "id,name,handle,rank,parent_category_id" }).catch(() => []),
    listCollections({ fields: "id,handle,title", limit: "100" }).catch(() => ({ collections: [], count: 0 })),
  ])
  const brands = collections.map((c) => ({ handle: c.handle, title: c.title })).sort((a, b) => a.title.localeCompare(b.title))
  const activeBrand = collections.find((c) => c.handle === brand)
  const chips = categories
    .filter((c) => !c.parent_category_id)
    .sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0))
    .map((c) => ({ href: `/categories/${c.handle}`, label: c.name }))

  return (
    <>
    <LargeTitle
      title={<span className="line-clamp-2 break-words">{title}</span>}
      sub={count != null ? t(`${count} ${count === 1 ? "product" : "products"}`, `${count}টি পণ্য`) : undefined}
    />
    <div
      className="flex flex-col small:flex-row small:items-start pb-6 small:py-6 content-container"
      data-testid="category-container"
    >
      <MobileSortBar sortBy={sort} links={chips} brands={brands} activeBrand={activeBrand?.handle} />
      <RefinementList sortBy={sort} brands={brands} activeBrand={activeBrand?.handle} />
      <div className="w-full">
        <div className="mb-8 hidden small:block">
          {/* not an <h1>: the phone title above is the page's one <h1>; this is the same title for wide screens */}
          <p role="heading" aria-level={1}
            className="kc-shout text-[56px] small:text-[96px] text-blk-ink"
            data-testid="store-page-title"
          >
            {title}
          </p>
        </div>
        <Suspense fallback={<SkeletonProductGrid />}>
          <PaginatedProducts
            sortBy={sort}
            page={pageNumber}
            q={q}
            collectionId={activeBrand?.id}
            countryCode={countryCode}
          />
        </Suspense>
      </div>
    </div>
    </>
  )
}

export default StoreTemplate
