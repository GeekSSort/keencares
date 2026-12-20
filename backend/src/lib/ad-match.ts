/** Copy of storefront/src/lib/tracking/match.ts (the browser and the server must hash the same text); __tests__/ad-match-drift.unit.spec.ts
 * compares the two. Change both together. */
/**
 * The customer details an ad platform uses to recognise a buyer (Meta "advanced matching", Google "enhanced conversions"),
 * written the way they ask for them. Pure, no imports: the backend has a copy (backend/src/lib/ad-match.ts) and
 * `ad-match-drift.unit.spec.ts` runs both on the same inputs, so the browser and the server always hash the same text.
 * Checked by match.check.mts.
 *
 * Never put these in an address, an event name or a GA4 parameter: they only travel as advanced-matching fields.
 */

/** Digits only, Bangla digits too. */
const digits = (s: string) => s.replace(/[০-৯]/g, (c) => String("০১২৩৪৫৬৭৮৯".indexOf(c))).replace(/\D/g, "")

/** 01712345678, +880 1712-345678, ০১৭১২৩৪৫৬৭৮ → "8801712345678" (what Meta hashes); undefined when it is not a BD mobile. */
export function adPhone(raw?: string | null): string | undefined {
  let d = digits(raw || "")
  if (d.startsWith("00880")) d = d.slice(2)
  if (d.startsWith("880")) d = d.slice(3)
  else if (d.startsWith("88") && d.length === 12) d = d.slice(2)
  if (d.startsWith("0")) d = d.slice(1)
  return /^1[3-9]\d{8}$/.test(d) ? "880" + d : undefined
}

/** Google's form of the same number: "+8801712345678". */
export const googlePhone = (raw?: string | null) => {
  const p = adPhone(raw)
  return p ? "+" + p : undefined
}

export const adEmail = (raw?: string | null) => {
  const e = (raw || "").trim().toLowerCase()
  // a guest with no e-mail gets <phone>@phone.invalid: that is not an address anyone owns
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && !e.endsWith(".invalid") ? e : undefined
}

// titles people type before their name; they are not part of it
const HONORIFICS = new Set(["md", "mohammad", "mohammed", "muhammad", "mohd", "mst", "mosammat", "most", "mrs", "mr", "ms", "miss", "dr", "sk", "sheikh"])

/** "Md. Rahim Uddin" → { fn: "rahim", ln: "uddin" }. Bangla script stays as typed (lowercasing does nothing to it). */
export function adName(full?: string | null): { fn?: string; ln?: string } {
  const words = (full || "")
    .toLowerCase()
    .split(/\s+/)
    .map((w) => w.replace(/[.,'"`()\-_/]/g, ""))
    .filter(Boolean)
  while (words.length > 1 && HONORIFICS.has(words[0])) words.shift()
  if (!words.length) return {}
  return words.length === 1 ? { fn: words[0] } : { fn: words[0], ln: words.slice(1).join("") }
}

/** A place name as Meta wants it: lowercase letters only. "Cox's Bazar" → "coxsbazar", "Dhaka City" → "dhaka". */
export function adPlace(raw?: string | null): string | undefined {
  const s = (raw || "").trim().toLowerCase()
  if (!s) return undefined
  if (s === "dhaka city" || s.startsWith("dhaka (")) return "dhaka"
  const out = s.replace(/[^a-z\u0980-\u09ff]/g, "")
  return out || undefined
}

export type MatchInput = { phone?: string | null; email?: string | null; name?: string | null; district?: string | null; division?: string | null; customerId?: string | null }

/** The plain (not yet hashed) fields, Meta's names. external_id is the customer id when signed in, else the phone. */
export type AdMatch = { ph?: string; em?: string; fn?: string; ln?: string; ct?: string; st?: string; country: "bd"; external_id?: string }

export function adMatch(m: MatchInput): AdMatch {
  const ph = adPhone(m.phone)
  const out: AdMatch = { country: "bd" }
  if (ph) out.ph = ph
  const em = adEmail(m.email)
  if (em) out.em = em
  const n = adName(m.name)
  if (n.fn) out.fn = n.fn
  if (n.ln) out.ln = n.ln
  const ct = adPlace(m.district)
  if (ct) out.ct = ct
  const st = adPlace(m.division)
  if (st) out.st = st
  const ext = (m.customerId || "").trim() || ph
  if (ext) out.external_id = ext
  return out
}
