import { expect, Page } from "@playwright/test"
import { ENV } from "../config/env"

/**
 * The admin's frame: the sidebar menu and the shop's own pages. The menu's order and its hidden links are done
 * with CSS that matches Medusa's own HTML (backend/src/admin/theme/keencares.css), which a Medusa upgrade can
 * silently break; this is the place that notices.
 */
export class AdminShellPage {
  constructor(readonly page: Page) {}

  /** Opens one of the shop's own admin pages and waits for its heading. */
  async open(path: string, heading: string | RegExp) {
    await this.page.goto(`${ENV.backend}/app${path}`)
    await expect(this.page.getByRole("main").getByText(heading).first()).toBeVisible({ timeout: 45_000 })
  }

  /** The menu links a person can see, top to bottom as shown on screen (CSS reorders them, so by position). */
  async menu(): Promise<string[]> {
    await expect(this.page.locator("aside nav a[href$='/dashboard']")).toBeVisible({ timeout: 45_000 })
    return this.page.locator("aside nav a[href]").evaluateAll((links) =>
      links
        .map((a) => ({ href: a.getAttribute("href") || "", box: a.getBoundingClientRect() }))
        .filter((l) => l.box.height > 0 && l.box.width > 0)
        .sort((a, b) => a.box.top - b.box.top)
        .map((l) => l.href.replace(/^\/app/, ""))
    )
  }
}
