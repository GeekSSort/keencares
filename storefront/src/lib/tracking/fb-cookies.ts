/**
 * Meta's own browser ids, `_fbp` (this browser) and `_fbc` (the last ad click), in Meta's format `fb.1.<ms>.<value>`. The Pixel writes
 * them with JavaScript, which Safari keeps 7 days at most; the shop's server writes them again as first-party cookies that last 390 days,
 * so a returning shopper is still matched to the ad that brought them (plan 9.3). Pure, checked by fb-cookies.check.mts.
 */
const FB = /^fb\.\d\.\d{10,13}\.[A-Za-z0-9_.-]{1,500}$/

export const FB_COOKIE_DAYS = 390

export function fbCookies(o: { fbp?: string; fbc?: string; url?: string; now: number; random: string }) {
  const fbp = o.fbp && FB.test(o.fbp) ? o.fbp : undefined
  const old = o.fbc && FB.test(o.fbc) ? o.fbc : undefined
  let clickId = ""
  try { clickId = (new URL(o.url || "").searchParams.get("fbclid") || "").replace(/[^A-Za-z0-9_.-]/g, "").slice(0, 500) } catch { /* no address */ }
  // a new ad click replaces the old one; the same click seen again keeps its first time (Meta's rule)
  const fbc = clickId && !(old && old.endsWith(`.${clickId}`)) ? `fb.1.${o.now}.${clickId}` : old
  const newFbp = fbp || `fb.1.${o.now}.${o.random.replace(/\D/g, "").slice(0, 10) || "1"}`
  return { fbp: newFbp, fbc, set: { ...(newFbp !== o.fbp ? { _fbp: newFbp } : {}), ...(fbc && fbc !== o.fbc ? { _fbc: fbc } : {}) } as Record<string, string> }
}

/** GA4's client id from the `_ga` cookie (`GA1.1.123.456` -> `123.456`), so the server's purchase joins the browser's session. */
export function gaClientId(ga?: string) {
  const m = /^GA\d\.\d\.(\d+\.\d+)$/.exec(ga || "")
  return m ? m[1] : undefined
}

/** GA4's session id from the `_ga_<id>` cookie, old format `GS1.1.<session>.…` or new `GS2.1.s<session>$o…`. */
export function gaSessionId(gs?: string) {
  const v = gs || ""
  const m = /^GS1\.\d\.(\d+)\./.exec(v) || /^GS2\.\d\.s(\d+)/.exec(v)
  return m ? m[1] : undefined
}
