import { getBoughtTogether } from "@lib/data/pdp"
import { listProducts } from "@lib/data/products"
import { HttpTypes } from "@medusajs/types"
import Carousel from "@modules/common/components/carousel"
import ProductPreview from "@modules/products/components/product-preview"

const ITEM = "flex snap-start shrink-0 w-[62%] xsmall:w-[40%] small:w-[calc((100%-3*1.5rem)/4)] medium:w-[calc((100%-4*1.5rem)/5)]"

function Rail({ title, kicker, products, bg }: { title: string; kicker: string; products: HttpTypes.StoreProduct[]; bg?: string }) {
  if (!products.length) return null
  return (
    <section className={bg ? `${bg} border-y-2 border-blk-ink py-14 small:py-20` : "py-14 small:py-20"}>
      <div className="content-container">
        <Carousel
          label={title}
          header={
            <div>
              <p className="text-[14px] font-black uppercase tracking-[0.14em] text-blk-green">{kicker}</p>
              <h2 className="kc-shout text-[40px] small:text-[64px] leading-none">{title}</h2>
            </div>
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
      {also.length >= 2 && <Rail kicker="People who bought this" title="Also bought" products={also} bg="bg-blk-paper" />}
      <Rail kicker="Same shelf" title="You may also like" products={similar.filter((p) => !alsoIds.has(p.id)).slice(0, 12)} />
    </>
  )
}
