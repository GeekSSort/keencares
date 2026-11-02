import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ANALYTICS_MODULE } from "../../../modules/analytics"
import type AnalyticsModuleService from "../../../modules/analytics/service"
import type { AnalyticsEventInput } from "../../../modules/analytics/service"

// "analytics" is also the key of Medusa's own analytics module, so resolve() needs our service type spelled out
export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  const analytics = req.scope.resolve<AnalyticsModuleService>(ANALYTICS_MODULE)
  const body = req.body as { events: AnalyticsEventInput[] }

  if (!body?.events?.length) {
    return res.status(400).json({ error: "events array required" })
  }
  // one request can't dump an unbounded batch into the table (rate limit is per request, not per event)
  const events = body.events.slice(0, 50)

  await analytics.trackEvents(events, req.headers)
  res.json({ success: true, count: events.length })
}
