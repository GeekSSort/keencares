import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ANALYTICS_MODULE } from "../../../modules/analytics"
import type { AnalyticsEventInput } from "../../../modules/analytics/service"

export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  const analytics = req.scope.resolve(ANALYTICS_MODULE)
  const body = req.body as { events: AnalyticsEventInput[] }

  if (!body?.events?.length) {
    return res.status(400).json({ error: "events array required" })
  }

  await analytics.trackEvents(body.events, req.headers as unknown as Headers)
  res.json({ success: true, count: body.events.length })
}

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const analytics = req.scope.resolve(ANALYTICS_MODULE)
  
  res.setHeader("Content-Type", "text/event-stream")
  res.setHeader("Cache-Control", "no-cache")
  res.setHeader("Connection", "keep-alive")

  const send = (data: unknown) => {
    res.write(`data: ${JSON.stringify(data)}\n\n`)
  }

  const since = new Date(Date.now() - 24 * 60 * 60 * 1000)
  const recent = await analytics.getLiveEvents(since)
  recent.reverse().forEach(send)

  const interval = setInterval(async () => {
    const events = await analytics.getLiveEvents(new Date(Date.now() - 5000))
    events.forEach(send)
  }, 5000)

  req.on("close", () => {
    clearInterval(interval)
    res.end()
  })
}