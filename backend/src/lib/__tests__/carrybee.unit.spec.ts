import { carrybeeBase, carrybeeKnows, carrybeeOrderBody, carrybeeProblem, carrybeeReply, carrybeeSigned, carrybeeStoreCheck, mapCarrybee } from "../carrybee"
import { bookParcel, parcelStatus, testCourier } from "../couriers"
import { orderShippedEmail } from "../emails"
import { courierLabel } from "../courier-settings"

// the 25 webhook events CarryBee's API documentation lists
const EVENTS = ["created", "create-failed", "updated", "pickup-requested", "assigned-for-pickup", "picked", "pickup-failed", "pickup-cancelled", "at-the-sorting-hub",
  "on-the-way-to-central-warehouse", "at-central-warehouse", "in-transit", "received-at-last-mile-hub", "assigned-for-delivery", "delivery-on-hold", "delivered",
  "partial-delivery", "delivery-failed", "returned", "paid-return", "exchange", "paid", "returned-at-sorting", "returned-in-transit", "returned-to-merchant"].map((e) => `order.${e}`)

describe("CarryBee statuses in the shop's words", () => {
  it("moves a parcel only on events whose meaning is plain", () => {
    const by = (s: string | null) => EVENTS.filter((e) => mapCarrybee(e) === s).map((e) => e.slice(6))
    expect(by("booked")).toEqual(["created", "pickup-requested", "assigned-for-pickup"])
    expect(by("in_transit")).toEqual(["picked", "at-the-sorting-hub", "on-the-way-to-central-warehouse", "at-central-warehouse", "in-transit", "received-at-last-mile-hub", "assigned-for-delivery"])
    expect(by("delivered")).toEqual(["delivered"])
    expect(by("cancelled")).toEqual(["pickup-cancelled", "returned", "returned-at-sorting", "returned-in-transit", "returned-to-merchant"])
  })
  it("a hold, a failed attempt, a part delivery, money and exchange events are no news (never delivered: that would record the cash)", () => {
    for (const e of ["create-failed", "updated", "pickup-failed", "delivery-on-hold", "partial-delivery", "delivery-failed", "paid-return", "exchange", "paid"])
      expect([e, mapCarrybee(`order.${e}`)]).toEqual([e, null])
  })
  it("reads the lookup's word the same way, however it is spelt; anything unknown is no news, never 'in transit'", () => {
    expect(mapCarrybee("Delivered")).toBe("delivered")
    expect(mapCarrybee("In Transit")).toBe("in_transit")
    expect(mapCarrybee("assigned_for_delivery")).toBe("in_transit")
    for (const s of ["", "  ", "Pending", "Partial Delivery", "delivered_approval_pending", "undelivered", "constructor", "__proto__"]) expect(mapCarrybee(s)).toBeNull()
    expect(mapCarrybee(undefined)).toBeNull()
  })
  it("the words the sandbox really sends (27 Nov 2026) are understood", () => {
    expect(mapCarrybee("Pickup requested")).toBe("booked")
    expect(mapCarrybee("Pickup cancelled")).toBe("cancelled") // after cancelling the order in CarryBee: staff must see it
    expect(carrybeeKnows("Pickup cancelled")).toBe(true)
  })
  it("tells a documented word from one nobody has seen", () => {
    expect(carrybeeKnows("order.paid")).toBe(true)
    expect(carrybeeKnows("Pending")).toBe(false)
  })
})

