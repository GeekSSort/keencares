import { expect } from "@playwright/test"
import { BasePage } from "./base.page"

export class OrderConfirmedPage extends BasePage {
  static readonly URL = /\/order\/([^/]+)\/confirmed/

  goto(orderId: string) {
    return this.open(`/order/${orderId}/confirmed`)
  }

  async waitForPage() {
    await this.page.waitForURL(OrderConfirmedPage.URL, { timeout: 45_000 })
  }

  /** Waits for the thank-you page and returns the Medusa order id from the URL. */
  async expectThankYou(name: string): Promise<string> {
    await this.waitForPage()
    await expect(this.visible(this.page.getByRole("heading", { name: new RegExp(`Thank you, ${name.split(" ")[0]}`) }))).toBeVisible()
    return this.page.url().match(OrderConfirmedPage.URL)![1]
  }
}
