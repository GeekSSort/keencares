import { POST } from "../../api/hooks/carrybee/route"
import { applyCourierStatus, recentOrders } from "../courier-sync"

jest.mock("../courier-settings", () => ({
  ...jest.requireActual("../courier-settings"),
  courierConfig: async () => ({ carrybee: { on: true, values: { webhook_secret: "hook-pw", webhook_reply: "their-value" } } }),
}))
jest.mock("../courier-sync", () => ({ applyCourierStatus: jest.fn(async () => true), recentOrders: jest.fn(async () => [{ id: "order_1", metadata: { kc_courier: { name: "carrybee", consignment_id: "FX1" } } }]) }))
jest.mock("../orders", () => ({ ...jest.requireActual("../orders"), getOrder: async (_: unknown, id: string) => ({ id }) }))

async function call(body: unknown, secret?: string, header = "x-cb-webhook-integration-header") {
  const out: { status: number; headers: Record<string, string> } = { status: 200, headers: {} }
  const res: any = {
    status: (s: number) => { out.status = s; return res },
    setHeader: (k: string, v: string) => { out.headers[k] = v },
    json: () => res,
  }
  await POST({ body, headers: secret ? { [header]: secret } : {}, scope: {} } as any, res)
  return out
}

describe("POST /hooks/carrybee", () => {
  beforeEach(() => jest.clearAllMocks())

  it("refuses a caller without the password, and says nothing back", async () => {
    for (const secret of [undefined, "wrong"]) {
      const r = await call({ event: "order.delivered", consignment_id: "FX1" }, secret)
      expect(r).toEqual({ status: 401, headers: {} })
    }
    expect(applyCourierStatus).not.toHaveBeenCalled()
  })
  it("answers CarryBee's registration call with 202 and its value", async () => {
    const r = await call({ event: "webhook.integration" }, "hook-pw")
    expect(r).toEqual({ status: 202, headers: { "X-CB-Webhook-Integration-Header": "their-value" } })
    expect(recentOrders).not.toHaveBeenCalled()
  })
  it("the registration call may carry CarryBee's own value instead; a status event may not (that value may be the same for every merchant)", async () => {
    expect((await call({ event: "webhook.integration" }, "their-value")).status).toBe(202)
    for (const header of ["x-cb-webhook-integration-header", "x-carrybee-webhook-signature"])
      expect((await call({ event: "order.delivered", consignment_id: "FX1" }, "their-value", header)).status).toBe(401)
    expect(applyCourierStatus).not.toHaveBeenCalled()
  })
  it("a delivery reaches the order that holds the parcel", async () => {
    const r = await call({ event: "order.delivered", consignment_id: "FX1" }, "hook-pw")
    expect(r.status).toBe(202)
    expect(applyCourierStatus).toHaveBeenCalledWith({}, { id: "order_1" }, "delivered", "delivered")
  })
  // CarryBee's "Webhook Events" page names another header for the events than its other two pages do, and quotes the value in its example
  it("takes the password from X-Carrybee-Webhook-Signature too, quoted or not", async () => {
    for (const value of ["hook-pw", '"hook-pw"']) {
      const r = await call({ event: "order.delivered", consignment_id: "FX1" }, value, "x-carrybee-webhook-signature")
      expect(r.status).toBe(202)
    }
    expect(applyCourierStatus).toHaveBeenCalledTimes(2)
    expect((await call({ event: "order.delivered", consignment_id: "FX1" }, "wrong", "x-carrybee-webhook-signature")).status).toBe(401)
  })
  it("a part delivery, or a parcel the shop does not know, changes nothing", async () => {
    expect((await call({ event: "order.partial-delivery", consignment_id: "FX1" }, "hook-pw")).status).toBe(202)
    expect((await call({ event: "order.delivered", consignment_id: "OTHER" }, "hook-pw")).status).toBe(202)
    expect(applyCourierStatus).not.toHaveBeenCalled()
  })
})
