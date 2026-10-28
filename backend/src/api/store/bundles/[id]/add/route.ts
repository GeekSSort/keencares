import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { addToCartWorkflow } from "@medusajs/medusa/core-flows"
import { liveBundles, priceBundles } from "../../../../../lib/bundles"
import { anyRestricted, RESTRICTED_MESSAGE } from "../../../../../lib/restricted"

/** POST /store/bundles/:id/add { cart_id } — adds every item at its bundle price, grouped by kc_bundle_group. */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const cartId = (req.body as any)?.cart_id
  if (!cartId) return res.status(400).json({ message: "cart_id is required" })
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: carts } = await query.graph({ entity: "cart", fields: ["id", "region_id", "currency_code", "completed_at"], filters: { id: cartId } })
  const cart: any = carts[0]
  if (!cart || cart.completed_at) return res.status(404).json({ message: "Cart not found" })

  const [bundle] = await priceBundles(req.scope, await liveBundles(req.scope, { id: req.params.id }), {
    id: cart.region_id,
    currency_code: cart.currency_code,
  })
  if (!bundle || bundle.saving <= 0) return res.status(404).json({ message: "This bundle is no longer available" })
  if (!bundle.available) return res.status(400).json({ message: "Sorry, an item in this bundle is out of stock" })
  // a bundle goes straight to addToCartWorkflow, past the line-item middleware, so it checks restricted items itself
  if (await anyRestricted(req.scope, bundle.lines.map((l) => l.variant_id))) return res.status(400).json({ type: "not_allowed", message: RESTRICTED_MESSAGE })

  const group = `${bundle.id}:${Date.now().toString(36)}`
  await addToCartWorkflow(req.scope).run({
    input: {
      cart_id: cart.id,
      items: bundle.lines.map((l) => ({
        variant_id: l.variant_id,
        quantity: l.quantity,
        unit_price: l.bundle_unit_price,
        compare_at_unit_price: l.unit_price,
        metadata: { kc_bundle_id: bundle.id, kc_bundle_title: bundle.title, kc_bundle_group: group },
      })),
    },
  })
  res.json({ ok: true, group, bundle_total: bundle.bundle_total })
}
