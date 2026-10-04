import { test, expect, requireMocks } from "../../fixtures"
import { customer } from "../../config/test-data"

/** Runs on desktop and on the 390px phone project: this is the flow that makes money. */
test.describe("Checkout - Cash on Delivery", () => {
  test.beforeEach(requireMocks)

  test("guest places a COD order inside Dhaka and gets the order SMS @smoke @critical", async ({ productInBag, checkout, orderConfirmed, mocks }) => {
    expect(productInBag.handle).toBeTruthy()
    const c = customer()
    await checkout.goto()
    await checkout.fill(c)
    await checkout.pay("Cash on Delivery")
    await checkout.placeOrder()

    expect(await orderConfirmed.expectThankYou(c.name)).toMatch(/^order_/)
    const sms = await mocks.orderSms(c.phone)
    expect(sms.displayId).toBeGreaterThan(0)
    expect(sms.confirmUrl, "the order SMS should carry a confirm link").toBeTruthy()
  })

  test("order is blocked without a valid phone number", async ({ productInBag, checkout }) => {
    expect(productInBag.handle).toBeTruthy()
    await checkout.goto()
    await checkout.fill(customer({ phone: "12345" }))
    await checkout.placeOrder()
    await expect(checkout.error("phone")).toBeVisible()
    await checkout.expectStillOnCheckout()
  })
})
