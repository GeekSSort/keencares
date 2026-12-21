/**
 * How THIS computer prints till receipts (taken from SortPi's "Printers & cash drawer"): kept in this browser, because two till computers
 * in one shop can have different printers. Pure (no browser address helpers), so a unit test checks it against the server's parseFit. How the receipt looks for everyone is Shop settings > Receipt (lib/receipt-settings.ts).
 *   after   what happens when a sale is saved: "button" (the sale's card has Print receipt; as the till always did), "open" (the receipt
 *           opens by itself, Enter prints it), "print" (it prints straight away)
 *   copies  receipts per sale: 1, or 2 (one for the shop's file)
 *   width / shift / margin / feed   the printer's fit in millimetres (see parseFit on the server); the standard prints as before
 *   drawer  the desktop app opens the cash drawer when cash comes in or goes back (the drawer is plugged into the receipt printer)
 */
export type AfterSale = "button" | "open" | "print"
export type PrintPrefs = { after: AfterSale; copies: 1 | 2; width: number; shift: number; margin: number; feed: number; drawer: boolean }
export const DEFAULT_PREFS: PrintPrefs = { after: "button", copies: 1, width: 0, shift: 0, margin: 4, feed: 8, drawer: false }
export const PREFS_KEY = "kc-till-print"

const clamp = (v: unknown, lo: number, hi: number, fallback: number) => {
  const n = Math.round(Number(v) * 2) / 2
  return v === undefined || v === null || v === "" || !Number.isFinite(n) ? fallback : Math.min(hi, Math.max(lo, n))
}

/** Whatever is kept (nothing, an old shape, a typo) becomes complete prefs; the same limits as the server's parseFit. */
export function cleanPrefs(raw: unknown): PrintPrefs {
  const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {}
  const width = clamp(r.width, 0, 80, 0)
  return {
    after: r.after === "open" || r.after === "print" ? r.after : "button",
    copies: Number(r.copies) === 2 ? 2 : 1,
    width: width && width < 36 ? 36 : width,
    shift: clamp(r.shift, -15, 15, 0),
    margin: clamp(r.margin, 0, 12, 4),
    feed: clamp(r.feed, 0, 30, 8),
    drawer: r.drawer === true,
  }
}

export function readPrefs(): PrintPrefs {
  try { return cleanPrefs(JSON.parse(localStorage.getItem(PREFS_KEY) || "null")) } catch { return DEFAULT_PREFS }
}
export function savePrefs(p: PrintPrefs) {
  try { localStorage.setItem(PREFS_KEY, JSON.stringify(cleanPrefs(p))) } catch { /* private mode: the standard is used */ }
}

/** "&fw=72&fx=-1" : only what differs from the standard, so an unchanged computer prints the same address as before. */
export function fitQuery(p: PrintPrefs) {
  const q: [string, number][] = []
  if (p.width) q.push(["fw", p.width])
  if (p.shift) q.push(["fx", p.shift])
  if (p.margin !== DEFAULT_PREFS.margin) q.push(["fm", p.margin])
  if (p.feed !== DEFAULT_PREFS.feed) q.push(["ff", p.feed])
  if (p.copies === 2) q.push(["copies", 2])
  return q.map(([k, v]) => `&${k}=${v}`).join("")
}
