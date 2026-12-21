import { getShopDetails } from "@lib/data/kc"
import { getT } from "@lib/i18n/server"
import { listProductsWithSort } from "@lib/data/products"
import { getRegion } from "@lib/data/regions"
import InfiniteList from "@modules/common/components/infinite-list"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Suggestions from "@modules/common/components/suggestions"
import { pillClass } from "@modules/common/components/pill"
import ProductPreview from "@modules/products/components/product-preview"
import { SortOptions } from "@modules/store/components/refinement-list/sort-products"

/** products drawn at once, and added each time the shopper reaches the bottom */
const PRODUCT_LIMIT = 12

type ProductListParams = {
  limit: number
  collection_id?: string[]
  category_id?: string[]
  tag_id?: string[]
  id?: string[]
  order?: string
  q?: string
}

const GRID = "grid w-full grid-cols-2 gap-x-3 gap-y-6 small:grid-cols-3 small:gap-x-6 small:gap-y-10 medium:grid-cols-4"

/**
 * A product list with no pages: the first batch is drawn here, the rest load as the shopper scrolls (see `InfiniteList`). The old
 * `page` prop is still accepted so the pages that pass it keep working, but it is ignored: an old `?page=2` link opens the list from
 * the top.
 */
export default async function PaginatedProducts({
  sortBy,
  collectionId,
  categoryId,
  tagId,
  productsIds,
  q,
  countryCode,
}: {
  sortBy?: SortOptions
  /** ignored: there are no pages any more */
  page?: number
  collectionId?: string
  categoryId?: string
  tagId?: string
  productsIds?: string[]
  q?: string
  countryCode: string
}) {
  const t = await getT()
  const shop = await getShopDetails()
  const queryParams: ProductListParams = { limit: PRODUCT_LIMIT }
  if (collectionId) queryParams["collection_id"] = [collectionId]
  if (categoryId) queryParams["category_id"] = [categoryId]
  if (tagId) queryParams["tag_id"] = [tagId]
  if (q) queryParams["q"] = q
  if (productsIds) queryParams["id"] = productsIds
  if (sortBy === "created_at") queryParams["order"] = "created_at"

  const region = await getRegion(countryCode)
  if (!region) return null

  const {
    response: { products, count },
  } = await listProductsWithSort({ page: 1, queryParams, sortBy, countryCode })

  if (!products.length) {
    return (
      <div className="kc-light w-full rounded-[28px] bg-blk-sage p-6 text-blk-ink small:p-10" data-testid="products-empty">
        <h2 className="kc-shout text-[32px] leading-none text-blk-deep small:text-[44px]">
          {q ? t(`Nothing found for “${q}”`, `“${q}” খুঁজে কিছু পাওয়া যায়নি`) : t("Nothing here yet", "এখানে এখনো কিছু নেই")}
        </h2>
        <p className="mt-3 max-w-[52ch] text-[16px] text-blk-ink/80">
          {q
            ? t(
                "Check the spelling, try the brand name or a shorter word. If we don't stock it, call us and we will try to get it for you.",
                "বানান দেখে নিন, ব্র্যান্ডের নাম বা ছোট শব্দ দিয়ে খুঁজুন। আমাদের কাছে না থাকলে কল করুন, আমরা এনে দেওয়ার চেষ্টা করব।"
              )
            : t("No products match this filter right now.", "এই ফিল্টারে এখন কোনো পণ্য নেই।")}
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <LocalizedClientLink href="/store" className={pillClass({ variant: "dark", size: "lg", className: "text-[16px]" })}>
            {t("See all products", "সব পণ্য দেখুন")}
          </LocalizedClientLink>
          <a href={`tel:${shop.phone}`} className={pillClass({ variant: "outline", size: "lg", className: "bg-white text-[16px]" })}>
            {t("Call", "কল করুন")} {shop.phoneDisplay}
          </a>
        </div>
        <div className="mt-10 border-t border-blk-ink/15 pt-8">
          <Suggestions title={t("Popular right now", "এখন যা সবাই কিনছেন")} />
        </div>
      </div>
    )
  }

  // The server action behind the scroll: the same query, the next batch, already drawn as list items. It may only use plain values
  // from here (queryParams, sortBy, countryCode), which Next carries along encrypted, so no helper functions are used inside it.
  async function more(n: number) {
    "use server"
    const r = await listProductsWithSort({ page: n, queryParams, sortBy, countryCode })
    return {
      nodes: r.response.products.map((p) => (
        <li key={p.id} className="flex min-w-0">
          <ProductPreview product={p} />
        </li>
      )),
      done: n * PRODUCT_LIMIT >= r.response.count,
    }
  }

  return (
    // the list's id in the analytics (plan 8.6)
    <div className="contents" data-track-list={q ? "search_results" : categoryId ? "category" : collectionId ? "brand" : "store_all"} data-track-list-name={q ? "Search results" : "All products"}>
      <h2 className="sr-only">{t("Products", "পণ্য")}</h2>
      <InfiniteList
        className={GRID}
        testId="products-list"
        initial={products.map((p, i) => (
          <li key={p.id} className="flex min-w-0">
            <ProductPreview product={p} eager={i < 4} />
          </li>
        ))}
        initialDone={PRODUCT_LIMIT >= count}
        load={more}
        endLabel={t(`That is all ${count} products`, `মোট ${count}টি পণ্য সবই দেখানো হয়েছে`)}
      />
    </div>
  )
}
