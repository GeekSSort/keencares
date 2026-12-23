import { stat } from "@lib/util/stats"
import { statsUrl } from "@lib/util/stats-url"
import { consent } from "./consent"
import { CURRENCY, ga4Params, metaEvent, type EventName, type Events, type Item, type UserData } from "./events"
import { gtmPushes } from "./gtm"

/**
 * The one way the storefront reports what a shopper did (plan 7.1): components call `track(name, payload)` and never `fbq`, `gtag`,
 * `ttq` or `clarity` themselves. Where it goes depends on what the owner switched on (admin: Shop settings > Ads and analytics tags):
 *
 * - Google Tag Manager on: every event is pushed to `window.dataLayer` with its event_id and the team builds the tags in GTM
 *   (docs/ANALYTICS.md lists the triggers). The shop then loads no GA4 or Pixel code of its own, so nothing is counted twice.
 * - Without GTM: GA4, the Meta Pixel and the Google Ads tag are called here directly, with the same names and ids.
 * - Either way, Meta's events also go to the shop's own server (`/api/ev`), which sends them to Meta's Conversions API with the same
 *   event_id, the visitor's IP and browser, and its fbp / fbc cookies: Meta keeps one copy and still gets the event when the Pixel is
 *   blocked. Purchase and Subscribe are sent by the server from the order itself, never from the browser's word.
 * - Umami (the shop's own statistics) keeps its four funnel steps.
 *
 * Marketing events wait for marketing consent; GA4 for analytics consent (consent.ts). `window.kcEvents` keeps the last 100 events
 * for testing (the e2e specs read it) and for anyone checking by hand in the browser console.
 */

export type TrackConfig = {
  gtm?: string
  ga4?: string
  pixel?: string
  clarity?: string
  ads?: string
  adsLabels?: Partial<Record<"purchase" | "add_to_cart" | "begin_checkout" | "contact_click", string>>
  /** the server has a Conversions API token: send Meta events there too */
  capi?: boolean
}

type Fn = (...a: unknown[]) => void
type W = Window & { dataLayer?: unknown[]; gtag?: Fn; fbq?: Fn; clarity?: Fn; kcEvents?: unknown[]; kcTrack?: TrackConfig }

let cfg: TrackConfig | null = null
/** The fields already given to Tag Manager, emptied before the next event (gtm.ts). */
const gtmSent = new Set<string>()
const early: [EventName, unknown, string | undefined][] = []

/** Called once the tags are set up (Analytics component). Events sent before it wait in order. */
export function setTrackConfig(c: TrackConfig) {
  cfg = c
  ;(window as W).kcTrack = c
  early.splice(0).forEach(([n, p, id]) => send(n, p as never, id))
}

