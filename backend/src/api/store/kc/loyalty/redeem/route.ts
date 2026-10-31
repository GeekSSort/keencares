import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"
import { normalizeBdPhone } from "../../../../../lib/phone"
import { redeemBalance } from "../../../../../lib/loyalty"

/**
 * POST /store/kc/loyalty/redeem — turns the signed-in customer's whole balance into one
 * single-use voucher code. The points are spent when the code is created; the code is shown
 * once on the Loyalty page and typed into the bag or checkout like any discount code.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const actor = (req as any).auth_context
  if (actor?.actor_type !== "customer" || !actor.actor_id) return res.status(401).json({ message: "Sign in to redeem your points" })
  const customer = await req.scope.resolve(Modules.CUSTOMER).retrieveCustomer(actor.actor_id).catch(() => null)
  const phone = normalizeBdPhone(customer?.phone)
  if (!phone) return res.status(400).json({ message: "Add your mobile number in Profile first — your points are kept against it" })
  try {
    const voucher = await redeemBalance(req.scope, { phone, customer_id: customer!.id, name: [customer!.first_name, customer!.last_name].filter(Boolean).join(" ") || null })
    res.json(voucher)
  } catch (e: any) {
    res.status(400).json({ message: e.message })
  }
}
