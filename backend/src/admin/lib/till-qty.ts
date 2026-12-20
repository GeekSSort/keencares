import { asciiDigits } from "./digits"

/** The most a quantity typed at the till may ask for at once (a bigger number is a slip, not a sale). */
export const MAX_TILL_QTY = 999

/**
 * A quantity typed in the till's scan box, as SortPi's till takes it: `3*` before a scan or a name, or `*3` after it,
 * adds three of that product (`×` works too, and Bangla digits). `3*` on its own means "the next product, three times".
 * Anything else is a plain scan or name: `qty` is null and `rest` is the text as typed.
 */
export function splitQty(text: string): { qty: number | null; rest: string } {
  const t = text.trim()
  const before = /^([\d০-৯]{1,3})\s*[*×]\s*(.*)$/.exec(t)
  const after = before ? null : /^(.+?)\s*[*×]\s*([\d০-৯]{1,3})$/.exec(t)
  const [num, rest] = before ? [before[1], before[2]] : after ? [after[2], after[1]] : [null, t]
  const qty = num === null ? null : Number(asciiDigits(num))
  if (qty === null || !Number.isInteger(qty) || qty < 1 || qty > MAX_TILL_QTY) return { qty: null, rest: t }
  return { qty, rest: rest.trim() }
}