const uuid = () => {
  try { return crypto.randomUUID() } catch { return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}` }
}

const read = <T,>(key: string, fallback: T): T => {
  try { const v = sessionStorage.getItem(key); return v ? (JSON.parse(v) as T) : fallback } catch { return fallback }
}
const write = (key: string, value: unknown) => { try { sessionStorage.setItem(key, JSON.stringify(value)) } catch {} }

/** The list a product was picked from, by variant id, so the bag and the order carry it (plan 7.5). */
export function rememberList(items: Item[]) {
  const lists = read<Record<string, { id: string; name: string; index?: number }>>("kc_lists", {})
  for (const i of items) if (i.item_list_id) lists[i.item_id] = { id: i.item_list_id, name: i.item_list_name || i.item_list_id, index: i.index }
  const keys = Object.keys(lists)
  for (const k of keys.slice(0, Math.max(0, keys.length - 60))) delete lists[k]
  write("kc_lists", lists)
}
export function lastList(): { item_list_id: string; item_list_name: string; index?: number } | undefined {
  const l = read<{ item_list_id: string; item_list_name: string; index?: number } | null>("kc_last_list", null)
  return l || undefined
}
export const setLastList = (l: { item_list_id: string; item_list_name: string; index?: number }) => write("kc_last_list", l)

const withLists = (items: Item[]) => {
  const lists = read<Record<string, { id: string; name: string; index?: number }>>("kc_lists", {})
  return items.map((i) => (i.item_list_id || !lists[i.item_id] ? i : { ...i, item_list_id: lists[i.item_id].id, item_list_name: lists[i.item_id].name, ...(lists[i.item_id].index != null ? { index: lists[i.item_id].index } : {}) }))
}

/** What the shopper typed at checkout (or the signed-in customer's id), kept for this visit so later events match too (plan 7.3). */
export function rememberUser(u: UserData) {
  const known = read<UserData>("kc_ud", {})
  const next = { ...known, ...Object.fromEntries(Object.entries(u).filter(([, v]) => !!v)) }
  write("kc_ud", next)
  return next
}
export const knownUser = () => read<UserData>("kc_ud", {})

let customerId: string | undefined
/** The signed-in customer: GA4 user_id, and Meta's external_id. */
export function setCustomer(id?: string) {
  customerId = id
  if (id) rememberUser({ external_id: id })
  const w = window as W
  if (cfg?.ga4 && !cfg.gtm && w.gtag) w.gtag("config", cfg.ga4, { user_id: id || null, send_page_view: false })
}
export const isSignedIn = () => !!customerId

const UMAMI: Partial<Record<EventName, string>> = { view_item: "view-product", add_to_cart: "add-to-bag", begin_checkout: "checkout", purchase: "order" }

/** Google's enhanced-conversion form of the person. */
const googleUser = (u: UserData) => ({
  ...(u.ph ? { phone_number: "+" + u.ph } : {}),
  ...(u.em ? { email: u.em } : {}),
  address: { ...(u.fn ? { first_name: u.fn } : {}), ...(u.ln ? { last_name: u.ln } : {}), ...(u.ct ? { city: u.ct } : {}), ...(u.st ? { region: u.st } : {}), country: "BD" },
})

/** Meta's advanced-matching form (the Pixel hashes it). */
const metaUser = (u: UserData) => Object.fromEntries(Object.entries({ ...u, country: "bd" }).filter(([, v]) => !!v))

function send<K extends EventName>(name: K, payload: Events[K], eventId?: string) {
  const w = window as W
  const id = eventId || uuid()
  const time = Math.floor(Date.now() / 1000)
  const p = { ...payload } as Events[K] & { ecommerce?: { items?: Item[] }; user_data?: UserData }
  if (p.ecommerce?.items) p.ecommerce = { ...p.ecommerce, items: withLists(p.ecommerce.items) }
  const user = p.user_data ? rememberUser(p.user_data) : knownUser()
  const ok = consent()

  w.kcEvents = w.kcEvents || []
  w.kcEvents.push({ event: name, event_id: id, ...p })
  if (w.kcEvents.length > 100) w.kcEvents.shift()

  const umami = UMAMI[name]
  if (umami) {
    if (name === "purchase") {
      const e = (p as Events["purchase"]).ecommerce
      stat(umami, { revenue: e.value, currency: CURRENCY, payment: e.payment_type, delivery: e.shipping_tier === "inside_dhaka" ? "inside-dhaka" : "outside-dhaka" })
    } else stat(umami)
  }

  if (cfg?.gtm) {
    w.dataLayer = w.dataLayer || []
    // user_data is the merged one, so a tag set later in the visit still matches the person; user_id is GA4's, for a signed-in shopper
    w.dataLayer.push(...gtmPushes(gtmSent, { event: name, event_id: id, event_time: time, ...p, ...(customerId ? { user_id: customerId } : {}), ...(Object.keys(user).length ? { user_data: user } : {}) }))
  }

  const meta = metaEvent(name, p)
  if (ok.marketing && meta) {
    if (cfg?.pixel && !cfg.gtm && w.fbq) {
      if (p.user_data) w.fbq("init", cfg.pixel, metaUser(user))
      w.fbq(meta.custom ? "trackCustom" : "track", meta.name, meta.data, { eventID: id })
    }
    if (cfg?.capi && meta.mirror) mirror({ event_name: meta.name, event_id: id, event_time: time, custom_data: meta.data, url: sourceUrl(p), user_data: user })
  }

  if (!cfg?.gtm && w.gtag) {
    if (ok.analytics && cfg?.ga4) w.gtag("event", name === "virtual_page_view" ? "page_view" : name, { ...ga4Params(name, p), event_id: id, send_to: cfg.ga4 })
    const label = cfg?.ads && cfg.adsLabels?.[name as keyof NonNullable<TrackConfig["adsLabels"]>]
    if (ok.marketing && label) {
      if (Object.keys(user).length) w.gtag("set", "user_data", googleUser(user))
      const e = (p as { ecommerce?: { value?: number; transaction_id?: string } }).ecommerce
      w.gtag("event", "conversion", { send_to: `${cfg!.ads}/${label}`, ...(e?.value != null ? { value: e.value, currency: CURRENCY } : {}), ...(e?.transaction_id ? { transaction_id: e.transaction_id } : {}) })
    }
  }

  if (ok.analytics && cfg?.clarity && w.clarity && ["add_to_cart", "begin_checkout", "add_payment_info", "purchase", "form_error", "search"].includes(name)) w.clarity("event", name)
}

/** A sensitive product's own address is not sent to Meta (plan 9.11): the shop's catalogue page stands in for it. */
function sourceUrl(p: { ecommerce?: { items?: Item[] } }) {
  const clean = statsUrl(location.href)
  return p.ecommerce?.items?.some((i) => i.sensitive) && location.pathname.startsWith("/products/") ? `${location.origin}/store` : clean
}

function mirror(body: Record<string, unknown>) {
  try {
    const data = JSON.stringify(body)
    if (!navigator.sendBeacon?.("/api/ev", new Blob([data], { type: "application/json" }))) fetch("/api/ev", { method: "POST", body: data, keepalive: true, headers: { "content-type": "application/json" } }).catch(() => {})
  } catch {}
}

/** Report one thing the shopper did. Safe to call anywhere in a client component; does nothing on the server. */
export function track<K extends EventName>(name: K, payload: Events[K], eventId?: string) {
  if (typeof window === "undefined") return
  try {
    if (!cfg) { if (early.length < 50) early.push([name, payload, eventId]); return }
    send(name, payload, eventId)
  } catch {
    // tracking must never break a button
  }
}

/** Fires at most once per key in this browser (a reloaded thank-you page, a revisited checkout). */
export function once(key: string, storage: "local" | "session" = "session"): boolean {
  try {
    const s = storage === "local" ? localStorage : sessionStorage
    if (s.getItem(key)) return false
    s.setItem(key, "1")
    return true
  } catch {
    return true
  }
}

/** Whether the shopper ticked "Text me offers", for the thank-you page: Medusa's store API never hands an order's metadata back to the
 * shop's pages, so the page cannot read kc_sms_ok itself. Kept for this tab (a bKash or card payment comes back to it). */
export const markSmsOptIn = (on: boolean) => { try { on ? sessionStorage.setItem("kc_sms_optin", "1") : sessionStorage.removeItem("kc_sms_optin") } catch {} }
const takeSmsOptIn = () => {
  try {
    const on = sessionStorage.getItem("kc_sms_optin") === "1"
    sessionStorage.removeItem("kc_sms_optin")
    return on
  } catch {
    return false
  }
}

/** "Buy now" goes to the checkout: it then reports begin_checkout as checkout_type buy_now (plan 8.1). */
export const markBuyNow = () => { try { sessionStorage.setItem("kc_buy_now", "1") } catch {} }
export function takeBuyNow(): boolean {
  try { const on = sessionStorage.getItem("kc_buy_now") === "1"; sessionStorage.removeItem("kc_buy_now"); return on } catch { return false }
}

/**
 * One purchase per order in this browser (a reload or a later visit sends nothing), then tells the shop the browser sent it, so the
 * server does not send GA4 a second copy (plan 5). Meta's Purchase comes from the server only (metaEvent: mirror false); the Pixel's
 * copy carries the same event id, so Meta keeps one. sms_opt_in (Meta "Subscribe") when the shopper ticked "Text me offers".
 */
export function trackPurchase(o: { orderId: string; eventId: string; payload: Events["purchase"]; smsOptIn?: boolean; subscribeId?: string }) {
  if (!once(`kc_purchase_${o.eventId}`, "local")) return
  track("purchase", o.payload, o.eventId)
  if (o.smsOptIn ?? takeSmsOptIn()) track("sms_opt_in", { source: "checkout" }, o.subscribeId)
  try {
    navigator.sendBeacon?.("/api/ev/ack", new Blob([JSON.stringify({ order_id: o.orderId })], { type: "application/json" }))
  } catch {
    /* the server falls back after 30 minutes: at worst GA4 gets its copy late */
  }
}

let searching: ReturnType<typeof setTimeout> | undefined
/** The search box answers every letter: only the word the shopper stopped on (1.5 s) is a search (plan 8.7). Long numbers and e-mail
 * addresses are never sent (a phone number typed in the box). content_ids = the first product ids shown. */
export function trackSearch(q: string, results: { id: string }[], location: "header" | "page" = "header") {
  clearTimeout(searching)
  searching = setTimeout(() => {
    const term = q.trim().toLowerCase().slice(0, 80)
    if (!term || /\d{6,}/.test(term) || term.includes("@")) return
    track("search", { search_term: term, results_count: results.length, search_location: location, ...(results.length ? { content_ids: results.slice(0, 10).map((r) => r.id) } : {}) })
  }, 1500)
}
