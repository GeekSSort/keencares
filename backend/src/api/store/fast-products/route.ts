import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { parseFastParams } from "../../../lib/fast-catalog"
import { serveFast } from "../../../lib/fast-catalog-serve"

/**
 * GET /store/fast-products?region_id=reg_…&limit=12&offset=0&collection=<handle>&category=<handle>&ids=prod_a,prod_b&q=<words>&order=newest|title
 *
 * A page of products with what a product card needs, from one SQL query and a short-lived cache (lib/fast-catalog.ts). Read-only and public;
 * `/store/products` stays as it is and is what this falls back to. The answer carries `x-kc-fast`: cache, built, uncached or fallback.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const parsed = parseFastParams(req.query as Record<string, unknown>)
  if (!parsed.ok) return res.status(400).json({ type: "invalid_data", message: parsed.error })
  const out = await serveFast(req, "list", parsed.value)
  if (out.status !== 200) return res.status(out.status).json({ type: out.status === 404 ? "not_found" : "unexpected_state", message: out.message })
  res.setHeader("x-kc-fast", out.source)
  res.json(out.list)
}
