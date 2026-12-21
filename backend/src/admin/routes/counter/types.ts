import { CashSolid, Clock, CreditCard, Phone } from "@medusajs/icons"
import { type Tone } from "../../components/visual"

export type Item = {
  variant_id: string; product_id: string; title: string; variant_title: string | null; sku: string | null; barcode: string | null
  thumbnail: string | null; price: number; was: number; available: number | null
  tax_rate?: number
  /** the soonest date still on the shelf, when it has passed or is within 90 days: the bag warns, it never refuses */
  expiry?: { month: string; state: "expired" | "soon" } | null
}
export type Line = Item & { quantity: number }
export type Summary = { tax?: { on: boolean; name: string; included: boolean }; count: number; total: number; by_payment: Record<string, number>; refunds: Record<string, number>; credit?: number; discount_max?: number | null; recent: { id: string; display_id: number; created_at: string; total: number; payment: string; parts?: Record<string, number>; transaction_id: string | null; phone: string | null }[] }
export type Done = { order_id: string; display_id?: number; total: number; payment: Payment; name?: string; parts?: Record<string, number>; change: number | null; trx: string; discount?: number; warning?: string }
// the three ways money comes in (also what a sale's payment can be corrected to, and the top-bar totals)...
export const PAYMENTS = [{ key: "cash", label: "Cash", bn: "নগদ" }, { key: "bkash", label: "bKash", bn: "বিকাশ" }, { key: "card", label: "Card", bn: "কার্ড" }] as const
// ...plus selling on credit: the customer takes the goods and pays later (collected under "Dues")
export const SALE_PAYMENTS = [...PAYMENTS, { key: "due", label: "Credit", bn: "বাকি" }] as const
export type Payment = (typeof SALE_PAYMENTS)[number]["key"]
export type Held = { id: string; at: number; lines: Line[]; phone: string; name?: string; discount: string; promo?: { code: string; taka: number } | null }
// sales held on this computer before they were kept on the server: sent up once, then forgotten
export const HELD_KEY = "kc-held-sales"
export const RECENT_KEY = "kc-recent-items" // the last products sold on this till, for the "Recent" tab
export const VIEW_KEY = "kc-counter-view"
// products pinned as quick keys on this computer (a carrier bag, a strip sold loose): one tap away, whatever category is open
export const PINS_KEY = "kc-till-pins"
export const MAX_PINS = 12
export const readPins = (): string[] => {
  try {
    const p = JSON.parse(localStorage.getItem(PINS_KEY) || "[]")
    return Array.isArray(p) ? p.filter((x) => typeof x === "string").slice(0, MAX_PINS) : []
  } catch { return [] }
}
// the sale being rung up, so a refresh (or a closed tab) does not empty the bag. The sale's key is kept with it: if the answer to
// "Confirm" was lost and the page reloaded, confirming the same sale again gets the sale already made, not a second one
export type SavedSale = { at: number; lines: Line[]; phone: string; name?: string; discount: string; promo: { code: string; taka: number } | null; saleKey: { sig: string; key: string } | null }
export const SALE_KEY = "kc-till-sale"
const SALE_HOURS = 12
export const readSale = (): SavedSale | null => {
  try {
    const s = JSON.parse(localStorage.getItem(SALE_KEY) || "null") as SavedSale | null
    return s && Array.isArray(s.lines) && s.lines.length && Date.now() - s.at < SALE_HOURS * 3600_000 ? s : null
  } catch { return null }
}
export const writeSale = (s: Omit<SavedSale, "at"> | null) => {
  try { if (s?.lines.length) localStorage.setItem(SALE_KEY, JSON.stringify({ ...s, at: Date.now() })); else localStorage.removeItem(SALE_KEY) } catch { /* kept for this visit only */ }
}
export const readRecent = (): string[] => { try { return JSON.parse(localStorage.getItem(RECENT_KEY) || "[]") } catch { return [] } }
export const readHeld = (): Held[] => { try { return JSON.parse(localStorage.getItem(HELD_KEY) || "[]") } catch { return [] } }
// two steps: a finished sale does not need a screen of its own (it shows as "Last sale" while the next one starts)
export const STEPS = ["Products", "Payment"] as const
export const STEPS_BN = ["পণ্য", "পেমেন্ট"]
export const RECEIPT = /^KC-?\d{1,9}$/i
// each way of paying has its own colour, in the totals along the top and on the payment buttons
export const PAY_TONE: Record<string, Tone> = { cash: "green", bkash: "purple", card: "blue", due: "orange", refund: "red" }
export const PAY_ICON = { cash: CashSolid, bkash: Phone, card: CreditCard, due: Clock } as const
// pale wells behind the product photos, the same family the website uses
export const TINTS = ["#E4F4EA", "#E6E9FB", "#FDE7EE", "#E3F1FB", "#FBEBDD", "#EEF6D8"]
export const LOW = 5 // at or under this many, the tile warns that the product is running out
export const PAGE = 40
// a scanner types the digits and presses Enter; anything this shape is treated as a barcode, not a name
export const looksLikeBarcode = (s: string) => /^\d{8,14}$/.test(s)
export const tap = "outline-hidden transition-[background-color,box-shadow,transform] duration-150 focus-visible:shadow-borders-focus active:scale-[0.98]"

// the rows of "Today's counter sales", as the server sends them
export type SummaryOrder = Summary["recent"][number]
// what the till knows about the number typed for a sale
export type CustomerInfo = { name: string | null; orders: number; customer_id: string | null; due?: number; loyalty?: { points: number; value: number | null; min_redeem: number } | null }
// a payment being corrected on one of today's sales (owner only)
export type Fixable = (typeof PAYMENTS)[number]["key"]
export type Fixing = { id: string; display_id: number; payment: Fixable; trx: string }
