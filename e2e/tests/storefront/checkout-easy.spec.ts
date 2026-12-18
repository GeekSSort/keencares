import { test, expect } from "../../fixtures"

/**
 * Small things that make the phone checkout easier (the look is unchanged):
 *  - the keyboard's "Next" key (an Enter press) goes to the next box instead of trying to place the order;
 *  - the total says "+ delivery" until a district is chosen, and then moves at once (the server confirms a second later);
 *  - the summary row names what is in the bag.
 */
test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

  test("Next moves along the boxes and opens the district list; it never places the order", async ({ productInBag, checkout }) => {
    expect(productInBag.handle).toBeTruthy()
    await checkout.goto()

    // the form's order: name, mobile, house and road, area, district (the same on a computer)
    await checkout.nameInput.fill("Next Tester")
    await checkout.nameInput.press("Enter")
    expect(await checkout.focusedId()).toBe("co-phone")
    await expect(checkout.error("name"), "Next did not send the form").toBeHidden()
    await expect(checkout.error("district")).toBeHidden()

    await checkout.phoneInput.fill("01712345678")
    await checkout.phoneInput.press("Enter")
    expect(await checkout.focusedId()).toBe("co-address")
    // Enter in the address box moves on instead of starting a new line
    await checkout.addressInput.fill("House 12, Road 5")
    await checkout.addressInput.press("Enter")
    expect(await checkout.focusedId()).toBe("co-area")
    await expect(checkout.addressInput).toHaveValue("House 12, Road 5")
    await checkout.areaInput.fill("Sadar")
    await checkout.areaInput.press("Enter")
    await expect(checkout.page.getByRole("dialog"), "the district list opens by itself").toBeVisible()
    await expect(checkout.page).toHaveURL(/\/checkout/)
    await expect(checkout.error("district")).toBeHidden()
  })

  test("the total says + delivery until a district is chosen", async ({ productInBag, checkout }) => {
    expect(productInBag.handle).toBeTruthy()
    await checkout.goto()
    await expect(checkout.plusDelivery).toBeVisible()
    await checkout.chooseDistrict("Dhaka")
    await expect(checkout.plusDelivery).toBeHidden()
  })

  test("the total moves the moment a district is chosen, before the server has answered", async ({ productInBag, checkout }) => {
    expect(productInBag.handle).toBeTruthy()
    await checkout.goto()
    const items = await checkout.total()
    // hold every server action back for 6 s: only the browser can move the number
    await checkout.page.route("**/checkout**", async (route) => {
      if (route.request().method() === "POST") await new Promise((r) => setTimeout(r, 6000))
      await route.continue()
    })
    await checkout.chooseDistrict("Dhaka")
    const charge = await checkout.deliveryCharge()
    expect(charge).toBeGreaterThan(0)
    await expect.poll(() => checkout.total(), { timeout: 2000, message: "the total did not include the delivery charge at once" }).toBe(items + charge)
  })

  test("the summary row names the product", async ({ productInBag, checkout }) => {
    expect(productInBag.handle).toBeTruthy()
    await checkout.goto()
    await expect(checkout.summaryWhat).not.toHaveText(/^\d+ items?$/)
  })
})

test("on a computer Enter follows the same order and does not place the order", async ({ productInBag, checkout }) => {
  expect(productInBag.handle).toBeTruthy()
  await checkout.goto()
  await checkout.nameInput.fill("Desk Tester")
  await checkout.nameInput.press("Enter")
  expect(await checkout.focusedId()).toBe("co-phone")
  await expect(checkout.error("phone"), "Enter did not send the form").toBeHidden()
  await checkout.areaInput.fill("Sadar")
  await checkout.areaInput.press("Enter")
  expect(await checkout.focusedId()).toBe("co-district")
})

test("the form reads top to bottom: name, mobile, address, area, district, charge, payment", async ({ productInBag, checkout }) => {
  expect(productInBag.handle).toBeTruthy()
  await checkout.goto()
  const boxes = ["#co-name", "#co-phone", "#co-address", "#co-area", "#co-district", "[data-zone]", "[data-testid=radio-button]"]
  await expect(checkout.page.locator(boxes[boxes.length - 1]).first()).toBeVisible()
  // all read in the same instant: one by one, the page could still be moving into place between two reads
  const ys = await checkout.page.evaluate((list) => list.map((sel) => document.querySelector(sel)!.getBoundingClientRect().top), boxes)
  // boxes in one row can differ by a fraction of a pixel
  expect(ys.every((y, i) => i === 0 || y >= ys[i - 1] - 1), `each box starts below the one before it: ${ys.map(Math.round)}`).toBe(true)
  // name and mobile sit side by side on a computer: name on the left
  expect((await checkout.nameInput.boundingBox())!.x).toBeLessThan((await checkout.phoneInput.boundingBox())!.x)
})
