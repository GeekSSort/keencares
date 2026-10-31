import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { normalizeBdPhone } from "../../../../../lib/phone"
import { actorName, record } from "../../../../../lib/activity"
import { balanceOf } from "../../../../../lib/loyalty"
import { kc } from "../../../../../lib/kc-service"
import { LoyaltyAdjustBodyType } from "../validators"

/**
 * POST /admin/kc/loyalty/adjust — adds or takes points off one number by hand, with a note.
 * Owner only (cashiers are kept to the till). The note and both balances go into the History.
 */
export async function POST(req: MedusaRequest<LoyaltyAdjustBodyType>, res: MedusaResponse) {
  const phone = normalizeBdPhone(req.validatedBody.phone)
  if (!phone) return res.status(400).json({ message: "Enter a valid mobile number (01XXXXXXXXX)" })
  const { points, note } = req.validatedBody
  const before = await kc(req.scope).listLoyaltyEntries({ phone }, {})
  // taking points off can empty a balance but never push it below zero (a -10 on 0 left -10 before)
  const had = balanceOf(before as any[])
  if (had + points < 0) return res.status(400).json({ message: `This number has ${had} points, so at most ${had} can be taken off` })
  await kc(req.scope).createLoyaltyEntries({
    phone,
    kind: "adjust",
    points,
    note: note || null,
    actor: await actorName(req.scope, (req as any).auth_context?.actor_id),
  } as any)
  await record(req, "loyalty.adjust", `Loyalty points adjusted for ${phone}`, `${balanceOf(before as any[])} → ${balanceOf(before as any[]) + points} pts${note ? ` (${note})` : ""}`)
  res.json({ phone, balance: balanceOf(before as any[]) + points })
}
