import { test, expect } from "../../fixtures"

test.describe("Product, search and site states", () => {
  test("a sold-out product cannot be added and offers an SMS alert instead", async ({ api, productPage }) => {
    const handle = await api.soldOutHandle()
    test.skip(!handle, "no sold-out product in the catalogue")
    await productPage.goto(handle!)
    await expect(productPage.soldOutNotice).toBeVisible()
    await expect(productPage.addButtons).toHaveCount(0)
    await expect(productPage.notifyMeButton).toBeVisible()
  })

  test("the quantity stepper cannot go below 1", async ({ product, productPage }) => {
    await productPage.goto(product.handle)
    await expect(productPage.decreaseQuantityButton).toBeDisabled()
  })

  test("search with no matches shows an empty state, not an error", async ({ store }) => {
    const res = await store.search("zzzzqqqqxxxx-no-such-product")
    expect(res?.status()).toBe(200)
    // a dead end is avoided on purpose (#229): the empty state says nothing was found and offers popular products
    await expect(store.emptyState).toBeVisible()
    await expect(store.emptyState).toContainText("zzzzqqqqxxxx-no-such-product")
  })

  test("a search query containing HTML is shown as text, not run", async ({ store }) => {
    const dialogs = store.watchDialogs()
    await store.search('"><img src=x onerror=alert(1)>')
    await store.page.waitForLoadState("load")
    expect(dialogs.opened(), "an alert() ran: reflected XSS").toBe(false)
  })

  test("an unknown page returns 404 with a way back to the shop", async ({ notFound, home }) => {
    const res = await notFound.open("/this-page-does-not-exist")
    expect(res?.status()).toBe(404)
    await expect(notFound.heading).toBeVisible()
    await notFound.homeLink.click()
    await home.expectLoaded()
  })

  // bots ask for /.env, /wp-login.php, /x.php all day: a single address with a dot used to reach the home page with that text as the country,
  // and (since a missing region became an error) answered 500 instead of 404
  for (const path of ["/.env", "/wp-login.php", "/x.php", "/nope.png", "/robots.txt.bak"]) {
    test(`an address a scanner asks for (${path}) is a 404, not a server error`, async ({ notFound }) => {
      const res = await notFound.open(path)
      expect(res?.status()).toBe(404)
    })
  }

  test("dark mode choice survives a reload", async ({ home }) => {
    await home.goto()
    await home.enableDarkMode()
    await expect(home.html).toHaveClass(/dark/)
    await home.page.reload()
    await expect(home.html).toHaveClass(/dark/)
  })
})
