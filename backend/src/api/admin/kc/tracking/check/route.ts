import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { sendGa4, sendMeta } from "../../../../../lib/ad-events"
import { sha256 } from "../../../../../lib/tokens"
import { trackingConfig } from "../../../../../lib/tracking-settings"

/**
 * POST /admin/kc/tracking/check: tries the server's two connections without counting anything.
 *   Meta: one PageView marked with the saved test code (it then shows only under Events Manager > Test events). Without a test code it is not
 *         sent, so the check never adds a fake event to the real numbers.
 *   GA4:  a purchase sent to GA4's validation address, which checks the secret and the event and records nothing.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const c = await trackingConfig(req.scope)
  const meta = !c.pixel || !c.capiToken
    ? { ok: false, message: "Add the Pixel id and the Conversions API token first." }
    : !c.testCode
      ? { ok: false, message: "Type Meta's test code (Events Manager > Test events) to send a test event; it is not sent without one." }
      : (await sendMeta(c, [{ event_name: "PageView", event_time: Math.floor(Date.now() / 1000), event_id: `check.${Date.now()}`, action_source: "website", event_source_url: "https://keencares.com/", user_data: { country: [sha256("bd")], client_user_agent: "KeenCares admin check" } }]))
        ? { ok: true, message: "Meta took the test event. It shows in Events Manager > Test events within a minute." }
        : { ok: false, message: "Meta refused it: check the Pixel id and the token (the last error is listed below)." }
  let ga4: { ok: boolean; message: string }
  if (!c.ga4 || !c.ga4Secret) ga4 = { ok: false, message: "Add the GA4 measurement id and the Measurement Protocol secret first." }
  else {
    const r = await sendGa4(c, { client_id: "123.456", events: [{ name: "purchase", params: { transaction_id: "KC0", currency: "BDT", value: 1, items: [{ item_id: "check", item_name: "check", price: 1, quantity: 1 }] } }] }, undefined, true)
    const problems = ((r.messages as any)?.validationMessages || []) as { description?: string }[]
    ga4 = !r.ok ? { ok: false, message: "GA4 did not answer. Try again in a minute." }
      : problems.length ? { ok: false, message: `GA4 says: ${problems.map((p) => p.description).join("; ")}` }
      : { ok: true, message: "GA4 accepted the test purchase (validation only: nothing was recorded)." }
  }
  res.json({ meta, ga4 })
}
