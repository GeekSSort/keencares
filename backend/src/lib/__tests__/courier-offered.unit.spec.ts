import { bookableCouriers } from "../courier-settings"
import { bookParcel, parcelStatus } from "../couriers"

// The shop books with CarryBee only. Steadfast and Pathao are hidden, not removed: parcels already with them still report.
describe("which couriers the shop offers", () => {
  it("CarryBee alone unless the server says otherwise", () => {
    expect(bookableCouriers(undefined)).toEqual(["carrybee"])
    expect(bookableCouriers("")).toEqual(["carrybee"])
    expect(bookableCouriers("nonsense")).toEqual(["carrybee"])
  })
  it("KC_COURIERS brings the others back, in the order written", () => {
    expect(bookableCouriers("carrybee, Pathao")).toEqual(["carrybee", "pathao"])
    expect(bookableCouriers("steadfast,pathao,carrybee,steadfast")).toEqual(["steadfast", "pathao", "carrybee"])
  })
})

describe("a hidden courier", () => {
  const container: any = { resolve: () => ({ listStores: async () => [{ id: "s", metadata: {} }] }) }
  const env = { STEADFAST_API_KEY: "test-key", STEADFAST_SECRET_KEY: "test-secret" }
  const parcel = { invoice: "KC9", name: "Rahim Uddin", phone: "01712345678", address: "House 5, Road 3, Banani, Dhaka", cod: 100, itemCount: 1 }
  beforeAll(() => Object.assign(process.env, env))
  afterAll(() => Object.keys(env).forEach((k) => delete process.env[k]))
  afterEach(() => jest.restoreAllMocks())

  it("takes no new booking, even with its keys set", async () => {
    const f = jest.spyOn(global, "fetch")
    await expect(bookParcel(container, "steadfast", parcel)).rejects.toThrow(/Steadfast is not offered/)
    expect(f).not.toHaveBeenCalled()
  })
  it("still reports on a parcel it already has", async () => {
    jest.spyOn(global, "fetch").mockResolvedValue(new Response(JSON.stringify({ status: 200, delivery_status: "delivered" })))
    expect(await parcelStatus(container, "steadfast", "123")).toEqual({ raw: "delivered", status: "delivered" })
  })
})
