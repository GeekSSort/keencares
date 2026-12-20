import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { metaUser, sendMeta } from "../../../../lib/ad-events"
import { adEmail, adPhone } from "../../../../lib/ad-match"
import { clientIp } from "../../../../lib/rate-limit"
import { trackingConfig } from "../../../../lib/tracking-settings"
import type { AdEventBodyType } from "./validators"

/**
 * POST /store/kc/ad-events: one browser event, relayed by the website's /api/ev, sent on to Meta's Conversions API with the same event id
 * as the Pixel (Meta keeps one). The shopper's IP (the storefront forwards it) and browser are added here; personal fields are normalised
 * again and hashed. Only the events in RELAY_EVENTS; custom_data is cut to the fields Meta reads. Always 204: the browser never waits on it.
 */
const KEEP = ["value", "currency", "content_ids", "contents", "content_type", "content_name", "content_category", "num_items", "search_string", "payment_type", "method", "location", "status"]

export async function POST(req: MedusaRequest<AdEventBodyType>, res: MedusaResponse) {
  const b = req.validatedBody
  const c = await trackingConfig(req.scope)
  res.status(204).end()
  if (!c.pixel || !c.capiToken) return
  const now = Math.floor(Date.now() / 1000)
  const time = b.event_time && b.event_time > now - 7 * 86400 && b.event_time <= now + 60 ? b.event_time : now
  const custom: Record<string, unknown> = {}
  for (const k of KEEP) if (b.custom_data && k in b.custom_data) custom[k] = b.custom_data[k]
  const u = b.user_data || {}
  const user = { ...u, ph: adPhone(u.ph), em: adEmail(u.em), country: "bd" as const }
  await sendMeta(c, [{
    event_name: b.event_name,
    event_time: time,
    event_id: b.event_id,
    action_source: "website",
    ...(b.url && /^https?:\/\//.test(b.url) ? { event_source_url: b.url } : {}),
    user_data: metaUser(user, { ip: clientIp(req), ua: String(req.headers["user-agent"] || "").slice(0, 400), fbp: b.fbp, fbc: b.fbc }),
    ...(Object.keys(custom).length ? { custom_data: custom } : {}),
  }], req.scope.resolve("logger"))
}
