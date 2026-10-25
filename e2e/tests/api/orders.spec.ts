import { test, expect, requireMocks } from "../../fixtures"
import { ENV } from "../../config/env"
import { uniquePhone } from "../../config/test-data"

test.describe("API: order tracking and the SMS confirm link", () => {
  test.beforeEach(requireMocks)

  test.describe("tracking", () => {
    test("phone + order number returns the order with its progress steps", async ({ api, placedOrder }) => {
      const res = await api.track(placedOrder.customer.phone, placedOrder.displayId)
      expect(res.status()).toBe(200)
      const { order } = await res.json()
      expect(order.display_id).toBe(placedOrder.displayId)
      expect(order.cancelled).toBe(false)
      expect(order.steps.map((s: any) => s.key)).toEqual(["placed", "confirmed", "shipped", "delivered"])
      expect(order.steps.map((s: any) => s.done)).toEqual([true, false, false, false])
      expect(order.items[0].title).toBe(placedOrder.product.title)
      expect(order.courier).toBeNull()
    })

    test("accepts '#123' and '+880' formats", async ({ api, placedOrder }) => {
      const res = await api.post("/store/kc/track", { phone: "+88" + placedOrder.customer.phone, order: `#${placedOrder.displayId}` })
      expect(res.status()).toBe(200)
    })

    test("someone else's phone gets the same answer as a missing order (no probing)", async ({ api, placedOrder }) => {
      const wrongPhone = await api.track(uniquePhone(), placedOrder.displayId)
      const noOrder = await api.track(placedOrder.customer.phone, 99_999_999)
      expect(wrongPhone.status()).toBe(404)
      expect(noOrder.status()).toBe(404)
      expect(await wrongPhone.json()).toEqual(await noOrder.json())
    })

    test("the response does not leak the full address or phone", async ({ api, placedOrder }) => {
      const body = await (await api.track(placedOrder.customer.phone, placedOrder.displayId)).text()
      expect(body).not.toContain(placedOrder.customer.address)
      expect(body).not.toContain(placedOrder.customer.phone)
    })

    const incomplete: { phone?: string; order?: number | string }[] = [{}, { phone: "01712345678" }, { order: 12 }, { phone: "nope", order: 12 }, { phone: "01712345678", order: "abc" }]
    for (const body of incomplete) {
      test(`rejects incomplete input ${JSON.stringify(body)}`, async ({ api }) => {
        expect((await api.track(body.phone, body.order)).status()).toBe(400)
      })
    }
  })

  test.describe("confirm link", () => {
    test("the order SMS carries a signed link and the order starts as pending", async ({ api, placedOrder }) => {
      expect(placedOrder.confirmUrl, "order SMS has no confirm link").toBeTruthy()
      expect(placedOrder.confirmUrl).toContain(placedOrder.id)
      const res = await api.confirmation(placedOrder.id, placedOrder.token!)
      expect(res.status()).toBe(200)
      const { order } = await res.json()
      expect(order.confirmation).toBe("pending")
      expect(order.display_id).toBe(placedOrder.displayId)
    })

    test("a tampered, truncated or missing token is refused", async ({ api, placedOrder }) => {
      const t = placedOrder.token!
      const flipped = (t[0] === "a" ? "b" : "a") + t.slice(1)
      for (const bad of [flipped, t.slice(0, -1), t + "x", ""]) {
        expect((await api.confirmation(placedOrder.id, bad)).status(), `token "${bad}"`).toBe(403)
        expect((await api.decide(placedOrder.id, bad, "confirm")).status()).toBe(403)
      }
      // and nothing changed
      const { order } = await (await api.get(`/store/order-confirmations/${placedOrder.id}`, { t })).json()
      expect(order.confirmation).toBe("pending")
    })

    test("one order's token does not open another order", async ({ api, placedOrder }) => {
      const res = await api.confirmation("order_01ZZZZZZZZZZZZZZZZZZZZZZZZ", placedOrder.token!)
      expect(res.status()).toBe(403)
    })

    test("confirming marks the order confirmed, texts the customer, and is idempotent", async ({ api, placedOrder, mocks }) => {
      const first = await api.decide(placedOrder.id, placedOrder.token, "confirm")
      expect(first.status()).toBe(200)
      expect((await first.json()).order.confirmation).toBe("confirmed")
      await mocks.waitForSms(placedOrder.customer.phone, /নিশ্চিত হয়েছে/, "order-confirmed")

      const again = await api.decide(placedOrder.id, placedOrder.token, "confirm")
      expect(again.status()).toBe(200)
      expect(await mocks.smsMatching(placedOrder.customer.phone, /নিশ্চিত হয়েছে/), "a repeat confirm must not text the customer again").toHaveLength(1)

      const tracked = await api.trackedOrder(placedOrder.customer.phone, placedOrder.displayId)
      expect(tracked.steps[1].done).toBe(true)
    })

    test("cancelling cancels the order, texts the customer, and it cannot be re-confirmed", async ({ api, placedOrder, mocks }) => {
      const res = await api.decide(placedOrder.id, placedOrder.token, "cancel")
      expect(res.status()).toBe(200)
      const { order } = await res.json()
      expect(order.confirmation).toBe("cancelled")
      expect(order.status).toBe("canceled")
      await mocks.waitForSms(placedOrder.customer.phone, /বাতিল করা হয়েছে/, "order-cancelled")

      const reconfirm = await api.decide(placedOrder.id, placedOrder.token, "confirm")
      expect((await reconfirm.json()).order.confirmation, "a cancelled order must stay cancelled").toBe("cancelled")

      const tracked = await api.trackedOrder(placedOrder.customer.phone, placedOrder.displayId)
      expect(tracked.cancelled).toBe(true)
    })
  })

  test.describe("order privacy", () => {
    test("the checkout browser keeps access to its confirmation and invoice after reload", async ({ placedOrder, orderConfirmed }) => {
      await orderConfirmed.goto(placedOrder.id)
      await orderConfirmed.expectThankYou(placedOrder.customer.name)
      const invoice = await orderConfirmed.page.request.get(`${ENV.storefront}/${ENV.country}/order/${placedOrder.id}/invoice`)
      expect(invoice.status()).toBe(200)
      expect(await invoice.text()).toContain(placedOrder.customer.address)
    })

    test("a fresh browser cannot read the guest confirmation or either invoice endpoint", async ({ placedOrder, playwright, api }) => {
      const outsider = await playwright.request.newContext()
      try {
        for (const path of [`/order/${placedOrder.id}/confirmed`, `/order/${placedOrder.id}/invoice`]) {
          const response = await outsider.get(`${ENV.storefront}/${ENV.country}${path}`)
          expect(await response.text()).not.toContain(placedOrder.customer.address)
          if (path.endsWith("/invoice")) expect(response.status()).toBe(404)
        }
        const invoice = await api.get(`/store/kc/orders/${placedOrder.id}/invoice`)
        expect(invoice.status()).toBe(404)
        expect(await invoice.text()).not.toContain(placedOrder.customer.address)
      } finally {
        await outsider.dispose()
      }
    })
    test("the Store API does not hand an order's phone and address to someone who only has its id", async ({ api, placedOrder }) => {
      const res = await api.order(placedOrder.id)
      expect(res.status()).toBe(404)
      expect(await res.text()).not.toContain(placedOrder.customer.address)
    })

    test("another signed-in customer's token does not unlock the order either", async ({ api, placedOrder, registered }) => {
      const res = await api.order(placedOrder.id, registered.token)
      expect(res.status()).toBe(404)
      expect(await res.text()).not.toContain(placedOrder.customer.address)
    })
  })
})
