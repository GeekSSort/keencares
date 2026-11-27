import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { parseFastParams } from "../../../../lib/fast-catalog"
import { serveFast } from "../../../../lib/fast-catalog-serve"

/** GET /store/fast-products/:handle?region_id=reg_…: one product, the same fields as the list. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const parsed = parseFastParams({ region_id: (req.query as any).region_id, limit: "1" }, { handle: decodeURIComponent(String(req.params.handle || "")) })
  if (!parsed.ok) return res.status(400).json({ type: "invalid_data", message: parsed.error })
  const out = await serveFast(req, "one", parsed.value)
  if (out.status !== 200) return res.status(out.status).json({ type: out.status === 404 ? "not_found" : "unexpected_state", message: out.message })
  const product = out.list.products[0]
  if (!product) return res.status(404).json({ type: "not_found", message: "Product not found" })
  res.setHeader("x-kc-fast", out.source)
  res.json({ product })
}
