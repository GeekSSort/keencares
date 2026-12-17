import { test, expect } from "../../fixtures"
import { bagWorth, freeDeliveryOver } from "../../utils/store-api"

/**
 * The phone checkout's bar says "+ delivery" under the total until a district is chosen. When the bag is over the free-delivery amount
 * the delivery is free wherever it goes, so it must not say that (usability audit F-09: "৳5,140 + delivery" next to two "Free" cards).
 */
test.describe("Phone checkout bar and free delivery", () => {
  test("no '+ delivery' when the bag already gets free delivery", async ({ request, cart, checkout }) => {
    const over = await freeDeliveryOver(request)
    test.skip(!over, "this shop has no free delivery")
    await cart.useBag(await bagWorth(request, over))
    await checkout.goto()
    await expect(checkout.totalText).toBeVisible()
    await expect(checkout.plusDelivery).toHaveCount(0)
  })

  test("'+ delivery' stays for a bag under the amount", async ({ request, cart, checkout }) => {
    const over = await freeDeliveryOver(request)
    test.skip(!over, "this shop has no free delivery")
    await cart.useBag(await bagWorth(request, over, true))
    await checkout.goto()
    await expect(checkout.plusDelivery).toBeVisible()
  })
})
