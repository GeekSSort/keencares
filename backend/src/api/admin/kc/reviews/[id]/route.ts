import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { kc } from "../../../../../lib/reviews"

/** Approve / hide a review, or post the shop's public reply. The review text itself is never edited. */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const b = (req.body || {}) as { status?: string; reply?: string | null }
  const patch: Record<string, any> = { id: req.params.id }
  if (b.status && ["pending", "published", "hidden"].includes(b.status)) patch.status = b.status
  if (b.reply !== undefined) patch.reply = b.reply ? String(b.reply).slice(0, 1000) : null
  const review = await kc(req.scope).updateReviews(patch as any)
  res.json({ review })
}
