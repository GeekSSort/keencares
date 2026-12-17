import { expect } from "@playwright/test"
import { BasePage } from "./base.page"

export class ProductPage extends BasePage {
  async goto(handle: string) {
    await this.open(`/products/${handle}`)
  }

  get title() {
    return this.mainHeading
  }

  get addButton() {
    return this.isPhone
      ? this.page.getByTestId("mobile-buy-bar").getByRole("button", { name: /add to bag/i })
      : this.visible(this.page.getByTestId("add-product-button"))
  }

  /** Desktop add button, when it exists at all (it is not rendered for sold-out products). */
  get addButtons() {
    return this.page.getByTestId("add-product-button").locator("visible=true")
  }

  /** Phones: Buy now in the sticky bar, which opens the quick-order sheet. */
  get buyNowButton() {
    return this.page.getByTestId("mobile-buy-bar").getByRole("button", { name: /buy now/i })
  }

  /** The quick-order sheet (phones): the whole order on the product page. */
  quickOrder(part: "sheet" | "phone" | "name" | "area" | "district" | "address" | "total" | "submit" | "error" | "district-auto") {
    return this.page.getByTestId(part === "sheet" ? "quick-order-sheet" : `quick-order-${part}`)
  }

  get quickOrderFullCheckout() {
    return this.page.getByRole("button", { name: /bkash or card/i })
  }

  get buyBar() {
    return this.page.getByTestId("mobile-buy-bar")
  }

  get soldOutNotice() {
    return this.text("Sold out for now")
  }

  get notifyMeButton() {
    return this.visible(this.page.getByRole("button", { name: "Notify me" }))
  }

  get decreaseQuantityButton() {
    return this.visible(this.page.getByRole("button", { name: "One less" }))
  }

  /** Presses Add and returns at once, without waiting for the server (a shopper who taps Bag right after Add does exactly this). */
  async tapAdd() {
    await this.waitForHydration(this.addButton)
    await expect(this.addButton).toBeEnabled()
    await this.addButton.click()
  }

  /**
   * Adds the product, waits until the server has answered, then until the header bag badge shows `expectedCount`.
   * The badge moves at the tap (the count is optimistic, see `trackBag`), so on its own it no longer proves the item reached
   * the bag: a test that opens the bag straight after would cancel the add that is still on its way.
   */
  async addToBag(expectedCount: number | RegExp = /[1-9]/) {
    await this.waitForHydration(this.addButton)
    await expect(this.addButton).toBeEnabled()
    const answered = this.page.waitForResponse((r) => r.request().method() === "POST" && "next-action" in r.request().headers(), { timeout: 60_000 })
    await this.addButton.click()
    expect((await answered).ok(), "the add to bag was refused by the server").toBe(true)
    const count = typeof expectedCount === "number" ? String(expectedCount) : "[1-9]\\d*"
    await expect(this.bagLink, "bag count did not update after adding").toHaveAccessibleName(new RegExp(`^Bag ${count} items?$`), { timeout: 60_000 }) // the dev server can take this long to finish the add when several tests run at once
  }
}
