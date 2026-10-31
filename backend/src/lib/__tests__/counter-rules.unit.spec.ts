import { checkSale, costOf, dueLeftOn, findUsedTrx, isCounterOrder, partsOf, planDiscount, receiptNumber } from "../counter-rules"

const msg = (fn: () => unknown) => { try { fn() } catch (e: any) { return { message: e.message as string, type: e.type as string } } return null }

describe("what makes a counter sale, and how it was paid", () => {
  it("only the counter channel is a counter sale", () => {
    expect(isCounterOrder({ metadata: { kc_channel: "counter" } })).toBe(true)
    expect(isCounterOrder({ metadata: { kc_channel: "web" } })).toBe(false)
    expect(isCounterOrder({ metadata: null })).toBe(false)
    expect(isCounterOrder({})).toBe(false)
  })
  it("partsOf reads the split of a new sale, and the single method of an old one", () => {
    expect(partsOf({ metadata: { kc_counter_parts: { cash: 300, bkash: 200 } } }, 500)).toEqual({ cash: 300, bkash: 200 })
    expect(partsOf({ metadata: { kc_counter_payment: "card" } }, 500)).toEqual({ card: 500 })
    expect(partsOf({ metadata: {} }, 500)).toEqual({ cash: 500 }) // the oldest sales have neither: cash
  })
  it("dueLeftOn is the credit, less what was collected and what returns took off, never below zero", () => {
    const sale = (extra: Record<string, unknown>) => ({ metadata: { kc_counter_parts: { due: 790 }, ...extra } })
    expect(dueLeftOn(sale({}))).toBe(790)
    expect(dueLeftOn(sale({ kc_due_paid: [{ amount: 300 }, { amount: 90 }] }))).toBe(400)
    expect(dueLeftOn(sale({ kc_returns: [{ by: "due", amount: 100 }] }))).toBe(690)
    expect(dueLeftOn(sale({ kc_returns: [{ by: "cash", amount: 100 }] }))).toBe(790) // money given back is not credit forgiven
    expect(dueLeftOn(sale({ kc_due_paid: [{ amount: 800 }] }))).toBe(0)
    expect(dueLeftOn({ metadata: { kc_counter_parts: { cash: 500 } } })).toBe(0)
  })
})

describe("checkSale: the rules before a sale is built", () => {
  it("accepts a plain cash sale with no customer", () => {
    expect(checkSale({ payment: "cash" })).toMatchObject({ phone: null, needsTrx: false })
  })
  it("normalises the customer's number and refuses one that is not valid", () => {
    expect(checkSale({ payment: "cash", phone: "+8801711111111" }).phone).toBe("01711111111")
    expect(msg(() => checkSale({ payment: "cash", phone: "12345" }))).toMatchObject({ type: "invalid_data", message: expect.stringContaining("not valid") })
  })
  it("sells on credit only to a person with a number, also when credit is the second method", () => {
    expect(msg(() => checkSale({ payment: "due" }))?.message).toMatch(/mobile number to sell on credit/)
    expect(msg(() => checkSale({ payment: "cash", also: { method: "due", amount: 100 } }))?.message).toMatch(/mobile number to sell on credit/)
    expect(msg(() => checkSale({ payment: "due", phone: "01711111111" }))).toBeNull()
  })
  it("bKash needs a well-formed transaction ID, upper-cased; shorter, longer or odd characters are refused", () => {
    expect(checkSale({ payment: "bkash", transaction_id: " agk7x2l9qp " })).toMatchObject({ trx: "AGK7X2L9QP", needsTrx: true })
    for (const bad of [undefined, "", "SHORT", "TOOLONGTRXID99", "AGK7-X2L9QP"]) expect(msg(() => checkSale({ payment: "bkash", transaction_id: bad }))?.message).toMatch(/bKash transaction ID/)
    expect(checkSale({ payment: "cash", also: { method: "bkash", amount: 50 }, transaction_id: "AGK7X2L9QP" }).needsTrx).toBe(true)
  })
  it("a sale made offline is exempt from the bKash check: the money has already changed hands", () => {
    const offline = { id: "o1", receipt: "OFF-1", sold_at: "2026-10-30T10:00:00Z", charged: 100 }
    expect(msg(() => checkSale({ payment: "bkash" }, { offline }))).toBeNull()
  })
})

