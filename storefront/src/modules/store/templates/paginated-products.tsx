import { SITE } from "@lib/site"
import { getT } from "@lib/i18n/server"
import { listProductsWithSort } from "@lib/data/products"
import { getRegion } from "@lib/data/regions"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import ProductPreview from "@modules/products/components/product-preview"
import { Pagination } from "@modules/store/components/pagination"
import { SortOptions } from "@modules/store/components/refinement-list/sort-products"

const PRODUCT_LIMIT = 12

type PaginatedProductsParams = {
  limit: number
  collection_id?: string[]
  category_id?: string[]
  tag_id?: string[]
  id?: string[]
  order?: string
  q?: string
}

export default async function PaginatedProducts({
  sortBy,
  page,
  collectionId,
  categoryId,
  tagId,
  productsIds,
  q,
  countryCode,
}: {
  sortBy?: SortOptions
  page: number
  collectionId?: string
  categoryId?: string
  tagId?: string
  productsIds?: string[]
  q?: string
  countryCode: string
}) {
  const t = await getT()
  const queryParams: PaginatedProductsParams = {
    limit: 12,
  }

  if (collectionId) {
    queryParams["collection_id"] = [collectionId]
  }

  if (categoryId) {
    queryParams["category_id"] = [categoryId]
  }

  if (tagId) {
    queryParams["tag_id"] = [tagId]
  }

  if (q) {
    queryParams["q"] = q
  }

  if (productsIds) {
    queryParams["id"] = productsIds
  }

  if (sortBy === "created_at") {
    queryParams["order"] = "created_at"
  }

  const region = await getRegion(countryCode)

  if (!region) {
    return null
  }

  const {
    response: { products, count },
  } = await listProductsWithSort({
    page,
    queryParams,
    sortBy,
    countryCode,
  })

  const totalPages = Math.ceil(count / PRODUCT_LIMIT)

  if (!products.length) {
    // a page number past the end still has products behind it; anything else is a real "nothing here"
    const pastEnd = count > 0
    return (
      <div className="w-full rounded-[28px] border-2 border-blk-ink bg-blk-paper p-6 small:p-10" data-testid="products-empty">
        <h2 className="kc-shout text-[32px] leading-none small:text-[44px]">
          {pastEnd ? t("No more products on this page", "এই পাতায় আর পণ্য নেই") : q ? t(`Nothing found for “${q}”`, `“${q}” খুঁজে কিছু পাওয়া যায়নি`) : t("Nothing here yet", "এখানে এখনো কিছু নেই")}
        </h2>
        <p className="mt-3 max-w-[52ch] text-[16px] text-blk-ink/80">
          {pastEnd
            ? t("This list is shorter than that page number.", "এই তালিকায় এত পাতা নেই।")
            : q
              ? t(
                  "Check the spelling, try the brand name or a shorter word. If we don't stock it, call us and we will try to get it for you.",
                  "বানান দেখে নিন, ব্র্যান্ডের নাম বা ছোট শব্দ দিয়ে খুঁজুন। আমাদের কাছে না থাকলে কল করুন, আমরা এনে দেওয়ার চেষ্টা করব।"
                )
              : t("No products match this filter right now.", "এই ফিল্টারে এখন কোনো পণ্য নেই।")}
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <LocalizedClientLink href="/store" className="inline-flex h-12 items-center rounded-full border-2 border-blk-ink bg-blk-ink px-6 text-[16px] font-bold text-white">
            {t("See all products", "সব পণ্য দেখুন")}
          </LocalizedClientLink>
          <a href={`tel:${SITE.phone}`} className="inline-flex h-12 items-center rounded-full border-2 border-blk-ink bg-white px-6 text-[16px] font-bold text-blk-ink">
            {t("Call", "কল করুন")} {SITE.phoneDisplay}
          </a>
        </div>
      </div>
    )
  }

  return (
    <>
      <h2 className="sr-only">{t("Products", "পণ্য")}</h2>
      <ul
        className="grid grid-cols-2 w-full small:grid-cols-3 medium:grid-cols-4 gap-x-3 gap-y-6 small:gap-x-6 small:gap-y-10"
        data-testid="products-list"
      >
        {products.map((p, i) => {
          return (
            <li key={p.id} className="flex min-w-0">
              <ProductPreview product={p} region={region} eager={i < 4} />
            </li>
          )
        })}
      </ul>
      {totalPages > 1 && (
        <Pagination
          data-testid="product-pagination"
          page={page}
          totalPages={totalPages}
        />
      )}
    </>
  )
}
