import { test, expect } from "../../fixtures"
import { ENV } from "../../config/env"

test.describe("Storefront smoke @smoke", () => {
  test("home page loads with products", async ({ home }) => {
    await home.goto()
    await home.expectLoaded()
    expect(await home.productLinks.count()).toBeGreaterThan(0)
  })

  test("root URL redirects to the country store", async ({ page }) => {
    await page.goto(ENV.storefront + "/")
    await expect(page).toHaveURL(new RegExp(`/${ENV.country}$`))
  })

  test("product page shows title and a buy button", async ({ product, productPage }) => {
    await productPage.goto(product.handle)
    await expect(productPage.title).toHaveText(product.title)
    await expect(productPage.addButton).toBeEnabled()
  })

  test("category page lists products", async ({ store }) => {
    await store.gotoCategory("supplements")
    await expect(store.categoryContainer).toBeVisible()
    // the grid streams in after the heading; count() does not wait, so wait for the first product first
    await expect(store.productLinks.first()).toBeVisible()
    expect(await store.productLinks.count()).toBeGreaterThan(0)
  })

  test("search finds a product by its title", async ({ store, product }) => {
    await store.search(product.title.split(" ").slice(0, 2).join(" "))
    await expect(store.productLink(product.handle)).toBeVisible()
  })

  for (const path of ["about", "contact", "faq", "delivery", "returns", "terms", "privacy"]) {
    test(`info page /${path} renders`, async ({ home }) => {
      const res = await home.open(`/${path}`)
      expect(res?.status()).toBe(200)
      await expect(home.mainHeading).toBeVisible()
    })
  }
})
