import type { AuthenticatedMedusaRequest, MedusaNextFunction, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

/** The account owner or the browser holding the original checkout cart may read the order. */
export async function requireOrderAccess(req: AuthenticatedMedusaRequest, res: MedusaResponse, next: MedusaNextFunction) {
  res.setHeader("Cache-Control", "private, no-store")
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: [order] } = await query.graph({
    entity: "order",
    fields: ["id", "customer_id", "cart.id"],
    filters: { id: req.params.id },
  })
  const actor = req.auth_context?.actor_id
  const cart = req.headers["x-kc-order-cart"]
  if (order && ((actor && actor === order.customer_id) || (typeof cart === "string" && cart && cart === order.cart?.id))) {
    return next()
  }
  return res.status(404).json({ message: "Order not found" })
}
