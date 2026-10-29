import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record } from "../../../../../lib/activity"
import { startImport } from "../../../../../lib/import-catalogue"
import { ImportStartBodyType } from "../validators"

/** POST /admin/kc/import/start — creates the previewed products in the background; progress is on GET /admin/kc/import. Owner only. */
export async function POST(req: MedusaRequest<ImportStartBodyType>, res: MedusaResponse) {
  const job = await startImport(req.scope, req.validatedBody.id)
  await record(req, "product.import", job.file, `Started importing ${job.total} products from a Shopify file`)
  res.status(202).json({ job })
}