describe("CarryBee requests", () => {
  it("live unless sandbox is chosen; a saved address wins", () => {
    expect(carrybeeBase({})).toBe("https://developers.carrybee.com")
    expect(carrybeeBase({ sandbox: "false" })).toBe("https://developers.carrybee.com")
    expect(carrybeeBase({ sandbox: "true" })).toBe("https://sandbox.carrybee.com")
    expect(carrybeeBase({ sandbox: "true", base_url: "http://mock.test/carrybee/" })).toBe("http://mock.test/carrybee")
  })
  it("builds the order within the documented limits: grams, whole taka, trimmed texts", () => {
    const b = carrybeeOrderBody("st1", { invoice: "KC12", name: "N".repeat(150), phone: "01700000000", address: "A".repeat(300), cod: 1299.5, note: "x".repeat(400), itemCount: 500, description: "d".repeat(400) })
    expect(b).toMatchObject({ store_id: "st1", merchant_order_id: "KC12", delivery_type: 1, product_type: 1, recipient_phone: "01700000000", item_weight: 500, item_quantity: 200, collectable_amount: 1300 })
    expect(b.recipient_name).toHaveLength(99)
    expect(b.recipient_address).toHaveLength(200)
    expect(b.special_instruction).toHaveLength(254)
    expect(b.product_description).toHaveLength(254)
  })
  it("says why CarryBee refused, naming the fields", () => {
    expect(carrybeeProblem({ error: true, message: "Validation error", causes: { recipient_address: [{ type: "min" }] } }, 422)).toBe("Validation error: recipient_address (min)")
    expect(carrybeeProblem(null, 401)).toBe("the keys were not accepted (HTTP 401)")
    expect(carrybeeProblem({}, 404)).toBe("the request failed (HTTP 404)")
  })
  it("checks the Store ID against the account's stores", () => {
    const stores = [{ id: "a1", name: "Azimpur", is_active: true, is_approved: true }, { id: "b2", name: "Old", is_active: true, is_approved: false }]
    expect(carrybeeStoreCheck(stores, "a1")).toEqual({})
    expect(carrybeeStoreCheck(stores, "")).toEqual({ no_store_id: true, stores: [{ id: "a1", name: "Azimpur" }, { id: "b2", name: "Old" }] })
    expect(carrybeeStoreCheck(stores, "zz").store_problem).toMatch(/not one of your stores/)
    expect(carrybeeStoreCheck(stores, "b2").store_problem).toMatch(/not approved/)
  })
})

describe("CarryBee webhook proof", () => {
  it("needs a saved password and exactly that password", () => {
    expect(carrybeeSigned("pw-1", "pw-1")).toBe(true)
    expect(carrybeeSigned("pw-2", "pw-1")).toBe(false)
    expect(carrybeeSigned(undefined, "pw-1")).toBe(false)
    expect(carrybeeSigned("", "")).toBe(false)
    expect(carrybeeSigned(["pw-1", "pw-1"], "pw-1")).toBe(false)
  })
  it("answers with CarryBee's own value when one is saved, else with the password", () => {
    expect(carrybeeReply("their-value", "pw")).toBe("their-value")
    expect(carrybeeReply("", "pw")).toBe("pw")
    expect(carrybeeReply(" their-value\n", "pw")).toBe("their-value")
  })
})

describe("the courier's name where the customer sees it", () => {
  it("is never another courier's", () => {
    expect(courierLabel("carrybee")).toBe("CarryBee")
    expect(courierLabel("pathao")).toBe("Pathao")
    expect(courierLabel("steadfast")).toBe("Steadfast")
    expect(courierLabel("RedX")).toBe("RedX")
    expect(courierLabel("manual")).toBe("our courier")
    expect(courierLabel(undefined)).toBe("our courier")
  })
  it("the 'on the way' e-mail for a CarryBee parcel says CarryBee", () => {
    const mail = orderShippedEmail({ id: "o1", display_id: 5, total: 100, items: [], shipping_address: {}, metadata: { kc_courier: { name: "carrybee", tracking_code: "FX1" } } } as any)
    expect(mail.html).toContain("CarryBee tracking number")
    expect(mail.html).not.toContain("Steadfast")
  })
})

