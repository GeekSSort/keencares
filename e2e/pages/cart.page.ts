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

  /** A product still on its way into the bag, drawn as a row marked "Adding to your bag..." (`pending-lines.tsx`). */
  pendingRow(title: string) {
    return this.page.getByTestId("pending-line").locator("visible=true").filter({ hasText: title })
  }

  get pendingRows() {
    return this.page.getByTestId("pending-line").locator("visible=true")
  }

  get checkoutButton() {
    return this.visible(this.page.getByTestId("checkout-button"))
  }

  /** The Delivery line of the bag's totals (computers): a charge, "Free" or "At checkout". */
  get deliveryLine() {
    return this.visible(this.page.getByTestId("cart-shipping"))
  }

  /** The line under the subtotal in the bag drawer (computers). */
  get drawerDeliveryNote() {
    return this.visible(this.page.getByTestId("drawer-delivery-note"))
  }

  /** Puts a bag made through the API into this browser (the shop's bag cookie). */
  async useBag(cartId: string) {
    await this.page.context().addCookies([{ name: "_medusa_cart_id", value: cartId, url: this.path("/") }])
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

  /** Phones: the "Promo code" row opens a sheet with the box. */
  async applyPromoCodeOnPhone(code: string) {
    await this.visible(this.page.getByRole("button", { name: /^Promo code/ })).click()
    const sheet = this.page.getByRole("dialog")
    await sheet.getByTestId("discount-input").fill(code)
    await sheet.getByTestId("discount-apply-button").click()
  }

  get promoError() {
    return this.page.getByRole("alert").filter({ hasText: "That code isn't valid" })
  }

  async expectEmpty() {
    await expect(this.text("Your bag is empty")).toBeVisible()
  }
}
