import { failRedirect, requireCartId, successRedirect, withCartLock } from "../checkout"

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

describe("withCartLock: one payment step per cart at a time", () => {
  it("runs two steps for the same cart one after the other, never together", async () => {
    const log: string[] = []
    const step = (name: string, ms: number) => () => withCartLock("cart_1", async () => { log.push(`${name} start`); await wait(ms); log.push(`${name} end`); return name })
    const [a, b] = await Promise.all([step("first", 40)(), step("second", 5)()])
    expect([a, b]).toEqual(["first", "second"])
    expect(log).toEqual(["first start", "first end", "second start", "second end"])
  })
  it("lets different carts go at the same time", async () => {
    const log: string[] = []
    const run = (cart: string) => withCartLock(cart, async () => { log.push(`${cart} start`); await wait(30); log.push(`${cart} end`) })
    await Promise.all([run("cart_a"), run("cart_b")])
    expect(log.slice(0, 2).sort()).toEqual(["cart_a start", "cart_b start"])
  })
  it("a step that fails does not block the next one, and its error still reaches its caller", async () => {
    const failing = withCartLock("cart_2", async () => { await wait(10); throw new Error("gateway said no") })
    const next = withCartLock("cart_2", async () => "ran")
    await expect(failing).rejects.toThrow("gateway said no")
    await expect(next).resolves.toBe("ran")
  })
  it("returns what the step returns", async () => {
    await expect(withCartLock("cart_3", async () => 42)).resolves.toBe(42)
  })
})

describe("redirects after paying", () => {
  it("send the customer to the thank-you page with the order id", () => {
    expect(successRedirect("order_01ABC")).toMatch(/\/checkout\/complete\?order=order_01ABC$/)
    expect(successRedirect("a&b c")).toContain("order=a%26b%20c")
  })
  it("send them back to the payment step with the reason, safely encoded", () => {
    const url = failRedirect("Card declined & retry")
    expect(url).toMatch(/\/checkout\?step=payment&payment_error=/)
    expect(url).toContain("payment_error=Card%20declined%20%26%20retry")
  })
})

describe("requireCartId: a gateway address or body must name one cart", () => {
  it("accepts a cart id", () => {
    expect(requireCartId("cart_01JABCDEF0123456789XYZ")).toBe("cart_01JABCDEF0123456789XYZ")
  })
  // a lookup with none of these would match whatever row comes first, or run a filter the caller wrote
  it.each([undefined, null, "", "x", "order_01J", "cart_", "cart_a ", ["cart_a", "cart_b"], { $ne: "x" }, 42])("refuses %p", (bad) => {
    expect(() => requireCartId(bad)).toThrow("Cart id is required")
  })
})
