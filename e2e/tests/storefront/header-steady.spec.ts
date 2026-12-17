import { test, expect } from "../../fixtures"

/**
 * The header's Bag button streams in after the rest of the header. Its loading placeholder was a bare 24 px icon and the real button an
 * 88 px pill, so the whole right-hand group (language, dark mode, account) jumped 64 px left when the bag arrived and a click aimed at one
 * button hit another (usability audit F-04). The placeholder must be the same size as the button it stands in for.
 */
test.describe("Header stays still while it loads", () => {
  test.use({ javaScriptEnabled: false })

  test("the Bag button's placeholder is the size of the Bag button", async ({ home }) => {
    test.skip(home.isPhone, "the header's Bag button is drawn from 1024 px")
    await home.open("/track")
    const sizes = await home.bagButtonSizes()
    expect(sizes.length, "placeholder and real button are both in the page").toBe(2)
    expect(sizes[0], "placeholder").toEqual(sizes[1])
  })
})
