import { expect, Locator, Page, Response } from "@playwright/test"
import { ENV } from "../config/env"

export abstract class BasePage {
  constructor(readonly page: Page) {}

  /** Absolute storefront URL. The shop has no country prefix in its public addresses (/bd redirects to the plain one). */
  protected path(p = ""): string {
    return `${ENV.storefront}${p || "/"}`
  }

  /** Opens a storefront path (e.g. "/faq") and returns the navigation response. */
  open(p = ""): Promise<Response | null> {
    return this.page.goto(this.path(p))
  }

  /** The app renders separate phone and desktop markup; only one of them is visible at a time. */
  protected visible(locator: Locator): Locator {
    return locator.locator("visible=true").first()
  }

  /** Visible text anywhere on the page. */
  text(text: string | RegExp): Locator {
    return this.visible(this.page.getByText(text))
  }

  /** Every element with this text, visible or not (for "must not be on the page" checks). */
  anyText(text: string | RegExp): Locator {
    return this.page.getByText(text)
  }

  get isPhone(): boolean {
    return (this.page.viewportSize()?.width ?? 1280) < 1024
  }

  /**
   * The header bag control. Its accessible name is "Bag N items" on every layout: a button built from its visible
   * text on desktop, an icon link on phones.
   */
  get bagLink(): Locator {
    const name = /^Bag \d+ items?$/
    return this.visible(this.page.getByRole("button", { name }).or(this.page.getByRole("link", { name })))
  }

  /**
   * Sizes of every header Bag button in the page, the loading placeholder included. With JavaScript off, Next leaves the placeholder
   * in place and also shows the streamed real button, so both can be measured side by side.
   */
  bagButtonSizes(): Promise<{ w: number; h: number }[]> {
    return this.page.locator('[data-testid="nav-cart-link"]').evaluateAll((els) =>
      els.map((e) => { const r = e.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) } }),
    )
  }

  get mainHeading(): Locator {
    return this.visible(this.page.getByRole("heading", { level: 1 }))
  }

  /** How many pixels the page scrolls sideways (0 = no horizontal overflow). */
  horizontalOverflow(): Promise<number> {
    return this.page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - window.innerWidth))
  }

  /** Visible form fields whose text is under 16px (iOS zooms the page when these are focused). */
  smallFormFields(): Promise<string[]> {
    return this.page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>("input,select,textarea")]
        .filter((e) => e.offsetParent !== null && !["hidden", "checkbox", "radio"].includes((e as HTMLInputElement).type))
        .filter((e) => parseFloat(getComputedStyle(e).fontSize) < 16)
        .map((e) => e.getAttribute("placeholder") || e.getAttribute("name") || e.tagName)
    )
  }

  /**
   * Waits until React has attached its event handlers to this element. A click on server-rendered
   * HTML that is not hydrated yet is silently lost (seen under load on the dev server).
   */
  async waitForHydration(locator: Locator) {
    await locator.waitFor({ state: "visible" })
    await expect
      .poll(() => locator.evaluate((el) => Object.keys(el).some((k) => k.startsWith("__reactProps"))), { message: "element never became interactive", timeout: 30_000 })
      .toBe(true)
  }

  /** The header actually shown at this width (phone and desktop have separate ones). */
  get header(): Locator {
    return this.visible(this.page.locator("header"))
  }

  /** Waits for the page to settle and hides the Next.js dev-tools badge, so screenshots are repeatable. */
  async settleForScreenshot() {
    await this.page.waitForLoadState("networkidle")
    await this.page.addStyleTag({ content: "nextjs-portal{display:none!important}" })
  }

  /** Records whether the page ever opened a JS dialog (used by the XSS checks). */
  watchDialogs(): { opened: () => boolean } {
    let opened = false
    this.page.on("dialog", (d) => {
      opened = true
      d.dismiss().catch(() => {})
    })
    return { opened: () => opened }
  }
}
