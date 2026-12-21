/**
 * The visitor's choice about measurement (plan 6): "analytics" (GA4, Clarity) and "marketing" (Meta, Google Ads). Kept for 12 months in
 * the `kc_consent` cookie as `v1.a1.m0` (version, analytics, marketing). Bangladesh's practice today is notice-and-opt-out, so with no
 * choice made both are on and the banner says so with a "Manage" button (consent-banner); a version bump asks everyone again.
 * Google's own Consent Mode is told the same thing (`applyConsent`); for visitors in the EEA, UK and Switzerland Google defaults to
 * "denied" by itself (the default is set with a `region` list in the Analytics component).
 */

export const CONSENT_COOKIE = "kc_consent"
export const CONSENT_VERSION = "v1"

export type Consent = { analytics: boolean; marketing: boolean; chosen: boolean }

export function parseConsent(raw: string | undefined | null): Consent {
  const m = /^(v\d+)\.a([01])\.m([01])$/.exec(raw || "")
  if (!m || m[1] !== CONSENT_VERSION) return { analytics: true, marketing: true, chosen: false }
  return { analytics: m[2] === "1", marketing: m[3] === "1", chosen: true }
}

export const consentValue = (c: { analytics: boolean; marketing: boolean }) => `${CONSENT_VERSION}.a${c.analytics ? 1 : 0}.m${c.marketing ? 1 : 0}`

const cookieValue = (name: string) => {
  if (typeof document === "undefined") return undefined
  const hit = document.cookie.split("; ").find((c) => c.startsWith(name + "="))
  return hit ? decodeURIComponent(hit.slice(name.length + 1)) : undefined
}

export const consent = (): Consent => parseConsent(cookieValue(CONSENT_COOKIE))

type Fn = (...a: unknown[]) => void
type W = Window & { gtag?: Fn; fbq?: Fn; clarity?: Fn; dataLayer?: unknown[] }

/** Tells every tag that is loaded what the visitor allows. */
export function applyConsent(c: { analytics: boolean; marketing: boolean }) {
  const w = window as W
  const g = (on: boolean) => (on ? "granted" : "denied")
  w.gtag?.("consent", "update", { analytics_storage: g(c.analytics), ad_storage: g(c.marketing), ad_user_data: g(c.marketing), ad_personalization: g(c.marketing) })
  w.fbq?.("consent", c.marketing ? "grant" : "revoke")
  w.clarity?.("consentv2", { ad_Storage: g(c.marketing), analytics_Storage: g(c.analytics) })
  w.dataLayer?.push({ event: "consent_update", consent: { analytics: g(c.analytics), marketing: g(c.marketing) } })
}

export function saveConsent(c: { analytics: boolean; marketing: boolean }) {
  const secure = location.protocol === "https:" ? "; Secure" : ""
  document.cookie = `kc_consent=${consentValue(c)}; Max-Age=${365 * 86400}; Path=/; SameSite=Lax${secure}`
  applyConsent(c)
}
