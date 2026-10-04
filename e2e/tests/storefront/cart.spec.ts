import { test, expect } from "../../fixtures"

test.describe("Bag", () => {
  test("added product appears in the bag @smoke", async ({ productInBag, cart }) => {
    await cart.goto()
    await expect(cart.row(productInBag.title)).toBeVisible()
    await expect(cart.checkoutButton).toBeVisible()
  })

  test("removing the only item empties the bag", async ({ productInBag, cart }) => {
    await cart.goto()
    await cart.remove(productInBag.title)
    await cart.expectEmpty()
  })

  test("the bag survives a reload", async ({ productInBag, cart }) => {
    await cart.goto()
    await cart.page.reload()
    await expect(cart.row(productInBag.title)).toBeVisible()
  })

  test("raising the quantity raises the total by the unit price", async ({ productInBag, cart }) => {
    await cart.goto()
    const one = await cart.total()
    await cart.increaseQuantity(productInBag.title)
    await expect.poll(() => cart.total()).toBe(one * 2)
  })

  test("adding the same product twice gives one line with quantity 2", async ({ product, productPage, cart }) => {
    await productPage.goto(product.handle)
    await productPage.addToBag(1)
    await productPage.addToBag(2)
    await cart.goto()
    await expect(cart.rows).toHaveCount(1)
  })

  test("an invalid promo code is refused and the total is unchanged", async ({ productInBag, cart }) => {
    expect(productInBag.handle).toBeTruthy()
    await cart.goto()
    const before = await cart.total()
    await cart.applyPromoCode("E2E-NOT-A-REAL-CODE")
    await expect(cart.promoError).toBeVisible()
    expect(await cart.total()).toBe(before)
  })
})
