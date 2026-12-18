import { test, expect } from "../../fixtures"
import { ENV } from "../../config/env"

/**
 * A cashier's login reaches the till and nothing else. The rule is one middleware on every /admin route, so a change in how the
 * server matches paths (a Medusa or Express upgrade) could open the whole admin without anything looking different.
 */
test("a cashier login is refused everywhere but the till @upgrade", async ({ request, playwright }) => {
  const email = `e2e-cashier-${Date.now().toString(36)}@keencares.test`
  const added = await request.post("/admin/kc/staff", { data: { name: "E2E Cashier", email, role: "cashier" } })
  expect(added.ok(), `${added.status()} ${await added.text()}`).toBeTruthy()
  const { staff, password } = await added.json()

  // no cookies: a new context would otherwise carry the signed-in owner's session, and that wins over the token
  const anonymous = await playwright.request.newContext({ baseURL: ENV.backend, storageState: { cookies: [], origins: [] } })
  try {
    const { token } = await (await anonymous.post("/auth/user/emailpass", { data: { email, password } })).json()
    const headers = { authorization: `Bearer ${token}` }
    const status = async (url: string) => (await anonymous.get(url, { headers })).status()

    for (const url of ["/admin/kc/counter/items", "/admin/users/me"]) expect(await status(url), url).toBe(200)
    for (const url of ["/admin/kc/dashboard", "/admin/kc/dashboard/", "/admin/kc/staff", "/admin/orders", "/admin/products", "/admin/customers"]) {
      expect(await status(url), url).toBe(403)
    }
    const write = await anonymous.post("/admin/kc/delivery", { headers, data: { inside_fee: 1 } })
    expect(write.status(), "a write outside the till").toBe(403)
  } finally {
    await anonymous.dispose()
    await request.delete(`/admin/kc/staff/${staff.id}`)
  }
})
