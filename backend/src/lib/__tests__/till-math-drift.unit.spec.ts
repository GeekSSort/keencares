import { spreadDiscount, taxPart } from "../finance"

// the desktop app's offline till has its own copy of the sums (desktop/till-math.js), because it runs with no server
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { totals } = require("../../../../desktop/till-math") as { totals: (lines: { price: number; quantity: number; tax_rate: number }[], discount: number, tax: { on: boolean; included: boolean }) => { items: number; discount: number; tax: number; payable: number } }

/**
 * The offline till must charge what the server would. Its sums (till-math.js) and the server's (finance.ts) are two
 * copies of one rule. This runs thousands of sales through both: the discount and the payable amount must match to
 * the paisa whenever tax is off or inside the price, and the tax itself may differ only by rounding order (the server
 * rounds each line's tax, the till rounds the total once: measured at most 2 paisa).
 */
let seed = 20261031
const rnd = (a: number, b: number) => { seed = (seed * 1664525 + 1013904223) % 4294967296; return a + (seed % (b - a + 1)) }
const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100
const sales = Array.from({ length: 3000 }, () => {
  const lines = Array.from({ length: rnd(1, 4) }, () => ({ price: rnd(20, 3000), quantity: rnd(1, 4), tax_rate: [0, 5, 7.5, 15][rnd(0, 3)] }))
  const items = lines.reduce((s, l) => s + l.price * l.quantity, 0)
  return { lines, items, discount: rnd(0, Math.min(items, 500)), included: rnd(0, 1) === 1 }
})

describe("offline till sums agree with the server's", () => {
  it("items and the whole-taka discount are exactly the server's", () => {
    for (const s of sales) {
      const t = totals(s.lines, s.discount, { on: true, included: s.included })
      expect(t.items).toBe(s.items)
      expect(t.discount).toBe(s.discount)
    }
  })

  it("the payable amount is items less discount, to the paisa, when tax is off or already in the price", () => {
    for (const s of sales) {
      for (const tax of [{ on: false, included: false }, { on: true, included: true }]) {
        expect(totals(s.lines, s.discount, tax).payable).toBe(round2(s.items - s.discount))
      }
    }
  })

  it("the tax differs from the server's per-line tax only by rounding (at most 5 paisa)", () => {
    let worst = 0
    for (const s of sales) {
      const till = totals(s.lines, s.discount, { on: true, included: s.included })
      const shares = spreadDiscount(s.lines.map((l) => l.price * l.quantity), till.discount)
      const server = round2(s.lines.reduce((sum, l, i) => sum + taxPart(l.price * l.quantity - shares[i], l.tax_rate, s.included), 0))
      worst = Math.max(worst, Math.abs(server - till.tax))
    }
    expect(worst).toBeLessThanOrEqual(0.05)
  })

  it("a discount is cut to the sale, never negative, and fractions are dropped", () => {
    const line = [{ price: 100, quantity: 1, tax_rate: 0 }]
    expect(totals(line, 250, { on: false, included: false })).toMatchObject({ discount: 100, payable: 0 })
    expect(totals(line, -5, { on: false, included: false }).discount).toBe(0)
    expect(totals(line, 10.9, { on: false, included: false }).discount).toBe(10)
    expect(totals(line, NaN, { on: false, included: false }).discount).toBe(0)
  })

  it("tax added on top raises the payable by exactly the tax", () => {
    const t = totals([{ price: 1000, quantity: 1, tax_rate: 15 }], 100, { on: true, included: false })
    expect(t).toMatchObject({ tax: 135, payable: 1035 })
  })
})
