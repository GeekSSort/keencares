import { canBook, canCancel, canMarkDelivered, courierMove, ordersLocked, resumableBooking, stageOf, withOrderLock, type CourierStatus } from "../order-lifecycle"

const order = (o: { status?: string; confirmation?: string; courier?: string; delivered?: boolean; fulfillments?: number } = {}) => ({
  status: o.status ?? "pending",
  metadata: { kc_confirmation: o.confirmation, ...(o.courier ? { kc_courier: { status: o.courier } } : {}) },
  fulfillments: Array.from({ length: o.fulfillments ?? 0 }, () => ({ delivered_at: o.delivered ? new Date() : null })),
})

describe("stageOf: one answer to where an order is", () => {
  it("walks the ordinary life", () => {
    expect(stageOf(order())).toBe("pending")
    expect(stageOf(order({ confirmation: "pending" }))).toBe("pending")
    expect(stageOf(order({ confirmation: "confirmed" }))).toBe("confirmed")
    expect(stageOf(order({ confirmation: "confirmed", courier: "booked" }))).toBe("booked")
    expect(stageOf(order({ confirmation: "confirmed", courier: "in_transit" }))).toBe("in_transit")
    expect(stageOf(order({ confirmation: "confirmed", courier: "delivered" }))).toBe("delivered")
  })
  it("cancelled on the desk or on Medusa's own screen is cancelled, whatever the metadata still says", () => {
    expect(stageOf(order({ confirmation: "cancelled" }))).toBe("cancelled")
    // the case the dashboard got wrong: cancelled in Medusa, kc_confirmation still pending
    expect(stageOf(order({ status: "canceled", confirmation: "pending" }))).toBe("cancelled")
    expect(stageOf(order({ status: "canceled", confirmation: "confirmed", courier: "in_transit" }))).toBe("cancelled")
  })
  it("a fulfillment that was marked delivered counts as delivered even if the courier record lags", () => {
    expect(stageOf(order({ confirmation: "confirmed", courier: "in_transit", fulfillments: 1, delivered: true }))).toBe("delivered")
    expect(stageOf(order({ confirmation: "confirmed", fulfillments: 1, delivered: false }))).toBe("confirmed")
  })
  it("a parcel the courier cancelled or returned is returned, not in transit; an unknown courier word is in transit", () => {
    expect(stageOf(order({ confirmation: "confirmed", courier: "cancelled" }))).toBe("returned")
    expect(stageOf(order({ confirmation: "confirmed", courier: "returned" }))).toBe("returned")
    expect(stageOf(order({ confirmation: "confirmed", courier: "something_new" }))).toBe("in_transit")
  })
  it("reads an order with no metadata at all", () => {
    expect(stageOf({})).toBe("pending")
    expect(stageOf({ metadata: null, fulfillments: null })).toBe("pending")
  })
})

describe("courierMove: what a courier report may change", () => {
  const all: CourierStatus[] = ["booked", "in_transit", "delivered", "cancelled"]
  it("an order with no parcel has nothing to update", () => {
    for (const to of all) expect(courierMove(undefined, to)).toBe("blocked")
    expect(courierMove(null, "delivered", "staff")).toBe("blocked")
  })
  it("the same status again is a no-op", () => {
    for (const s of all) expect(courierMove(s, s)).toBe("same")
  })
  it("booked and in transit move forward", () => {
    expect(courierMove("booked", "in_transit")).toBe("apply")
    expect(courierMove("booked", "delivered")).toBe("apply")
    expect(courierMove("booked", "cancelled")).toBe("apply")
    expect(courierMove("in_transit", "delivered")).toBe("apply")
    expect(courierMove("in_transit", "cancelled")).toBe("apply")
  })
  it("nothing goes back to booked", () => {
    expect(courierMove("in_transit", "booked")).toBe("blocked")
  })
  it("delivered is final: a late webhook cannot reopen it (it used to, and the job then texted the customer a second time)", () => {
    for (const to of ["booked", "in_transit", "cancelled"] as const) {
      expect(courierMove("delivered", to)).toBe("blocked")
      expect(courierMove("delivered", to, "staff")).toBe("blocked")
    }
  })
  it("a returned parcel stays returned for the courier, but staff may mark it delivered by hand", () => {
    for (const from of ["cancelled", "returned"]) {
      expect(courierMove(from, "in_transit")).toBe("blocked")
      expect(courierMove(from, "delivered")).toBe("blocked")
      expect(courierMove(from, "delivered", "staff")).toBe("apply")
      expect(courierMove(from, "in_transit", "staff")).toBe("blocked")
    }
  })
})

