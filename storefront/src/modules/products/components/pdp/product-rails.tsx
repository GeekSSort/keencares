import { getBoughtTogether } from "@lib/data/pdp"
import { listProducts } from "@lib/data/products"
import { getT } from "@lib/i18n/server"
import { HttpTypes } from "@medusajs/types"
import Carousel from "@modules/common/components/carousel"
import { SectionHead } from "@modules/mobile/list"
import ProductPreview from "@modules/products/components/product-preview"

// phones and tablets: about 2.2 cards in view (at most 220 px each); computers: 4 cards, 5 from 1280px
const ITEM =
  "flex snap-start shrink-0 w-[calc((100vw-44px)/2.2)] max-w-[220px] small:w-[calc((100%-3*1.5rem)/4)] small:max-w-none medium:w-[calc((100%-4*1.5rem)/5)]"

/**
 * One rail for every screen: the swipe row (`Carousel`) with the arrows only on computers. It used to be drawn twice, a phone rail and a
 * computer rail, each with every product card, and one of them was hidden with CSS: that doubled the cards in the page's HTML.
 */
function Rail({ title, products, tinted, listId }: { title: string; products: HttpTypes.StoreProduct[]; tinted?: boolean; listId: string }) {
  if (!products.length) return null
  return (
    <section aria-label={title} data-track-list={listId} data-track-list-name={listId} className={`py-4 small:py-20 ${tinted ? "small:border-y-2 small:border-blk-ink small:bg-blk-paper" : ""}`}>
      <div className="content-container">
        <Carousel
          label={title}
          header={
            <>
              {/* phones: the small heading; the Carousel's own bottom margin is taken back so the row sits as close as before */}
              <div className="-mb-7 small:hidden"><SectionHead title={title} /></div>
              <h2 className="kc-shout hidden text-[64px] leading-none small:block">{title}</h2>
            </>
          }
        >
          {products.map((p) => (
            <li key={p.id} className={ITEM}>
              <ProductPreview product={p} />
            </li>
          ))}
        </Carousel>
      </div>
    </section>
  )
}

/** "Customers also bought" (from real orders) + "You may also like" (same category / brand). */
export default async function ProductRails({ product, countryCode }: { product: HttpTypes.StoreProduct; countryCode: string }) {
  const t = await getT()
  const { product_ids } = await getBoughtTogether(product.id)
  const [also, similar] = await Promise.all([
    product_ids.length
      ? listProducts({ countryCode, queryParams: { id: product_ids, limit: 12 } as any }).then(({ response }) => response.products)
      : Promise.resolve([] as HttpTypes.StoreProduct[]),
    listProducts({
      countryCode,
      queryParams: {
        limit: 16,
        ...((product.categories || []).length
          ? { category_id: product.categories!.map((c) => c.id) }
          : product.collection_id
            ? { collection_id: [product.collection_id] }
            : {}),
      } as any,
    }).then(({ response }) => response.products.filter((p) => p.id !== product.id)),
  ])
  const alsoIds = new Set(also.map((p) => p.id))
  return (
    <>
      {also.length >= 2 && <Rail title={t("People also bought", "অন্যরা সাথে যা কিনেছেন")} products={also} tinted listId="pdp_also_bought" />}
      <Rail listId="pdp_related" title={t("From the same shelf", "একই ধরনের আরও পণ্য")} products={similar.filter((p) => !alsoIds.has(p.id)).slice(0, 12)} />
    </>
  )
}
