/**
 * The ad page's sums and small rules (app/[countryCode]/(landing)/lp). Plain functions, checked by `ad-page.check.mts`.
 * `pieceDeal` is a copy of the backend's (backend/src/lib/ad-pages.ts), which decides what the order is charged:
 * `ad-pages.unit.spec.ts` there runs the same packs through both.
 */
export type AdPack = { qty: number; price: number | null; label: string | null }

/** What one piece costs in a pack at a deal price, in whole taka; null when the pack is at the normal price. */
export function pieceDeal(pack: AdPack, regular: number): number | null {
  if (!pack.price || !(regular > 0)) return null
  const each = Math.round(pack.price / pack.qty)
  return each > 0 && each < regular ? each : null
}

/**
 * What a pack shows: its price, and the price it is compared with (crossed out) when there is a saving. `regular` is the price a shopper
 * pays today (a running sale included), `original` the price before any sale (the crossed-out one on the product page).
 */
export function packLine(pack: AdPack, regular: number, original: number) {
  const each = pieceDeal(pack, regular) ?? regular
  const total = each * pack.qty
  const was = Math.max(regular, original) * pack.qty
  return { each, total, was: was > total ? was : null, save: was > total ? was - total : 0 }
}

/** The delivery charge for a district: free over the shop's amount, else inside or outside Dhaka. Null until a district is chosen. */
export function deliveryFor(district: string, subtotal: number, rules: { insideFee: number; outsideFee: number; freeOver: number }, insideDhaka: (d: string) => boolean): number | null {
  if (!district) return null
  if (rules.freeOver > 0 && subtotal >= rules.freeOver) return 0
  return insideDhaka(district) ? rules.insideFee : rules.outsideFee
}

/**
 * A video link the page can play: a YouTube link (watch, youtu.be, shorts, embed) or a Facebook video. Anything else gives null and the
 * page shows no video. YouTube plays from youtube-nocookie.com.
 */
export function videoEmbed(url: string | null | undefined): { kind: "youtube"; id: string; src: string; poster: string } | { kind: "facebook"; src: string } | null {
  if (!url) return null
  let u: URL
  try { u = new URL(url) } catch { return null }
  const host = u.hostname.replace(/^www\.|^m\./, "")
  let id = ""
  if (host === "youtu.be") id = u.pathname.slice(1)
  else if (host === "youtube.com") id = u.searchParams.get("v") || (u.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/)?.[1] ?? "")
  id = id.split(/[/?&#]/)[0]
  if (/^[A-Za-z0-9_-]{6,20}$/.test(id)) return { kind: "youtube", id, src: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`, poster: `https://i.ytimg.com/vi/${id}/hqdefault.jpg` }
  if (host === "facebook.com" || host === "fb.watch") return { kind: "facebook", src: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(url)}&show_text=false` }
  return null
}

/** "৳1,190" with Latin digits (prices read the same in both languages). */
export const taka = (n: number) => `৳${Math.round(n).toLocaleString("en-IN")}`
