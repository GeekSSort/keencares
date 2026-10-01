import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

/** Blocks adding prescription/restricted products (metadata.kc_restricted) to a cart, whatever the storefront does. */
export async function blockRestricted(req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) {
  const variantId = (req.body as any)?.variant_id
  if (!variantId) return next()
  try {
    const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({ entity: "variant", fields: ["id", "product.metadata"], filters: { id: variantId } })
    const meta = (data[0] as any)?.product?.metadata || {}
    if (meta.kc_restricted === true || meta.kc_restricted === "true") {
      res.status(400).json({ type: "not_allowed", message: "This medicine can't be ordered online. Please call or message us." })
      return
    }
  } catch {
    /* let Medusa return its own error for bad ids */
  }
  next()
}
