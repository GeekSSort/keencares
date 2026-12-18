/**
 * What the visitor statistics may be told about a search or a tap. Pure, checked by `stats-event.check.mts`.
 */

/** A searched word as it may be stored: no phone or order numbers, no e-mail, and nothing shorter than three letters. */
export function searchTerm(q: string): string | null {
  if (q.includes("@")) return null
  // a run of seven digits or more, spaced or not, is a number about a person; "d3 2000" stays
  const term = q.replace(/[0-9০-৯][0-9০-৯\s+-]*[0-9০-৯]/g, (run) => ((run.match(/[0-9০-৯]/g)?.length || 0) >= 7 ? " " : run))
    .replace(/\s+/g, " ").trim().toLowerCase().slice(0, 60)
  return term.length >= 3 ? term : null
}

/** Which event a tap on a link is: a call, a WhatsApp to the shop, or a share. Null for every other link. */
export function clickStat(href: string): "call-shop" | "whatsapp" | "share" | null {
  if (href.startsWith("tel:")) return "call-shop"
  if (/^https:\/\/wa\.me\/\?|facebook\.com\/sharer/.test(href)) return "share"
  if (/^https:\/\/(wa\.me\/\+?\d|api\.whatsapp\.com\/send)/.test(href)) return "whatsapp"
  return null
}
