import { test, expect, requireMocks } from "../../fixtures"
import { uniquePhone } from "../../config/test-data"

test.describe("Order tracking page", () => {
  test.beforeEach(requireMocks)

  test("a guest finds their order with phone + order number", async ({ placedOrder, trackPage }) => {
    await trackPage.goto()
    await trackPage.track(placedOrder.customer.phone, placedOrder.displayId)
    await expect(trackPage.step("Order placed")).toBeVisible()
    await expect(trackPage.text(placedOrder.product.title)).toBeVisible()
  })

  test("the wrong phone number shows 'not found' and no order details", async ({ placedOrder, trackPage }) => {
    await trackPage.goto()
    await trackPage.track(uniquePhone(), placedOrder.displayId)
    await expect(trackPage.notFound).toBeVisible()
    await expect(trackPage.anyText(placedOrder.product.title)).toHaveCount(0)
  })
})

test.describe("SMS confirm link", () => {
  test.beforeEach(requireMocks)

  test("the customer confirms the order from the SMS link", async ({ placedOrder, confirmOrder, mocks }) => {
    await confirmOrder.gotoSmsLink(placedOrder.confirmUrl!)
    await expect(confirmOrder.heading("Confirm your order")).toBeVisible()
    await expect(confirmOrder.orderNumber(placedOrder.displayId)).toBeVisible()
    await confirmOrder.confirm()
    await expect(confirmOrder.heading("Confirmed!")).toBeVisible()
    await mocks.waitForSms(placedOrder.customer.phone, /নিশ্চিত হয়েছে/, "order-confirmed")

    // the link stays valid but offers no second decision
    await confirmOrder.page.reload()
    await expect(confirmOrder.heading("Confirmed!")).toBeVisible()
    await expect(confirmOrder.confirmButton).toHaveCount(0)
  })

  test("the customer cancels from the SMS link, after an 'are you sure' step", async ({ placedOrder, confirmOrder }) => {
    await confirmOrder.gotoSmsLink(placedOrder.confirmUrl!)
    await confirmOrder.askToCancel()
    await confirmOrder.keepOrder()
    await expect(confirmOrder.heading("Confirm your order")).toBeVisible()

    await confirmOrder.askToCancel()
    await confirmOrder.confirmCancel()
    await expect(confirmOrder.heading("Cancelled")).toBeVisible()
  })

  test("a link with a changed or missing token shows 'Link expired' and no order details", async ({ placedOrder, confirmOrder }) => {
    await confirmOrder.gotoWithToken(placedOrder.id, "AAAAAAAAAAAAAAAA")
    await expect(confirmOrder.linkExpired).toBeVisible()
    await expect(confirmOrder.anyText(placedOrder.product.title)).toHaveCount(0)
    await confirmOrder.gotoWithToken(placedOrder.id)
    await expect(confirmOrder.linkExpired).toBeVisible()
  })
})
