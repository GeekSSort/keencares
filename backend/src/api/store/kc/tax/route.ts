import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { getTax } from "../../../../lib/tax"

/** GET /store/kc/tax — what the shop calls its sales tax and whether shelf prices include it (nothing private). */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const t = await getTax(req.scope)
  res.json({ tax: { on: t.on, name: t.name, rate: t.rate, included: t.included } })
}
