// The offline till's sums. The same rules as the server and the admin till (backend/src/lib/finance.ts):
//   discount   whole taka, never more than the sale
//   tax        per line on the discounted price; inside the price when the shop's prices include it, else added on top
//   payable    items - discount (+ tax when it is added on top), to the paisa
// Used by the offline till page and by the receipt; checked by till-math.check.js.
;(function (root) {
  const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100

  /** lines: [{ price, quantity, tax_rate }]; tax: { on, included } */
  function totals(lines, discount, tax) {
    const items = lines.reduce((s, l) => s + l.price * l.quantity, 0)
    const off = Math.min(items, Math.max(0, Math.floor(Number(discount) || 0)))
    const on = !!(tax && tax.on)
    const taxAmount = !on ? 0 : round2(lines.reduce((s, l) => {
      const line = l.price * l.quantity
      const net = items > 0 ? line - (off * line) / items : line
      const rate = Number(l.tax_rate) || 0
      return s + (tax.included ? (net * rate) / (100 + rate) : (net * rate) / 100)
    }, 0))
    return { items, discount: off, tax: taxAmount, payable: round2(items - off + (on && !tax.included ? taxAmount : 0)) }
  }

  /** ৳1,02,640, or ৳544.05 when there are paisa */
  const taka = (n) => {
    const v = round2(Number(n) || 0)
    return "৳" + v.toLocaleString("en-IN", Number.isInteger(v) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  }

  const api = { totals, taka, round2 }
  if (typeof module !== "undefined" && module.exports) module.exports = api
  else root.kcTillMath = api
})(typeof window !== "undefined" ? window : globalThis)
