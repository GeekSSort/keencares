import { test, expect } from "../../fixtures"
import { bagWorth, freeDeliveryOver } from "../../utils/store-api"

/**
 * A bag over the free-delivery amount must say "Free" everywhere. Before, the drawer said "free delivery unlocked" next to "Delivery is
 * calculated at checkout" and the Bag page said Delivery "At checkout" (usability audit F-09). A bag under the amount keeps "At checkout".
 * The phone checkout's bar is checked in tests/mobile/free-delivery-bar.spec.ts.
 */
test.describe("Free delivery is said the same way in the bag", () => {
  test("a bag over the free-delivery amount says Free on the Bag page and in the drawer", async ({ request, cart }) => {
    const over = await freeDeliveryOver(request)
    test.skip(!over, "this shop has no free delivery")
    await cart.useBag(await bagWorth(request, over))
    await cart.goto()
    await expect(cart.deliveryLine).toHaveText(/Free/)
    // the drawer opens from any page but the Bag page itself (there the Bag button stays on the page)
    await cart.open("/faq")
    await cart.bagLink.click()
    await expect(cart.drawerDeliveryNote).toHaveText(/Delivery is free/)
  })

  test("a bag under it still says the charge comes at checkout", async ({ request, cart }) => {
    const over = await freeDeliveryOver(request)
    test.skip(!over, "this shop has no free delivery")
    await cart.useBag(await bagWorth(request, over, true))
    await cart.goto()
    await expect(cart.deliveryLine).toHaveText(/At checkout/)
    await cart.open("/faq")
    await cart.bagLink.click()
    await expect(cart.drawerDeliveryNote).toHaveText(/calculated at checkout/)
  })
})
