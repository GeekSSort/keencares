import { BasePage } from "./base.page"

export class TrackPage extends BasePage {
  async goto() {
    await this.open("/track")
  }

  async track(phone: string, orderNumber: number | string) {
    const phoneBox = this.page.getByRole("textbox", { name: "Mobile number" })
    // the boxes are controlled by React: text typed before the page is hydrated is wiped when it is (the phone box came back empty once under load)
    await this.waitForHydration(phoneBox)
    await phoneBox.fill(phone)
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
