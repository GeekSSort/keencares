import { test, expect, requireMocks } from "../../fixtures"
import { customer } from "../../config/test-data"
import type { PaymentMethod } from "../../pages/checkout.page"

/**
 * bKash / SSLCommerz only appear at checkout when the backend has those providers configured and
 * `yarn sync-settings` has enabled them for the region (see tools/mock-gateways/README.md).
 * Each test skips itself when its payment option is not offered.
 * NOT YET VERIFIED: these have never run against an enabled gateway.
 */
const GATEWAYS: { method: PaymentMethod; mockHost: RegExp }[] = [
  { method: "bKash", mockHost: /localhost:4010\/bkash/ },
  { method: "Card, Nagad, Rocket & more", mockHost: /localhost:4010\/ssl/ },
]

test.describe("Checkout - online payment (mock gateways)", () => {
  test.beforeEach(requireMocks)

  for (const { method, mockHost } of GATEWAYS) {
    test(`pays with ${method} and lands on the thank-you page`, async ({ productInBag, checkout, orderConfirmed }) => {
      expect(productInBag.handle).toBeTruthy()
      const c = customer()
      await checkout.goto()
      test.skip(!(await checkout.paymentOption(method).isVisible()), `${method} is not enabled for this region`)

      await checkout.fill(c)
      await checkout.pay(method)
      await checkout.placeOrder()

      // the mock gateway page: approve the payment, the gateway sends the shopper back
      const page = checkout.page
      await page.waitForURL(mockHost, { timeout: 45_000 })
      await page.getByRole("link", { name: /pay|success|approve|confirm/i }).or(page.getByRole("button", { name: /pay|success|approve|confirm/i })).first().click()

      await orderConfirmed.expectThankYou(c.name)
    })
  }
})
