import { clearFailedLogins, loginLockedFor, noteFailedLogin } from "../login-guard"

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
