/** Bangladeshi mobile numbers -> 01XXXXXXXXX (11 digits). Returns null when invalid. A leaf file: modules may import it. */
export function normalizeBdPhone(input?: string | null): string | null {
  if (!input) return null
  // Bangla digits typed on a phone keyboard become ASCII digits FIRST, in every case: this used to map them only when the text had no ASCII digit at
  // all, so a number typed half in each (০১৭১২345678) was valid on the website and the app (which always map) and refused here
  let d = String(input).replace(/[০-৯]/g, (c) => String("০১২৩৪৫৬৭৮৯".indexOf(c))).replace(/[^\d]/g, "")
  if (d.startsWith("880")) d = d.slice(2)
  else if (d.startsWith("88")) d = d.slice(2)
  if (d.length === 10 && d.startsWith("1")) d = "0" + d
  return /^01[3-9]\d{8}$/.test(d) ? d : null
}

/** 01XXXXXXXXX -> 8801XXXXXXXXX (format most SMS gateways expect) */
export const toIntlBd = (phone: string) => "88" + phone
