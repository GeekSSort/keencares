import { test, expect, requireMocks } from "../../fixtures"
import { TEST_PASSWORD } from "../../config/test-data"

test.describe("Account - orders", () => {
  test.beforeEach(requireMocks)

  test("a guest who later registers with the same phone sees the earlier order in their account", async ({ placedOrder, api, mocks, account }) => {
    const { phone, name } = placedOrder.customer
    expect((await api.requestOtp(phone)).status()).toBe(200)
    const res = await api.register({ phone, code: await mocks.otpFor(phone), password: TEST_PASSWORD, name })
    expect(res.status(), await res.text()).toBe(200)

    await account.page.context().clearCookies()
    await account.goto()
    await account.signIn(phone, TEST_PASSWORD)
    await account.expectSignedIn()
    await account.gotoOrders()
    await expect(account.orderNumber(placedOrder.displayId)).toBeVisible()
    const token = (await (await api.login(phone, TEST_PASSWORD)).json()).token
    const ownedOrder = await api.order(placedOrder.id, token)
    expect(ownedOrder.status()).toBe(200)
    expect((await ownedOrder.json()).order.id).toBe(placedOrder.id)
  })

  test("a new account starts with no orders", async ({ registered, account }) => {
    await account.goto()
    await account.signIn(registered.phone, registered.password)
    await account.expectSignedIn()
    await account.gotoOrders()
    await expect(account.noOrdersMessage).toBeVisible()
  })

  test("one customer cannot open another customer's order page", async ({ placedOrder, registered, account }) => {
    await account.goto()
    await account.signIn(registered.phone, registered.password)
    await account.expectSignedIn()
    await account.gotoOrder(placedOrder.id)
    await expect(account.anyText(placedOrder.customer.address)).toHaveCount(0, { timeout: 8_000 })
  })
})
