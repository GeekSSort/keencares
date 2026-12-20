import { getPopularIds } from "@lib/data/kc"
import { listProducts } from "@lib/data/products"
import { getT } from "@lib/i18n/server"
import { isShowable } from "@lib/util/showable"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import ProductPreview from "@modules/products/components/product-preview"

const COUNTRY = process.env.NEXT_PUBLIC_DEFAULT_REGION || "bd"

/**
 * A few products to look at, for the places that used to end in a dead end (an empty bag, a page that does not exist, a search with no
 * result, the end of an order). The ones that really sold lately, else the newest; never one that is out of stock, prescription-only or
 * intimate; and never one in `exclude` (what is already in the bag or the order). Draws nothing when the shop has none to show or cannot be reached.
 */
export default async function Suggestions({ title, exclude = [], limit = 4 }: { title: string; exclude?: string[]; limit?: number }) {
  const t = await getT()
  let pool: HttpTypes.StoreProduct[] = []
  try {
    const ids = await getPopularIds(90, 12)
    if (ids.length) {
      const found = await listProducts({ countryCode: COUNTRY, queryParams: { id: ids, limit: ids.length } }).then(({ response }) => response.products)
      pool = ids.map((id) => found.find((p) => p.id === id)).filter((p): p is HttpTypes.StoreProduct => !!p)
    }
    if (pool.filter((p) => isShowable(p)).length < limit) {
      const newest = await listProducts({ countryCode: COUNTRY, queryParams: { limit: 12, order: "-created_at" } }).then(({ response }) => response.products)
      pool = [...pool, ...newest.filter((p) => !pool.some((q) => q.id === p.id))]
    }
  } catch {
    return null
  }
  const skip = new Set(exclude)
  const shown = pool.filter((p) => isShowable(p) && !skip.has(p.id)).slice(0, limit)
  if (!shown.length) return null
  return (
    <section aria-label={title} className="mx-auto w-full max-w-[1200px] text-left" data-testid="suggestions" data-track-list="suggestions" data-track-list-name="Popular right now">
      <h2 className="kc-shout text-[28px] leading-none text-blk-deep dark:text-blk-ink small:text-[36px]">{title}</h2>
      <ul className="mt-4 grid grid-cols-2 gap-3 small:mt-6 small:grid-cols-4 small:gap-6">
        {shown.map((p) => (
          <li key={p.id} className="flex min-w-0">
            <ProductPreview product={p} />
          </li>
        ))}
      </ul>
      <p className="mt-5 text-center">
        <LocalizedClientLink href="/store" className="inline-flex min-h-11 items-center text-[16px] font-bold text-blk-leaf underline underline-offset-4">
          {t("See all products", "সব পণ্য দেখুন")} →
        </LocalizedClientLink>
      </p>
    </section>
  )
}
