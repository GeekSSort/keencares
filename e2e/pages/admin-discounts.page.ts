import { expect, Page } from "@playwright/test"
import { ENV } from "../config/env"

type Kind = "% off" | "৳ off"

/** The shop's Discount codes page in the admin (a code, how much it takes off, on or off). */
export class AdminDiscountsPage {
  constructor(readonly page: Page) {}

  private get main() {
    return this.page.getByRole("main")
  }

  async open() {
    await this.page.goto(`${ENV.backend}/app/discounts`)
    await expect(this.main.getByRole("button", { name: "Add code" })).toBeVisible({ timeout: 45_000 })
  }

  /** Fills the "new code" form and presses Add code. */
  async add(code: string, value: number, kind: Kind) {
    await this.main.locator("#d-code").fill(code)
    await this.main.getByLabel("How much the code takes off").fill(String(value))
    await this.main.getByRole("radiogroup", { name: "Percent or taka" }).first().getByRole("radio", { name: kind }).click()
    await this.main.getByRole("button", { name: "Add code" }).click()
  }

  /** The pencil on a code's row, the other kind, Save. */
  async changeKind(code: string, kind: Kind) {
    await this.main.getByRole("button", { name: `Change what ${code} takes off` }).click()
    // the row being edited holds the second "Percent or taka" group on the form side of the page
    const form = this.main.locator("form").filter({ has: this.page.getByLabel(`How much ${code} takes off`) })
    await form.getByRole("radio", { name: kind }).click()
    await form.getByRole("button", { name: "Save" }).click()
  }

  /** The question the page asks before a small "৳ off" goes live. */
  get smallAmountQuestion() {
    return this.page.getByRole("alertdialog")
  }
}
