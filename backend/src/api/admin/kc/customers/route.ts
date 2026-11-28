import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { findCustomers } from "../../../../lib/customer-password"

/** GET /admin/kc/customers?q= — accounts that can sign in, by name, e-mail or phone. Owner only (not a till route). */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json({ customers: await findCustomers(req.scope, String(req.query.q || "")) })
}
