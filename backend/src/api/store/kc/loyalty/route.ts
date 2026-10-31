import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"
import { normalizeBdPhone } from "../../../../lib/phone"
import { balanceOf, getLoyalty, voucherTaka } from "../../../../lib/loyalty"
import { kc } from "../../../../lib/kc-service"

/** GET /store/kc/loyalty — the signed-in customer's points: balance, the rules and the latest rows. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const actor = (req as any).auth_context
  if (actor?.actor_type !== "customer" || !actor.actor_id) return res.status(401).json({ message: "Sign in to see your points" })
  const customer = await req.scope.resolve(Modules.CUSTOMER).retrieveCustomer(actor.actor_id).catch(() => null)
  const phone = normalizeBdPhone(customer?.phone)
  if (!phone) return res.json({ on: false, reason: "no_phone", balance: 0, entries: [] })
  const settings = await getLoyalty(req.scope)
  const entries = (await kc(req.scope).listLoyaltyEntries({ phone }, { order: { created_at: "DESC" }, take: 200 })) as any[]
  const balance = balanceOf(entries)
  const taka = voucherTaka(balance, settings)
  res.json({
    on: settings.on,
    balance,
    value_taka: taka,
    can_redeem: settings.on && taka !== null,
    settings: { earn_per_taka: settings.earn_per_taka, point_taka: settings.point_taka, min_redeem: settings.min_redeem },
    entries: entries.slice(0, 30),
  })
}
