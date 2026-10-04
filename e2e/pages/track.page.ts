import { BasePage } from "./base.page"

export class TrackPage extends BasePage {
  async goto() {
    await this.open("/track")
  }

  async track(phone: string, orderNumber: number | string) {
    await this.page.getByRole("textbox", { name: "Mobile number" }).fill(phone)
    await this.page.getByRole("textbox", { name: "Order number" }).fill(String(orderNumber))
    await this.page.getByRole("button", { name: "Track" }).click()
  }

  step(label: string) {
    return this.text(label)
  }

  get notFound() {
    return this.text(/no order found/i)
  }
}
