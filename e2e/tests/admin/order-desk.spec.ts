import { test, expect, requireMocks } from "../../fixtures"
import { ENV } from "../../config/env"

test.describe("Admin order desk", () => {
  test.beforeEach(requireMocks)

  test("a new COD order is listed under 'To confirm' with the customer's phone", async ({ placedOrder, adminOrderDesk }) => {
    await adminOrderDesk.goto()
    const row = adminOrderDesk.row(placedOrder.displayId)
    await expect(row).toBeVisible()
    await expect(row).toContainText(placedOrder.customer.phone)
    await expect(row).toContainText("COD")
  })

  test("staff confirm, book Steadfast, and the delivery is picked up from the courier @critical", async ({ placedOrder, adminOrder, api, mocks }) => {
    const { phone } = placedOrder.customer
    await adminOrder.goto(placedOrder.id)

    await adminOrder.confirm("E2E: customer confirmed by phone")
    await mocks.waitForSms(phone, /নিশ্চিত হয়েছে/, "order-confirmed")

    await adminOrder.book("Steadfast")
    const shippedSms = await mocks.waitForSms(phone, /পাঠানো হয়েছে/, "shipped")
    const booked = await api.trackedOrder(phone, placedOrder.displayId)
    expect(booked.courier.name).toBe("steadfast")
    expect(booked.courier.tracking_code).toMatch(/^SF\d+$/)
    expect(shippedSms).toContain(booked.courier.tracking_code)
    expect(booked.steps.map((s: any) => s.done)).toEqual([true, true, true, false])

    // the courier delivers; staff press "Check status now"
    await mocks.markDelivered("steadfast", booked.courier.tracking_code.replace(/\D/g, ""))
    await adminOrder.checkCourierStatus()
    await mocks.waitForSms(phone, /ডেলিভারি হয়েছে/, "delivered")
    await expect.poll(async () => (await api.trackedOrder(phone, placedOrder.displayId)).steps[3].done, { timeout: 30_000 }).toBe(true)
  })

  test("booking Pathao works the same way", async ({ placedOrder, adminOrder, api }) => {
    await adminOrder.goto(placedOrder.id)
    await adminOrder.confirm()
    await adminOrder.book("Pathao")
    const order = await api.trackedOrder(placedOrder.customer.phone, placedOrder.displayId)
    expect(order.courier.name).toBe("pathao")
    expect(order.steps[2].label).toBe("With Pathao")
  })

  test("CarryBee: booked from the order page, and its webhook brings the delivery back", async ({ placedOrder, adminOrder, api, mocks, request }) => {
    const { phone } = placedOrder.customer
    await adminOrder.goto(placedOrder.id)
    await adminOrder.confirm()
    await adminOrder.book("CarryBee")
    const sms = await mocks.waitForSms(phone, /পাঠানো হয়েছে/, "shipped")
    expect(sms).toContain("CarryBee")
    const booked = await api.trackedOrder(phone, placedOrder.displayId)
    expect(booked.courier.name).toBe("carrybee")
    expect(booked.courier.tracking_code).toMatch(/^FX\d+$/)
    expect(booked.steps[2].label).toBe("With CarryBee")

    // the passwords are the mock ones in run.sh
    const hook = (event: string, secret = "cb_hook") =>
      request.post(`${ENV.backend}/hooks/carrybee`, { data: { event, consignment_id: booked.courier.tracking_code }, headers: { "X-CB-Webhook-Integration-Header": secret } })
    expect((await hook("order.delivered", "wrong")).status()).toBe(401)
    const registration = await hook("webhook.integration")
    expect(registration.status()).toBe(202)
    expect(registration.headers()["x-cb-webhook-integration-header"]).toBe("cb_reply")
    expect((await hook("order.partial-delivery")).status()).toBe(202)
    expect((await api.trackedOrder(phone, placedOrder.displayId)).steps[3].done, "a part delivery is not a delivery").toBe(false)

    // events may carry the password in the other header CarryBee's panel names
    const event = await request.post(`${ENV.backend}/hooks/carrybee`, { data: { event: "order.delivered", consignment_id: booked.courier.tracking_code }, headers: { "X-Carrybee-Webhook-Signature": "cb_hook" } })
    expect(event.status()).toBe(202)
    await mocks.waitForSms(phone, /ডেলিভারি হয়েছে/, "delivered")
    await expect.poll(async () => (await api.trackedOrder(phone, placedOrder.displayId)).steps[3].done, { timeout: 30_000 }).toBe(true)
  })

  test("CarryBee: a status check picks up the delivery when no webhook arrives", async ({ placedOrder, adminOrder, api, mocks }) => {
    const { phone } = placedOrder.customer
    await adminOrder.goto(placedOrder.id)
    await adminOrder.confirm()
    await adminOrder.book("CarryBee")
    const { courier } = await api.trackedOrder(phone, placedOrder.displayId)
    await mocks.markDelivered("carrybee", courier.tracking_code)
    await adminOrder.checkCourierStatus()
    await mocks.waitForSms(phone, /ডেলিভারি হয়েছে/, "delivered")
    await expect.poll(async () => (await api.trackedOrder(phone, placedOrder.displayId)).steps[3].done, { timeout: 30_000 }).toBe(true)
  })

  test("the courier cannot be booked before the order is confirmed", async ({ placedOrder, adminOrder }) => {
    await adminOrder.goto(placedOrder.id)
    await expect(adminOrder.confirmButton).toBeVisible()
    await expect(adminOrder.bookButton("Steadfast")).toHaveCount(0)
    await expect(adminOrder.bookButton("Pathao")).toHaveCount(0)
  })

  test("staff cancel an order: the customer is texted and tracking shows it cancelled", async ({ placedOrder, adminOrder, api, mocks }) => {
    await adminOrder.goto(placedOrder.id)
    await adminOrder.cancel()
    await mocks.waitForSms(placedOrder.customer.phone, /বাতিল করা হয়েছে/, "order-cancelled")
    await expect.poll(async () => (await api.trackedOrder(placedOrder.customer.phone, placedOrder.displayId)).cancelled).toBe(true)
    await expect(adminOrder.bookButton("Steadfast")).toHaveCount(0)
  })

  test("an order the customer confirmed by SMS link is already at the booking step", async ({ placedOrder, adminOrder, api }) => {
    expect((await api.decide(placedOrder.id, placedOrder.token, "confirm")).status()).toBe(200)
    await adminOrder.goto(placedOrder.id)
    await expect(adminOrder.bookButton("Steadfast")).toBeVisible()
    await expect(adminOrder.confirmButton).toHaveCount(0)
  })

  test("an order cancelled by the customer cannot be shipped", async ({ placedOrder, adminOrder, api }) => {
    expect((await api.decide(placedOrder.id, placedOrder.token, "cancel")).status()).toBe(200)
    await adminOrder.goto(placedOrder.id)
    await expect(adminOrder.bookButton("Steadfast")).toHaveCount(0)
    await expect(adminOrder.bookButton("Pathao")).toHaveCount(0)
  })
})

