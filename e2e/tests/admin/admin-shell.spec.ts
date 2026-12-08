import { test, expect } from "../../fixtures"

/**
 * Upgrade checks for the admin frame. These fail when a Medusa update changes the HTML the theme's CSS
 * matches, or breaks one of the shop's own pages. Run them after every Medusa upgrade (bash upgrade-check.sh).
 */
test.describe("Admin frame @upgrade", () => {
  test("the menu starts short, with the daily screens", async ({ adminShell }) => {
    await adminShell.open("/dashboard", "Sales today")
    const short = await adminShell.shortMenu()
    for (const daily of ["/dashboard", "/shop-settings", "/cod-queue", "/counter", "/stock", "/purchases", "/expenses"]) expect(short, short.join(" ")).toContain(daily)
    for (const rare of ["/history", "/tax", "/blog", "/couriers", "/import"]) expect(short, short.join(" ")).not.toContain(rare)
  })

  test("the menu is in the shop's order, and Medusa's replaced screens stay hidden", async ({ adminShell }) => {
    await adminShell.open("/dashboard", "Sales today")
    const menu = await adminShell.menu()
    // by importance: today's work (Shop settings sits near the top so the owner finds it), stock and products, money, customers and marketing, then setup
    const wanted = ["/dashboard", "/shop-settings", "/cod-queue", "/counter", "/orders", "/reminders", "/stock", "/products", "/shop-categories", "/brands", "/import", "/expenses", "/tax", "/history", "/customers", "/loyalty", "/discounts"]
    expect(menu.filter((href) => wanted.includes(href)), `menu as shown: ${menu.join(" ")}`).toEqual(wanted)
    // replaced by the shop's simpler pages (Inventory, Discount codes, Categories, Brands)
    for (const hidden of ["/inventory", "/price-lists", "/promotions", "/categories", "/collections"]) expect(menu, `${hidden} should be hidden`).not.toContain(hidden)
  })

  test("the menu under Products has no blank rows", async ({ adminShell }) => {
    await adminShell.open("/products", "Products")
    expect(await adminShell.emptyMenuRows()).toBe(0)
  })

  for (const [path, heading] of [
    ["/counter", "Counter sale"], ["/stock", "Inventory"], ["/purchases", "Purchases"], ["/expenses", "Expenses"],
    ["/tax", "Tax"], ["/history", "History"], ["/cod-queue", "Order desk"], ["/discounts", "Discount codes"], ["/reminders", "Reminders"], ["/loyalty", "Loyalty"],
    ["/couriers", "Courier settings"], ["/shop-categories", "Categories"], ["/brands", "Brands"], ["/shop-settings", "Shop settings"],
  ] as const) {
    test(`${heading} opens`, async ({ adminShell }) => {
      await adminShell.open(path, heading)
    })
  }
})
