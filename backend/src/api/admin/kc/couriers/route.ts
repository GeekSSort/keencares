import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record } from "../../../../lib/activity"
import { courierView, saveCourier } from "../../../../lib/courier-settings"
import { CourierBodyType } from "./validators"

/** GET /admin/kc/couriers — per courier: on/off, and per field whether it is set and where from. Never a secret. Owner only. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json({ couriers: await courierView(req.scope) })
}

/** POST /admin/kc/couriers — save one courier's card; takes effect on the next booking. */
export async function POST(req: MedusaRequest<CourierBodyType>, res: MedusaResponse) {
  const b = req.validatedBody
  const changed = await saveCourier(req.scope, b)
  // field names only: the history must never hold a key
  if (changed.length) await record(req, "couriers.edit", `Courier settings: ${b.courier}`, changed.join(", "))
  res.json({ couriers: await courierView(req.scope) })
}
