import { test, expect } from "../../fixtures"

/**
 * The phone's district list has 64 buttons. As 64 Tab stops a keyboard (or switch) user needed up to 64 presses to get past it: one Tab stop for the
 * whole list, arrow keys inside it (roving tabindex). Runs in the "phone" project, where the list is a sheet.
 */
test.describe("District list: keyboard", () => {
  test("is one Tab stop, and the arrow keys move inside it", async ({ productInBag, checkout }) => {
    expect(productInBag.handle).toBeTruthy()
    await checkout.goto()
    test.skip(!checkout.isPhone, "the district list is a sheet on phones; computers use a plain select")
    await checkout.openDistrictSheet()
    expect(await checkout.districtButtons.count()).toBeGreaterThan(50)
    expect(await checkout.districtTabStops(), "every district is its own Tab stop").toBe(1)

    // from the search box, Arrow Down enters the list at its first district; the next arrow moves on
    await checkout.page.getByRole("dialog").getByLabel("Search districts").press("ArrowDown")
    const first = await checkout.page.evaluate(() => (document.activeElement as HTMLElement)?.textContent?.trim())
    expect(first, "Arrow Down in the search box did not enter the list").toBeTruthy()
    await checkout.page.keyboard.press("ArrowDown")
    const second = await checkout.page.evaluate(() => (document.activeElement as HTMLElement)?.textContent?.trim())
    expect(second).toBeTruthy()
    expect(second).not.toBe(first)
    expect(await checkout.districtTabStops()).toBe(1) // the one stop followed the focus

    // Enter picks it, and the sheet closes
    await checkout.page.keyboard.press("Enter")
    await expect(checkout.page.getByRole("dialog")).toBeHidden()
  })
})
