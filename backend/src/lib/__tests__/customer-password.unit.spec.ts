import { customerMatches } from "../customer-password"
import { newPassword } from "../passwords"

describe("newPassword", () => {
  it("is 8 characters that cannot be mistaken for each other, and different each time", () => {
    const many = Array.from({ length: 200 }, () => newPassword())
    for (const p of many) expect(p).toMatch(/^[abcdefghjkmnpqrstuvwxyz23456789]{8}$/)
    expect(new Set(many).size).toBe(200)
  })
})

describe("customerMatches", () => {
  const c = { id: "c1", email: "Rahim.Uddin@example.com", first_name: "Rahim", last_name: "Uddin", phone: null, metadata: { kc_phone_unverified: "01711000000" } }
  it("finds by part of a name or e-mail, whatever the case", () => {
    expect(customerMatches(c, "rahim ud")).toBe(true)
    expect(customerMatches(c, "UDDIN@EXAMPLE")).toBe(true)
    expect(customerMatches(c, "karim")).toBe(false)
    expect(customerMatches(c, "   ")).toBe(false)
  })
  it("searches an e-mail with digits in it as an e-mail, not as a phone number", () => {
    expect(customerMatches({ ...c, email: "rahim01712345678@example.com" }, "rahim01712345678@example.com")).toBe(true)
  })
  it("finds by the phone number typed any way, the one given at sign-up included", () => {
    for (const q of ["01711000000", "+8801711000000", "০১৭১১০০০০০০"]) expect(customerMatches(c, q)).toBe(true)
    expect(customerMatches(c, "01711000001")).toBe(false)
  })
})
