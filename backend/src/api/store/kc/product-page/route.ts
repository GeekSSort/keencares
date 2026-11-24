import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { getProductPage } from "../../../../lib/product-page-settings"

/** GET /store/kc/product-page: the owner's wording for the shared blocks of the product page (nothing private). The storefront reads it about once a minute. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json({ product_page: await getProductPage(req.scope) })
}
