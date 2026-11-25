import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record } from "../../../../lib/activity"
import { effectiveFreeOver, getDelivery, saveFreeOver } from "../../../../lib/delivery-settings"
import { DeliveryBodyType } from "./validators"

const say = (n: number) => (n > 0 ? `free over ৳${n}` : "no free delivery")

/** GET /admin/kc/delivery: the free-delivery amount in use, and whether it is the owner's or still the server's setting. Owner only (not a till route). */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const stored = await getDelivery(req.scope)
  res.json({ delivery: { free_over: effectiveFreeOver(stored, process.env.FREE_DELIVERY_OVER), from_admin: stored.free_over !== null } })
}

export async function POST(req: MedusaRequest<DeliveryBodyType>, res: MedusaResponse) {
  const before = effectiveFreeOver(await getDelivery(req.scope), process.env.FREE_DELIVERY_OVER)
  const saved = await saveFreeOver(req.scope, req.validatedBody.free_over)
  const after = effectiveFreeOver(saved, process.env.FREE_DELIVERY_OVER)
  if (before !== after) await record(req, "delivery.change", "Free delivery changed", `${say(before)} → ${say(after)}`)
  res.json({ delivery: { free_over: after, from_admin: true } })
}
