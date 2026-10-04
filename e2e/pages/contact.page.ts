import { BasePage } from "./base.page"

export type ContactTopic = "My order" | "Delivery" | "A product" | "Return / refund" | "Something else"

export class ContactPage extends BasePage {
  async goto() {
    await this.open("/contact")
  }

  get nameInput() {
    return this.visible(this.page.getByRole("textbox", { name: "Your name" }))
  }

  get messageInput() {
    return this.visible(this.page.locator('textarea[name="message"]'))
  }

  get sendButton() {
    return this.visible(this.page.getByRole("button", { name: /send/i }))
  }

  async fill(m: { topic?: ContactTopic; name: string; phone: string; message: string }) {
    // the topic chips are labels around radios; plain text would also match the "Delivery" help link
    if (m.topic) await this.visible(this.page.locator('label:has(input[name="topic"])').filter({ hasText: m.topic })).click()
    await this.nameInput.fill(m.name)
    await this.visible(this.page.getByRole("textbox", { name: "Mobile number" })).fill(m.phone)
    await this.messageInput.fill(m.message)
  }

  async send() {
    await this.sendButton.click()
  }

  get sentConfirmation() {
    return this.page.getByText("Message sent")
  }

  /** True when the browser's own "required" check is what stopped the form. */
  nameIsMissing(): Promise<boolean> {
    return this.nameInput.evaluate((e: HTMLInputElement) => e.validity.valueMissing)
  }
}
