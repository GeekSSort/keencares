import { APIRequestContext } from "@playwright/test"
import { test, expect } from "../../fixtures"
import { ENV, hasAdmin } from "../../config/env"

/**
 * The promo code box in checkout. On a phone it is in the form itself (not only behind "Show order summary"); on a
 * computer it stays in the order summary. It sits inside the checkout form, so Enter in it must not place the order.
 */
const CODE = `E2ECO${Date.now().toString(36).toUpperCase()}`
let admin: Record<string, string> = {}

const signIn = async (request: APIRequestContext) => {
  const r = await request.post(`${ENV.backend}/auth/user/emailpass`, { data: { email: ENV.adminEmail, password: ENV.adminPassword } })
  expect(r.ok(), "admin sign-in").toBeTruthy()
  return { authorization: `Bearer ${(await r.json()).token}` }
}

test.skip(!hasAdmin(), "needs an admin login to make a code")

test.beforeAll(async ({ request }) => {
  admin = await signIn(request)
  const made = await request.post(`${ENV.backend}/admin/promotions`, { headers: admin, data: {
    code: CODE, type: "standard", status: "active", is_automatic: false, is_tax_inclusive: true,
    application_method: { type: "percentage", target_type: "items", allocation: "across", value: 5, currency_code: "bdt" },
  } })
  expect(made.ok(), await made.text()).toBeTruthy()
})

test.afterAll(async ({ request }) => {
  const found = await (await request.get(`${ENV.backend}/admin/promotions?code=${CODE}&fields=id`, { headers: admin })).json()
  for (const p of found.promotions || []) await request.delete(`${ENV.backend}/admin/promotions/${p.id}`, { headers: admin })
})

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

  test("the code box is in the form; a code lowers the total and Enter does not place the order", async ({ productInBag, checkout }) => {
    expect(productInBag.handle).toBeTruthy()
    await checkout.goto()
    await expect(checkout.promoInput).toBeVisible()
    await expect(checkout.promoInput, "one box only").toHaveCount(1)
    await expect(checkout.summaryToggle).toHaveAttribute("aria-expanded", "false")
    await checkout.nameInput.fill("Promo Tester")
    const before = await checkout.total()

    await checkout.promoInput.fill(CODE)
    await checkout.promoInput.press("Enter")
    await expect(checkout.appliedCode(CODE)).toBeVisible()
    await expect(checkout.promoInput, "no empty box beside an applied code").toHaveCount(0)
    await expect(checkout.promoSaved).toBeVisible()
    await expect.poll(() => checkout.total()).toBeLessThan(before)
    await expect(checkout.nameInput).toHaveValue("Promo Tester")
    await expect(checkout.page).toHaveURL(/\/checkout/)
    await expect(checkout.error("phone"), "the order form was not sent").toBeHidden()

    await checkout.appliedCode(CODE).click()
    await expect(checkout.appliedCode(CODE)).toBeHidden()
    await expect.poll(() => checkout.total()).toBe(before)
    await expect(checkout.error("phone"), "removing a code did not send the form").toBeHidden()
    await expect(checkout.promoInput, "the box is back once the code is removed").toBeVisible()
  })

  test("a code added in the bag shows as applied at checkout", async ({ productInBag, cart, checkout }) => {
    expect(productInBag.handle).toBeTruthy()
    await cart.goto()
    await cart.applyPromoCodeOnPhone(CODE)
    await expect(checkout.appliedCode(CODE)).toBeVisible()
    await checkout.goto()
    await expect(checkout.appliedCode(CODE)).toBeVisible()
    await expect(checkout.promoInput).toHaveCount(0)
  })

  test("the district search stays above the keyboard", async ({ productInBag, checkout }) => {
    expect(productInBag.handle).toBeTruthy()
    await checkout.goto()
    await checkout.openDistrictSheet()
    await checkout.showKeyboard(460)
    await expect.poll(() => checkout.districtSheetBottom(), "the sheet ends above the keyboard").toBeLessThanOrEqual(460)
    await expect(checkout.districtSearch).toBeInViewport()
    await checkout.districtSearch.fill("Sylhet")
    await expect.poll(async () => (await checkout.districtButtons.first().boundingBox())!.y, "the match is above the keyboard").toBeLessThan(460 - 48)
  })
})

test("on a computer the code box stays in the order summary", async ({ productInBag, checkout }) => {
  expect(productInBag.handle).toBeTruthy()
  await checkout.goto()
  await expect(checkout.promoBlockInForm).toBeHidden()
  await checkout.summaryPromoButton.click()
  await checkout.promoInput.fill(CODE)
  await checkout.promoInput.press("Enter")
  await expect(checkout.appliedCode(CODE)).toBeVisible()
})
