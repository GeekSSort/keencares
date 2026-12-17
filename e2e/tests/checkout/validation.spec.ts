import { test, expect, requireMocks } from "../../fixtures"
import { CHECKOUT_ERRORS } from "../../pages/checkout.page"
import { customer, Customer } from "../../config/test-data"

/** Every blocked case must keep the shopper on /checkout: a wrongly accepted form would place a real order. */
test.describe("Checkout - form validation and edge cases", () => {
  test.beforeEach(requireMocks)

  const blocked: { name: string; over: Partial<Customer>; field: keyof typeof CHECKOUT_ERRORS }[] = [
    { name: "empty name", over: { name: "" }, field: "name" },
    { name: "1-character name", over: { name: "A" }, field: "name" },
    { name: "name of only spaces", over: { name: "    " }, field: "name" },
    { name: "10-digit phone", over: { phone: "0171234567" }, field: "phone" },
    { name: "12-digit phone", over: { phone: "017123456789" }, field: "phone" },
    { name: "phone with an unassigned prefix (012…)", over: { phone: "01212345678" }, field: "phone" },
    { name: "letters in the phone", over: { phone: "phone-number" }, field: "phone" },
    { name: "malformed email", over: { email: "someone@" }, field: "email" },
    // an area that names no district (a Dhaka neighbourhood such as Dhanmondi now picks Dhaka City by itself)
    { name: "no district", over: { district: "", area: "Sadar" }, field: "district" },
    { name: "4-character address", over: { address: "abcd" }, field: "address" },
    { name: "address of only spaces", over: { address: "       " }, field: "address" },
  ]
  for (const c of blocked) {
    test(`blocks the order: ${c.name}`, async ({ productInBag, checkout }) => {
      expect(productInBag.handle).toBeTruthy()
      await checkout.goto()
      await checkout.fill(customer(c.over))
      await checkout.placeOrder()
      await expect(checkout.error(c.field)).toBeVisible()
      await checkout.expectStillOnCheckout()
    })
  }

  test("shows every error at once on an empty form", async ({ productInBag, checkout }) => {
    expect(productInBag.handle).toBeTruthy()
    await checkout.goto()
    await checkout.placeOrder()
    for (const field of ["name", "phone", "district", "address"] as const) await expect(checkout.error(field)).toBeVisible()
    await checkout.expectStillOnCheckout()
  })

  test("an error clears once the field is corrected and the order then goes through", async ({ productInBag, checkout, orderConfirmed }) => {
    expect(productInBag.handle).toBeTruthy()
    const c = customer()
    await checkout.goto()
    await checkout.fill({ ...c, phone: "123" })
    await checkout.placeOrder()
    await expect(checkout.error("phone")).toBeVisible()
    await checkout.phoneInput.fill(c.phone)
    await checkout.placeOrder()
    await orderConfirmed.expectThankYou(c.name)
  })

  const acceptedPhones = [
    { name: "+880 17…", format: (p: string) => "+880 " + p.slice(1, 5) + "-" + p.slice(5) },
    { name: "8801…", format: (p: string) => "88" + p },
    { name: "Bangla digits", format: (p: string) => p.replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]) },
  ]
  for (const a of acceptedPhones) {
    test(`accepts a phone typed as ${a.name} and texts the normalised number`, async ({ productInBag, checkout, orderConfirmed, mocks }) => {
      expect(productInBag.handle).toBeTruthy()
      const c = customer()
      await checkout.goto()
      await checkout.fill({ ...c, phone: a.format(c.phone) })
      await checkout.placeOrder()
      await orderConfirmed.expectThankYou(c.name)
      expect((await mocks.orderSms(c.phone)).displayId).toBeGreaterThan(0)
    })
  }

  test("a Bangla name and address are accepted", async ({ productInBag, checkout, orderConfirmed }) => {
    expect(productInBag.handle).toBeTruthy()
    await checkout.goto()
    await checkout.fill(customer({ name: "রহিম উদ্দিন", address: "বাড়ি ১২, রোড ৫, ধানমন্ডি (E2E টেস্ট)" }))
    await checkout.placeOrder()
    await orderConfirmed.expectThankYou("রহিম")
  })

  test("HTML in the name is shown as text on the thank-you page, not run", async ({ productInBag, checkout, orderConfirmed }) => {
    expect(productInBag.handle).toBeTruthy()
    const dialogs = checkout.watchDialogs()
    await checkout.goto()
    await checkout.fill(customer({ name: `<img src=x onerror=alert(1)> Tester` }))
    await checkout.placeOrder()
    await orderConfirmed.waitForPage()
    await expect(orderConfirmed.text("<img src=x onerror=alert(1)>")).toBeVisible()
    expect(dialogs.opened(), "an alert() ran: stored XSS").toBe(false)
  })
})
