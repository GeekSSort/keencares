"use client"

import { usePathname } from "next/navigation"
import { useEffect, useRef } from "react"
import { startWatchers } from "@lib/tracking/watch"
import { cleanRecording, statsUrl } from "@lib/util/stats-url"
import { stat, statsReady } from "@lib/util/stats"
import { clickStat, recordable } from "@lib/util/stats-event"
import { applyConsent, consent } from "@lib/tracking/consent"
import { pageType } from "@lib/tracking/events"
import { isSignedIn, knownUser, setTrackConfig, track, type TrackConfig } from "@lib/tracking/track"

type Fn = ((...a: unknown[]) => void) & { queue?: unknown[]; q?: unknown[]; loaded?: boolean; version?: string; callMethod?: (...a: unknown[]) => void; push?: unknown; disablePushState?: boolean }
type W = Window & { kcStatsClean?: (type: string, payload: { url?: string; referrer?: string }) => unknown; kcRecordingGuard?: boolean; dataLayer?: unknown[]; gtag?: Fn; fbq?: Fn; clarity?: Fn }

// Google's Consent Mode: visitors in these regions start with everything denied until they accept (plan 6.3)
const STRICT_REGIONS = ["AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IS", "IE", "IT", "LV", "LI", "LT", "LU", "MT", "NL", "NO", "PL", "PT", "RO", "SK", "SI", "ES", "SE", "GB", "CH"]

/** The recorder cannot be told to clean page addresses, so its own requests are cleaned as they leave. */
function guardRecording() {
  const w = window as W
  if (w.kcRecordingGuard) return
  w.kcRecordingGuard = true
  const send = window.fetch
  window.fetch = (input, init) =>
    send.call(window, input, typeof input === "string" && input.endsWith("/api/record") && typeof init?.body === "string" ? { ...init, body: cleanRecording(init.body) } : init)
}

const load = (src: string) => { const s = document.createElement("script"); s.async = true; s.src = src; document.head.appendChild(s) }

/** Where on the page a contact link sits, for contact_click (plan 8.2): the nearest `data-track-loc`, else the kind of page. */
const linkPlace = (a: Element) => a.closest("[data-track-loc]")?.getAttribute("data-track-loc") || (a.closest("footer") ? "footer" : a.closest("header") ? "header" : pageType(location.pathname))

