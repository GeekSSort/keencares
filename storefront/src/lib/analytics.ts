const BACKEND_URL = process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL
const ENDPOINT = `${BACKEND_URL}/store/analytics`

const SESSION_KEY = "_kc_sid"

function getSessionId(): string {
  if (typeof window === "undefined") return "ssr"
  let id = localStorage.getItem(SESSION_KEY)
  if (!id) {
    id = crypto.randomUUID()
    localStorage.setItem(SESSION_KEY, id)
  }
  return id
}

function getUtmParams(): Record<string, string | undefined> {
  if (typeof window === "undefined") return {}
  const params = new URLSearchParams(window.location.search)
  return {
    utm_source: params.get("utm_source") || undefined,
    utm_medium: params.get("utm_medium") || undefined,
    utm_campaign: params.get("utm_campaign") || undefined,
  }
}

export type AnalyticsEventType =
  | "page_view"
  | "product_view"
  | "add_to_cart"
  | "checkout_start"
  | "order_complete"

export interface AnalyticsEventPayload {
  product_id?: string
  variant_id?: string
  order_id?: string
  value?: number
  product_title?: string
}

let eventQueue: Array<{
  session_id: string
  type: AnalyticsEventType
  product_id?: string
  variant_id?: string
  order_id?: string
  value?: number
  referrer: string
  utm_source?: string
  utm_medium?: string
  utm_campaign?: string
}> = []

let flushTimer: NodeJS.Timeout | null = null

function scheduleFlush() {
  if (flushTimer) return
  flushTimer = setTimeout(() => {
    flushTimer = null
    flush()
  }, 2000)
}

async function flush() {
  if (!eventQueue.length || !BACKEND_URL) return
  const events = eventQueue.splice(0, eventQueue.length)
  try {
    await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ events }),
      keepalive: true,
    })
  } catch {
    // silently fail, events are lost but don't block UX
  }
}

export function track(type: AnalyticsEventType, payload: AnalyticsEventPayload = {}) {
  if (typeof window === "undefined") return

  const { utm_source, utm_medium, utm_campaign } = getUtmParams()

  eventQueue.push({
    session_id: getSessionId(),
    type,
    ...payload,
    referrer: document.referrer,
    utm_source,
    utm_medium,
    utm_campaign,
  })

  if (type === "order_complete") {
    flush()
  } else {
    scheduleFlush()
  }
}

export function trackPageView(path?: string) {
  track("page_view", { product_title: path || window.location.pathname })
}

export function trackProductView(productId: string, productTitle: string) {
  track("product_view", { product_id: productId, product_title: productTitle })
}

export function trackAddToCart(productId: string, variantId: string, value: number, productTitle: string) {
  track("add_to_cart", { product_id: productId, variant_id: variantId, value, product_title: productTitle })
}

export function trackCheckoutStart(value: number) {
  track("checkout_start", { value })
}

export function trackOrderComplete(orderId: string, value: number) {
  track("order_complete", { order_id: orderId, value })
}

if (typeof window !== "undefined") {
  window.addEventListener("beforeunload", () => {
    if (eventQueue.length) {
      navigator.sendBeacon(ENDPOINT, JSON.stringify({ events: eventQueue }))
      eventQueue = []
    }
  })
}