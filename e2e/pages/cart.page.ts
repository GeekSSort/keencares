import { expect } from "@playwright/test"
import { BasePage } from "./base.page"
import { taka } from "../config/test-data"

export class CartPage extends BasePage {
  async goto() {
    await this.open("/cart")
  }

  get rows() {
    return this.page.getByTestId("product-row").locator("visible=true")
  }

  row(title: string) {
    return this.rows.filter({ hasText: title })
  }

  get checkoutButton() {
    return this.visible(this.page.getByTestId("checkout-button"))
  }

  get totalText() {
    return this.visible(this.page.getByTestId("cart-total"))
  }

  /** Bag total in taka (items minus offers; delivery is added at checkout). */
  async total(): Promise<number> {
    return taka(await this.totalText.innerText())
  }

  async increaseQuantity(title: string) {
    await this.row(title).getByRole("button", { name: "One more" }).click()
  }

  async remove(title: string) {
    await this.row(title).getByTestId("product-delete-button").click()
    await expect(this.row(title)).toHaveCount(0)
  }

  async applyPromoCode(code: string) {
    await this.visible(this.page.getByTestId("add-discount-button")).click()
    await this.visible(this.page.getByTestId("discount-input")).fill(code)
    await this.visible(this.page.getByTestId("discount-apply-button")).click()
  }

  get promoError() {
    return this.page.getByRole("alert").filter({ hasText: "That code isn't valid" })
  }

  async expectEmpty() {
    await expect(this.text("Your bag is empty")).toBeVisible()
  }
}