/** Sets up the tags the owner switched on (see lib/tracking/track.ts for where each event goes). */
function startTags(cfg: TrackConfig) {
  const w = window as W
  const c = consent()
  const g = (on: boolean) => (on ? "granted" : "denied")
  if (cfg.gtm || cfg.ga4 || cfg.ads) {
    w.dataLayer = w.dataLayer || []
    // gtag must push the arguments object itself, not an array
    w.gtag = w.gtag || (function () { w.dataLayer!.push(arguments) } as Fn) // eslint-disable-line prefer-rest-params
    w.gtag("consent", "default", { ad_storage: "denied", analytics_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", region: STRICT_REGIONS, wait_for_update: 500 })
    w.gtag("consent", "default", { ad_storage: g(c.marketing), analytics_storage: g(c.analytics), ad_user_data: g(c.marketing), ad_personalization: g(c.marketing), functionality_storage: "granted", security_storage: "granted", wait_for_update: 500 })
  }
  if (cfg.gtm) {
    // the team's own container decides what fires; the shop only fills the data layer (and loads nothing else of Google's or Meta's)
    w.dataLayer!.push({ "gtm.start": Date.now(), event: "gtm.js" })
    load(`https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(cfg.gtm)}`)
  } else {
    if (cfg.ga4 || cfg.ads) {
      w.gtag!("js", new Date())
      // page views are sent by hand on every route change (virtual_page_view), so GA4's own would count them twice
      if (cfg.ga4) w.gtag!("config", cfg.ga4, { send_page_view: false })
      if (cfg.ads) w.gtag!("config", cfg.ads, { allow_enhanced_conversions: true })
      load(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(cfg.ga4 || cfg.ads!)}`)
    }
    if (cfg.pixel && !w.fbq) {
      const fbq = function (...a: unknown[]) { if (fbq.callMethod) fbq.callMethod(...a); else fbq.queue!.push(a) } as Fn
      fbq.queue = []; fbq.loaded = true; fbq.version = "2.0"; fbq.push = fbq
      // the shop sends PageView itself on every route change, and no event is guessed from button text (plan 9.3)
      fbq.disablePushState = true
      w.fbq = fbq
      if (!c.marketing) fbq("consent", "revoke")
      fbq("set", "autoConfig", false, cfg.pixel)
      const u = knownUser()
      fbq("init", cfg.pixel, Object.fromEntries(Object.entries({ ...u, country: "bd" }).filter(([, v]) => !!v)))
      load("https://connect.facebook.net/en_US/fbevents.js")
    }
  }
  if (cfg.clarity && c.analytics && !w.clarity) {
    const clarity = function (...a: unknown[]) { (clarity.q = clarity.q || []).push(a) } as Fn
    w.clarity = clarity
    load(`https://www.clarity.ms/tag/${encodeURIComponent(cfg.clarity)}`)
  }
  applyConsent(c)
  setTrackConfig(cfg)
}

/**
 * Umami (the shop's own statistics) and the ad and analytics tags. Nothing loads unless switched on: Umami by the server's
 * UMAMI_WEBSITE_ID, the rest by the owner's ids (admin: Shop settings > Ads and analytics tags, `config`).
 * Page views follow the route; calls, WhatsApp and share links are heard here for the whole shop.
 */
export default function Analytics({ umamiSrc, umamiId, config }: { umamiSrc?: string; umamiId?: string; config?: TrackConfig }) {
  const pathname = usePathname()
  const started = useRef(false)
  const lastTitle = useRef("")
  useEffect(() => {
    // Umami's heatmap screen shows the shop inside a frame: that is the owner looking, not a visitor
    if (window.self !== window.top) return
    const w = window as W
    if (!started.current) {
      started.current = true
      startTags(config || {})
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
    // calls, WhatsApp, e-mail and shares are plain links all over the shop: heard here, not wired one by one
    const clicked = (e: MouseEvent) => {
      const link = (e.target as Element | null)?.closest?.("a[href]")
      if (!link) return
      const href = link.getAttribute("href") || ""
      const name = clickStat(href)
      if (name) stat(name)
      if (name === "call-shop") track("contact_click", { method: "phone", location: linkPlace(link) })
      else if (name === "whatsapp") track("contact_click", { method: "whatsapp", location: linkPlace(link) })
      else if (name === "share") track("share", { method: href.includes("facebook") ? "facebook" : "whatsapp", ...(location.pathname.startsWith("/products/") ? { item_id: location.pathname.split("/")[2] } : {}) })
      else if (href.startsWith("mailto:")) track("contact_click", { method: "email", location: linkPlace(link) })
      else if (/m\.me\/|messenger\.com/.test(href)) track("contact_click", { method: "messenger", location: linkPlace(link) })
    }
    document.addEventListener("click", clicked, true)
    return () => document.removeEventListener("click", clicked, true)
  }, [umamiId, umamiSrc, config])

  useEffect(() => {
    if (window.self !== window.top) return
    // the new page sets its title a moment after the route changes (later still when its metadata streams):
    // wait until the title is not the last page's, at most 1.5 s
    const before = lastTitle.current
    let waited = 0
    let t: ReturnType<typeof setTimeout>
    const send = () => {
      if ((!document.title || document.title === before) && waited < 1500) {
        waited += 100
        t = setTimeout(send, 100)
        return
      }
      lastTitle.current = document.title
      track("virtual_page_view", {
        page_type: pageType(location.pathname + location.search, !!document.querySelector("[data-not-found]")),
        language: document.documentElement.lang?.startsWith("bn") ? "bn" : "en",
        login_status: isSignedIn() ? "logged_in" : "guest",
        page_title: document.title,
        page_location: statsUrl(location.href),
      })
    }
    t = setTimeout(send, 150)
    // lists, banners and questions seen on this page (lib/tracking/watch.ts); a new page starts a new count
    let stop = () => {}
    const w = setTimeout(() => { stop = startWatchers() }, 300)
    return () => { clearTimeout(t); clearTimeout(w); stop() }
  }, [pathname])
  return null
}
