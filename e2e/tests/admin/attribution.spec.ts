import { test, expect, requireMocks } from "../../fixtures"
import { ENV } from "../../config/env"
import { customer } from "../../config/test-data"

/**
 * Admin > Ads end to end: a visitor who arrives from a Facebook ad, then orders, leaves a trail. The storefront
 * keeps the ad's tags in the kc_attr cookie, checkout copies them to the order, and the Ads report counts the
 * order under Facebook. Needs the mock SMS server (a real order is placed), like the other order tests.
 */
test.describe("Ads: where an order came from", () => {
  test.beforeEach(requireMocks)

  test("an order placed after a Facebook ad click carries the ad's source and shows under Facebook", async ({ page, product, productPage, checkout, orderConfirmed, request }) => {
    await page.goto(`${ENV.storefront}/${ENV.country}?utm_source=facebook&utm_medium=paid&utm_campaign=E2E%20Eid&fbclid=E2Efb123`)
    // the cookie is written by the page's script once it has loaded
    await expect.poll(async () => (await page.context().cookies()).map((c) => c.name), { timeout: 30_000 }).toContain("kc_attr")

    await productPage.goto(product.handle)
    await productPage.addToBag()
    const c = customer()
    await checkout.goto()
    await checkout.fill(c)
    await checkout.pay("Cash on Delivery")
    await checkout.placeOrder()
    const id = await orderConfirmed.expectThankYou(c.name)

    const order = (await (await request.get(`/admin/orders/${id}`)).json()).order
    expect(order.metadata.kc_attr).toMatchObject({ utm_source: "facebook", utm_medium: "paid", utm_campaign: "E2E Eid", fbclid: "E2Efb123" })

    const ads = await (await request.get("/admin/kc/ads?days=7")).json()
    expect(ads.channels.find((ch: { channel: string }) => ch.channel === "facebook")?.orders).toBeGreaterThan(0)
    expect(ads.campaigns.some((ch: { campaign: string; channel: string }) => ch.campaign === "E2E Eid" && ch.channel === "facebook")).toBe(true)
  })
})
