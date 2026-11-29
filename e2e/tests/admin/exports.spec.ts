import { test, expect } from "../../fixtures"
import { ENV } from "../../config/env"

/**
 * Admin > Export. Medusa makes the file in the background and tells the admin's bell where to download it; a shop
 * with no provider for that bell fails every export without a word on the screen. The files hold customers' and
 * orders' details, so they must not be readable by anyone who only has the address.
 */
test.describe("Admin exports @upgrade", () => {
  for (const [what, path, body] of [
    ["products", "/admin/products/export", {}],
    ["customers", "/admin/customers/export", { format: "csv" }],
    ["orders", "/admin/orders/export", {}],
  ] as const) {
    test(`${what} export is ready to download, for the owner only`, async ({ page, playwright }) => {
      const startedAt = Date.now() - 2000
      expect((await page.request.post(`${ENV.backend}${path}`, { data: body })).status()).toBe(202)

      let url = ""
      await expect
        .poll(
          async () => {
            const res = await page.request.get(`${ENV.backend}/admin/notifications?limit=10&order=-created_at`)
            const list: { created_at: string; data?: { file?: { url?: string; filename?: string } } }[] = (await res.json()).notifications ?? []
            url = list.find((n) => Date.parse(n.created_at) >= startedAt && n.data?.file?.filename?.includes(what.slice(0, -1)))?.data?.file?.url ?? ""
            return url
          },
          { timeout: 30_000, message: "no download appeared in the admin's notifications" }
        )
        .not.toBe("")

      const owner = await page.request.get(url)
      expect(owner.status()).toBe(200)
      expect(owner.headers()["content-type"]).toContain("text/csv")
      expect(owner.headers()["cache-control"]).toContain("no-store")
      expect((await owner.text()).split("\n")[0]).toMatch(/id/i)

      const stranger = await playwright.request.newContext({ storageState: { cookies: [], origins: [] } })
      expect((await stranger.get(url)).status()).toBe(401)
      await stranger.dispose()
    })
  }
})
