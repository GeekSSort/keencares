import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { kc } from "../../../../../lib/kc-service"

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const service = kc(req.scope)
  const [r] = await service.listReviews({ id: req.params.id, status: "published" }, { take: 1 })
  if (!r) return res.status(404).json({ message: "Not found" })
  const updated = await service.updateReviews({ id: r.id, helpful: (r.helpful || 0) + 1 })
  res.json({ helpful: updated.helpful })
}
