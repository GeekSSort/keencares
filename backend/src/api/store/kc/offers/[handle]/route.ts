import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { offerByHandle } from "../../../../../lib/offers"

/**
 * GET /store/kc/offers/:handle — one offer page: title, intro, picture, the chosen product ids, an optional category, and `state`
 * (live, scheduled, ended, off). Only a live page lists its products; any other state answers with the title alone, so an old link can say
 * the offer has ended. 404 when no page has this address.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const offer = await offerByHandle(req.scope, req.params.handle)
  if (!offer) return res.status(404).json({ message: "No offer page at this address" })
  res.json({ offer: offer.state === "live" ? offer : { title: offer.title, handle: offer.handle, state: offer.state } })
}
