import { test as base, expect } from "@playwright/test"
import { ENV } from "../config/env"
import { Mocks } from "../utils/mocks"
import { Buyable, buyableProducts } from "../utils/store-api"
import { BackendApi } from "../utils/backend-api"
import { Customer, customer, TEST_PASSWORD, uniquePhone } from "../config/test-data"
import { HomePage } from "../pages/home.page"
import { StorePage } from "../pages/store.page"
import { ProductPage } from "../pages/product.page"
import { CartPage } from "../pages/cart.page"
import { CheckoutPage } from "../pages/checkout.page"
import { OrderConfirmedPage } from "../pages/order-confirmed.page"
import { AccountPage } from "../pages/account.page"
import { TrackPage } from "../pages/track.page"
import { ConfirmOrderPage } from "../pages/confirm-order.page"
import { ContactPage } from "../pages/contact.page"
import { NotFoundPage } from "../pages/not-found.page"
import { AdminLoginPage, AdminOrderDeskPage, AdminOrderPage } from "../pages/admin-order.page"
import { AdminShellPage } from "../pages/admin-shell.page"
import { AdminDiscountsPage } from "../pages/admin-discounts.page"
import { AdminPhonePage } from "../pages/admin-phone.page"

export type PlacedOrder = { id: string; displayId: number; customer: Customer; product: Buyable; confirmUrl: string | null; token: string | null }
export type Registered = { phone: string; password: string; name: string; token: string }

type Fixtures = {
  // page objects
  home: HomePage
  store: StorePage
  productPage: ProductPage
  cart: CartPage
  checkout: CheckoutPage
  orderConfirmed: OrderConfirmedPage
  account: AccountPage
  trackPage: TrackPage
  confirmOrder: ConfirmOrderPage
  contact: ContactPage
  notFound: NotFoundPage
  adminLogin: AdminLoginPage
  adminOrder: AdminOrderPage
  adminOrderDesk: AdminOrderDeskPage
  adminShell: AdminShellPage
  adminDiscounts: AdminDiscountsPage
  adminPhone: AdminPhonePage
  // services
  mocks: Mocks
  /** Store API client with its own rate-limit bucket. */
  api: BackendApi
  // data
  /** An in-stock product picked from the live catalogue. */
  product: Buyable
  /** The same product, already in this test's bag. */
  productInBag: Buyable
  /** A COD order placed through the storefront by a guest. */
  placedOrder: PlacedOrder
  /** A customer registered through the API (phone + password). */
  registered: Registered
}

export const test = base.extend<Fixtures>({
  home: async ({ page }, use) => use(new HomePage(page)),
  store: async ({ page }, use) => use(new StorePage(page)),
  productPage: async ({ page }, use) => use(new ProductPage(page)),
  cart: async ({ page }, use) => use(new CartPage(page)),
  checkout: async ({ page }, use) => use(new CheckoutPage(page)),
  orderConfirmed: async ({ page }, use) => use(new OrderConfirmedPage(page)),
  account: async ({ page }, use) => use(new AccountPage(page)),
  trackPage: async ({ page }, use) => use(new TrackPage(page)),
  confirmOrder: async ({ page }, use) => use(new ConfirmOrderPage(page)),
  contact: async ({ page }, use) => use(new ContactPage(page)),
  notFound: async ({ page }, use) => use(new NotFoundPage(page)),
  adminLogin: async ({ page }, use) => use(new AdminLoginPage(page)),
  adminOrder: async ({ page }, use) => use(new AdminOrderPage(page)),
  adminOrderDesk: async ({ page }, use) => use(new AdminOrderDeskPage(page)),
  adminShell: async ({ page }, use) => use(new AdminShellPage(page)),
  adminDiscounts: async ({ page }, use) => use(new AdminDiscountsPage(page)),
  adminPhone: async ({ page }, use) => use(new AdminPhonePage(page)),

  mocks: async ({ request }, use) => use(new Mocks(request)),

  api: async ({}, use) => {
    const api = await BackendApi.create()
    await use(api)
    await api.dispose()
  },

  product: async ({ request }, use) => {
    const [p] = await buyableProducts(request)
    await use(p)
  },

  productInBag: async ({ product, productPage }, use) => {
    await productPage.goto(product.handle)
    await productPage.addToBag()
    await use(product)
  },

  placedOrder: async ({ productInBag, checkout, orderConfirmed, mocks }, use) => {
    const c = customer()
    await checkout.goto()
    await checkout.fill(c)
    await checkout.pay("Cash on Delivery")
    await checkout.placeOrder()
    const id = await orderConfirmed.expectThankYou(c.name)
    const sms = await mocks.orderSms(c.phone)
    const token = sms.confirmUrl ? new URL(sms.confirmUrl).searchParams.get("t") : null
    await use({ id, displayId: sms.displayId, customer: c, product: productInBag, confirmUrl: sms.confirmUrl, token })
  },

  registered: async ({ api, mocks }, use) => {
    const phone = uniquePhone()
    const name = "E2E Registered"
    expect((await api.requestOtp(phone)).status()).toBe(200)
    const res = await api.register({ phone, code: await mocks.otpFor(phone), password: TEST_PASSWORD, name })
    expect(res.status(), await res.text()).toBe(200)
    await use({ phone, password: TEST_PASSWORD, name, token: (await res.json()).token })
  },
})

/**
 * Tests that place orders or request OTPs send SMS. They only run against a backend wired to the
 * mock SMS server, otherwise they would text real phone numbers.
 */
export function requireMocks() {
  test.skip(!ENV.mocks, "needs E2E_MOCKS=1 (backend started with the mock SMS/courier env: bash run.sh)")
}

/**
 * Marks a test that asserts the CORRECT behaviour for a bug that is still open (see bugs/bug-log.xlsx).
 * The test is expected to fail; when the bug is fixed it starts passing, Playwright reports that as an
 * error, and this line must be removed.
 */
export function knownBug(id: string, summary: string) {
  test.info().annotations.push({ type: "bug", description: `${id}: ${summary}` })
  test.fail(true, `${id}: ${summary}`)
}

export { expect }
