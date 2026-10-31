import { checkOtp, checkPassword, hashCode, hashPassword, newCode, phoneEmail } from "../otp"

describe("passwords", () => {
  it("round-trips, and a wrong password does not match", () => {
    const stored = hashPassword("correct horse")
    expect(stored).toMatch(/^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/)
    expect(checkPassword("correct horse", stored)).toBe(true)
    expect(checkPassword("correct horsE", stored)).toBe(false)
    expect(checkPassword("", stored)).toBe(false)
  })
  it("salts: the same password never stores the same way twice", () => {
    expect(hashPassword("same")).not.toBe(hashPassword("same"))
  })
  it("a missing or malformed stored value is a wrong password, never an error", () => {
    for (const bad of [null, undefined, "", "plain", "scrypt$", "scrypt$salt", "scrypt$$", "bcrypt$a$b"]) expect(checkPassword("x", bad as any)).toBe(false)
  })
})

describe("SMS codes", () => {
  it("are six digits, leading zeros kept", () => {
    const seen = Array.from({ length: 2000 }, () => newCode())
    expect(seen.every((c) => /^\d{6}$/.test(c))).toBe(true)
    expect(new Set(seen).size).toBeGreaterThan(1900)
  })
  it("hash the phone and the code together, so a code for one number is useless for another", () => {
    const h = hashCode("01711111111", "123456")
    expect(h).toMatch(/^[0-9a-f]{64}$/)
    expect(hashCode("01711111111", "123456")).toBe(h)
    expect(hashCode("01722222222", "123456")).not.toBe(h)
    expect(hashCode("01711111111", "123457")).not.toBe(h)
  })
  it("a phone-only customer gets an address that can never receive mail", () => {
    expect(phoneEmail("01711111111")).toBe("01711111111@phone.invalid")
  })
})

describe("checkOtp: the code a customer types", () => {
  const PHONE = "01711111111"
  const later = () => new Date(Date.now() + 60_000)
  /** A container whose kc module holds these code rows; returns the updates it was asked to make. */
  const world = (rows: any[]) => {
    const updates: any[] = []
    const svc = { listOtpCodes: async () => rows, updateOtpCodes: async (u: any) => { updates.push(u) } }
    return { container: { resolve: () => svc } as any, updates }
  }
  const row = (over: Record<string, unknown> = {}) => ({ id: "otp_1", code_hash: hashCode(PHONE, "123456"), attempts: 0, used_at: null, expires_at: later(), ...over })

  it("wants six digits, ignoring spaces and dashes around them", async () => {
    const w = world([row()])
    expect(await checkOtp(w.container, PHONE, "12345")).toBe("Enter the 6-digit code")
    expect(await checkOtp(w.container, PHONE, "")).toBe("Enter the 6-digit code")
    expect(await checkOtp(w.container, PHONE, "123 456")).toBeNull()
  })
  it("accepts the right code once, and marks it used", async () => {
    const w = world([row()])
    expect(await checkOtp(w.container, PHONE, "123456")).toBeNull()
    expect(w.updates).toEqual([expect.objectContaining({ id: "otp_1", used_at: expect.any(Date) })])
  })
  it("counts a wrong code and says how many tries are left", async () => {
    const w = world([row({ attempts: 1 })])
    expect(await checkOtp(w.container, PHONE, "654321")).toBe("Wrong code. 3 tries left.")
    expect(w.updates).toEqual([{ id: "otp_1", attempts: 2 }])
  })
  it("stops after five wrong tries, even for the right code", async () => {
    const w = world([row({ attempts: 5 })])
    expect(await checkOtp(w.container, PHONE, "123456")).toBe("Too many wrong tries. Ask for a new code.")
    expect(w.updates).toEqual([])
  })
  it("refuses a code that was used, has expired, or was never sent", async () => {
    const expired = "This code has expired. Ask for a new one."
    expect(await checkOtp(world([row({ used_at: new Date() })]).container, PHONE, "123456")).toBe(expired)
    expect(await checkOtp(world([row({ expires_at: new Date(Date.now() - 1000) })]).container, PHONE, "123456")).toBe(expired)
    expect(await checkOtp(world([]).container, PHONE, "123456")).toBe(expired)
  })
  it("only the newest code counts", async () => {
    const w = world([row({ id: "new" }), row({ id: "old", code_hash: hashCode(PHONE, "999999") })])
    expect(await checkOtp(w.container, PHONE, "999999")).toMatch(/Wrong code/)
  })
})
