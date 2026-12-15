import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { deleteLineItemsWorkflow } from "@medusajs/medusa/core-flows"

async function cartItems(req: MedusaRequest) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "cart", fields: ["id", "items.id", "items.metadata"], filters: { id: req.params.id } })
  return ((data[0] as any)?.items || []) as { id: string; metadata: Record<string, any> | null }[]
}

/** Bundle items keep their bundle price only as a set: quantity can't be changed on its own. */
export async function lockBundleQuantity(req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) {
  try {
    const item = (await cartItems(req)).find((i) => i.id === req.params.line_id)
    // a pack bought on an ad page (lib/ad-pages.ts) is priced as a pack, the same way
    if ((item?.metadata?.kc_bundle_group || item?.metadata?.kc_ad_pack) && Number((req.body as any)?.quantity) !== 0) {
      res.status(400).json({ type: "not_allowed", message: "Bundle items can't be changed one by one. Remove the bundle and add it again." })
      return
    }
  } catch {
    // not "carry on": a bundle line's quantity could then be changed on its own, at the bundle price
    res.status(503).json({ type: "unavailable", message: "Could not check this bag just now. Please try again." })
    return
  }
  next()
}

/** Removing one bundle item removes the whole bundle. */
export async function removeWholeBundle(req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) {
  try {
    const items = await cartItems(req)
    const item = items.find((i) => i.id === req.params.line_id)
    const group = item?.metadata?.kc_bundle_group
    if (group) {
      const others = items.filter((i) => i.id !== item!.id && i.metadata?.kc_bundle_group === group).map((i) => i.id)
      if (others.length) await deleteLineItemsWorkflow(req.scope).run({ input: { cart_id: req.params.id, ids: others } })
    }
  } catch {
    // not "carry on": removing one item of a bundle would leave the rest of it at the bundle price
    res.status(503).json({ type: "unavailable", message: "Could not check this bag just now. Please try again." })
    return
  }
  next()
}
