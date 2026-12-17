import { getDeliveryRules } from "@lib/data/kc"
import { listProducts } from "@lib/data/products"
import { HttpTypes } from "@medusajs/types"
import ProductActions from "@modules/products/components/product-actions"

/**
 * Fetches real time pricing for a product and renders the product actions component.
 */
export default async function ProductActionsWrapper({
  id,
  region,
  packs,
}: {
  id: string
  region: HttpTypes.StoreRegion
  packs?: { on: boolean; options: number[] }
}) {
  const [product, rules] = await Promise.all([
    listProducts({
      queryParams: { id: [id] },
      regionId: region.id,
    }).then(({ response }) => response.products[0]),
    getDeliveryRules(),
  ])

  if (!product) {
    return null
  }

  return <ProductActions product={product} region={region} packs={packs} rules={rules} />
}
