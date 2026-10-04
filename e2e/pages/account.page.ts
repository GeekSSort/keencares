import { expect } from "@playwright/test"
import { BasePage } from "./base.page"

export class AccountPage extends BasePage {
  async goto() {
    await this.open("/account")
  }

  gotoOrders() {
    return this.open("/account/orders")
  }

  gotoOrder(orderId: string) {
    return this.open(`/account/orders/details/${orderId}`)
  }

  // ---- sign in ----------------------------------------------------------------
  get signInForm() {
    return this.page.getByTestId("login-page")
  }

  async signIn(phone: string, password: string) {
    await this.signInForm.getByTestId("phone-input").fill(phone)
    await this.signInForm.getByTestId("password-input").fill(password)
    await this.signInForm.getByTestId("sign-in-button").click()
  }

  get error() {
    return this.page.getByTestId("login-error-message")
  }

  // ---- signed-in state ----------------------------------------------------------
  get signOutButton() {
    return this.visible(this.page.getByTestId("logout-button"))
  }

  /** Present only for a signed-in customer (the account wrapper itself renders for everyone). */
  get signedInMarkers() {
    return this.page.getByTestId("logout-button")
  }

  async expectSignedIn() {
    await expect(this.signOutButton, "not signed in").toBeVisible({ timeout: 20_000 })
  }

  async expectSignedOut() {
    await expect(this.signedInMarkers).toHaveCount(0)
  }

  async signOut() {
    await this.signOutButton.click()
    await expect(this.signInForm).toBeVisible()
  }

  // ---- create account -----------------------------------------------------------
  get registerForm() {
    return this.page.getByTestId("register-page")
  }

  async openCreateAccount() {
    await this.page.getByTestId("tab-register").click()
    await expect(this.registerForm).toBeVisible()
  }

  /** Fills and submits the registration form (does not wait for the code step). */
  async submitRegistration(c: { name: string; phone: string; password: string }) {
    await this.registerForm.getByTestId("first-name-input").fill(c.name)
    await this.registerForm.getByTestId("phone-input").fill(c.phone)
    await this.registerForm.getByTestId("password-input").fill(c.password)
    await this.registerForm.getByTestId("register-button").click()
  }

  async startRegistration(c: { name: string; phone: string; password: string }) {
    await this.submitRegistration(c)
    await expect(this.codeBoxes).toBeVisible()
  }

  // ---- SMS codes ----------------------------------------------------------------
  get codeBoxes() {
    return this.page.getByRole("group", { name: "6-digit code" })
  }

  get firstCodeBox() {
    return this.codeBoxes.locator("input").first()
  }

  /** The six boxes accept a pasted code in the first box. */
  async enterCode(code: string) {
    await this.firstCodeBox.fill(code)
  }

  get resendCountdown() {
    return this.page.getByRole("button", { name: /Resend code in 0:\d\d/ })
  }

  async openForgotPassword() {
    await this.page.getByRole("button", { name: "Forgot password?" }).click()
  }

  async openSmsCodeLogin() {
    await this.page.getByRole("button", { name: "Sign in with an SMS code" }).click()
  }

  async sendCodeTo(phone: string) {
    await this.visible(this.page.getByTestId("phone-input")).fill(phone)
    await this.page.getByRole("button", { name: "Send me a code" }).click()
    await expect(this.codeBoxes).toBeVisible()
  }

  async saveNewPassword(password: string) {
    await this.visible(this.page.getByTestId("password-input")).fill(password)
    await this.page.getByRole("button", { name: "Save & sign in" }).click()
  }

  // ---- first-time name step -------------------------------------------------------
  get namePrompt() {
    return this.page.getByText("Welcome! What should we call you?")
  }

  async giveName(name: string) {
    await this.page.getByPlaceholder("Your name").fill(name)
    await this.page.getByRole("button", { name: "Continue" }).click()
  }

  // ---- orders ---------------------------------------------------------------------
  orderNumber(displayId: number) {
    return this.text(`#${displayId}`)
  }

  get noOrdersMessage() {
    return this.text("No orders yet")
  }
}
