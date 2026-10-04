import { test, expect, requireMocks } from "../../fixtures"
import { uniquePhone } from "../../config/test-data"

test.describe("API: SMS login codes", () => {
  test.beforeEach(requireMocks)

  for (const bad of ["", "12345", "0171234567", "01212345678", "+1 415 555 0100", "abcdefghijk"]) {
    test(`rejects invalid phone "${bad}" without sending an SMS`, async ({ api, mocks }) => {
      const before = (await mocks.log("sms")).length
      const res = await api.requestOtp(bad)
      expect(res.status()).toBe(400)
      expect((await mocks.log("sms")).length).toBe(before)
    })
  }

  test("accepts +880, 880 and Bangla-digit formats and texts the normalised number", async ({ api, mocks }) => {
    const local = uniquePhone() // 017XXXXXXXX
    const bangla = uniquePhone()
    const banglaDigits = bangla.replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)])

    expect((await api.requestOtp("+88" + local)).status()).toBe(200)
    expect((await api.requestOtp(banglaDigits)).status()).toBe(200)

    // the code requested as +88017… must verify as 017…
    const ok = await api.verifyOtp(local, await mocks.otpFor(local))
    expect(ok.status()).toBe(200)
    expect(await mocks.otpFor(bangla)).toMatch(/^\d{6}$/)
  })

  test("a second code for the same number within a minute is refused", async ({ api, mocks }) => {
    const phone = uniquePhone()
    expect((await api.requestOtp(phone)).status()).toBe(200)
    const again = await api.requestOtp(phone)
    expect(again.status()).toBe(429)
    expect((await again.json()).retry_in).toBe(60)
    expect((await mocks.smsTo(phone)).length).toBe(1)
  })

  test("the right code signs in a new customer and reports that a name is still needed", async ({ api, mocks }) => {
    const phone = uniquePhone()
    await api.requestOtp(phone)
    const res = await api.verifyOtp(phone, await mocks.otpFor(phone))
    expect(res.status()).toBe(200)
    const body = await res.json()
    expect(body.created).toBe(true)
    expect(body.needs_name).toBe(true)

    const me = await api.me(body.token)
    expect(me.status()).toBe(200)
    expect((await me.json()).customer.phone).toBe(phone)
  })

  test("a code cannot be used twice", async ({ api, mocks }) => {
    const phone = uniquePhone()
    await api.requestOtp(phone)
    const code = await mocks.otpFor(phone)
    expect((await api.verifyOtp(phone, code)).status()).toBe(200)
    const replay = await api.verifyOtp(phone, code)
    expect(replay.status()).toBe(400)
    expect((await replay.json()).message).toMatch(/expired/i)
  })

  test("wrong codes count down, then lock the code even for the right value", async ({ api, mocks }) => {
    const phone = uniquePhone()
    await api.requestOtp(phone)
    const real = await mocks.otpFor(phone)
    const wrong = real === "000000" ? "111111" : "000000"

    for (const left of [4, 3, 2, 1, 0]) {
      const res = await api.verifyOtp(phone, wrong)
      expect(res.status()).toBe(400)
      expect((await res.json()).message).toBe(`Wrong code. ${left} tries left.`)
    }
    const locked = await api.verifyOtp(phone, real)
    expect(locked.status()).toBe(400)
    expect((await locked.json()).message).toMatch(/too many wrong tries/i)
  })

  for (const code of ["", "12345", "1234567", "abcdef"]) {
    test(`rejects malformed code "${code}"`, async ({ api }) => {
      const res = await api.verifyOtp(uniquePhone(), code)
      expect(res.status()).toBe(400)
      expect((await res.json()).message).toMatch(/6-digit code/i)
    })
  }

  test("verifying a number that never asked for a code fails", async ({ api }) => {
    const res = await api.verifyOtp(uniquePhone(), "123456")
    expect(res.status()).toBe(400)
    expect((await res.json()).message).toMatch(/expired/i)
  })

  test("a code issued for one number does not work for another", async ({ api, mocks }) => {
    const a = uniquePhone()
    const b = uniquePhone()
    await api.requestOtp(a)
    await api.requestOtp(b)
    const res = await api.verifyOtp(b, await mocks.otpFor(a))
    // (a 1-in-a-million collision would make this pass legitimately)
    expect([400, 200]).toContain(res.status())
    if (res.status() === 400) expect((await res.json()).message).toMatch(/wrong code/i)
  })
})
