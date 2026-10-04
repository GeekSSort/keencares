import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record, tk } from "../../../../lib/activity"
import { addProduct } from "../../../../lib/quick-product"
import { QuickProductBodyType } from "./validators"

/** POST /admin/kc/products — add a product from the one-screen form on the Inventory page. Owner only. */
export async function POST(req: MedusaRequest<QuickProductBodyType>, res: MedusaResponse) {
  const r = await addProduct(req.scope, req.validatedBody)
  await record(req, "product.add", r.title, `New product, selling at ${tk(req.validatedBody.price)}`)
  res.status(201).json(r)
}
