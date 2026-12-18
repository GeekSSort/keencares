import { expect, Page } from "@playwright/test"
import { ENV } from "../config/env"

export type Courier = "Steadfast" | "Pathao" | "CarryBee"

/** The order cockpit widget on the Medusa admin order page. */
export class AdminOrderPage {
  constructor(readonly page: Page) {}

  async goto(orderId: string) {
    await this.page.goto(`${ENV.backend}/app/orders/${orderId}`)
    await expect(this.page.getByRole("button", { name: "Invoice" }).first()).toBeVisible({ timeout: 30_000 })
  }

  get confirmButton() {
    return this.page.getByRole("button", { name: "Customer confirmed", exact: true })
  }

  get cancelButton() {
    return this.page.getByRole("button", { name: "Cancel order" })
  }

  bookButton(courier: Courier) {
    return this.page.getByRole("button", { name: `Book ${courier}`, exact: true })
  }

  get checkStatusButton() {
    return this.page.getByRole("button", { name: "Check status now" })
  }

  step(text: string | RegExp) {
    return this.page.getByText(text).first()
  }

  async confirm(note?: string) {
    if (note) await this.page.getByRole("textbox", { name: /Note from the call/ }).fill(note)
    await this.confirmButton.click()
    await expect(this.step(/Step 2 · Pack it and book the courier/)).toBeVisible()
  }

  async book(courier: Courier) {
    await this.bookButton(courier).click()
    await expect(this.step(new RegExp(`Step 3 · On the way with ${courier}`))).toBeVisible({ timeout: 30_000 })
  }

  /** Cancels the order through the admin's confirmation dialog. */
  async cancel() {
    await this.cancelButton.click()
    // the cockpit confirms with a Medusa usePrompt modal (a Radix alert dialog), not window.confirm
    await this.page.getByRole("alertdialog").getByRole("button", { name: "Cancel order", exact: true }).click()
  }

  async checkCourierStatus() {
    await this.checkStatusButton.click()
  }
}

/** Admin > Order desk (the COD queue). */
export class AdminOrderDeskPage {
  constructor(readonly page: Page) {}

  async goto() {
    await this.page.goto(`${ENV.backend}/app/cod-queue`)
    await expect(this.page.getByRole("heading", { name: "Order desk" })).toBeVisible({ timeout: 30_000 })
  }

  row(displayId: number) {
    return this.page.getByRole("row").filter({ hasText: `#${displayId}` })
  }
}

export class AdminLoginPage {
  constructor(readonly page: Page) {}

  async goto() {
    await this.page.goto(`${ENV.backend}/app/login`)
  }

  async signIn(email: string, password: string) {
    await this.page.getByRole("textbox", { name: "Email" }).fill(email)
    await this.page.locator('input[type="password"]').fill(password)
    await this.page.getByRole("button", { name: "Continue with Email" }).click()
  }

  async expectSignedIn() {
    // the shop opens its Dashboard after signing in, not Medusa's English order list (medusa-config.ts)
    await expect(this.page).toHaveURL(/\/app\/dashboard/, { timeout: 30_000 })
  }

  async expectLoginPage() {
    await expect(this.page).toHaveURL(/\/app\/login/)
  }
}
