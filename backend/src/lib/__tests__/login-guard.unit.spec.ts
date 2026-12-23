import { accountLoginLock, clearFailedLogins, loginLockedFor, makeLoginLock, noteFailedLogin } from "../login-guard"

const phone = "01710000000"

describe("login guard", () => {
  afterEach(() => clearFailedLogins(phone))

  it("locks the phone after 8 wrong passwords, whatever the IP", () => {
    for (let i = 0; i < 7; i++) expect(noteFailedLogin(phone)).toBe(0)
    expect(noteFailedLogin(phone)).toBeGreaterThan(0) // the 8th trips the lock
    expect(loginLockedFor(phone)).toBeGreaterThan(0)
  })

  it("a correct password clears the count", () => {
    for (let i = 0; i < 5; i++) noteFailedLogin(phone)
    clearFailedLogins(phone)
    expect(loginLockedFor(phone)).toBe(0)
    for (let i = 0; i < 7; i++) expect(noteFailedLogin(phone)).toBe(0) // counts from zero again
  })

  it("old tries fall out of the window, so slow guessing never trips it", () => {
    const t0 = 1_000_000
    for (let i = 0; i < 7; i++) noteFailedLogin(phone, t0)
    // 16 minutes later the earlier tries no longer count
    expect(noteFailedLogin(phone, t0 + 16 * 60_000)).toBe(0)
    expect(loginLockedFor(phone, t0 + 16 * 60_000)).toBe(0)
  })

  it("the lock expires after its window", () => {
    const t0 = 2_000_000
    for (let i = 0; i < 8; i++) noteFailedLogin(phone, t0)
    expect(loginLockedFor(phone, t0 + 60_000)).toBeGreaterThan(0)
    expect(loginLockedFor(phone, t0 + 16 * 60_000)).toBe(0)
  })
})

describe("makeLoginLock (the shared counter)", () => {
  it("keeps two locks apart: tripping one does not touch the other", () => {
    const a = makeLoginLock(2, 60_000, 60_000)
    const b = makeLoginLock(2, 60_000, 60_000)
    a.noteFailed("k"); a.noteFailed("k")
    expect(a.lockedFor("k")).toBeGreaterThan(0)
    expect(b.lockedFor("k")).toBe(0)
  })
})

describe("accountLoginLock middleware (e-mail sign-in)", () => {
  const mw = accountLoginLock()
  // one pass through the middleware; `answer` is the status the auth route would finish with
  const hit = (email: string, answer: number) => {
    let status = answer
    let finish: () => void = () => undefined
    let passed = false
    const req: any = { body: { email } }
    const res: any = { statusCode: answer, status: (s: number) => ((status = s), { json: () => undefined }), once: (_: string, f: () => void) => (finish = f) }
    mw(req, res, () => (passed = true))
    if (passed) finish() // Express fires "finish" once the response is sent
    return status
  }

  it("passes a wrong password through (per-IP limit does the early stopping), then locks the account after 20", () => {
    const email = "lock-20@example.com"
    for (let i = 1; i <= 20; i++) expect(hit(email, 401)).toBe(401)
    // the 20th wrong tripped the lock, so the next attempt is refused before it reaches the route
    expect(hit(email, 401)).toBe(429)
    // the right password would be refused too while locked
    expect(hit(email, 200)).toBe(429)
  })

  it("a correct sign-in clears the count", () => {
    const email = "lock-clear@example.com"
    for (let i = 0; i < 10; i++) expect(hit(email, 401)).toBe(401)
    expect(hit(email, 200)).toBe(200) // success clears it
    for (let i = 0; i < 19; i++) expect(hit(email, 401)).toBe(401) // counts from zero again
  })

  it("locks one account without touching another, and ignores the case the e-mail was typed in", () => {
    const hot = "victim@example.com"
    for (let i = 0; i < 20; i++) hit(hot, 401)
    expect(hit("VICTIM@example.com", 200)).toBe(429)
    expect(hit("someone-else@example.com", 200)).toBe(200)
  })

  it("does nothing when there is no e-mail in the body", () => {
    expect(hit("", 401)).toBe(401)
  })
})
