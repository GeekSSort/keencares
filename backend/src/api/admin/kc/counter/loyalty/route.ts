import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { normalizeBdPhone } from "../../../../../lib/phone"
import { actorName, record } from "../../../../../lib/activity"
import { counterCustomer } from "../../../../../lib/counter-sale"
import { loyaltyForPhone, redeemBalance } from "../../../../../lib/loyalty"
import { CounterLoyaltyBodyType } from "../../loyalty/validators"

/** GET /admin/kc/counter/loyalty?phone= — the number's points, shown on the till's customer card. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const loyalty = await loyaltyForPhone(req.scope, String(req.query.phone || ""))
  res.json({ loyalty })
}

/**
 * POST /admin/kc/counter/loyalty — redeems a till customer's whole balance into a voucher code.
 * The cashier types the code into the sale's code box; it comes off the sale like any discount
 * code. The points are spent when the code is issued, so it should only be issued for a sale
 * that is about to happen. A mistake is corrected on the Loyalty page.
 */
export async function POST(req: MedusaRequest<CounterLoyaltyBodyType>, res: MedusaResponse) {
  const phone = normalizeBdPhone(req.validatedBody.phone)
  if (!phone) return res.status(400).json({ message: "Enter a valid mobile number (01XXXXXXXXX)" })
  const customer = await counterCustomer(req.scope, phone)
  try {
    const voucher = await redeemBalance(req.scope, {
      phone,
      customer_id: customer?.customer_id || null,
      name: customer?.name || null,
      actor: await actorName(req.scope, (req as any).auth_context?.actor_id),
    })
    await record(req, "loyalty.redeem", `Points redeemed at the till for ${phone}`, `${voucher.points} pts → ${voucher.code}`)
    res.json(voucher)
  } catch (e: any) {
    res.status(400).json({ message: e.message })
  }
}
