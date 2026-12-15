/**
 * The ad page's sums and small rules (app/[countryCode]/(landing)/lp). Plain functions, checked by `ad-page.check.mts`.
 * `packDeal` is a copy of the backend's (backend/src/lib/ad-pages.ts), which decides what the order is charged:
 * `ad-pages.unit.spec.ts` there runs the same packs through both.
 */
export type AdPack = { qty: number; price: number | null; label: string | null }
export type PackPart = { qty: number; each: number }
/** The most pieces one order may hold (a copy of the server's AD_MAX_QTY; the backend's ad-pages spec checks they match). */
export const AD_MAX_QTY = 20
/** The owner's own parts of a page (cleaned by the backend, lib/ad-pages.ts): pictures carry their size so the page keeps their space. */
export type AdPic = { src: string; w: number; h: number }
export type AdBlock = { title: string; text: string; image: AdPic | null }
export type AdTestimonial = { image: AdPic | null; name: string; place: string; text: string }

/**
 * How a pack at a deal price is charged, so the total is exactly the price typed: one line when it divides evenly, else two lines a taka
 * apart (৳2,450 for 3 = 2 x ৳817 + 1 x ৳816). Null when the pack is at the normal price.
 */
export function packDeal(pack: AdPack, regular: number): PackPart[] | null {
  if (!pack.price || !(regular > 0) || pack.qty < 1) return null
  const price = Math.round(pack.price)
  const base = Math.floor(price / pack.qty)
  if (base < 1 || price >= regular * pack.qty) return null
  const extra = price - base * pack.qty
  return extra ? [{ qty: extra, each: base + 1 }, { qty: pack.qty - extra, each: base }] : [{ qty: pack.qty, each: base }]
}

/**
 * What a pack shows: its price, and the price it is compared with (crossed out) when there is a saving. `regular` is the price a shopper
 * pays today (a running sale included), `original` the price before any sale (the crossed-out one on the product page). `each` is the
 * average per piece, rounded, for display only.
 */
export function packLine(pack: AdPack, regular: number, original: number) {
  const deal = packDeal(pack, regular)
  const total = deal ? deal.reduce((t, p) => t + p.qty * p.each, 0) : regular * pack.qty
  const each = Math.round(total / pack.qty)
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

/**
 * A block's text as paragraphs and lists: each line is a paragraph, and lines starting with "-", "•" or "*" next to each other make one
 * list. Blank lines are dropped.
 */
export function textParts(text: string): ({ kind: "p"; text: string } | { kind: "list"; items: string[] })[] {
  const out: ({ kind: "p"; text: string } | { kind: "list"; items: string[] })[] = []
  for (const raw of String(text || "").split("\n")) {
    const line = raw.trim()
    if (!line) continue
    const item = line.match(/^[-•*]\s*(.+)$/)
    const last = out[out.length - 1]
    if (item && last?.kind === "list") last.items.push(item[1])
    else if (item) out.push({ kind: "list", items: [item[1]] })
    else out.push({ kind: "p", text: line })
  }
  return out
}

/** Latin digits as Bangla ones ("1-2 দিন" to "১-২ দিন"), so a Bangla line does not mix the two. */
export const bnDigits = (s: string) => s.replace(/[0-9]/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)])

/** "৳1,190" with Latin digits (prices read the same in both languages). */
export const taka = (n: number) => `৳${Math.round(n).toLocaleString("en-IN")}`
