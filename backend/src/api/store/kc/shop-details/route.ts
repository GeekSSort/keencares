import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { getShopDetails } from "../../../../lib/shop-details"

/** GET /store/kc/shop-details: the shop's contact details and footer words (all of it is printed on the shop). Read about once a minute. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json({ shop_details: await getShopDetails(req.scope) })
}
