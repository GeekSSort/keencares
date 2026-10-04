import { test, expect } from "../../fixtures"
import { seriousViolations } from "../../utils/a11y"

/**
 * axe-core, WCAG 2.1 A + AA, serious and critical findings only. Runs at desktop and phone width.
 *
 * A rule that fails and is tracked as an open bug (bugs/bug-log.xlsx) goes in KNOWN: the page checks
 * then ignore it, so they still catch NEW problems, and it gets its own knownBug() test. None are open now.
 */
const KNOWN: Record<string, string> = {}
const ignore = Object.keys(KNOWN)
const only = (rule: string) => (v: { id: string }) => v.id === rule

const PAGES: [string, string][] = [
  ["home", ""],
  ["category", "/categories/supplements"],
  ["search results", "/store?q=vitamin"],
  ["bag (empty)", "/cart"],
  ["sign in", "/account"],
  ["track order", "/track"],
  ["contact", "/contact"],
  ["FAQ", "/faq"],
]

test.describe("Accessibility (axe, WCAG 2.1 AA)", () => {
  for (const [name, path] of PAGES) {
    test(`${name}: no new serious accessibility violations`, async ({ home }) => {
      await home.open(path)
      await home.page.waitForLoadState("load")
      expect(await seriousViolations(home.page, ignore)).toEqual([])
    })
  }

  test("product page: no new serious accessibility violations", async ({ product, productPage }) => {
    await productPage.goto(product.handle)
    await productPage.page.waitForLoadState("load")
    expect(await seriousViolations(productPage.page, ignore)).toEqual([])
  })

  test("bag and checkout with an item: no new serious accessibility violations", async ({ productInBag, cart, checkout }) => {
    expect(productInBag.handle).toBeTruthy()
    await cart.goto()
    await expect(cart.row(productInBag.title)).toBeVisible()
    expect(await seriousViolations(cart.page, ignore)).toEqual([])
    await checkout.goto()
    expect(await seriousViolations(checkout.page, ignore)).toEqual([])
  })

  test("home in dark mode: no new serious accessibility violations", async ({ home }) => {
    test.skip(home.isPhone, "the header theme toggle is desktop-only")
    await home.goto()
    await home.darkModeToggle.click()
    await expect(home.html).toHaveClass(/dark/)
    expect(await seriousViolations(home.page, ignore)).toEqual([])
  })
})

// Regression checks for BUG-006 to BUG-010 (fixed 2026-10-03)
test.describe("Accessibility - fixed bugs", () => {
  test("text on the home page meets the 4.5:1 contrast minimum", async ({ home }) => {
    await home.goto()
    await home.page.waitForLoadState("load")
    expect((await seriousViolations(home.page)).filter(only("color-contrast"))).toEqual([])
  })

  test("the product photo carousel can be reached with the keyboard", async ({ product, productPage }) => {
    await productPage.goto(product.handle)
    await productPage.page.waitForLoadState("load")
    expect((await seriousViolations(productPage.page)).filter(only("scrollable-region-focusable"))).toEqual([])
  })

  test("the bag's free-delivery bar, totals list and item links are announced properly", async ({ productInBag, cart }) => {
    expect(productInBag.handle).toBeTruthy()
    await cart.goto()
    await expect(cart.row(productInBag.title)).toBeVisible() // scan the bag once the item has rendered
    const found = await seriousViolations(cart.page)
    expect(found.filter((v) => ["aria-progressbar-name", "definition-list", "link-name"].includes(v.id))).toEqual([])
  })
})
