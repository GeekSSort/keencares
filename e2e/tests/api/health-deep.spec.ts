import { test, expect } from "../../fixtures"
import { ENV } from "../../config/env"

/** The deep health check asks Postgres (and Redis when the shop uses it); the plain /health only says the process runs. */
test.describe("GET /health/deep", () => {
  test("answers 200 with the database up, and is never cached", async ({ request }) => {
    const res = await request.get(`${ENV.backend}/health/deep`)
    expect(res.status(), await res.text()).toBe(200)
    const body = await res.json()
    expect(body.ok).toBe(true)
    expect(body.database).toBe("ok")
    expect(res.headers()["cache-control"]).toMatch(/no-store/)
  })
})
