/**
 * A real manufacturer barcode (GTIN) for product markup, or nothing. Google wants a gtin only when it is genuine: 8, 12, 13 or 14 digits
 * with a correct check digit. The shop gives its own products a 12-digit code starting "20" (Inventory > Labels), and a prefix of "2" is
 * reserved by GS1 for a shop's own use, so such a code is never a product's GTIN and must not be sent to Google.
 */
export function gtinOf(...candidates: Array<string | null | undefined>): string | undefined {
  for (const raw of candidates) {
    const d = (raw ?? "").replace(/[\s-]/g, "")
    if (!/^\d+$/.test(d) || ![8, 12, 13, 14].includes(d.length)) continue
    if (/^0+$/.test(d)) continue
    if (d.length !== 14 && d.startsWith("2")) continue // restricted circulation: the shop's own codes
    // GS1 check digit: from the right (without the check digit) the digits weigh 3, 1, 3, 1 ...
    const body = d.slice(0, -1)
    const sum = [...body].reverse().reduce((s, ch, i) => s + Number(ch) * (i % 2 === 0 ? 3 : 1), 0)
    if ((10 - (sum % 10)) % 10 === Number(d.slice(-1))) return d
  }
  return undefined
}
