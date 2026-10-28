import { tokenRevoked } from "../session-guard"

describe("session revocation after a password change", () => {
  const now = 1_700_000_000

  it("revokes a token issued well before the password changed", () => {
    expect(tokenRevoked(now - 3600, now)).toBe(true) // an hour-old stolen token
  })

  it("keeps a freshly issued token even if the stamp lands a second or two later", () => {
    expect(tokenRevoked(now, now + 2)).toBe(false)   // register/reset race, within the grace margin
  })

  it("keeps tokens issued after the change", () => {
    expect(tokenRevoked(now + 100, now)).toBe(false)
  })

  it("fails open when either value is missing (never locks a user out)", () => {
    expect(tokenRevoked(null, now)).toBe(false)
    expect(tokenRevoked(now - 3600, null)).toBe(false)
  })
})
