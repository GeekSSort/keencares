import { BasePage } from "./base.page"

/** The page behind the "confirm your order" link in the order SMS. */
export class ConfirmOrderPage extends BasePage {
  /** Opens the link exactly as texted (host is swapped for the storefront under test). */
  gotoSmsLink(url: string) {
    const u = new URL(url)
    return this.page.goto(new URL(u.pathname + u.search, this.path()).toString())
  }

  gotoWithToken(orderId: string, token?: string) {
    return this.open(`/confirm/${orderId}${token === undefined ? "" : `?t=${token}`}`)
  }

  heading(state: "Confirm your order" | "Confirmed!" | "Cancelled") {
    return this.page.getByRole("heading", { name: state })
  }

  orderNumber(displayId: number) {
    return this.page.getByText(`Order #${displayId}`)
  }

  get confirmButton() {
    return this.page.getByRole("button", { name: "Yes, confirm my order" })
  }

  get linkExpired() {
    return this.page.getByText("Link expired")
  }

  async confirm() {
    await this.confirmButton.click()
  }

  async askToCancel() {
    await this.page.getByRole("button", { name: /didn.t order this/i }).click()
  }

  async keepOrder() {
    await this.page.getByRole("button", { name: "No", exact: true }).click()
  }

  async confirmCancel() {
    await this.page.getByRole("button", { name: "Yes, cancel" }).click()
  }
}
