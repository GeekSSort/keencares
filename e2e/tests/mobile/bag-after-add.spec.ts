import { test, expect } from "../../fixtures"

/**
 * A phone's Bag button opens the Bag page. Add takes 2 to 3 seconds on the live shop, and tapping Bag straight after it showed the page's
 * loading screen with a spinner where the product should be (or grey boxes, if the bag was empty), then a page that could miss the product
 * when the server read the bag before the add landed. Now the product is there at once as a row marked "Adding to your bag...", and the page
 * draws itself again once the add has landed if it was read too early.
 */
test("the Bag page shows the product at once, marked as adding, then as a real line", async ({ product, productPage, cart, page }) => {
  // the local server answers at once, which hides the wait: slow the add down like the live one (the Bag page itself is not slowed)
  await page.route("**/*", async (route) => {
    if (route.request().method() === "POST" && "next-action" in route.request().headers()) await new Promise((r) => setTimeout(r, 4000))
    await route.continue()
  })
  await productPage.goto(product.handle)
  await productPage.tapAdd()
  await productPage.bagLink.click() // the add is still on its way
  // before the add has landed (4 s), the product is there as a row, not a spinner in its place
  await expect(cart.pendingRow(product.title)).toBeVisible({ timeout: 3_000 })
  // and once it lands, the page has the real line even if it was read on the server before the add finished
  await expect(cart.row(product.title)).toBeVisible({ timeout: 45_000 })
  await expect(cart.pendingRows).toHaveCount(0)
})
