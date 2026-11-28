import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record } from "../../../../../../lib/activity"
import { resetCustomerPassword } from "../../../../../../lib/customer-password"

/** POST /admin/kc/customers/:id/password — a new password for a customer who forgot theirs; shown once. Owner only. */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const out = await resetCustomerPassword(req.scope, req.params.id)
  // who, never the password
  await record(req, "customer.password", "Customer password changed", `${out.name || "(no name)"} · ${out.sign_in}`)
  res.setHeader("cache-control", "no-store")
  res.json(out)
}
