import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record } from "../../../../lib/activity"
import { getProductPage, saveProductPage } from "../../../../lib/product-page-settings"
import { ProductPageBodyType } from "./validators"

/** GET /admin/kc/product-page: the reworded blocks of the product page. Owner only (not a till route, so a cashier gets a 403). */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json({ product_page: await getProductPage(req.scope) })
}

export async function POST(req: MedusaRequest<ProductPageBodyType>, res: MedusaResponse) {
  const before = await getProductPage(req.scope)
  const product_page = await saveProductPage(req.scope, req.validatedBody)
  const changed = (["strip", "compare", "help", "packs"] as const).filter((k) => JSON.stringify(before[k]) !== JSON.stringify(product_page[k]))
  if (changed.length) await record(req, "display.change", "Product page settings changed", `changed: ${changed.join(", ")}`)
  res.json({ product_page })
}