test.describe("Admin access control", () => {
  test("admin API routes refuse requests without a session", async ({ playwright }) => {
    // an explicitly empty session: contexts made in this project otherwise reuse the admin login
    const anon = await playwright.request.newContext({ storageState: { cookies: [], origins: [] } })
    for (const path of ["/admin/kc/cod-queue", "/admin/orders", "/admin/kc/reviews", "/admin/kc/support-tickets"]) {
      expect((await anon.get(`${ENV.backend}${path}`)).status(), path).toBe(401)
    }
    await anon.dispose()
  })

  test("a customer token cannot call admin routes", async ({ registered, playwright }) => {
    test.skip(!ENV.mocks, "registering a customer needs the mock SMS server")
    const ctx = await playwright.request.newContext({ storageState: { cookies: [], origins: [] }, extraHTTPHeaders: { authorization: `Bearer ${registered.token}` } })
    expect((await ctx.get(`${ENV.backend}/admin/orders`)).status()).toBe(401)
    expect((await ctx.get(`${ENV.backend}/admin/kc/cod-queue`)).status()).toBe(401)
    await ctx.dispose()
  })

  test("the admin app sends a signed-out visitor to the login page", async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } })
    const page = await ctx.newPage()
    await page.goto(`${ENV.backend}/app/cod-queue`)
    await expect(page).toHaveURL(/\/app\/login/)
    await ctx.close()
  })
})
