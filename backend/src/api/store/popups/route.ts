import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { kc } from "../../../lib/reviews"

/** GET /store/popups — the popups that are live right now (active and inside their dates). The storefront decides which one to show. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const now = Date.now()
  const rows = await kc(req.scope).listPopups({ active: true }, { order: { created_at: "DESC" }, take: 50 })
  const popups = rows
    .filter((p: any) => (!p.starts_at || new Date(p.starts_at).getTime() <= now) && (!p.ends_at || new Date(p.ends_at).getTime() >= now))
    .map((p: any) => ({
      id: p.id, trigger: p.trigger, delay_seconds: p.delay_seconds, pages: p.pages || ["all"], frequency_days: p.frequency_days,
      headline: p.headline, body: p.body, image: p.image, code: p.code, cta_label: p.cta_label, cta_url: p.cta_url,
      theme: ["green", "lime", "ink"].includes(p.theme) ? p.theme : "green",
    }))
  res.json({ popups })
}
