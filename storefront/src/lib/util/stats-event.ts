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

/**
 * Whether session recording may start on this address. Not on pages that are about one person (their order, account, tracking or confirm
 * link). A visitor who walks into one of those later is covered by `data-private` on the page, which the recorder is told to leave out.
 */
export function recordable(path: string): boolean {
  return !/^\/(?:[a-z]{2}\/)?(order|account|confirm|track)(\/|$)/.test(path)
}