describe("what staff and customers may do", () => {
  it("booking: not when cancelled, not twice; a pending order may be booked (booking confirms it)", () => {
    expect(canBook(order({ confirmation: "pending" }))).toEqual({ ok: true })
    expect(canBook(order({ confirmation: "confirmed" }))).toEqual({ ok: true })
    expect(canBook(order({ status: "canceled" }))).toEqual({ ok: false, reason: "Order is cancelled" })
    expect(canBook(order({ confirmation: "cancelled" }))).toEqual({ ok: false, reason: "Order is cancelled" })
    expect(canBook(order({ confirmation: "confirmed", courier: "booked" }))).toEqual({ ok: false, reason: "Parcel already booked" })
  })
  it("cancelling: only while no parcel exists, whether the parcel shows as a fulfillment or only as a courier record", () => {
    expect(canCancel(order({ confirmation: "pending" }))).toEqual({ ok: true })
    expect(canCancel(order({ confirmation: "confirmed", fulfillments: 1 }))).toEqual({ ok: false, reason: "Order is already with the courier" })
    expect(canCancel(order({ confirmation: "confirmed", courier: "booked" }))).toEqual({ ok: false, reason: "Order is already with the courier" })
  })
  it("marking delivered by hand: not when cancelled, not twice", () => {
    expect(canMarkDelivered(order({ confirmation: "confirmed", courier: "in_transit" }))).toEqual({ ok: true })
    expect(canMarkDelivered(order({ confirmation: "confirmed" }))).toEqual({ ok: true })
    expect(canMarkDelivered(order({ status: "canceled" }))).toEqual({ ok: false, reason: "Order is cancelled" })
    expect(canMarkDelivered(order({ confirmation: "confirmed", courier: "delivered" }))).toEqual({ ok: false, reason: "Order is already delivered" })
  })
})

const tick = (ms = 5) => new Promise((r) => setTimeout(r, ms))

describe("withOrderLock: one change at a time per order", () => {
  it("runs work on the same order one after another, in the order it was asked", async () => {
    const log: string[] = []
    const job = (name: string, ms: number) => withOrderLock("o1", async () => { log.push(`${name} start`); await tick(ms); log.push(`${name} end`); return name })
    const results = await Promise.all([job("a", 20), job("b", 1), job("c", 1)])
    expect(results).toEqual(["a", "b", "c"])
    expect(log).toEqual(["a start", "a end", "b start", "b end", "c start", "c end"])
  })
  it("does not hold up other orders", async () => {
    const log: string[] = []
    const slow = withOrderLock("slow", async () => { await tick(40); log.push("slow") })
    const quick = withOrderLock("quick", async () => { log.push("quick") })
    await Promise.all([slow, quick])
    expect(log).toEqual(["quick", "slow"])
  })
  it("a piece of work that throws does not stop the next one, and its error reaches only its own caller", async () => {
    const first = withOrderLock("o2", async () => { throw new Error("boom") })
    const second = withOrderLock("o2", async () => "ok")
    await expect(first).rejects.toThrow("boom")
    await expect(second).resolves.toBe("ok")
  })
  it("forgets an order once its work is done", async () => {
    await withOrderLock("o3", async () => undefined)
    await tick(2)
    expect(ordersLocked()).toBe(0)
  })
  it("two reports of the same delivery that arrive together deliver it once (what applyCourierStatus relies on)", async () => {
    // a model of the order: the webhook and the 30-minute job both read it, see "not delivered yet", and used to both text the customer
    const stored = { status: "in_transit" }
    const texts: string[] = []
    const report = (to: CourierStatus) =>
      withOrderLock("o4", async () => {
        const read = stored.status // read again in its turn
        const move = courierMove(read, to)
        if (move !== "apply") return false
        await tick(10) // markDelivered, the writes
        stored.status = to
        if (to === "delivered") texts.push("delivered sms")
        return true
      })
    const out = await Promise.all([report("delivered"), report("delivered"), report("in_transit")])
    expect(out).toEqual([true, false, false])
    expect(texts).toEqual(["delivered sms"])
    expect(stored.status).toBe("delivered")
  })
})

describe("resumableBooking: a parcel the courier holds but the shop did not finish recording", () => {
  const booked = (extra: object = {}) => ({ status: "pending", metadata: { kc_confirmation: "confirmed", kc_courier: { status: "booked", fulfillment_id: null, ...extra } }, fulfillments: [] })
  it("is resumable while the courier record has no fulfillment (Book again finishes it, and never calls the courier twice)", () => {
    expect(resumableBooking(booked())).toBe(true)
    expect(resumableBooking(booked({ fulfillment_id: undefined }))).toBe(true)
  })
  it("is not once the booking is complete, in transit, delivered or cancelled, or when there is no booking", () => {
    expect(resumableBooking(booked({ fulfillment_id: "ful_1" }))).toBe(false)
    expect(resumableBooking(booked({ status: "in_transit" }))).toBe(false)
    expect(resumableBooking(booked({ status: "delivered" }))).toBe(false)
    expect(resumableBooking({ ...booked(), status: "canceled" })).toBe(false)
    expect(resumableBooking({ status: "pending", metadata: {} })).toBe(false)
  })
})
