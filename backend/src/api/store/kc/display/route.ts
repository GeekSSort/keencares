import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { getDisplay } from "../../../../lib/display-settings"

/** GET /store/kc/display: what the shop window shows today (nothing private). The storefront reads it about once a minute. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json({ display: await getDisplay(req.scope) })
}
