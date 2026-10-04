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

  /** Adds the product and waits until the header bag badge shows `expectedCount`. */
  async addToBag(expectedCount: number | RegExp = /[1-9]/) {
    await this.waitForHydration(this.addButton)
    await expect(this.addButton).toBeEnabled()
    await this.addButton.click()
    const count = typeof expectedCount === "number" ? String(expectedCount) : "[1-9]\\d*"
    await expect(this.bagLink, "bag count did not update after adding").toHaveAccessibleName(new RegExp(`^Bag, ${count} items?$`), { timeout: 60_000 }) // the dev server can take this long to finish the add when several tests run at once
  }
}
