import { test, expect } from "../../fixtures"

/**
 * Upgrade checks for the admin frame. These fail when a Medusa update changes the HTML the theme's CSS
 * matches, or breaks one of the shop's own pages. Run them after every Medusa upgrade (bash upgrade-check.sh).
 */
test.describe("Admin frame @upgrade", () => {
  test("the menu is in the shop's order, and Medusa's replaced screens stay hidden", async ({ adminShell }) => {
    await adminShell.open("/dashboard", "Sales today")
    const menu = await adminShell.menu()
    // the order staff are used to: today's work, then the catalogue, then customers and marketing
    const wanted = ["/dashboard", "/cod-queue", "/counter", "/orders", "/reminders", "/expenses", "/tax", "/history", "/products", "/import", "/stock", "/customers", "/loyalty", "/discounts"]
    expect(menu.filter((href) => wanted.includes(href)), `menu as shown: ${menu.join(" ")}`).toEqual(wanted)
    // replaced by the shop's simpler pages (Inventory, Discount codes)
    for (const hidden of ["/inventory", "/price-lists", "/promotions"]) expect(menu, `${hidden} should be hidden`).not.toContain(hidden)
  })

  for (const [path, heading] of [
    ["/counter", "Counter sale"], ["/stock", "Inventory"], ["/purchases", "Purchases"], ["/expenses", "Expenses"],
    ["/tax", "Tax"], ["/history", "History"], ["/cod-queue", "Order desk"], ["/discounts", "Discount codes"], ["/reminders", "Reminders"], ["/loyalty", "Loyalty"],
    ["/couriers", "Courier settings"],
  ] as const) {
    test(`${heading} opens`, async ({ adminShell }) => {
      await adminShell.open(path, heading)
    })
  }
})
