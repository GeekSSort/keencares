import { canonicalizeEmail, forgiveEmailCase, signInSpelling } from "../signin-case"

const run = async (url: string, email: unknown, accounts: string[]) => {
  const req: any = { originalUrl: url, body: { email, password: "x" }, scope: { resolve: () => ({ listProviderIdentities: async (f: any) => (accounts.includes(f.entity_id) ? [{ id: "p1" }] : []) }) } }
  let passed = false
  await forgiveEmailCase(req, {} as any, () => { passed = true })
  expect(passed).toBe(true)
  return req.body.email
}

describe("signing in with capitals", () => {
  it("uses small letters when nothing is spelt as typed", async () => {
    expect(await run("/auth/customer/emailpass", "Rima.Akter@Example.test ", ["rima.akter@example.test"])).toBe("rima.akter@example.test")
    expect(await run("/auth/user/emailpass", "Karim@example.test", ["karim@example.test"])).toBe("karim@example.test")
  })
  it("keeps an old account made with capitals", async () => {
    expect(await run("/auth/customer/emailpass", "Old.One@example.test", ["Old.One@example.test"])).toBe("Old.One@example.test")
    expect(signInSpelling("A@b.test", true)).toBe("A@b.test")
  })
  it("leaves registering and anything that is not text alone", async () => {
    expect(await run("/auth/customer/emailpass/register", "New@Example.test", [])).toBe("New@Example.test")
    expect(await run("/auth/customer/emailpass", 5, [])).toBe(5)
  })
})

describe("canonicalizeEmail (register)", () => {
  const run = (email: unknown) => {
    const req: any = { body: { email, password: "x" } }
    let passed = false
    canonicalizeEmail(req, {} as any, () => { passed = true })
    expect(passed).toBe(true)
    return req.body.email
  }
  it("lower-cases and trims the e-mail so one address is one account", () => {
    expect(run("New@Example.test ")).toBe("new@example.test")
    expect(run("john@x.com")).toBe("john@x.com")
  })
  it("leaves a missing or non-text e-mail alone", () => {
    expect(run(undefined)).toBeUndefined()
    expect(run(5)).toBe(5)
  })
})