describe("one bKash transaction pays for one sale", () => {
  const recent = [{ id: "o1", display_id: 10, metadata: { kc_counter_trx: "AAAAAAAA11" } }, { id: "o2", display_id: 11, metadata: { kc_counter_trx: null } }, { id: "o3", display_id: 12, metadata: null }]
  it("finds the sale that already used the ID", () => {
    expect(findUsedTrx(recent, "AAAAAAAA11")?.display_id).toBe(10)
    expect(findUsedTrx(recent, "BBBBBBBB22")).toBeUndefined()
  })
  it("ignores the sale being edited, so correcting it does not collide with itself", () => {
    expect(findUsedTrx(recent, "AAAAAAAA11", "o1")).toBeUndefined()
  })
})

describe("planDiscount: a discount given at the till", () => {
  const lines = [{ id: "a", inclusive: true, total: 600 }, { id: "b", inclusive: true, total: 400 }]
  it("is shared over the lines by value and adds up to exactly the discount", () => {
    const adj = planDiscount(lines, 100)
    expect(adj.map((a) => a.item_id)).toEqual(["a", "b"])
    expect(adj.reduce((s, a) => s + a.amount, 0)).toBe(100)
    expect(adj[0].amount).toBeGreaterThan(adj[1].amount)
    expect(adj.every((a) => a.code === "COUNTER")).toBe(true)
  })
  it("carries the tax-inclusive flag of each line, so a ৳15 discount takes ৳15 off", () => {
    expect(planDiscount([{ id: "a", inclusive: true, total: 500 }, { id: "b", inclusive: false, total: 500 }], 50).map((a) => a.is_tax_inclusive)).toEqual([true, false])
  })
  it("refuses a discount bigger than the sale", () => {
    expect(msg(() => planDiscount(lines, 1001))).toMatchObject({ type: "invalid_data", message: expect.stringContaining("more than the sale") })
    expect(msg(() => planDiscount(lines, 1000))).toBeNull()
  })
  it("holds a cashier to the login's percentage, and the owner (no limit) to nothing", () => {
    expect(msg(() => planDiscount(lines, 100, 10))).toBeNull() // exactly 10%
    expect(msg(() => planDiscount(lines, 101, 10))).toMatchObject({ type: "not_allowed", message: expect.stringContaining("up to 10% off") })
    expect(msg(() => planDiscount(lines, 900, null))).toBeNull()
    expect(msg(() => planDiscount(lines, 900, 0))?.type).toBe("not_allowed") // a limit of 0% means no discounts
  })
  it("will not guess when a line total cannot be worked out", () => {
    expect(msg(() => planDiscount([], 10))?.type).toBe("unexpected_state")
    expect(msg(() => planDiscount([{ id: "a", inclusive: true, total: NaN }], 10))?.type).toBe("unexpected_state")
  })
})

describe("small parsers", () => {
  it("costOf reads a cost price, and nothing else", () => {
    expect(costOf({ metadata: { kc_cost: "12.5" } })).toBe(12.5)
    expect(costOf({ metadata: { kc_cost: 0 } })).toBe(0)
    for (const bad of [null, undefined, {}, { metadata: {} }, { metadata: { kc_cost: "" } }, { metadata: { kc_cost: -1 } }, { metadata: { kc_cost: "abc" } }]) expect(costOf(bad as any)).toBeNull()
  })
  it("receiptNumber reads what staff type or scan: KC-209, kc209, #581, 581", () => {
    expect(receiptNumber("KC-209")).toBe(209)
    expect(receiptNumber(" kc209 ")).toBe(209)
    expect(receiptNumber("#581")).toBe(581)
    expect(receiptNumber("581")).toBe(581)
    for (const bad of ["", "0", "209abc", "OFF-12", "1234567890"]) expect(receiptNumber(bad)).toBeNull()
  })
})
