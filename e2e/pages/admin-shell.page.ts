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

  /** The links of the short menu, as it starts. */
  async shortMenu(): Promise<string[]> {
    const more = this.page.locator("[data-kc-more]")
    await expect(more).toBeVisible({ timeout: 45_000 })
    if ((await more.getAttribute("aria-expanded")) === "true") await more.click()
    return this.page.locator("aside nav a[href]").evaluateAll((links) => links.filter((a) => a.getBoundingClientRect().height > 0).map((a) => (a.getAttribute("href") || "").replace(/^\/app/, "")))
  }

  /** A dashboard figure: the tile holding this label (a link when it opens a page). */
  tile(label: string) {
    // the label is itself a <p>; the tile is the nearest box that also holds the big figure, the next <p>
    return this.page.getByRole("main").getByText(label, { exact: true }).first().locator("xpath=ancestor::*[count(.//p) >= 2][1]")
  }

  /** The value printed big on a dashboard tile: the <p> after the label. */
  async tileValue(label: string) {
    return (await this.tile(label).locator("p").nth(1).innerText()).trim()
  }

  /** The "Add expense" shortcut on the dashboard, and the same button on the Expenses page. */
  get addExpense() {
    return this.page.getByRole("main").getByRole("link", { name: "Add expense" }).or(this.page.getByRole("main").getByRole("button", { name: "Add expense" })).first()
  }

  /** Expenses: the kind of expense (Rent, Salaries, ...), the amount box, and one saved line. */
  expenseKind(name: string) {
    return this.page.getByRole("radio", { name: new RegExp(`^${name}\\b`) })
  }
  get expenseAmount() {
    return this.page.getByLabel("Amount in taka").first()
  }
  /** A saved expense's delete button, named after the line ("Delete Other ৳1,237"). */
  deleteExpenseButton(line: string) {
    return this.page.getByRole("button", { name: `Delete ${line}` })
  }
  async deleteExpense(line: string) {
    await this.deleteExpenseButton(line).click()
    await this.page.getByRole("alertdialog").getByRole("button", { name: /Delete/ }).click()
  }

  /** Sub-menu rows (under Products) that take up room but show no link: the blank gap a hidden link leaves behind. */
  async emptyMenuRows(): Promise<number> {
    // the Products sub-menu has loaded once Medusa's Collections link is in the page (hidden on purpose: the shop's Brands page replaces it)
    await expect(this.page.locator("aside nav a[href$='/app/collections']")).toBeAttached({ timeout: 45_000 })
    return this.page.locator("aside nav li").evaluateAll(
      (rows) => rows.filter((li) => li.getBoundingClientRect().height > 0 && ![...li.querySelectorAll("a")].some((a) => a.getBoundingClientRect().height > 0)).length
    )
  }

  /** The menu links a person can see, top to bottom as shown on screen (CSS reorders them, so by position). */
  async menu(): Promise<string[]> {
    await expect(this.page.locator("aside nav a[href$='/dashboard']")).toBeVisible({ timeout: 45_000 })
    // the menu starts short: open it so every page is listed
    const more = this.page.locator("[data-kc-more]")
    await expect(more).toBeVisible()
    if ((await more.getAttribute("aria-expanded")) === "false") await more.click()
    return this.page.locator("aside nav a[href]").evaluateAll((links) =>
      links
        .map((a) => ({ href: a.getAttribute("href") || "", box: a.getBoundingClientRect() }))
        .filter((l) => l.box.height > 0 && l.box.width > 0)
        .sort((a, b) => a.box.top - b.box.top)
        .map((l) => l.href.replace(/^\/app/, ""))
    )
  }
}
