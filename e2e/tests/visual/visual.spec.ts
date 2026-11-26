import { test, expect } from "../../fixtures"

/**
 * Visual regression with Playwright's built-in screenshot comparison. Runs at desktop and phone width.
 *
 * Only pages whose content is fixed are compared whole; anything driven by the live catalogue
 * (product grids, prices, photos) is masked, so a new product does not fail the build.
 *
 * First run / intended design change:  npx playwright test tests/visual --update-snapshots
 * Baselines are stored per project and per OS under tests/visual/__screenshots__/.
 */
const STATIC_PAGES: [string, string][] = [
  ["sign-in", "/account"],
  ["track-order", "/track"],
  ["contact", "/contact"],
  ["faq", "/faq"],
  ["delivery", "/delivery"],
  ["not-found", "/this-page-does-not-exist"],
  ["empty-bag", "/cart"],
]

test.describe("Visual regression", () => {
  test.beforeEach(async ({ page }) => {
    // identical rendering on every run: no motion, light theme unless a test says otherwise
    await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "light" })
    await page.addInitScript(() => localStorage.getItem("kc-theme") ?? localStorage.setItem("kc-theme", "light"))
  })

  for (const [name, path] of STATIC_PAGES) {
    test(`${name} page looks the same`, async ({ home }) => {
      await home.open(path)
      await home.settleForScreenshot()
      // an empty bag, a missing page and an empty search offer "Popular right now": that list follows what was ordered last (the suite's own orders
      // change it), so it is masked like every other catalogue-driven part
      await expect(home.page).toHaveScreenshot(`${name}.png`, { mask: [home.page.getByTestId("suggestions")] })
    })
  }

  test("site header looks the same", async ({ home }) => {
    test.skip(home.isPhone, "phones use the app top bar, covered by the full-page shots")
    await home.goto()
    await home.settleForScreenshot()
    await expect(home.header).toHaveScreenshot("header.png")
  })

  test("sign-in page in dark mode looks the same", async ({ home }) => {
    await home.page.addInitScript(() => localStorage.setItem("kc-theme", "dark"))
    await home.open("/account")
    await home.settleForScreenshot()
    await expect(home.html).toHaveClass(/dark/)
    await expect(home.page).toHaveScreenshot("sign-in-dark.png")
  })

  test("checkout form looks the same (catalogue-driven parts masked)", async ({ productInBag, checkout }) => {
    expect(productInBag.handle).toBeTruthy()
    await checkout.goto()
    await checkout.settleForScreenshot()
    await expect(checkout.page).toHaveScreenshot("checkout.png", { mask: checkout.catalogueDrivenRegions })
  })
})
