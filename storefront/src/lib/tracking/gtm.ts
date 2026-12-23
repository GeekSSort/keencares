/**
 * What one event puts in Google Tag Manager's dataLayer. Tag Manager remembers every field it was ever given and merges lists by
 * position, so a WhatsApp tap would carry the item_id of an earlier share, and a short list the tail of a longer one. Each event is
 * therefore preceded by a push that empties the fields earlier events sent (`sent` collects their names). What the page view said about
 * the page itself (PAGE_FIELDS) stays until the next page view, so every event on the page can carry it. Pure: tracking.check.mts.
 */
const PAGE_FIELDS = new Set(["page_type", "language", "login_status"])

export function gtmPushes(sent: Set<string>, event: { event: string } & Record<string, unknown>): Record<string, unknown>[] {
  const reset: Record<string, unknown> = { ecommerce: null }
  for (const k of sent) if (k !== "ecommerce") reset[k] = undefined
  for (const k of Object.keys(event)) if (k !== "event" && !PAGE_FIELDS.has(k)) sent.add(k)
  return [reset, event]
}
