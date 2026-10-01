import { MedusaService } from "@medusajs/framework/utils"
import { AnalyticsEvent } from "./models/analytics-event"

export type AnalyticsEventInput = {
  session_id: string
  type: "page_view" | "add_to_cart" | "checkout_start" | "order_complete" | "product_view"
  product_id?: string
  variant_id?: string
  order_id?: string
  value?: number
  country_code?: string
  city?: string
  lat?: number
  lng?: number
  referrer?: string
  utm_source?: string
  utm_medium?: string
  utm_campaign?: string
}

export type LiveEvent = AnalyticsEventInput & { id: string; created_at: string }

class AnalyticsModuleService extends MedusaService({
  AnalyticsEvent,
}) {
  async trackEvents(events: AnalyticsEventInput[], headers: Headers): Promise<void> {
    const enriched = await Promise.all(
      events.map((e) => this.enrichWithGeoIP(e, headers))
    )
    await this.createAnalyticsEvents(enriched)
  }

  async enrichWithGeoIP(event: AnalyticsEventInput, headers: Headers): Promise<AnalyticsEventInput> {
    if (event.country_code) return event

    const ip = headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip")
    if (!ip || ip.startsWith("127.") || ip.startsWith("192.168.") || ip.startsWith("10.")) {
      return event
    }

    try {
      const res = await fetch(`https://ipapi.co/${ip}/json/`, { signal: AbortSignal.timeout(2000) })
      const geo = await res.json()
      return {
        ...event,
        country_code: geo.country_code?.toLowerCase(),
        city: geo.city,
        lat: geo.latitude,
        lng: geo.longitude,
      }
    } catch {
      return event
    }
  }

  async getLiveEvents(since: Date): Promise<LiveEvent[]> {
    const events = await this.listAnalyticsEvents({
      where: { created_at: { $gt: since } },
      order: { created_at: "DESC" },
      take: 200,
    })
    return events.map(e => ({
      ...e,
      created_at: e.created_at.toISOString(),
    })) as LiveEvent[]
  }

  async getStats(since: Date) {
    const events = await this.listAnalyticsEvents({
      where: { created_at: { $gt: since } },
    })
    const visitorCount = new Set(events.filter(e => e.type === "page_view").map(e => e.session_id)).size
    const cartCount = events.filter(e => e.type === "add_to_cart").length
    const orderCount = events.filter(e => e.type === "order_complete").length
    const revenue = events
      .filter(e => e.type === "order_complete" && e.value)
      .reduce((sum, e) => sum + (e.value || 0), 0)
    return { visitorCount, cartCount, orderCount, revenue }
  }
}

export default AnalyticsModuleService