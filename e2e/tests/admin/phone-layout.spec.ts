import { test, expect } from "../../fixtures"
import { ENV } from "../../config/env"

/**
 * The admin on a phone. Each test is one thing that was wrong on a 390px touch screen (found by opening every page at that
 * size): Medusa's tables ran off the screen, four-tab rows hid two tabs, the Add product drawer's title sat under the top
 * bar and its barcode box opened the keyboard on its own, and the live visitor feed never connected.
 */
test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

test.describe("Admin on a phone", () => {
  for (const [path, ready] of [["/orders", "Orders"], ["/products", "Products"], ["/customers", "Customers"]] as const) {
    test(`${path}: every row is a card and no column is off the screen`, async ({ adminPhone }) => {
      await adminPhone.open(path, ready)
      await expect(adminPhone.cardRows.first()).toBeVisible()
      expect(await adminPhone.firstCardLabels.count(), "each cell carries its column heading").toBeGreaterThanOrEqual(3)
      expect(await adminPhone.pastTheScreen()).toEqual([])
    })
  }

  for (const [path, ready, tabs] of [
    // the page heading is hidden on a phone (the app bar names the screen), so wait for text the page shows there
    ["/cod-queue", "Check courier updates", "Order stage"], ["/support", /Messages from the Contact page/, "Ticket status"],
    ["/reviews", /Verified buyers are published automatically/, "Review status"], ["/emails", /These go out by themselves/, "E-mail"],
    ["/stock", /Stock, cost and selling price/, "Show"],
  ] as const) {
    test(`${path}: all four tabs are on the screen`, async ({ adminPhone }) => {
      await adminPhone.open(path, ready)
      const tabRow = adminPhone.tabs(tabs)
      expect(await tabRow.count()).toBeGreaterThanOrEqual(4)
      await expect(tabRow.last()).toBeInViewport({ ratio: 1 })
    })
  }

  test("the dashboard's Needs you chips are all on the screen", async ({ adminPhone }) => {
    await adminPhone.open("/dashboard", "Needs you")
    expect(await adminPhone.needs.count()).toBeGreaterThan(0)
    await expect(adminPhone.needs.last()).toBeInViewport({ ratio: 1 })
  })

  test("Add product: the title is below the top bar and the keyboard does not open by itself", async ({ adminPhone }) => {
    await adminPhone.open("/stock", /Stock, cost and selling price/)
    await adminPhone.addProductButton.click()
    await expect(adminPhone.drawerTitle).toBeVisible()
    expect((await adminPhone.drawerTitle.boundingBox())!.y).toBeGreaterThanOrEqual(await adminPhone.topBarBottom())
    await expect(adminPhone.barcodeBox).not.toBeFocused()
  })

  test("the live visitor feed connects and delivers what the shop records", async ({ adminPhone, request }) => {
    const session = `e2e-${Date.now()}`
    const sent = await request.post(`${ENV.backend}/store/analytics`, {
      headers: { "x-publishable-api-key": ENV.publishableKey },
      data: { events: [{ type: "page_view", session_id: session }] },
    })
    expect(sent.status(), "recording a visitor event").toBe(200)
    await adminPhone.open("/analytics", /Live visitors|Active carts/i)
    const got = await adminPhone.listenToLiveFeed()
    expect(got).toContain("open")
    expect(got).not.toContain("error")
    expect(got.some((m) => m.includes(session)), "the event just sent comes through the feed").toBe(true)
  })
})