describe("talking to CarryBee", () => {
  const container: any = { resolve: () => ({ listStores: async () => [{ id: "s", metadata: {} }] }) }
  const env = { CARRYBEE_CLIENT_ID: "test-id", CARRYBEE_CLIENT_SECRET: "test-secret", CARRYBEE_CLIENT_CONTEXT: "test-context", CARRYBEE_STORE_ID: "st1", CARRYBEE_SANDBOX: "true" }
  const parcel = { invoice: "KC7", name: "Rahim Uddin", phone: "+8801712345678", address: "House 5, Road 3, Banani, Dhaka", cod: 790, itemCount: 2 }
  const reply = (body: unknown, status = 200) => jest.spyOn(global, "fetch").mockResolvedValue(new Response(typeof body === "string" ? body : JSON.stringify(body), { status }))
  beforeAll(() => Object.assign(process.env, env))
  afterAll(() => Object.keys(env).forEach((k) => delete process.env[k]))
  afterEach(() => jest.restoreAllMocks())

  it("books on POST /api/v2/orders with the three keys, and has no tracking link to invent", async () => {
    const f = reply({ error: false, data: { order: { consignment_id: "FX123", store_id: "st1" } } }, 201)
    expect(await bookParcel(container, "carrybee", parcel)).toEqual({ consignment_id: "FX123", tracking_code: "FX123" })
    const [url, init] = f.mock.calls[0] as [string, RequestInit]
    expect(url).toBe("https://sandbox.carrybee.com/api/v2/orders")
    expect(init.method).toBe("POST")
    expect(init.headers).toMatchObject({ "Client-ID": "test-id", "Client-Secret": "test-secret", "Client-Context": "test-context" })
    expect(init.signal).toBeDefined() // the provider time limit
    expect(JSON.parse(String(init.body))).toMatchObject({ store_id: "st1", recipient_phone: "01712345678", collectable_amount: 790, merchant_order_id: "KC7" })
  })
  it("passes on CarryBee's refusal", async () => {
    reply({ error: true, message: "Validation error", causes: { recipient_address: [{ type: "min" }] } }, 422)
    await expect(bookParcel(container, "carrybee", parcel)).rejects.toThrow("CarryBee: Validation error: recipient_address (min)")
  })
  it("warns that the parcel may exist when the answer is not clear", async () => {
    reply("<html>bad gateway</html>", 502)
    await expect(bookParcel(container, "carrybee", parcel)).rejects.toThrow(/KC7.*before booking again/)
  })
  it("a success reply with no consignment ID is not a refusal: the parcel may exist", async () => {
    reply({ error: false, message: "Order created successfully", data: null }, 201)
    await expect(bookParcel(container, "carrybee", parcel)).rejects.toThrow(/KC7.*before booking again/)
  })
  it("reads the status from the details lookup; an unknown word is no news", async () => {
    const f = reply({ error: false, data: { transfer_status: "Delivered" } })
    expect(await parcelStatus(container, "carrybee", "FX123")).toEqual({ raw: "Delivered", status: "delivered" })
    expect(f.mock.calls[0][0]).toBe("https://sandbox.carrybee.com/api/v2/orders/FX123/details")
    jest.restoreAllMocks()
    reply({ error: false, data: { transfer_status: "Pending" } })
    expect(await parcelStatus(container, "carrybee", "FX123")).toEqual({ raw: "Pending", status: null })
  })
  it("a reply with no status is a failure, not a status", async () => {
    reply({ error: true, message: "Order not found" }, 404)
    await expect(parcelStatus(container, "carrybee", "FX123")).rejects.toThrow("Order not found")
  })
  it("the connection test lists the stores and nothing else", async () => {
    const f = reply({ error: false, data: { stores: [{ id: "st1", name: "Shop", is_active: true, is_approved: true }] } })
    expect(await testCourier(container, "carrybee")).toEqual({})
    expect(f.mock.calls[0][0]).toBe("https://sandbox.carrybee.com/api/v2/stores")
    jest.restoreAllMocks()
    reply({ error: true, message: "Unauthorized" }, 401)
    await expect(testCourier(container, "carrybee")).rejects.toThrow("CarryBee: Unauthorized")
  })
})
