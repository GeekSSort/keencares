import { test, expect } from "../../fixtures"

/** CLAUDE.md: "check 390px width and avoid horizontal overflow". Runs in the "phone" project only. */
const PAGES = ["", "/categories/supplements", "/store", "/cart", "/account", "/faq", "/contact", "/track", "/bundles", "/blog"]

test.describe("Phone layout (390px)", () => {
  for (const path of PAGES) {
    test(`no horizontal overflow on ${path || "/"}`, async ({ home }) => {
      await home.open(path)
      await home.page.waitForLoadState("load")
      expect(await home.horizontalOverflow(), "page scrolls sideways (px)").toBe(0)
    })
  }

  test("product page: no overflow and the buy bar is visible", async ({ product, productPage }) => {
    await productPage.goto(product.handle)
    await expect(productPage.buyBar).toBeVisible()
    expect(await productPage.horizontalOverflow()).toBe(0)
  })

  test("checkout: no overflow, with an item in the bag", async ({ productInBag, checkout }) => {
    expect(productInBag.handle).toBeTruthy()
    await checkout.goto()
    expect(await checkout.horizontalOverflow()).toBe(0)
    expect(await checkout.smallFormFields(), "fields under 16px make iOS zoom").toEqual([])
  })

  for (const path of ["/account", "/contact", "/track"]) {
    test(`form fields on ${path} are at least 16px (no iOS zoom on focus)`, async ({ home }) => {
      await home.open(path)
      expect(await home.smallFormFields()).toEqual([])
    })
  }
})

/**
 * The filter sheet is a <dialog> drawn in <body>, outside the catalogue that sets its colours. Its main button used to have no
 * background at all: white text on a white sheet, invisible (usability audit F-01). Checked in light and dark mode.
 */
for (const theme of ["light", "dark"] as const) {
  test(`category filter sheet: the Show products button can be seen (${theme})`, async ({ store }) => {
    await store.page.addInitScript((t) => localStorage.setItem("kc-theme", t), theme)
    await store.gotoCategory("supplements")
    await store.filterButton.click()
    await expect(store.showProductsButton).toBeVisible()
    const { bg, color, sheet } = await store.paint(store.showProductsButton)
    expect(bg, "the button has a background").not.toBe("rgba(0, 0, 0, 0)")
    expect(bg, "the button stands out from the sheet").not.toBe(sheet)
    expect(color, "its text is not the button's own colour").not.toBe(bg)
  })
}
