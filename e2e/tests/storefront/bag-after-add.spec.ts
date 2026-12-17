import { test, expect } from "../../fixtures"

/**
 * #305: Add takes a couple of seconds on the live shop (the server is about 210 ms away), and the bag opened straight after it listed only the lines
 * from before, looking final. The drawer now says "Adding to your bag" while an add is on its way and gets the new line when it lands.
 */
test.describe("Bag opened straight after Add", () => {
  test("the drawer says it is adding, then lists the product @smoke", async ({ product, productPage, cart, page }) => {
    test.skip(productPage.isPhone, "a phone's Bag button goes to the Bag page: mobile/bag-after-add.spec.ts")
    // the local server answers at once, which hides the wait: slow the add down like the live one
    await page.route("**/*", async (route) => {
      if (route.request().method() === "POST" && "next-action" in route.request().headers()) await new Promise((r) => setTimeout(r, 3000))
      await route.continue()
    })
    await productPage.goto(product.handle)
    await productPage.tapAdd()
    await productPage.bagLink.click() // does not wait for the server: the add is still on its way
    await expect(page.getByTestId("drawer-adding").first()).toBeVisible()
    await expect(cart.row(product.title)).toBeVisible({ timeout: 45_000 })
    await expect(page.getByTestId("drawer-adding")).toHaveCount(0)
  })

})
