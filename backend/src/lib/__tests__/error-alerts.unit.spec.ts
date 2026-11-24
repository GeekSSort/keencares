import { makeAlertGate, routeKey } from "../error-alerts"
import { TG } from "../telegram"

describe("makeAlertGate", () => {
  const MIN = 60_000
  it("reports a problem once, then keeps quiet for 15 minutes and says how many happened", () => {
    const g = makeAlertGate()
    expect(g("server:GET /x", 0)).toEqual({ send: true, count: 1 })
    expect(g("server:GET /x", 1 * MIN).send).toBe(false)
    expect(g("server:GET /x", 14 * MIN).send).toBe(false)
    expect(g("server:GET /x", 16 * MIN)).toEqual({ send: true, count: 3 }) // 2 quiet ones plus this one
  })
  it("treats different problems separately", () => {
    const g = makeAlertGate()
    expect(g("server:GET /a", 0).send).toBe(true)
    expect(g("server:GET /b", 0).send).toBe(true)
  })
  it("never sends more than 6 in an hour, however many different problems", () => {
    const g = makeAlertGate()
    const sent = Array.from({ length: 20 }, (_, i) => g(`server:GET /r${i}`, i * 1000).send).filter(Boolean).length
    expect(sent).toBe(6)
    expect(g("server:GET /late", 61 * MIN).send).toBe(true) // the hour has passed
  })
})

describe("routeKey", () => {
  it("turns ids into :id so one broken route is one problem", () => {
    expect(routeKey("/store/orders/order_01JABCDEFGHIJKLMN/lines")).toBe("/store/orders/:id/lines")
    expect(routeKey("/store/products/12345")).toBe("/store/products/:id")
    expect(routeKey("/admin/kc/stock?x=1")).toBe("/admin/kc/stock")
    expect(routeKey("/store/kc/track")).toBe("/store/kc/track")
  })
})

describe("TG.error", () => {
  it("says what broke and never needs a person", () => {
    const t = TG.error({ kind: "server", where: "POST /store/carts/:id/line-items", detail: "HTTP 500", count: 3 })
    expect(t).toContain("Server error")
    expect(t).toContain("×3")
    expect(t).toContain("/store/carts/:id/line-items")
  })
  it("escapes what it was given", () => {
    expect(TG.error({ kind: "page", where: "/products/<script>", detail: "a & b" })).toContain("&lt;script&gt;")
  })
})
