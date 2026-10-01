import { listProducts } from "@lib/data/products"
import { getBoughtTogether } from "@lib/data/pdp"
import { HttpTypes } from "@medusajs/types"
import BoughtTogether from "./bought-together"

/** Picks the partners: what people actually bought with it, else cheaper items from the same category. */
export default async function BoughtTogetherServer({ product, countryCode }: { product: HttpTypes.StoreProduct; countryCode: string }) {
  const { product_ids } = await getBoughtTogether(product.id)
  let others: HttpTypes.StoreProduct[] = []
  if (product_ids.length) {
    others = await listProducts({ countryCode, queryParams: { id: product_ids, limit: 6 } as any }).then(({ response }) =>
      product_ids.map((id) => response.products.find((p) => p.id === id)).filter((p): p is HttpTypes.StoreProduct => !!p)
    )
  }
  const fromOrders = others.length >= 2
  if (others.length < 2) {
    const catIds = (product.categories || []).map((c) => c.id)
    const extra = await listProducts({
      countryCode,
      queryParams: { limit: 12, ...(catIds.length ? { category_id: catIds } : {}) } as any,
    }).then(({ response }) => response.products.filter((p) => p.id !== product.id && !others.some((o) => o.id === p.id)))
    others = [...others, ...extra.filter((p) => p.variants?.length === 1)].slice(0, 4)
  }
  return <BoughtTogether product={product} others={others} fromOrders={fromOrders} />
}
