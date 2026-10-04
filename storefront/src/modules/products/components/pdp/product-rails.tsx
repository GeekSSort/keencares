import { getBoughtTogether } from "@lib/data/pdp"
import { listProducts } from "@lib/data/products"
import { getT } from "@lib/i18n/server"
import { HttpTypes } from "@medusajs/types"
import Carousel from "@modules/common/components/carousel"
import { SectionHead } from "@modules/mobile/list"
import ProductPreview from "@modules/products/components/product-preview"

const ITEM = "flex snap-start shrink-0 w-[62%] xsmall:w-[40%] small:w-[calc((100%-3*1.5rem)/4)] medium:w-[calc((100%-4*1.5rem)/5)]"

function Rail({ title, products, bg }: { title: string; products: HttpTypes.StoreProduct[]; bg?: string }) {
  if (!products.length) return null
  return (
    <>
    {/* phones: 21px head + edge-bleeding rail, ~2.2 cards in view */}
    <section className="py-4 small:hidden" aria-label={title}>
      <div className="content-container">
        <SectionHead title={title} />
        <ul className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 no-scrollbar xsmall:-mx-6 xsmall:scroll-px-6 xsmall:px-6">
          {products.map((p) => (
            <li key={p.id} className="flex w-[calc((100vw-44px)/2.2)] max-w-[220px] shrink-0 snap-start">
              <ProductPreview product={p} />
            </li>
          ))}
        </ul>
      </div>
    </section>
    <section className={bg ? `${bg} hidden border-y-2 border-blk-ink py-14 small:block small:py-20` : "hidden py-14 small:block small:py-20"}>
      <div className="content-container">
        <Carousel
          label={title}
          header={
            <h2 className="kc-shout text-[40px] small:text-[64px] leading-none">{title}</h2>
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
    </>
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
      {also.length >= 2 && <Rail title={t("People also bought", "অন্যরা সাথে যা কিনেছেন")} products={also} bg="bg-blk-paper" />}
      <Rail title={t("From the same shelf", "একই ধরনের আরও পণ্য")} products={similar.filter((p) => !alsoIds.has(p.id)).slice(0, 12)} />
    </>
  )
}
