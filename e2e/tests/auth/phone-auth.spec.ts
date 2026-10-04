import { test, expect, requireMocks } from "../../fixtures"
import { TEST_PASSWORD, uniquePhone } from "../../config/test-data"

/**
 * OTP requests made through the storefront share one rate-limit bucket (8 per 10 minutes, BUG-001),
 * so this file sends only four. The API specs cover the rest of the matrix without that limit.
 */
test.describe("Phone sign-up and sign-in (UI)", () => {
  test.beforeEach(requireMocks)

  test("new customer registers with an SMS code, signs out, then signs in with the password @critical", async ({ account, mocks }) => {
    const phone = uniquePhone()
    await account.goto()
    await account.openCreateAccount()
    await account.startRegistration({ name: "E2E Tester", phone, password: TEST_PASSWORD })
    await account.enterCode(await mocks.otpFor(phone))
    await account.expectSignedIn()

    await account.signOut()
    await account.signIn(phone, TEST_PASSWORD)
    await account.expectSignedIn()
  })

  test("the registration form catches a short name, a short password and a bad phone before any SMS is sent", async ({ account, mocks }) => {
    const phone = uniquePhone()
    await account.goto()
    await account.openCreateAccount()

    await account.submitRegistration({ name: "A", phone, password: TEST_PASSWORD })
    await expect(account.text("Enter your name")).toBeVisible()

    await account.submitRegistration({ name: "E2E Tester", phone, password: "12345" })
    await expect(account.text("Password must be at least 6 characters")).toBeVisible()

    await account.submitRegistration({ name: "E2E Tester", phone: "0123", password: TEST_PASSWORD })
    await expect(account.text("Enter your 11-digit mobile number")).toBeVisible()

    expect(await mocks.smsTo(phone)).toHaveLength(0)
  })

  test("a wrong SMS code is rejected, the boxes clear, and the resend timer is running", async ({ account }) => {
    await account.goto()
    await account.openCreateAccount()
    await account.startRegistration({ name: "E2E Tester", phone: uniquePhone(), password: TEST_PASSWORD })
    await account.enterCode("000000")
    await expect(account.text(/Wrong code\. \d tries left\./)).toBeVisible()
    await expect(account.firstCodeBox).toHaveValue("")
    await expect(account.resendCountdown).toBeDisabled()
    await account.expectSignedOut()
  })

  test("wrong password shows an error and stays signed out", async ({ account, registered }) => {
    await account.goto()
    await account.signIn(registered.phone, registered.password + "x")
    await expect(account.error).toHaveText(/wrong mobile number or password/i)
    await account.expectSignedOut()
  })

  test("forgot password: a code plus a new password signs the customer in", async ({ account, mocks, api }) => {
    const phone = uniquePhone()
    await account.goto()
    await account.openForgotPassword()
    await account.sendCodeTo(phone)
    await account.enterCode(await mocks.otpFor(phone))
    await account.saveNewPassword("fresh-password-1")
    await account.expectSignedIn()

    expect((await api.login(phone, "fresh-password-1")).status()).toBe(200)
    expect((await api.login(phone, TEST_PASSWORD)).status()).toBe(401)
  })

  test("SMS-code sign-in asks a first-time customer for their name", async ({ account, mocks }) => {
    const phone = uniquePhone()
    await account.goto()
    await account.openSmsCodeLogin()
    await account.sendCodeTo(phone)
    await account.enterCode(await mocks.otpFor(phone))
    await expect(account.namePrompt).toBeVisible()
    await account.giveName("Otp Tester")
    await account.expectSignedIn()
  })

  for (const section of ["orders", "profile", "addresses"]) {
    test(`a signed-out visitor opening /account/${section} gets the sign-in form`, async ({ account }) => {
      await account.open(`/account/${section}`)
      await expect(account.signInForm).toBeVisible({ timeout: 8_000 })
    })
  }
})
