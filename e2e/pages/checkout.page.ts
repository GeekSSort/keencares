import { expect } from "@playwright/test"
import { BasePage } from "./base.page"
import { Customer, taka } from "../config/test-data"

export type PaymentMethod = "Cash on Delivery" | "bKash" | "Card, Nagad, Rocket & more"

/** The exact messages the checkout form shows under each field. */
export const CHECKOUT_ERRORS = {
  name: "Your name, please",
  phone: "11-digit mobile number",
  email: "Check the email",
  district: "Choose your district",
  address: "House, road and area",
} as const

export class CheckoutPage extends BasePage {
  /** Opens checkout and waits for the order form (needs something in the bag). */
  async goto() {
    await this.open("/checkout")
    await this.waitForHydration(this.placeOrderButton)
  }

  get nameInput() {
    return this.page.getByTestId("shipping-first-name-input")
  }
  get phoneInput() {
    return this.page.getByTestId("shipping-phone-input")
  }
  get emailInput() {
    return this.page.getByTestId("shipping-email-input")
  }
  get areaInput() {
    return this.page.locator("#co-area")
  }
  get addressInput() {
    return this.page.getByTestId("shipping-address-input")
  }

  get placeOrderButton() {
    return this.visible(this.page.getByTestId("submit-order-button"))
  }

  /** Every Place order button in view (none when the bag is empty). */
  get placeOrderButtons() {
    return this.page.getByTestId("submit-order-button").locator("visible=true")
  }

  /** The promo code box in view: in the form on a phone, in the order summary on a computer. */
  get promoInput() {
    return this.page.getByTestId("discount-input").locator("visible=true")
  }
  get promoBlockInForm() {
    return this.page.getByTestId("checkout-promo")
  }
  get summaryPromoButton() {
    return this.visible(this.page.getByTestId("add-discount-button"))
  }
  /** The phone's "Show order summary" row. */
  get summaryToggle() {
    return this.visible(this.page.getByRole("button", { name: /order summary/ }))
  }
  /** The remove button of an applied code. */
  appliedCode(code: string) {
    return this.visible(this.page.getByRole("button", { name: `Remove code ${code}` }))
  }

  get promoSaved() {
    return this.visible(this.page.getByTestId("promo-saved"))
  }

  /** Phones: the small "+ delivery" under the bar's total, shown until a district is chosen. */
  get plusDelivery() {
    return this.page.getByTestId("checkout-bar-plus-delivery")
  }
  /** Phones: the line under "Show order summary" that names what is in the bag. */
  get summaryWhat() {
    return this.visible(this.page.getByTestId("summary-what"))
  }
  /** The id of the box that has the cursor now. */
  async focusedId(): Promise<string> {
    return this.page.evaluate(() => document.activeElement?.id || "")
  }

  /** The line that says a district was chosen from the area typed. */
  get districtAuto() {
    return this.visible(this.page.getByTestId("district-auto"))
  }

  get districtSearch() {
    return this.page.getByRole("dialog").getByLabel("Search districts")
  }
  /** Phones: where the district sheet ends on the screen. */
  async districtSheetBottom(): Promise<number> {
    const box = (await this.page.getByRole("dialog").boundingBox())!
    return Math.round(box.y + box.height)
  }
  /** A test browser has no on-screen keyboard: say that only the top `visible` pixels can be seen, as a phone does when one opens. */
  async showKeyboard(visible: number) {
    await this.page.evaluate((height) => {
      Object.defineProperty(window.visualViewport!, "height", { configurable: true, get: () => height })
      window.visualViewport!.dispatchEvent(new Event("resize"))
    }, visible)
  }

  get deliveryChargeText() {
    return this.visible(this.page.getByTestId("delivery-option-price"))
  }

  /** Order total: the sticky bar on phones, the order summary on desktop. */
  get totalText() {
    return this.visible(this.page.getByTestId(this.isPhone ? "checkout-bar-total" : "cart-total"))
  }

  async deliveryCharge(): Promise<number> {
    return taka(await this.deliveryChargeText.innerText())
  }

  async total(): Promise<number> {
    return taka(await this.totalText.innerText())
  }

  /** Waits until the total includes the delivery charge, then returns it. */
  async settledTotal(itemsTotal: number): Promise<number> {
    await expect.poll(async () => (await this.total()) - (await this.deliveryCharge()), { message: "total never became items + delivery" }).toBe(itemsTotal)
    return this.total()
  }

  error(field: keyof typeof CHECKOUT_ERRORS) {
    return this.text(CHECKOUT_ERRORS[field])
  }

  paymentOption(method: PaymentMethod) {
    return this.page.getByRole("radiogroup", { name: "Payment method" }).locator("label").filter({ hasText: method })
  }

  async chooseDistrict(district: string) {
    if (this.isPhone) {
      await this.page.locator("#co-district-m").click()
      const sheet = this.page.getByRole("dialog")
      await sheet.getByLabel("Search districts").fill(district)
      await sheet.getByRole("button", { name: new RegExp(district, "i") }).first().click()
    } else {
      await this.page.locator("#co-district").selectOption(district)
    }
    // the delivery method is set as soon as the district is known
    await expect(this.deliveryChargeText, "delivery charge did not appear after choosing a district").toBeVisible({ timeout: 20_000 })
  }

  /** Phones: opens the district sheet (the list of 64 districts). */
  async openDistrictSheet() {
    await this.page.locator("#co-district-m").click()
    await expect(this.page.getByRole("dialog")).toBeVisible()
  }

  /** The district buttons inside the open sheet, and how many of them a Tab key press can land on. */
  get districtButtons() {
    return this.page.getByRole("dialog").locator("button[aria-pressed]")
  }
  async districtTabStops(): Promise<number> {
    return this.districtButtons.evaluateAll((els) => els.filter((e) => (e as HTMLElement).tabIndex >= 0).length)
  }

  /** Fills the contact + address fields. Pass `district: ""` to leave the district unchosen. */
  async fill(c: Customer) {
    await this.nameInput.fill(c.name)
    await this.phoneInput.fill(c.phone)
    if (c.email) {
      // the email box is behind an "Add email" link until it is asked for (or an address is already known)
      const add = this.page.getByRole("button", { name: /add email/i })
      if (await add.isVisible()) await add.click()
      await this.emailInput.fill(c.email)
    }
    if (c.district) await this.chooseDistrict(c.district)
    await this.areaInput.fill(c.area)
    await this.addressInput.fill(c.address)
  }

  async pay(method: PaymentMethod) {
    await this.paymentOption(method).click()
  }

  async placeOrder() {
    await this.placeOrderButton.click()
  }

  /** Parts of the page that depend on the live catalogue (masked in visual tests). */
  get catalogueDrivenRegions() {
    // On a phone only three things show the product: the summary toggle (the total), the total in the sticky bar and the
    // Place order button, which is as wide as that total. The collapsed summary below (aside, product-row, cart-totals)
    // is not on screen, but its box overlaps the form and grows with the product's name, so masking it made the
    // picture differ from run to run (the catalogue's tie order picks a different first product).
    if (this.isPhone) return [this.page.getByRole("button", { name: /order summary/i }), this.page.getByTestId("checkout-bar-total"), this.page.getByTestId("submit-order-button")]
    return [this.page.getByTestId("cart-totals"), this.page.getByTestId("product-row"), this.page.getByTestId("checkout-bar-total"), this.page.locator("aside")]
  }

  async expectStillOnCheckout() {
    await expect(this.page).toHaveURL(/\/checkout$/)
  }
}
