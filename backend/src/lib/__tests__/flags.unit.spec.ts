import { configProblems } from "../config-check"
import { flag, isLocalUrl, readFlag, realBaseUrl } from "../flags"

describe("readFlag: a setting typed by hand", () => {
  it("true, 1, yes and on are yes, in any case and with spaces (SSLCOMMERZ_LIVE=1 used to mean 'sandbox')", () => {
    for (const v of ["true", "TRUE", "True", " true ", "1", "yes", "on"]) expect(readFlag(v)).toEqual({ value: true, recognised: true })
  })
  it("false, 0, no, off and empty are no", () => {
    for (const v of ["false", "0", "no", "off", "", undefined, null]) expect(readFlag(v as any)).toEqual({ value: false, recognised: true })
  })
  it("anything else is false and not recognised (a typo is reported, not guessed)", () => {
    for (const v of ["ture", "enabled", "2", "live"]) expect(readFlag(v)).toEqual({ value: false, recognised: false })
  })
  it("flag() reports an unrecognised value once", () => {
    const spy = jest.spyOn(console, "error").mockImplementation(() => undefined)
    expect(flag("X_TEST_FLAG", "ture")).toBe(false)
    expect(flag("X_TEST_FLAG", "ture")).toBe(false)
    expect(spy).toHaveBeenCalledTimes(1)
    spy.mockRestore()
    expect(flag("X_OTHER_FLAG", "1")).toBe(true)
  })
})

describe("isLocalUrl / realBaseUrl: a test mock must not carry a live shop's payments", () => {
  it("knows local addresses", () => {
    for (const u of ["http://localhost:4010/ssl", "http://127.0.0.1:4010", "http://[::1]:4010", "http://0.0.0.0:80", "http://host.docker.internal:4010", "http://mock.localhost", "http://127.5.5.5/x"]) expect(isLocalUrl(u)).toBe(true)
    for (const u of ["https://sandbox.sslcommerz.com", "https://securepay.sslcommerz.com", "https://tokenized.pay.bka.sh/v1.2.0-beta", "not a url"]) expect(isLocalUrl(u)).toBe(false)
  })
  it("in production a local override is ignored (the real provider is used); elsewhere it is kept", () => {
    const spy = jest.spyOn(console, "error").mockImplementation(() => undefined)
    expect(realBaseUrl("SSLCOMMERZ_BASE_URL", "http://localhost:4010/ssl", true)).toBeUndefined()
    expect(spy).toHaveBeenCalled()
    spy.mockRestore()
    expect(realBaseUrl("SSLCOMMERZ_BASE_URL", "http://localhost:4010/ssl", false)).toBe("http://localhost:4010/ssl")
    expect(realBaseUrl("SSLCOMMERZ_BASE_URL", "https://sandbox.sslcommerz.com", true)).toBe("https://sandbox.sslcommerz.com")
    expect(realBaseUrl("X", "", true)).toBeUndefined()
    expect(realBaseUrl("X", undefined, true)).toBeUndefined()
  })
})

describe("configProblems: what a production environment leaves off", () => {
  const full = { SMTP_HOST: "smtp.x.com", TELEGRAM_BOT_TOKEN: "t", TELEGRAM_CHAT_ID: "1" }
  it("is empty for a complete environment (SMS is not required: it is deliberately off)", () => {
    expect(configProblems(full)).toEqual([])
  })
  it("says when e-mail or owner alerts are missing", () => {
    expect(configProblems({ TELEGRAM_BOT_TOKEN: "t", TELEGRAM_CHAT_ID: "1" }).join(" ")).toMatch(/SMTP_HOST/)
    expect(configProblems({ SMTP_HOST: "x" }).join(" ")).toMatch(/TELEGRAM/)
    expect(configProblems({ ...full, TELEGRAM_CHAT_ID: " " }).join(" ")).toMatch(/TELEGRAM/)
  })
  it("says when a gateway has keys but is not live, and when the live flag is a typo", () => {
    expect(configProblems({ ...full, SSLCOMMERZ_STORE_ID: "s" }).join(" ")).toMatch(/SSLCommerz.*sandbox/)
    expect(configProblems({ ...full, SSLCOMMERZ_STORE_ID: "s", SSLCOMMERZ_LIVE: "1" })).toEqual([])
    expect(configProblems({ ...full, BKASH_APP_KEY: "k", BKASH_LIVE: "ture" }).join(" ")).toMatch(/BKASH_LIVE="ture"/)
  })
})
