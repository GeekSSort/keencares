import { expect, Page } from "@playwright/test"
import { ENV } from "../config/env"

/**
 * The admin on a phone (390px wide, touch). These are the things that were wrong on a phone and are easy to break
 * again: Medusa's tables running off the screen, tab rows with tabs out of sight, a drawer under the top bar, the
 * keyboard popping up on its own, and the live visitor feed that never connected.
 */
export class AdminPhonePage {
  constructor(readonly page: Page) {}

  /** Opens an admin page and waits for its text. The shell labels table cells on its next tick, so give it a moment. */
  async open(path: string, ready: string | RegExp) {
    await this.page.goto(`${ENV.backend}/app${path}`)
    await expect(this.page.getByRole("main").getByText(ready).first()).toBeVisible({ timeout: 45_000 })
    await this.page.waitForTimeout(1500)
  }

  /** One row of a Medusa list shown as a card (the shell adds the class and each cell's column heading). */
  get cardRows() {
    return this.page.locator("main table.kc-cards tbody tr")
  }
  get firstCardLabels() {
    return this.cardRows.first().locator("td[data-label]")
  }

  /** Visible things in the page whose right edge is past the screen. Rows that are meant to scroll (filters) are skipped. */
  async pastTheScreen(): Promise<string[]> {
    return this.page.evaluate(() => {
      const vw = window.innerWidth
      const main = document.querySelector("main") || document.body
      return [...main.querySelectorAll("*")]
        .filter((el) => {
          const r = el.getBoundingClientRect()
          const s = getComputedStyle(el)
          return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && r.right > vw + 2 && !el.closest(".kc-filters, [data-kc-scroll]")
        })
        // say where it is and what it is: in CI the screenshot is a download away, the log is not
        .map((el) => {
          const r = el.getBoundingClientRect()
          const what = el.getAttribute("aria-label") || el.getAttribute("aria-haspopup") || (el.textContent || "").trim().slice(0, 24)
          const where = `x=${Math.round(r.left)}-${Math.round(r.right)} y=${Math.round(r.top)} screen=${vw}`
          return `${el.tagName.toLowerCase()} "${what}" ${where} class="${(el.getAttribute("class") || "").slice(0, 80)}" in="${(el.parentElement?.getAttribute("class") || "").slice(0, 80)}"`
        })
        .slice(0, 5)
    })
  }

  /** A row of tabs (the stage, status and kind cards at the top of a page). */
  tabs(name: string) {
    return this.page.getByRole("tablist", { name }).getByRole("tab")
  }

  /** The dashboard's "Needs you" chips. */
  get needs() {
    return this.page.getByRole("region", { name: "Needs you" }).getByRole("link")
  }

  /** Inventory: the Add product drawer, its barcode box and its title. */
  get addProductButton() {
    return this.page.getByRole("main").getByRole("button", { name: /^Add product$/ }).first()
  }
  get barcodeBox() {
    return this.page.locator("#ap-barcode")
  }
  get drawerTitle() {
    return this.page.getByRole("dialog").getByRole("heading", { name: /Add a product/ })
  }
  /** Where the app's top bar ends (the drawer's title must start below it). */
  async topBarBottom(): Promise<number> {
    return this.page.evaluate(() => document.querySelector("#kc-topbar")?.getBoundingClientRect().bottom ?? 0)
  }

  /** The live visitor feed: listens for a few seconds and returns what it received, or "error". */
  async listenToLiveFeed(ms = 6000): Promise<string[]> {
    return this.page.evaluate(
      (wait) =>
        new Promise<string[]>((resolve) => {
          const got: string[] = []
          const es = new EventSource("/admin/kc/analytics-stream", { withCredentials: true })
          es.onopen = () => got.push("open")
          es.onmessage = (e) => got.push(e.data)
          es.onerror = () => got.push("error")
          setTimeout(() => { es.close(); resolve(got) }, wait)
        }),
      ms
    )
  }
}
