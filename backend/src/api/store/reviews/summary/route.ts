import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { summaries } from "../../../../lib/reviews"

/** GET /store/reviews/summary?product_ids=a,b,c — star ratings for product cards */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const ids = String((req.query as any).product_ids || "").split(",").map((s) => s.trim()).filter(Boolean).slice(0, 100)
  const all = await summaries(req.scope, ids)
  const out: Record<string, { average: number; count: number }> = {}
  for (const [id, s] of Object.entries(all)) out[id] = { average: s.average, count: s.count }
  res.json({ summaries: out })
}
