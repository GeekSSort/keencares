import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { kc } from "../../../../../lib/kc-service"
import { ReviewModerationBodyType } from "../validators"

/** Approve / hide a review, or post the shop's public reply. The review text itself is never edited. */
export async function POST(req: MedusaRequest<ReviewModerationBodyType>, res: MedusaResponse) {
  const b = req.validatedBody
  const patch: Record<string, any> = { id: req.params.id }
  if (b.status) patch.status = b.status
  if (b.reply !== undefined) patch.reply = b.reply || null
  const review = await kc(req.scope).updateReviews(patch as any)
  res.json({ review })
}
