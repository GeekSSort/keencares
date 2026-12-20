"use client"

import { useEffect } from "react"

/**
 * Remembers which ad (or site) brought the visitor, for 30 days, in the `kc_attr` cookie. Checkout copies it to the
 * order so Admin > Ads can say which ads sell. An ad click (utm_*, fbclid, gclid) always replaces what was saved;
 * an outside referrer only fills an empty cookie. Reading it back is lib/data/checkout.ts; the rules are lib/ads.ts in the backend.
 */
export default function Attribution() {
  useEffect(() => {
    try {
      const q = new URLSearchParams(location.search)
      const get = (k: string) => (q.get(k) || "").slice(0, 200)
      const attr = { utm_source: get("utm_source"), utm_medium: get("utm_medium"), utm_campaign: get("utm_campaign"), utm_content: get("utm_content"), utm_term: get("utm_term"), fbclid: get("fbclid"), gclid: get("gclid"), gbraid: get("gbraid"), wbraid: get("wbraid"), ttclid: get("ttclid"), ref: "" }
      const clicked = Object.values(attr).some(Boolean)
      try { const host = new URL(document.referrer).hostname; if (host && host !== location.hostname) attr.ref = host } catch {}
      if (!clicked && (!attr.ref || document.cookie.includes("kc_attr="))) return
      const secure = location.protocol === "https:" ? "; Secure" : ""
      document.cookie = `kc_attr=${encodeURIComponent(JSON.stringify(attr))}; Max-Age=${30 * 86400}; Path=/; SameSite=Lax${secure}`
    } catch {}
  }, [])
  return null
}
