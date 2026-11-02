import { MedusaService } from "@medusajs/framework/utils"
import { AnalyticsEvent } from "./models/analytics-event"

/** Express gives a plain object, a fetch Request a Headers: read either. */
type HeaderBag = Headers | Record<string, string | string[] | undefined>
const header = (h: HeaderBag, name: string): string | undefined => {
  if (typeof (h as Headers).get === "function") return (h as Headers).get(name) ?? undefined
  const v = (h as Record<string, string | string[] | undefined>)[name]
  return Array.isArray(v) ? v[0] : v
}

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
  async trackEvents(events: AnalyticsEventInput[], headers: HeaderBag): Promise<void> {
    const enriched = await Promise.all(
      events.map((e) => this.enrichWithGeoIP(e, headers))
    )
    await this.createAnalyticsEvents(enriched)
  }

  async enrichWithGeoIP(event: AnalyticsEventInput, headers: HeaderBag): Promise<AnalyticsEventInput> {
    if (event.country_code) return event

    // behind Cloudflare the visitor is in cf-connecting-ip (x-forwarded-for then names a Cloudflare edge) and the country is free in cf-ipcountry
    const cc = header(headers, "cf-ipcountry")
    if (cc && /^[A-Za-z]{2}$/.test(cc) && !["XX", "T1"].includes(cc.toUpperCase())) event = { ...event, country_code: cc.toLowerCase() }

    const ip = header(headers, "cf-connecting-ip") || header(headers, "x-forwarded-for")?.split(",")[0]?.trim() || header(headers, "x-real-ip")
    if (!ip || ip.startsWith("127.") || ip.startsWith("192.168.") || ip.startsWith("10.")) {
      return event
    }

    try {
      const res = await fetch(`https://ipapi.co/${ip}/json/`, { signal: AbortSignal.timeout(2000) })
      const geo = await res.json()
      return {
        ...event,
        country_code: geo.country_code?.toLowerCase() ?? event.country_code,
        city: geo.city,
        lat: geo.latitude,
        lng: geo.longitude,
      }
    } catch {
      return event
    }
  }

  async getLiveEvents(since: Date): Promise<LiveEvent[]> {
    const events = await this.listAnalyticsEvents({ created_at: { $gt: since } }, { order: { created_at: "DESC" }, take: 200 })
    return events.map(e => ({
      ...e,
      created_at: new Date(e.created_at).toISOString(),
    })) as unknown as LiveEvent[]
  }

  async getStats(since: Date) {
    const events = await this.listAnalyticsEvents({ created_at: { $gt: since } }, { take: 10000 })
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