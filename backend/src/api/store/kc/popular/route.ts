import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { popularParams, popularProductIds } from "../../../../lib/popular"

/** GET /store/kc/popular?days=14&limit=24&category=pcat_a,pcat_b: product ids by pieces sold in the last N days, best first (cached ten minutes). */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const db = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  res.json({ product_ids: await popularProductIds(db, popularParams(req.query)) })
}
