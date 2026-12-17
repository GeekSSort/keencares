import { test, expect } from "../../fixtures"
import { customer } from "../../config/test-data"

/**
 * Faster ordering on a phone (17 Dec 2026). Buy now opens one sheet on the product page and places the order there (two screens to an
 * order instead of three), on a cart of its own so the bag is left alone; after an Add elsewhere a bar offers Checkout straight away; and a
 * Dhaka neighbourhood typed in the area picks Dhaka City.
 */
test("Buy now orders from one sheet on the product page and leaves the bag alone", async ({ productInBag, productPage, orderConfirmed, cart }) => {
  await productPage.goto(productInBag.handle)
  await productPage.waitForHydration(productPage.buyNowButton)
  await productPage.buyNowButton.click()
  await expect(productPage.quickOrder("sheet")).toBeVisible()
  const c = customer()
  await productPage.quickOrder("phone").fill(c.phone)
  await productPage.quickOrder("name").fill(c.name)
  await productPage.quickOrder("area").fill("Dhanmondi")
  // the area picks the district, and the total takes the delivery charge
  await expect(productPage.quickOrder("district")).toHaveValue("Dhaka City")
  await expect(productPage.quickOrder("district-auto")).toBeVisible()
  await productPage.quickOrder("address").fill(c.address)
  await productPage.quickOrder("submit").click()
  await orderConfirmed.expectThankYou(c.name)
  // the product that was already in the bag is still there: the order was placed on a cart of its own
  await cart.goto()
  await expect(cart.row(productInBag.title)).toBeVisible()
})

test("the quick-order sheet says what is missing and does not order", async ({ product, productPage }) => {
  await productPage.goto(product.handle)
  await productPage.waitForHydration(productPage.buyNowButton)
  await productPage.buyNowButton.click()
  await productPage.quickOrder("phone").fill("0171")
  await productPage.quickOrder("submit").click()
  await expect(productPage.quickOrder("error")).toContainText(/11-digit/)
  await expect(productPage.quickOrder("sheet")).toBeVisible()
})

test("after an Add on a list, a bar offers Checkout", async ({ product, store, checkout }) => {
  await store.search(product.title)
  const add = store.addOnCard(product.title)
  await store.waitForHydration(add)
  await add.click()
  await expect(store.addedBar).toBeVisible({ timeout: 60_000 })
  await store.addedBarCheckout.click()
  await expect(checkout.page).toHaveURL(/\/checkout/)
})

test("typing a Dhaka neighbourhood in the area picks Dhaka City on the checkout", async ({ productInBag, checkout }) => {
  expect(productInBag.handle).toBeTruthy()
  await checkout.goto()
  await checkout.areaInput.fill("Gulshan 2")
  await expect(checkout.districtAuto).toBeVisible()
  await expect(checkout.deliveryChargeText).toBeVisible({ timeout: 20_000 })
})
