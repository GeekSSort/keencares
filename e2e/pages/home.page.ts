import { expect } from "@playwright/test"
import { BasePage } from "./base.page"

export class HomePage extends BasePage {
  async goto() {
    await this.open()
  }

  async expectLoaded() {
    await expect(this.page).toHaveTitle(/KeenCares/)
    // the tabbed shelves (Trending, New arrivals, Best sellers, On sale) under the hero
    await expect(this.visible(this.page.locator("section#best-sellers"))).toBeVisible()
  }

  get productLinks() {
    return this.page.locator('a[href*="/products/"]')
  }

  get darkModeToggle() {
    return this.visible(this.page.getByRole("button", { name: "Switch to dark mode" }))
  }

  async enableDarkMode() {
    await this.waitForHydration(this.darkModeToggle)
    await this.darkModeToggle.click()
    await expect(this.html).toHaveClass(/dark/)
  }

  get html() {
    return this.page.locator("html")
  }
}
