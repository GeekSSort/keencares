import { cashierGuard, emptyFeed, forgetRole } from "../roles"

/** The cashier guard is the real protection for the owner's pages: hiding menus is not. */
const run = async (role: "owner" | "cashier" | undefined, method: string, url: string, actor = "user_1") => {
  forgetRole(actor)
  const [baseUrl, path] = [url.slice(0, url.indexOf("/", 1)), url.slice(url.indexOf("/", 1))]
  const req: any = {
    method, baseUrl, path, auth_context: { actor_type: "user", actor_id: actor },
    scope: { resolve: () => ({ retrieveUser: async () => ({ metadata: role ? { kc_role: role } : {} }) }) },
  }
  let status = 0, passed = false
  await cashierGuard(req, { status: (s: number) => { status = s; return { json: () => undefined } } } as any, () => { passed = true })
  return { passed, status }
}

describe("cashierGuard", () => {
  it("lets the owner (no role, or owner) reach everything", async () => {
    for (const role of [undefined, "owner"] as const) {
      expect((await run(role, "GET", "/admin/kc/dashboard")).passed).toBe(true)
      expect((await run(role, "POST", "/admin/kc/meta")).passed).toBe(true)
    }
  })

  it("lets a cashier work the till and print", async () => {
    const blocked: string[] = []
    for (const [m, u] of [["POST", "/admin/kc/counter/sales"], ["GET", "/admin/kc/counter/items"], ["POST", "/admin/kc/counter/returns"], ["POST", "/admin/kc/counter/closing"], ["GET", "/admin/kc/print/receipt"], ["GET", "/admin/kc/counter/held"]]) {
      if (!(await run("cashier", m, u)).passed) blocked.push(`${m} ${u}`)
    }
    expect(blocked).toEqual([])
  })

  it("lets a cashier read only the few shell routes the admin needs", async () => {
    expect((await run("cashier", "GET", "/admin/users/me")).passed).toBe(true)
    expect((await run("cashier", "POST", "/admin/users/me")).passed).toBe(false)
  })

  it("refuses a cashier everything else, new pages included, with a 403", async () => {
    const leaked: string[] = []
    for (const [m, u] of [
      ["GET", "/admin/kc/dashboard"], ["GET", "/admin/kc/staff"], ["POST", "/admin/kc/staff"], ["DELETE", "/admin/kc/staff/u2"], ["POST", "/admin/kc/staff/u2/password"], ["GET", "/admin/kc/customers"], ["POST", "/admin/kc/customers/c1/password"], ["GET", "/admin/kc/ads"], ["POST", "/admin/kc/meta"], ["GET", "/admin/kc/crm"], ["GET", "/admin/kc/report"],
      ["POST", "/admin/kc/counter/stock"], ["GET", "/admin/orders"], ["POST", "/admin/kc/orders/o1/confirmation"], ["DELETE", "/admin/products/p1"],
    ]) {
      const r = await run("cashier", m, u)
      if (r.passed || r.status !== 403) leaked.push(`${m} ${u}`)
    }
    expect(leaked).toEqual([])
  })

  it("does not let a look-alike path through the till pattern", async () => {
    const leaked: string[] = []
    for (const u of ["/admin/kc/counter/salesx", "/admin/kc/counterfoo/sales", "/admin/kc/printer"]) if ((await run("cashier", "GET", u)).passed) leaked.push(u)
    expect(leaked).toEqual([])
  })

  it("leaves customers and anonymous callers to their own guards", async () => {
    const req: any = { method: "GET", baseUrl: "/admin", path: "/kc/dashboard", auth_context: { actor_type: "customer", actor_id: "c1" } }
    let passed = false
    await cashierGuard(req, {} as any, () => { passed = true })
    expect(passed).toBe(true)
  })
})

describe("cashierGuard and the admin bell (notifications)", () => {
  // the guard wraps res.json; the route then calls it with the feed. This mimics that call to see what the caller gets.
  const runFeed = async (role: "owner" | "cashier", feed: unknown[]) => {
    forgetRole("user_1")
    const req: any = {
      method: "GET", baseUrl: "/admin", path: "/notifications", auth_context: { actor_type: "user", actor_id: "user_1" },
      scope: { resolve: () => ({ retrieveUser: async () => ({ metadata: { kc_role: role } }) }) },
    }
    let sent: any, passed = false
    const res: any = { status: () => ({ json: () => undefined }), json: (b: unknown) => { sent = b } }
    await cashierGuard(req, res, () => { passed = true })
    if (passed) res.json({ notifications: feed, count: feed.length, offset: 0, limit: 50 })
    return { passed, sent }
  }

  it("blanks a cashier's feed (so no OTP code, confirm link or phone leaks) but still loads the bell", async () => {
    const r = await runFeed("cashier", [{ id: "notif_1", channel: "sms", data: { text: "Your code is 123456" } }])
    expect(r.passed).toBe(true)
    expect(r.sent.notifications).toEqual([])
    expect(r.sent.count).toBe(0)
  })

  it("leaves the owner's feed untouched", async () => {
    const r = await runFeed("owner", [{ id: "notif_1", channel: "sms", data: { text: "anything" } }])
    expect(r.passed).toBe(true)
    expect(r.sent.notifications).toHaveLength(1)
  })

  it("emptyFeed blanks a feed response and leaves other shapes alone", () => {
    expect(emptyFeed({ notifications: [{ id: "x" }], count: 1, offset: 0 })).toEqual({ notifications: [], count: 0, offset: 0 })
    expect(emptyFeed({ hello: 1 })).toEqual({ hello: 1 })
    expect(emptyFeed(null)).toBeNull()
  })
})

describe("cashierGuard when the role lookup fails", () => {
  const failing = (actor: string) => ({
    method: "GET", baseUrl: "/admin/kc", path: "/dashboard", auth_context: { actor_type: "user", actor_id: actor },
    scope: { resolve: () => ({ retrieveUser: async () => { throw new Error("database blip") } }) },
  }) as any
  it("treats a failed lookup as a cashier (refused outside the till) and does not remember it", async () => {
    forgetRole("blip_user")
    let status = 0, passed = false
    await cashierGuard(failing("blip_user"), { status: (s: number) => { status = s; return { json: () => undefined } } } as any, () => { passed = true })
    expect(passed).toBe(false)
    expect(status).toBe(403)
    // the next request, with the database back, asks again and the owner gets in (nothing was cached)
    let passed2 = false
    const ok: any = { ...failing("blip_user"), scope: { resolve: () => ({ retrieveUser: async () => ({ metadata: {} }) }) } }
    await cashierGuard(ok, { status: () => ({ json: () => undefined }) } as any, () => { passed2 = true })
    expect(passed2).toBe(true)
  })

  it("refuses a login that was removed, the till included", async () => {
    forgetRole("gone_user")
    const gone: any = { ...failing("gone_user"), path: "/kc/counter/sales", scope: { resolve: () => ({ retrieveUser: async () => { throw Object.assign(new Error("User with id: gone_user was not found"), { type: "not_found" }) } }) } }
    let status = 0, passed = false
    await cashierGuard(gone, { status: (s: number) => { status = s; return { json: () => undefined } } } as any, () => { passed = true })
    expect(passed).toBe(false)
    expect(status).toBe(401)
  })
})
