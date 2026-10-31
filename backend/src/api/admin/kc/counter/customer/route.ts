import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { counterCustomer } from "../../../../../lib/counter-sale"

/** GET /admin/kc/counter/customer?phone= — who this mobile number is: name (if they have an account) and past orders. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const customer = await counterCustomer(req.scope, String(req.query.phone || ""))
  if (!customer) return res.status(400).json({ message: "Enter a valid mobile number (01XXXXXXXXX)" })
  res.json({ customer })
}
