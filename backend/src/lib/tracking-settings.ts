import { MedusaContainer } from "@medusajs/framework/types"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { open, seal } from "./courier-settings"
import { saveStoreMeta } from "./store-meta"

/**
 * The shop's ad and analytics tags (Analytics plan v1.1), set by the owner on admin Shop settings > "Ads and analytics tags" and kept in
 * store.metadata.kc_tracking. The two secrets (Meta's Conversions API token and GA4's Measurement Protocol secret) are encrypted like the
 * courier keys and never sent back to a browser; the public ids are read by the storefront through GET /store/kc/tracking.
 *
 *   gtm         Google Tag Manager container (GTM-XXXX). When set, the website loads only GTM and pushes every event to its dataLayer.
 *   ga4         GA4 measurement id (G-XXXX).
 *   ga4_secret  GA4 Measurement Protocol API secret: the server sends GA4 the purchase when the browser did not, and delivered / refunded.
 *   pixel       Meta Pixel (dataset) id.
 *   capi_token  Meta Conversions API access token: the server sends Purchase and the cash-on-delivery stages, and relays browser events.
 *   test_code   Meta's "Test events" code while the team is checking (empty in normal running).
 *   ads         Google Ads conversion id (AW-123), with a conversion label per event in `ads_labels`.
 *   clarity     Microsoft Clarity project id (heatmaps and recordings).
 *   since       Dhaka day (YYYY-MM-DD) from which orders get their status events (confirmed, delivered...): set when the server events are
 *               first switched on, so years of old orders are not sent to Meta at once.
 * An empty box falls back to the stack's environment (META_PIXEL_ID, META_CAPI_TOKEN, GA4_ID, GA4_API_SECRET), so nothing set before breaks.
 * Pure parts are checked by __tests__/tracking-settings.unit.spec.ts.
 */
export const ADS_LABEL_EVENTS = ["purchase", "add_to_cart", "begin_checkout", "contact_click"] as const
export type AdsLabels = Partial<Record<(typeof ADS_LABEL_EVENTS)[number], string>>

type Saved = {
  gtm?: string; ga4?: string; ga4_secret?: string; pixel?: string; capi_token?: string; test_code?: string
  ads?: string; ads_labels?: AdsLabels; clarity?: string; since?: string
}

export type TrackingInput = {
  gtm?: string; ga4?: string; ga4_secret?: string; pixel?: string; capi_token?: string; test_code?: string
  ads?: string; ads_labels?: AdsLabels; clarity?: string; since?: string
  /** remove a saved secret */
  clear?: ("ga4_secret" | "capi_token")[]
}

// ---- what a typed id must look like (the admin form shows the same rules) ----
const up = (v: unknown) => (typeof v === "string" ? v.trim() : "")
export const cleanGtm = (v: unknown) => { const s = up(v).toUpperCase(); return /^GTM-[A-Z0-9]{4,12}$/.test(s) ? s : "" }
export const cleanGa4 = (v: unknown) => { const s = up(v).toUpperCase(); return /^G-[A-Z0-9]{4,16}$/.test(s) ? s : "" }
export const cleanPixel = (v: unknown) => { const s = up(v).replace(/\s/g, ""); return /^\d{10,20}$/.test(s) ? s : "" }
export const cleanAds = (v: unknown) => { const s = up(v).toUpperCase().replace(/^(\d)/, "AW-$1"); return /^AW-\d{6,14}$/.test(s) ? s : "" }
export const cleanLabel = (v: unknown) => { const s = up(v); return /^[A-Za-z0-9_-]{4,40}$/.test(s) ? s : "" }
export const cleanClarity = (v: unknown) => { const s = up(v).toLowerCase(); return /^[a-z0-9]{6,16}$/.test(s) ? s : "" }
export const cleanTestCode = (v: unknown) => { const s = up(v).toUpperCase(); return /^TEST[A-Z0-9]{2,12}$/.test(s) ? s : "" }
export const cleanDay = (v: unknown) => { const s = up(v); return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : "" }

/** What a box that is not empty but wrong should say: the admin refuses it instead of saving nothing silently. */
export function trackingProblems(i: TrackingInput): string[] {
  const out: string[] = []
  const bad = (raw: unknown, clean: (v: unknown) => string, msg: string) => { if (up(raw) && !clean(raw)) out.push(msg) }
  bad(i.gtm, cleanGtm, "Tag Manager id looks like GTM-ABC1234")
  bad(i.ga4, cleanGa4, "GA4 measurement id looks like G-ABC123DEF4")
  bad(i.pixel, cleanPixel, "Meta Pixel id is 10 to 20 digits")
  bad(i.ads, cleanAds, "Google Ads id looks like AW-123456789")
  bad(i.clarity, cleanClarity, "Clarity project id is the short code in its install snippet")
  bad(i.test_code, cleanTestCode, "Meta test code looks like TEST12345")
  bad(i.since, cleanDay, "Start date is YYYY-MM-DD")
  for (const k of ADS_LABEL_EVENTS) bad(i.ads_labels?.[k], cleanLabel, `Google Ads label for ${k} is letters, digits, - and _`)
  if (up(i.capi_token) && up(i.capi_token).length < 40) out.push("The Conversions API token is long (over 100 characters): paste all of it")
  if (up(i.ga4_secret) && up(i.ga4_secret).length < 10) out.push("The GA4 API secret is about 22 characters: paste all of it")
  return out
}

export type TrackingConfig = {
  gtm: string; ga4: string; ga4Secret: string; pixel: string; capiToken: string; testCode: string
  ads: string; adsLabels: AdsLabels; clarity: string; since: string
}

