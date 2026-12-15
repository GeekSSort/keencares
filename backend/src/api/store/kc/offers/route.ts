import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { liveOffers } from "../../../../lib/offers"

/** GET /store/kc/offers — the offer pages that are live now: title, address and whether it goes in the menu. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json({ offers: await liveOffers(req.scope) })
}
