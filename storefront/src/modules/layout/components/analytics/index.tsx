"use client"

import { usePathname } from "next/navigation"
import { useEffect } from "react"
import { statsUrl } from "@lib/util/stats-url"

// Literal process.env.NEXT_PUBLIC_* references so Next can inline them in the client bundle.
const GA_ID = process.env.NEXT_PUBLIC_GA_ID || ""
const PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID || ""

type Umami = { track: (name: string, data?: Record<string, unknown>) => void }
type W = Window & { umami?: Umami; kcStatsClean?: (type: string, payload: { url?: string; referrer?: string }) => unknown; dataLayer?: unknown[]; gtag?: (...a: unknown[]) => void; fbq?: ((...a: unknown[]) => void) & { queue?: unknown[]; loaded?: boolean; version?: string; callMethod?: (...a: unknown[]) => void; push?: unknown } }
const GA_NAMES: Record<string, string> = { ViewContent: "view_item", AddToCart: "add_to_cart", InitiateCheckout: "begin_checkout", Purchase: "purchase" }

// Umami (the shop's own visitor statistics) counts page views by itself; these are the steps of its funnel
const UMAMI_NAMES: Record<string, string> = { ViewContent: "view-product", AddToCart: "add-to-bag", InitiateCheckout: "checkout", Purchase: "order" }
// its script has no queue of its own, so a step taken before it has arrived waits here
const waiting: [string, Record<string, unknown> | undefined][] = []
const toUmami = (name: string, data?: Record<string, unknown>) => {
  const w = window as W
  if (w.umami) w.umami.track(name, data)
  else if (waiting.length < 20) waiting.push([name, data])
}

/**
 * One shop event to Umami, Google Analytics 4 and the Meta Pixel (whichever is switched on). Names are Meta's
 * standard ones. `id` de-duplicates: the backend sends the same Purchase from the server (Conversions API) with
 * the order id, and Meta counts the pair once.
 */
export function track(name: "ViewContent" | "AddToCart" | "InitiateCheckout" | "Purchase", params: { value?: number; content_ids?: string[]; transaction_id?: string } = {}, id?: string) {
  const w = window as W
  const money = params.value == null ? {} : { value: params.value, currency: "BDT" }
  toUmami(UMAMI_NAMES[name], params.value != null && name === "Purchase" ? { revenue: params.value, currency: "BDT" } : undefined)
  w.fbq?.("track", name, { ...money, ...(params.content_ids ? { content_ids: params.content_ids, content_type: "product" } : {}) }, id ? { eventID: id } : undefined)
  w.gtag?.("event", GA_NAMES[name], { ...money, ...(params.transaction_id ? { transaction_id: params.transaction_id } : {}), ...(params.content_ids ? { items: params.content_ids.map((item_id) => ({ item_id })) } : {}) })
}

/** Sends one event when the page it sits on is shown. With `once`, never twice for the same key (a reloaded thank-you page). */
export function Track({ name, value, ids, id, once }: { name: Parameters<typeof track>[0]; value?: number; ids?: string[]; id?: string; once?: string }) {
  useEffect(() => {
    try { if (once) { if (sessionStorage.getItem(once)) return; sessionStorage.setItem(once, "1") } } catch { /* private mode: send it */ }
    track(name, { value, content_ids: ids, transaction_id: id }, id)
  }, [name, id, once]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}

/**
 * Umami, Google Analytics 4 and the Meta Pixel. Nothing loads unless switched on: Umami by the server's UMAMI_WEBSITE_ID (read at run
 * time, handed down by the layout), the other two by NEXT_PUBLIC_GA_ID / NEXT_PUBLIC_META_PIXEL_ID at build time.
 * Page views follow the route; "add to bag" follows the same event that bumps the bag icon, so every add button counts.
 */
export default function Analytics({ umamiSrc, umamiId }: { umamiSrc?: string; umamiId?: string }) {
  const pathname = usePathname()
  useEffect(() => {
    const w = window as W
    const load = (src: string) => { const s = document.createElement("script"); s.async = true; s.src = src; document.head.appendChild(s) }
    if (GA_ID && !w.gtag) {
      w.dataLayer = w.dataLayer || []
      // gtag must push the arguments object itself, not an array
      w.gtag = function () { w.dataLayer!.push(arguments) } // eslint-disable-line prefer-rest-params
      w.gtag("js", new Date())
      w.gtag("config", GA_ID, { send_page_view: false })
      load(`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`)
    }
    if (PIXEL_ID && !w.fbq) {
      const fbq = function (...a: unknown[]) { if (fbq.callMethod) fbq.callMethod(...a); else fbq.queue!.push(a) } as NonNullable<W["fbq"]>
      fbq.queue = []; fbq.loaded = true; fbq.version = "2.0"; fbq.push = fbq
      w.fbq = fbq
      fbq("init", PIXEL_ID)
      load("https://connect.facebook.net/en_US/fbevents.js")
    }
    if (umamiId && umamiSrc && !document.querySelector("script[data-website-id]")) {
      w.kcStatsClean = (_type, payload) => ({ ...payload, url: statsUrl(payload.url || ""), referrer: statsUrl(payload.referrer || "") })
      const s = document.createElement("script")
      s.async = true
      s.src = umamiSrc
      s.dataset.websiteId = umamiId
      s.dataset.beforeSend = "kcStatsClean"
      s.onload = () => waiting.splice(0).forEach(([name, data]) => w.umami?.track(name, data))
      document.head.appendChild(s)
    }
    const added = () => track("AddToCart")
    window.addEventListener("kc:cart-added", added)
    return () => window.removeEventListener("kc:cart-added", added)
  }, [umamiId, umamiSrc])
  useEffect(() => {
    const w = window as W
    w.fbq?.("track", "PageView")
    w.gtag?.("event", "page_view", { page_path: pathname })
  }, [pathname])
  return null
}
