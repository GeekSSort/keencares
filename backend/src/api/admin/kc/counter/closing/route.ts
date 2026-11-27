import type { AuthenticatedMedusaRequest, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record, tk } from "../../../../../lib/activity"
import { SMS } from "../../../../../lib/sms-texts"
import { cashHistory, cashState, closeCashDetailed } from "../../../../../lib/cashup"
import { dashboard } from "../../../../../lib/dashboard"
import { getRules } from "../../../../../lib/shop-rules"
import { sendSms } from "../../../../../lib/sms"
import { TG, tellOwner } from "../../../../../lib/telegram"
import { CashClosingBodyType } from "../validators"

/** GET /admin/kc/counter/closing — what the drawer should hold now, and the last closings. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json({ ...(await cashState(req.scope)), history: await cashHistory(req.scope) })
}

/** POST /admin/kc/counter/closing — save a count of the drawer. */
export async function POST(req: AuthenticatedMedusaRequest<CashClosingBodyType>, res: MedusaResponse) {
  const { closing, again } = await closeCashDetailed(req.scope, req.validatedBody, req.auth_context?.actor_id)
  // the same closing pressed twice: the first one stands; nothing is recorded or sent a second time
  if (again) return res.status(200).json({ closing, again: true })
  const diff = Number(closing.difference)
  await record(req, "closing.add", "Day closed", `Counted ${tk(Number(closing.counted))}, expected ${tk(Number(closing.expected))}: ${diff === 0 ? "matched" : `${tk(Math.abs(diff))} ${diff < 0 ? "short" : "over"}`}`)
  res.status(201).json({ closing })
  // the owner's end-of-day message, by Telegram and (when a number is set) SMS: sent after the answer, so a slow
  // message never holds the cashier up; neither throws
  try {
    const { owner_phone } = await getRules(req.scope)
    const d = await dashboard(req.scope)
    const day = { sales: d.today.total, orders: d.today.orders, profit: d.profit.today.profit, diff }
    await tellOwner(TG.dayClosed(day))
    if (owner_phone) await sendSms(req.scope, owner_phone, SMS.dayClosed(day), "day-closed")
  } catch (e: any) { console.error(`[closing] owner message: ${e.message}`) }
}
