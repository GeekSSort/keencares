import { CART_META_ALLOWED, guardCartMetadata, scrubCartMetadata } from "../cart-guard"

describe("scrubCartMetadata: a shopper may not write the shop's own keys", () => {
  it("keeps the keys the website and the app send", () => {
    const sent = { kc_note: "Call first", kc_sms_ok: true, kc_phone: "01712345678", kc_source: "web", kc_attr: { source: "fb" } }
    expect(scrubCartMetadata(sent)).toEqual(sent)
    expect(CART_META_ALLOWED).toEqual(["kc_note", "kc_sms_ok", "kc_phone", "kc_source", "kc_attr", "kc_track"])
  })
  it("drops every forged kc_ key (the till's channel, a debt, cash, a confirmation, a cost)", () => {
    const forged = { kc_channel: "counter", kc_confirmation: "confirmed", kc_counter_parts: { due: 5000, cash: 999 }, kc_counter_payment: "cash", kc_cost: 1, kc_courier: { status: "delivered" }, kc_note: "ok" }
    expect(scrubCartMetadata(forged)).toEqual({ kc_note: "ok" })
  })
  it("limits kc_source to what the clients send", () => {
    expect(scrubCartMetadata({ kc_source: "counter" })).toEqual({})
    expect(scrubCartMetadata({ kc_source: "app" })).toEqual({ kc_source: "app" })
  })
  it("leaves keys that are not the shop's alone, and passes non-objects through", () => {
    expect(scrubCartMetadata({ gift: "yes" })).toEqual({ gift: "yes" })
    expect(scrubCartMetadata(null)).toBeNull()
    expect(scrubCartMetadata(undefined)).toBeUndefined()
    expect(scrubCartMetadata("x")).toBe("x")
  })
})

describe("guardCartMetadata middleware", () => {
  const run = (req: any) => { let nexted = false; guardCartMetadata(req, {} as any, () => { nexted = true }); return nexted }
  it("scrubs the body and the already validated body, and always continues", () => {
    const req: any = { body: { metadata: { kc_channel: "counter", kc_note: "a" } }, validatedBody: { metadata: { kc_channel: "counter", kc_note: "a" } } }
    expect(run(req)).toBe(true)
    expect(req.body.metadata).toEqual({ kc_note: "a" })
    expect(req.validatedBody.metadata).toEqual({ kc_note: "a" })
  })
  it("leaves a body with no metadata alone", () => {
    const req: any = { body: { quantity: 2 } }
    expect(run(req)).toBe(true)
    expect(req.body).toEqual({ quantity: 2 })
  })
  it("keeps the checkout's ad ids only as a small object", () => {
    expect(scrubCartMetadata({ kc_track: { fbp: "fb.1.1.2", m: true } })).toEqual({ kc_track: { fbp: "fb.1.1.2", m: true } })
    expect(scrubCartMetadata({ kc_track: "x" })).toEqual({})
    expect(scrubCartMetadata({ kc_track: { junk: "x".repeat(3000) } })).toEqual({})
  })
})
