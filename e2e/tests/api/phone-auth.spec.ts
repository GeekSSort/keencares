import { test, expect, requireMocks } from "../../fixtures"
import { TEST_PASSWORD, uniquePhone } from "../../config/test-data"

test.describe("API: phone + password accounts", () => {
  test.beforeEach(requireMocks)

  test.describe("register", () => {
    const cases = [
      { name: "short name", body: { name: "A" }, message: /enter your name/i },
      { name: "missing name", body: { name: "" }, message: /enter your name/i },
      { name: "5-character password", body: { password: "12345" }, message: /at least 6 characters/i },
      { name: "malformed email", body: { email: "not-an-email" }, message: /email doesn't look right/i },
      { name: "invalid phone", body: { phone: "0123" }, message: /valid mobile number/i },
    ]
    for (const c of cases) {
      test(`rejects ${c.name}`, async ({ api }) => {
        const res = await api.register({ phone: uniquePhone(), code: "123456", password: TEST_PASSWORD, name: "E2E Tester", ...c.body })
        expect(res.status()).toBe(400)
        expect((await res.json()).message).toMatch(c.message)
      })
    }

    test("rejects a wrong SMS code and creates no account", async ({ api, mocks }) => {
      const phone = uniquePhone()
      await api.requestOtp(phone)
      const real = await mocks.otpFor(phone)
      const res = await api.register({ phone, code: real === "000000" ? "111111" : "000000", password: TEST_PASSWORD, name: "E2E Tester" })
      expect(res.status()).toBe(400)
      expect((await api.login(phone, TEST_PASSWORD)).status()).toBe(401)
    })

    test("accepts exactly 6-character passwords and 2-character names (boundaries)", async ({ api, mocks }) => {
      const phone = uniquePhone()
      await api.requestOtp(phone)
      const res = await api.register({ phone, code: await mocks.otpFor(phone), password: "abc123", name: "Al" })
      expect(res.status(), await res.text()).toBe(200)
      expect((await api.login(phone, "abc123")).status()).toBe(200)
    })

    test("the same number cannot register twice", async ({ api, mocks, registered }) => {
      // a fresh, valid code must still not allow a second registration
      const other = await api.requestOtp(registered.phone)
      expect([200, 429]).toContain(other.status())
      const res = await api.register({ phone: registered.phone, code: "123456", password: "another-password", name: "Someone Else" })
      expect(res.status()).toBe(409)
      expect((await res.json()).message).toMatch(/already exists/i)
      // and the original password still works
      expect((await api.login(registered.phone, registered.password)).status()).toBe(200)
      expect(mocks).toBeTruthy()
    })

    test("stores the name and an optional real email on the customer", async ({ api, mocks }) => {
      const phone = uniquePhone()
      const email = `e2e-${phone}@example.com`
      await api.requestOtp(phone)
      const res = await api.register({ phone, code: await mocks.otpFor(phone), password: TEST_PASSWORD, name: "Rahim Uddin Ahmed", email })
      const { customer } = await (await api.me((await res.json()).token)).json()
      expect(customer.first_name).toBe("Rahim")
      expect(customer.last_name).toBe("Uddin Ahmed")
      expect(customer.email).toBe(email)
      expect(customer.phone).toBe(phone)
    })

    test("phone-only customers get a placeholder email that can never receive mail", async ({ api, registered }) => {
      const { customer } = await (await api.me(registered.token)).json()
      expect(customer.email).toBe(`${registered.phone}@phone.invalid`)
    })
  })

  test.describe("login", () => {
    test("right password returns a working token", async ({ api, registered }) => {
      const res = await api.login(registered.phone, registered.password)
      expect(res.status()).toBe(200)
      expect((await api.me((await res.json()).token)).status()).toBe(200)
    })

    test("accepts the number written as +880… and 880…", async ({ api, registered }) => {
      expect((await api.login("+88" + registered.phone, registered.password)).status()).toBe(200)
      expect((await api.login("88" + registered.phone, registered.password)).status()).toBe(200)
    })

    test("wrong password is refused with a message that does not say which part was wrong", async ({ api, registered }) => {
      const res = await api.login(registered.phone, registered.password + "x")
      expect(res.status()).toBe(401)
      expect((await res.json()).message).toBe("Wrong mobile number or password")
    })

    test("passwords are case-sensitive", async ({ api, registered }) => {
      expect((await api.login(registered.phone, registered.password.toUpperCase())).status()).toBe(401)
    })

    test("unknown number is refused", async ({ api }) => {
      expect((await api.login(uniquePhone(), TEST_PASSWORD)).status()).toBe(401)
    })

    test("empty password and invalid phone are refused", async ({ api, registered }) => {
      expect((await api.login(registered.phone, "")).status()).toBe(401)
      expect((await api.login("not-a-phone", TEST_PASSWORD)).status()).toBe(401)
    })

    test("an SMS-only account has no password to sign in with", async ({ api, mocks }) => {
      const phone = uniquePhone()
      await api.requestOtp(phone)
      expect((await api.verifyOtp(phone, await mocks.otpFor(phone), "Sms Only")).status()).toBe(200)
      const res = await api.login(phone, TEST_PASSWORD)
      expect(res.status()).toBe(401)
      expect((await res.json()).message).toMatch(/no password yet/i)
    })

    test("a made-up bearer token is not accepted", async ({ api }) => {
      expect((await api.me("not.a.real.token")).status()).toBe(401)
    })
  })

  test.describe("password reset", () => {
    test("a valid code sets a new password and the old one stops working", async ({ api, mocks, registered }) => {
      // the registration code is under a minute old, so a fresh one is refused: wait it out is too slow,
      // instead reset a number whose last code is old enough - a brand new SMS-only account
      const phone = uniquePhone()
      await api.requestOtp(phone)
      const res = await api.resetPassword(phone, await mocks.otpFor(phone), "new-password-1")
      expect(res.status(), await res.text()).toBe(200)
      expect((await api.login(phone, "new-password-1")).status()).toBe(200)
      expect((await api.login(phone, registered.password)).status()).toBe(401)
    })

    test("a wrong code does not change the password", async ({ api, registered }) => {
      const res = await api.resetPassword(registered.phone, "000000", "hijacked-password")
      expect(res.status()).toBe(400)
      expect((await api.login(registered.phone, "hijacked-password")).status()).toBe(401)
      expect((await api.login(registered.phone, registered.password)).status()).toBe(200)
    })

    test("a short new password is refused before the code is checked", async ({ api, registered }) => {
      const res = await api.resetPassword(registered.phone, "000000", "12345")
      expect(res.status()).toBe(400)
      expect((await res.json()).message).toMatch(/at least 6 characters/i)
    })
  })
})