/** The saved record plus the environment fallback, opened (server only). */
export function resolveTracking(saved: Saved | undefined, env: Record<string, string | undefined>): TrackingConfig {
  const s = saved || {}
  const labels: AdsLabels = {}
  for (const k of ADS_LABEL_EVENTS) { const l = cleanLabel(s.ads_labels?.[k]); if (l) labels[k] = l }
  return {
    gtm: cleanGtm(s.gtm),
    ga4: cleanGa4(s.ga4) || cleanGa4(env.GA4_ID) || cleanGa4(env.NEXT_PUBLIC_GA_ID),
    ga4Secret: open(s.ga4_secret) || up(env.GA4_API_SECRET),
    pixel: cleanPixel(s.pixel) || cleanPixel(env.META_PIXEL_ID) || cleanPixel(env.NEXT_PUBLIC_META_PIXEL_ID),
    capiToken: open(s.capi_token) || up(env.META_CAPI_TOKEN),
    testCode: cleanTestCode(s.test_code),
    ads: cleanAds(s.ads),
    adsLabels: labels,
    clarity: cleanClarity(s.clarity),
    since: cleanDay(s.since),
  }
}

/** What the website may know: ids only, and whether the server relays Meta events. */
export function publicTracking(c: TrackingConfig) {
  return {
    ...(c.gtm ? { gtm: c.gtm } : {}),
    ...(c.ga4 ? { ga4: c.ga4 } : {}),
    ...(c.pixel ? { pixel: c.pixel } : {}),
    ...(c.clarity ? { clarity: c.clarity } : {}),
    ...(c.ads ? { ads: c.ads, adsLabels: c.adsLabels } : {}),
    capi: !!(c.pixel && c.capiToken),
  }
}

/** What the admin screen shows: the ids, whether each secret is saved (never the secret), and where it came from. */
export function adminTracking(saved: Saved | undefined, c: TrackingConfig) {
  const s = saved || {}
  return {
    gtm: c.gtm, ga4: c.ga4, pixel: c.pixel, ads: c.ads, ads_labels: c.adsLabels, clarity: c.clarity, test_code: c.testCode, since: c.since,
    capi_token: c.capiToken ? (open(s.capi_token) ? "saved" : "env") : "none",
    ga4_secret: c.ga4Secret ? (open(s.ga4_secret) ? "saved" : "env") : "none",
  }
}

/** The saved record after a change: an id box typed empty is removed, a secret is kept unless a new one is typed or it is cleared. */
export function nextSaved(saved: Saved | undefined, i: TrackingInput, today: string): Saved {
  const s: Saved = { ...(saved || {}) }
  const setId = (k: keyof Saved, raw: unknown, clean: (v: unknown) => string) => {
    if (raw === undefined) return
    const v = clean(raw)
    if (v) (s as Record<string, unknown>)[k] = v
    else delete (s as Record<string, unknown>)[k]
  }
  setId("gtm", i.gtm, cleanGtm)
  setId("ga4", i.ga4, cleanGa4)
  setId("pixel", i.pixel, cleanPixel)
  setId("ads", i.ads, cleanAds)
  setId("clarity", i.clarity, cleanClarity)
  setId("test_code", i.test_code, cleanTestCode)
  setId("since", i.since, cleanDay)
  if (i.ads_labels) {
    const labels: AdsLabels = {}
    for (const k of ADS_LABEL_EVENTS) { const l = cleanLabel(i.ads_labels[k]); if (l) labels[k] = l }
    if (Object.keys(labels).length) s.ads_labels = labels
    else delete s.ads_labels
  }
  if (up(i.capi_token)) s.capi_token = seal(up(i.capi_token))
  if (up(i.ga4_secret)) s.ga4_secret = seal(up(i.ga4_secret))
  for (const k of i.clear || []) delete s[k]
  // the first time server events can run, orders from today on get their status events (never the shop's whole past)
  if (!s.since && (s.capi_token || s.ga4_secret)) s.since = today
  return s
}

// ---- reading and saving ----
async function readSaved(container: MedusaContainer) {
  const [store] = await container.resolve(Modules.STORE).listStores({}, { take: 1, select: ["id", "metadata"] })
  if (!store) throw new MedusaError(MedusaError.Types.NOT_FOUND, "The store is not set up yet")
  return (store.metadata?.kc_tracking as Saved) || {}
}

let cached: { at: number; c: TrackingConfig } | null = null
/** The tags, cached 30 s (every relayed browser event reads it). */
export async function trackingConfig(container: MedusaContainer): Promise<TrackingConfig> {
  if (cached && Date.now() - cached.at < 30_000) return cached.c
  const c = resolveTracking(await readSaved(container).catch(() => ({})), process.env)
  cached = { at: Date.now(), c }
  return c
}

export async function trackingAdminView(container: MedusaContainer) {
  const saved = await readSaved(container)
  return adminTracking(saved, resolveTracking(saved, process.env))
}

export async function saveTracking(container: MedusaContainer, input: TrackingInput, today: string) {
  const problems = trackingProblems(input)
  if (problems.length) throw new MedusaError(MedusaError.Types.INVALID_DATA, problems.join(". "))
  const before = await readSaved(container)
  const next = nextSaved(before, input, today)
  await saveStoreMeta(container, { kc_tracking: next })
  cached = null
  const changed = (["gtm", "ga4", "pixel", "ads", "clarity", "test_code", "since"] as const).filter((k) => (before[k] || "") !== (next[k] || ""))
  if (JSON.stringify(before.ads_labels || {}) !== JSON.stringify(next.ads_labels || {})) changed.push("ads_labels" as never)
  if (before.capi_token !== next.capi_token) changed.push("capi_token" as never)
  if (before.ga4_secret !== next.ga4_secret) changed.push("ga4_secret" as never)
  return { tracking: adminTracking(next, resolveTracking(next, process.env)), changed: changed as string[] }
}
