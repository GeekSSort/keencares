import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record } from "../../../../../lib/activity"
import { editProduct, productForEdit } from "../../../../../lib/quick-product"
import { QuickProductEditBodyType } from "../validators"

/** GET /admin/kc/products/:id — the fields the short "Edit product" form shows. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json(await productForEdit(req.scope, req.params.id))
}

/** POST /admin/kc/products/:id — change the name, photos, category, brand, barcode, old price and text. */
export async function POST(req: MedusaRequest<QuickProductEditBodyType>, res: MedusaResponse) {
  const before = await productForEdit(req.scope, req.params.id)
  const after = await editProduct(req.scope, req.params.id, req.validatedBody)
  const changes = [
    before.title !== after.title && `name "${before.title}" → "${after.title}"`,
    before.barcode !== after.barcode && `barcode ${before.barcode || "none"} → ${after.barcode || "none"}`,
    before.category_id !== after.category_id && "category changed",
    before.image !== after.image && "photo changed",
    before.images.join() !== after.images.join() && `photos ${before.images.length} → ${after.images.length}`,
    before.collection_id !== after.collection_id && "brand changed",
    before.mrp !== after.mrp && `old price ${before.mrp ?? "none"} → ${after.mrp ?? "none"}`,
    before.description !== after.description && "description changed",
    JSON.stringify(before.details) !== JSON.stringify(after.details) && "product details changed",
  ].filter(Boolean)
  if (changes.length) await record(req, "product.edit", after.title, changes.join("; "))
  res.json(after)
}
