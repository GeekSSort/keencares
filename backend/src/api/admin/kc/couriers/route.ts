import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record } from "../../../../lib/activity"
import { bookableCouriers, courierView, saveCourier } from "../../../../lib/courier-settings"
import { CourierBodyType } from "./validators"

// only the couriers the shop offers, in their order: the page draws one card for each
async function offered(req: MedusaRequest) {
  const all = await courierView(req.scope)
  return Object.fromEntries(bookableCouriers().map((c) => [c, all[c]]))
}

/** GET /admin/kc/couriers — per courier: on/off, and per field whether it is set and where from. Never a secret. Owner only. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json({ couriers: await offered(req) })
}

/** POST /admin/kc/couriers — save one courier's card; takes effect on the next booking. */
export async function POST(req: MedusaRequest<CourierBodyType>, res: MedusaResponse) {
  const b = req.validatedBody
  const changed = await saveCourier(req.scope, b)
  // field names only: the history must never hold a key
  if (changed.length) await record(req, "couriers.edit", `Courier settings: ${b.courier}`, changed.join(", "))
  res.json({ couriers: await offered(req) })
}
