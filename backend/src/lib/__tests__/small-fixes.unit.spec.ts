import { lockBundleQuantity, removeWholeBundle } from "../bundle-guards"
import { reportError } from "../error-alerts"
import { normalizeBdPhone } from "../phone"
import { setPassword } from "../otp"

describe("normalizeBdPhone: Bangla digits are mapped in every case", () => {
  it("accepts all-Bangla, all-ASCII and mixed numbers alike", () => {
    expect(normalizeBdPhone("০১৭১২৩৪৫৬৭৮")).toBe("01712345678")
    expect(normalizeBdPhone("01712345678")).toBe("01712345678")
    expect(normalizeBdPhone("০১৭১২345678")).toBe("01712345678") // half in each: refused before
    expect(normalizeBdPhone("+৮৮০১৭১২৩৪৫৬৭৮")).toBe("01712345678")
    expect(normalizeBdPhone("০১২১২৩৪৫৬৭৮")).toBeNull() // 012 is not a mobile prefix
    expect(normalizeBdPhone("abc")).toBeNull()
  })
})

describe("bundle guards fail closed", () => {
  const failing = { params: { id: "cart_1", line_id: "li_1" }, body: { quantity: 3 }, scope: { resolve: () => ({ graph: async () => { throw new Error("database blip") } }) } } as any
  const run = async (fn: typeof lockBundleQuantity) => {
    let status = 0, nexted = false
    await fn(failing, { status: (c: number) => { status = c; return { json: () => undefined } } } as any, () => { nexted = true })
    return { status, nexted }
  }
  it("a failed lookup is a 503, not 'carry on' (the bundle quantity could be changed on its own at the bundle price)", async () => {
    expect(await run(lockBundleQuantity)).toEqual({ status: 503, nexted: false })
    expect(await run(removeWholeBundle)).toEqual({ status: 503, nexted: false })
  })
  it("a bag with no bundle goes through", async () => {
    const ok = { ...failing, scope: { resolve: () => ({ graph: async () => ({ data: [{ id: "cart_1", items: [{ id: "li_1", metadata: {} }] }] }) }) } } as any
    let nexted = false
    await lockBundleQuantity(ok, { status: () => ({ json: () => undefined }) } as any, () => { nexted = true })
    expect(nexted).toBe(true)
  })
})

describe("setPassword: old sessions are signed out first, and a failure shows", () => {
  const container = (opts: { retrieveCustomer?: () => Promise<any>; log: string[] }) => ({
    resolve: (k: string) => {
      if (k === "auth") {
        return {
          listProviderIdentities: async () => [{ id: "pi_1", auth_identity_id: "ai_1", provider_metadata: {} }],
          retrieveAuthIdentity: async () => ({ app_metadata: { customer_id: "cus_1" } }),
          updateProviderIdentities: async () => { opts.log.push("password written") },
        }
      }
      return {
        retrieveCustomer: opts.retrieveCustomer || (async () => ({ metadata: {} })),
        updateCustomers: async () => { opts.log.push("sessions stamped") },
      }
    },
  }) as any
  it("stamps the session cut-off BEFORE writing the new password", async () => {
    const log: string[] = []
    await setPassword(container({ log }), "01712345678", "newpass1")
    expect(log).toEqual(["sessions stamped", "password written"])
  })
  it("a failed lookup fails the reset and the password is NOT changed (it used to be changed with the old sessions still valid)", async () => {
    const log: string[] = []
    await expect(setPassword(container({ log, retrieveCustomer: async () => { throw new Error("blip") } }), "01712345678", "newpass1")).rejects.toThrow("blip")
    expect(log).toEqual([])
  })
})

describe("error alerts: server errors and page crashes have their own budget", () => {
  it("fake page-crash reports from the open route cannot use up the slots for real server errors", async () => {
    const spy = jest.spyOn(console, "log").mockImplementation(() => undefined)
    for (let i = 0; i < 20; i++) await reportError({ kind: "page", where: `/fake/${i}` })
    const afterPages = spy.mock.calls.length // at most 6 messages went out for pages
    expect(afterPages).toBeLessThanOrEqual(6)
    await reportError({ kind: "server", where: "POST /store/payments/bkash" })
    expect(spy.mock.calls.length).toBe(afterPages + 1) // the real payment error still got through
    spy.mockRestore()
  })
})
