import { test, expect, requireMocks } from "../../fixtures"
import { uniquePhone } from "../../config/test-data"

/** The contact endpoint allows 5 tickets per 30 minutes through the storefront, so the UI sends one. */
test.describe("Contact form", () => {
  test.beforeEach(requireMocks)

  test("sends a message, shows the ticket number, and texts a receipt", async ({ contact, mocks }) => {
    const phone = uniquePhone()
    await contact.goto()
    await contact.fill({ topic: "Delivery", name: "E2E Tester", phone, message: "E2E test message - please ignore. Where is my parcel?" })
    await contact.send()

    await expect(contact.sentConfirmation).toBeVisible()
    const sms = await mocks.waitForSms(phone, /পেয়েছি/, "ticket receipt")
    const number = sms.match(/KC-T\d{6}-[A-Z0-9]{4}/)?.[0]
    expect(number, "ticket number missing from the SMS").toBeTruthy()
    await expect(contact.text(number!)).toBeVisible()
  })

  test("required fields stop an empty form from being sent", async ({ contact }) => {
    await contact.goto()
    await contact.send()
    await expect(contact.sentConfirmation).toHaveCount(0)
    expect(await contact.nameIsMissing()).toBe(true)
  })
})
