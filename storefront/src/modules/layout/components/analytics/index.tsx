"use client"

import { usePathname } from "next/navigation"
import { useEffect } from "react"
import { cleanRecording, statsUrl } from "@lib/util/stats-url"
import { stat, statsReady } from "@lib/util/stats"
import { clickStat, recordable } from "@lib/util/stats-event"

// Literal process.env.NEXT_PUBLIC_* references so Next can inline them in the client bundle.
const GA_ID = process.env.NEXT_PUBLIC_GA_ID || ""
const PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID || ""

type W = Window & { kcStatsClean?: (type: string, payload: { url?: string; referrer?: string }) => unknown; kcRecordingGuard?: boolean; dataLayer?: unknown[]; gtag?: (...a: unknown[]) => void; fbq?: ((...a: unknown[]) => void) & { queue?: unknown[]; loaded?: boolean; version?: string; callMethod?: (...a: unknown[]) => void; push?: unknown } }
const GA_NAMES: Record<string, string> = { ViewContent: "view_item", AddToCart: "add_to_cart", InitiateCheckout: "begin_checkout", Purchase: "purchase" }

// Umami (the shop's own visitor statistics) counts page views by itself; these are the steps of its funnel
const UMAMI_NAMES: Record<string, string> = { ViewContent: "view-product", AddToCart: "add-to-bag", InitiateCheckout: "checkout", Purchase: "order" }
/**
 * One shop event to Umami, Google Analytics 4 and the Meta Pixel (whichever is switched on). Names are Meta's
 * standard ones. `id` de-duplicates: the backend sends the same Purchase from the server (Conversions API) with
 * the order id, and Meta counts the pair once.
 */
export function track(name: "ViewContent" | "AddToCart" | "InitiateCheckout" | "Purchase", params: { value?: number; content_ids?: string[]; transaction_id?: string; stats?: Record<string, string> } = {}, id?: string) {
  const w = window as W
  const money = params.value == null ? {} : { value: params.value, currency: "BDT" }
  // `stats` is for Umami alone: how an order is paid, where it goes
  stat(UMAMI_NAMES[name], name === "Purchase" ? { ...(params.value != null ? { revenue: params.value, currency: "BDT" } : {}), ...params.stats } : undefined)
  w.fbq?.("track", name, { ...money, ...(params.content_ids ? { content_ids: params.content_ids, content_type: "product" } : {}) }, id ? { eventID: id } : undefined)
  w.gtag?.("event", GA_NAMES[name], { ...money, ...(params.transaction_id ? { transaction_id: params.transaction_id } : {}), ...(params.content_ids ? { items: params.content_ids.map((item_id) => ({ item_id })) } : {}) })
}

/** Sends one event when the page it sits on is shown. With `once`, never twice for the same key (a reloaded thank-you page). */
export function Track({ name, value, ids, id, once, stats }: { name: Parameters<typeof track>[0]; value?: number; ids?: string[]; id?: string; once?: string; stats?: Record<string, string> }) {
  useEffect(() => {
    try { if (once) { if (sessionStorage.getItem(once)) return; sessionStorage.setItem(once, "1") } } catch { /* private mode: send it */ }
    track(name, { value, content_ids: ids, transaction_id: id, stats }, id)
  }, [name, id, once]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}

/** The recorder cannot be told to clean page addresses, so its own requests are cleaned as they leave. */
function guardRecording() {
  const w = window as W
  if (w.kcRecordingGuard) return
  w.kcRecordingGuard = true
  const send = window.fetch
  window.fetch = (input, init) =>
    send.call(window, input, typeof input === "string" && input.endsWith("/api/record") && typeof init?.body === "string" ? { ...init, body: cleanRecording(init.body) } : init)
}

/**
 * Umami, Google Analytics 4 and the Meta Pixel. Nothing loads unless switched on: Umami by the server's UMAMI_WEBSITE_ID (read at run
 * time, handed down by the layout), the other two by NEXT_PUBLIC_GA_ID / NEXT_PUBLIC_META_PIXEL_ID at build time.
 * Page views follow the route; "add to bag" follows the same event that bumps the bag icon, so every add button counts.
 */
export default function Analytics({ umamiSrc, umamiId }: { umamiSrc?: string; umamiId?: string }) {
  const pathname = usePathname()
  useEffect(() => {
    // Umami's heatmap screen shows the shop inside a frame: that is the owner looking, not a visitor
    if (window.self !== window.top) return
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
      s.dataset.performance = "true" // real page speed from visitors' own devices
      s.onload = statsReady
      document.head.appendChild(s)
      // session replays and heatmaps: what is recorded, how much is hidden and whether at all is set in Umami (website > Settings)
      if (recordable(location.pathname)) {
        guardRecording()
        const r = document.createElement("script")
        r.async = true
        r.src = umamiSrc.replace(/script\.js$/, "recorder.js")
        r.dataset.websiteId = umamiId
        document.head.appendChild(r)
      }
    }
    const added = () => track("AddToCart")
    // calls, WhatsApp and shares are plain links all over the shop: heard here, not wired one by one
    const clicked = (e: MouseEvent) => {
      const link = (e.target as Element | null)?.closest?.("a[href]")
      const name = link && clickStat(link.getAttribute("href") || "")
      if (name) stat(name)
    }
    window.addEventListener("kc:cart-added", added)
    document.addEventListener("click", clicked, true)
    return () => {
      window.removeEventListener("kc:cart-added", added)
      document.removeEventListener("click", clicked, true)
    }
  }, [umamiId, umamiSrc])
  useEffect(() => {
    const w = window as W
    w.fbq?.("track", "PageView")
    w.gtag?.("event", "page_view", { page_path: pathname })
  }, [pathname])
  return null
}
