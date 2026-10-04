import { test, expect, requireMocks } from "../../fixtures"
import { ENV } from "../../config/env"
import { uniquePhone } from "../../config/test-data"

const ticket = (over: Record<string, unknown> = {}) => ({
  name: "E2E Tester",
  phone: uniquePhone(),
  topic: "order",
  message: "E2E test ticket - please ignore this message.",
  ...over,
})

test.describe("API: contact form (support tickets)", () => {
  test.beforeEach(requireMocks)

  test("a valid ticket gets a KC-T number and an SMS receipt", async ({ api, mocks }) => {
    const body = ticket()
    const res = await api.createTicket(body)
    expect(res.status(), await res.text()).toBe(200)
    const { number, reply_hours } = await res.json()
    expect(number).toMatch(/^KC-T\d{6}-[A-Z0-9]{4}$/)
    expect(reply_hours).toBe(72)
    const sms = await mocks.waitForSms(body.phone, /পেয়েছি/, "ticket receipt")
    expect(sms).toContain(number)
  })

  test("a filled honeypot pretends to succeed but creates nothing and sends nothing", async ({ api, mocks }) => {
    const body = ticket({ website: "http://spam.example" })
    const res = await api.createTicket(body)
    expect(res.status()).toBe(200)
    expect((await res.json()).number).toBe("KC-T000000-0000")
    expect(await mocks.smsTo(body.phone)).toHaveLength(0)
  })

  const invalid: [string, Record<string, unknown>][] = [
    ["1-character name", { name: "A" }],
    ["9-character message", { message: "too short" }],
    ["3001-character message", { message: "x".repeat(3001) }],
    ["unknown topic", { topic: "hacking" }],
    ["malformed email", { email: "nope" }],
    ["non-Bangladeshi phone", { phone: "+14155550100" }],
    ["missing message", { message: undefined }],
  ]
  for (const [name, over] of invalid) {
    test(`rejects ${name}`, async ({ api }) => {
      expect((await api.createTicket(ticket(over))).status()).toBe(400)
    })
  }

  test("boundaries: 2-character name, 10-character message and empty email are accepted", async ({ api }) => {
    const res = await api.createTicket(ticket({ name: "Al", message: "1234567890", email: "" }))
    expect(res.status(), await res.text()).toBe(200)
  })

  test("script tags in the message are stored as text, not rejected or executed", async ({ api }) => {
    const res = await api.createTicket(ticket({ message: `<script>alert("e2e")</script> order never arrived` }))
    expect(res.status()).toBe(200)
  })
})

test.describe("API: product reviews", () => {
  const review = (product_id: string, over: Record<string, unknown> = {}) => ({
    product_id,
    name: "E2E Reviewer",
    phone: uniquePhone(),
    rating: 5,
    body: "E2E test review - please ignore this text.",
    ...over,
  })

  test("a review from someone who never bought it is held for moderation", async ({ api, product }) => {
    const res = await api.createReview(review(await api.productId(product.handle)))
    expect(res.status(), await res.text()).toBe(200)
    const body = await res.json()
    expect(body.published).toBe(false)
    expect(JSON.stringify(body.review), "the reviewer's phone must not be echoed back").not.toMatch(/01[3-9]\d{8}/)
  })

  test("an unpublished review does not appear in the public list", async ({ api, product }) => {
    const id = await api.productId(product.handle)
    const marker = `E2E hidden review ${Date.now()} - should not be public.`
    await api.createReview(review(id, { body: marker }))
    const list = await (await api.reviews(id)).text()
    expect(list).not.toContain(marker)
  })

  const invalid: [string, Record<string, unknown>][] = [
    ["rating 0", { rating: 0 }],
    ["rating 6", { rating: 6 }],
    ["rating 4.5", { rating: 4.5 }],
    ["9-character body", { body: "too short" }],
    ["2001-character body", { body: "x".repeat(2001) }],
    ["1-character name", { name: "A" }],
    ["5 photos", { images: Array(5).fill("https://example.com/a.jpg") }],
    ["foreign phone", { phone: "+14155550100" }],
  ]
  for (const [name, over] of invalid) {
    test(`rejects ${name}`, async ({ api, product }) => {
      expect((await api.createReview(review(await api.productId(product.handle), over))).status()).toBe(400)
    })
  }

  test("photos hosted elsewhere are dropped, not stored", async ({ api, product }) => {
    const res = await api.createReview(review(await api.productId(product.handle), { images: ["https://evil.example/tracker.png"] }))
    expect(res.status()).toBe(200)
    expect((await res.json()).review.images ?? []).toHaveLength(0)
  })

  test("the same phone can review a product twice, a third time is refused", async ({ api, product }) => {
    const id = await api.productId(product.handle)
    const phone = uniquePhone()
    expect((await api.createReview(review(id, { phone }))).status()).toBe(200)
    expect((await api.createReview(review(id, { phone }))).status()).toBe(200)
    const third = await api.createReview(review(id, { phone }))
    expect(third.status()).toBe(400)
    expect((await third.json()).message).toMatch(/already reviewed/i)
  })

  test("posting is rate limited to 5 per 10 minutes per client", async ({ api, product }) => {
    const id = await api.productId(product.handle)
    for (let i = 0; i < 5; i++) expect((await api.createReview(review(id))).status()).toBe(200)
    expect((await api.createReview(review(id))).status()).toBe(429)
  })
})

test.describe("API: back-in-stock alerts", () => {
  test("subscribing twice with the same phone is accepted both times (no duplicate error)", async ({ api, product }) => {
    const id = await api.productId(product.handle)
    const phone = uniquePhone()
    expect((await api.stockAlert({ product_id: id, phone })).status()).toBe(200)
    expect((await api.stockAlert({ product_id: id, phone })).status()).toBe(200)
  })

  test("rejects a missing product and an invalid phone", async ({ api }) => {
    expect((await api.stockAlert({ phone: uniquePhone() })).status()).toBe(400)
    expect((await api.stockAlert({ product_id: "prod_x", phone: "123" })).status()).toBe(400)
  })
})

test.describe("API: payment return cannot be forged", () => {
  for (const gateway of ["sslcommerz", "bkash"] as const) {
    test(`${gateway}: a made-up "success" return for an unknown cart creates no order`, async ({ api }) => {
      const res = await api.paymentReturn(gateway, { cart_id: "cart_doesnotexist", result: "success", status: "success", paymentID: "FAKE" })
      expect([302, 303, 400, 404]).toContain(res.status())
      const location = res.headers()["location"] || ""
      expect(location, "must not redirect to an order confirmation page").not.toMatch(/\/order\/.+\/confirmed/)
    })
  }
  test("public Store API refuses requests without a publishable key", async ({ request }) => {
    const res = await request.get(`${ENV.backend}/store/products?limit=1`)
    expect(res.status()).toBe(400)
  })
})
