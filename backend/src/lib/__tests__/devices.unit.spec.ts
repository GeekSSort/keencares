import { hashSecret, newSecret, secretMatches, versionBelow, tokenPayload, cleanName } from "../devices"

describe("till computer keys", () => {
  it("matches only the right secret", () => {
    const s = newSecret()
    const h = hashSecret(s)
    expect(s.length).toBeGreaterThanOrEqual(40)
    expect(secretMatches(s, h)).toBe(true)
    expect(secretMatches(s + "x", h)).toBe(false)
    expect(secretMatches(newSecret(), h)).toBe(false)
    expect(secretMatches(undefined, h)).toBe(false)
    expect(secretMatches("short", h)).toBe(false)
  })

  it("compares versions", () => {
    expect(versionBelow("0.9.9", "1.0.0")).toBe(true)
    expect(versionBelow("1.0.0", "1.0.0")).toBe(false)
    expect(versionBelow("1.2.0", "1.10.0")).toBe(true)
    expect(versionBelow("2.0.0", "1.10.0")).toBe(false)
    expect(versionBelow("1.0.1-beta", "1.0.0")).toBe(false)
    expect(versionBelow(undefined, "1.0.0")).toBe(true)
    expect(versionBelow("nonsense", "1.0.0")).toBe(true)
  })

  it("makes a token shaped like a staff sign-in", () => {
    const p = tokenPayload({ id: "dev_1", user_id: "user_1", auth_identity_id: "authid_1" })
    expect(p).toMatchObject({ actor_id: "user_1", actor_type: "user", auth_identity_id: "authid_1", app_metadata: { user_id: "user_1" }, kc_device: "dev_1" })
  })

  it("cleans a computer's name", () => {
    expect(cleanName("  Counter\n PC  ")).toBe("Counter PC")
    expect(cleanName("")).toBe("Till computer")
    expect(cleanName("x".repeat(100)).length).toBe(60)
  })
})
