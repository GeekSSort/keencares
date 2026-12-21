import { MedusaContainer } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"
import { saveStoreMeta } from "./store-meta"

/**
 * How the till receipt looks, set by the owner on Shop settings > Receipt and kept in store.metadata.kc_receipt (taken from SortPi's
 * "Invoice layout", without its drag-and-drop designer). The standard values print exactly the receipt the shop printed before.
 *   paper        58 or 80 mm roll (the printer's own roll)
 *   size         small / normal / large text
 *   show         which parts print: the logo, the shop's phone, the tax number, the customer's name and number, the barcode, the QR code
 *                and the shop's web address
 *   thanks_*     the thank-you line, English and Bangla; both print when both are typed, an empty pair prints the standard line
 *   footer_*     a line at the very end (a promise, a WhatsApp number), English and Bangla
 *   return_days  "Returns within N days with this receipt."; 0 = no such line
 *
 * How the receipt fits one printer (its printing width, how far it moves sideways, its margins, the paper before the cut) and what
 * happens after a sale are set on each till computer instead, because two printers in one shop can differ (admin/lib/print-prefs.ts).
 */
export type ReceiptShow = { logo: boolean; phone: boolean; tax_no: boolean; customer: boolean; barcode: boolean; qr: boolean; web: boolean }
export type ReceiptSettings = {
  paper: 58 | 80; size: "small" | "normal" | "large"; show: ReceiptShow
  thanks_en: string; thanks_bn: string; footer_en: string; footer_bn: string; return_days: number
}
export const DEFAULT_RECEIPT: ReceiptSettings = {
  paper: 80, size: "normal",
  show: { logo: true, phone: true, tax_no: true, customer: true, barcode: true, qr: true, web: true },
  thanks_en: "", thanks_bn: "", footer_en: "", footer_bn: "", return_days: 0,
}
/** The thank-you line printed while the owner has typed none. */
export const STANDARD_THANKS = "Thank you. 100% original products."

const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "")

/** Whatever is stored or sent (nothing, an old shape, a wrong type) becomes a complete, valid setting. */
export function normalizeReceipt(raw: unknown): ReceiptSettings {
  const r = raw && typeof raw === "object" ? (raw as Record<string, any>) : {}
  const s = r.show && typeof r.show === "object" ? r.show : {}
  const days = Math.round(Number(r.return_days))
  return {
    paper: Number(r.paper) === 58 ? 58 : 80,
    size: r.size === "small" || r.size === "large" ? r.size : "normal",
    // a part prints unless it was switched off
    show: Object.fromEntries(Object.keys(DEFAULT_RECEIPT.show).map((k) => [k, s[k] !== false])) as ReceiptShow,
    thanks_en: text(r.thanks_en, 120), thanks_bn: text(r.thanks_bn, 120),
    footer_en: text(r.footer_en, 160), footer_bn: text(r.footer_bn, 160),
    return_days: Number.isFinite(days) ? Math.min(365, Math.max(0, days)) : 0,
  }
}

/**
 * One printer's fit, sent by the till computer with each print (?fw=72&fx=-1.5&fm=3&ff=10), in millimetres:
 *   fw  printing width: what the printer can really print on its roll (most 80 mm printers print 72 mm). 0 = the paper's width
 *   fx  move sideways (+ right, - left), for a printer that starts printing off-centre
 *   fm  side margins inside the printing width
 *   ff  paper after the last line, before the cut
 * Out-of-range values are pulled back in; anything unreadable is the standard (which prints the receipt as before).
 */
export type ReceiptFit = { width: number; shift: number; margin: number; feed: number }
export const DEFAULT_FIT: ReceiptFit = { width: 0, shift: 0, margin: 4, feed: 8 }
const num = (v: unknown, lo: number, hi: number, fallback: number) => {
  const n = Math.round(Number(v) * 2) / 2 // half millimetres
  return v === undefined || v === null || v === "" || !Number.isFinite(n) ? fallback : Math.min(hi, Math.max(lo, n))
}
export function parseFit(q: Record<string, unknown>): ReceiptFit {
  const width = num(q.fw, 0, 80, 0)
  return { width: width && width < 36 ? 36 : width, shift: num(q.fx, -15, 15, 0), margin: num(q.fm, 0, 12, 4), feed: num(q.ff, 0, 30, 8) }
}
/** How many receipts per sale: 1 or 2 (a second one for the shop's file). */
export const parseCopies = (v: unknown) => (Number(v) === 2 ? 2 : 1)

export async function getReceiptSettings(container: MedusaContainer): Promise<ReceiptSettings> {
  const [store] = await container.resolve(Modules.STORE).listStores({}, { take: 1, select: ["id", "metadata"] })
  return normalizeReceipt(store?.metadata?.kc_receipt)
}

export async function saveReceiptSettings(container: MedusaContainer, input: unknown): Promise<ReceiptSettings> {
  const next = normalizeReceipt(input)
  await saveStoreMeta(container, { kc_receipt: next })
  return next
}

/** "Paper 80 mm → 58 mm; QR code shown → hidden" for History. Words only, never more than what changed. */
export function receiptChanges(a: ReceiptSettings, b: ReceiptSettings): string[] {
  const out: string[] = []
  if (a.paper !== b.paper) out.push(`paper ${a.paper} mm → ${b.paper} mm`)
  if (a.size !== b.size) out.push(`text ${a.size} → ${b.size}`)
  for (const k of Object.keys(a.show) as (keyof ReceiptShow)[]) if (a.show[k] !== b.show[k]) out.push(`${k.replace("_", " ")} ${a.show[k] ? "shown" : "hidden"} → ${b.show[k] ? "shown" : "hidden"}`)
  for (const k of ["thanks_en", "thanks_bn", "footer_en", "footer_bn"] as const) if (a[k] !== b[k]) out.push(`${k.replace("_", " ")} changed`)
  if (a.return_days !== b.return_days) out.push(`returns line ${a.return_days || "none"} → ${b.return_days || "none"} days`)
  return out
}
