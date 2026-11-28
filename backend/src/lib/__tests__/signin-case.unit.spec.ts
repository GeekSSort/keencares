import { forgiveEmailCase, signInSpelling } from "../signin-case"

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
