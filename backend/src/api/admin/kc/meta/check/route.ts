import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { testMeta } from "../../../../../lib/meta-ads"

/** POST /admin/kc/meta/check — one harmless call with the saved keys: the account's name and currency, or Meta's message. */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  try {
    res.json({ ok: true, ...(await testMeta(req.scope)) })
  } catch (e: any) {
    res.json({ ok: false, message: e.message || "Could not reach Meta" })
  }
}
