import { PIN_TRIES, hashPin, newPin, pinCleared, pinMatches, pinMissed, pinProblem, pinText, pinTryKey, pinWait, shiftTicket, ticketValid } from "../staff-pin"

describe("till PINs", () => {
  it("refuses PINs that are too short, too long, not digits or easy to guess", () => {
    expect(pinProblem("123")).toMatch(/4 to 6/)
    expect(pinProblem("1234567")).toMatch(/4 to 6/)
    expect(pinProblem("12a4")).toMatch(/4 to 6/)
    expect(pinProblem("1111")).toMatch(/repeated/)
    expect(pinProblem("1234")).toMatch(/in a row/)
    expect(pinProblem("9876")).toMatch(/in a row/)
    expect(pinProblem("890123")).toMatch(/in a row/)
    expect(pinProblem("2580")).toBeNull()
    expect(pinProblem("731905")).toBeNull()
  })

  it("reads Bangla digits and ignores spaces", () => {
    expect(pinText("২৫ ৮০")).toBe("2580")
    expect(pinProblem("২৫৮০")).toBeNull()
  })

  it("matches only the right PIN, never stores it", () => {
    const h = hashPin("2580")
    expect(h).not.toContain("2580")
    expect(pinMatches("2580", h)).toBe(true)
    expect(pinMatches("২৫৮০", h)).toBe(true)
    expect(pinMatches("2581", h)).toBe(false)
    expect(pinMatches("", h)).toBe(false)
    expect(pinMatches("2580", "plain")).toBe(false)
    expect(pinMatches("2580", undefined)).toBe(false)
    // the same PIN twice gives two different records (salted)
    expect(hashPin("2580")).not.toBe(h)
  })

  it("makes PINs that pass its own rules", () => {
    for (let i = 0; i < 50; i++) {
      const p = newPin()
      expect(p).toMatch(/^\d{4}$/)
      expect(pinProblem(p)).toBeNull()
    }
  })

  it("waits after too many wrong tries per person, across every computer, and forgets on a right one", () => {
    const key = pinTryKey("dev_1", "user_1")
    const t0 = 1_000_000
    for (let i = 1; i < PIN_TRIES; i++) {
      expect(pinMissed(key, t0)).toBe(PIN_TRIES - i)
      expect(pinWait(key, t0)).toBe(0)
    }
    expect(pinMissed(key, t0)).toBe(0)
    expect(pinWait(key, t0)).toBeGreaterThan(0)
    // a second till computer for the SAME person shares the lock: registering more computers buys no fresh guesses
    expect(pinTryKey("dev_2", "user_1")).toBe(key)
    expect(pinWait(pinTryKey("dev_2", "user_1"), t0)).toBeGreaterThan(0)
    // a different person is still counted on their own
    expect(pinWait(pinTryKey("dev_1", "user_2"), t0)).toBe(0)
    expect(pinWait(key, t0 + 16 * 60_000)).toBe(0)
    pinCleared(key)
    expect(pinWait(key, t0)).toBe(0)
  })

  it("accepts a shift ticket only for the same person, computer and shift", () => {
    const now = Date.now()
    const t = shiftTicket("secret", "dev_1", "user_1", now)
    expect(ticketValid("secret", "dev_1", "user_1", t, now + 1000)).toBe(true)
    expect(ticketValid("secret", "dev_1", "user_2", t, now)).toBe(false)
    expect(ticketValid("secret", "dev_2", "user_1", t, now)).toBe(false)
    expect(ticketValid("other", "dev_1", "user_1", t, now)).toBe(false)
    expect(ticketValid("secret", "dev_1", "user_1", t, now + 13 * 3600_000)).toBe(false)
    expect(ticketValid("secret", "dev_1", "user_1", `${now}.forged`, now)).toBe(false)
    expect(ticketValid("secret", "dev_1", "user_1", undefined, now)).toBe(false)
  })
})
