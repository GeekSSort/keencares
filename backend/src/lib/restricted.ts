import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

export const RESTRICTED_MESSAGE = "This medicine can't be ordered online. Please call or message us."

/** The variant ids a cart request would add: one item (`variant_id`) or several (`items`, as when creating a cart). */
export function variantIdsIn(body: any): string[] {
  const ids = [body?.variant_id, ...(Array.isArray(body?.items) ? body.items.map((i: any) => i?.variant_id) : [])]
  return [...new Set(ids.filter((id): id is string => typeof id === "string" && id.length > 0))]
}

/** True when any of these variants belongs to a prescription/restricted product (product.metadata.kc_restricted). */
export async function anyRestricted(container: MedusaContainer, variantIds: string[]) {
  if (!variantIds.length) return false
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "variant", fields: ["id", "product.metadata"], filters: { id: variantIds } })
  return (data as any[]).some((v) => {
    const r = v?.product?.metadata?.kc_restricted
    return r === true || r === "true"
  })
}

/**
 * Blocks restricted products from a cart, whatever the storefront does: on adding a line and on creating a cart with
 * items already in it (that second way skipped the check before). Bundles check their own lines in their route.
 */
export async function blockRestricted(req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) {
  const ids = variantIdsIn(req.body)
  if (!ids.length) return next()
  try {
    if (await anyRestricted(req.scope, ids)) {
      res.status(400).json({ type: "not_allowed", message: RESTRICTED_MESSAGE })
      return
    }
  } catch {
    /* let Medusa return its own error for bad ids */
  }
  next()
}
