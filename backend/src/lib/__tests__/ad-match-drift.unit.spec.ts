import * as server from "../ad-match"
// eslint-disable-next-line @typescript-eslint/no-require-imports
const web = require("../../../../storefront/src/lib/tracking/match") as typeof server

/** The browser's Pixel and the server's Conversions API must describe a buyer with the same text, or Meta sees two people. */
describe("ad matching: website and server copies agree", () => {
  const people = [
    { phone: "01712345678", email: "Rahim@Example.COM ", name: "Md. Abdur Rahim", district: "Dhaka City", division: "Dhaka", customerId: "cus_1" },
    { phone: "+880 1812-345678", email: "01812345678@phone.invalid", name: "Mst. Nasrin Akter", district: "Cox's Bazar", division: "Chattogram" },
    { phone: "০১৯১২৩৪৫৬৭৮", name: "Karim", district: "Bogura", division: "Rajshahi" },
    { phone: "12345", email: "", name: "", district: "", division: "" },
  ]
  it.each(people)("$name", (p) => {
    expect(server.adMatch(p)).toEqual(web.adMatch(p))
    expect(server.adPhone(p.phone)).toEqual(web.adPhone(p.phone))
    expect(server.googlePhone(p.phone)).toEqual(web.googlePhone(p.phone))
  })
  it("a phone-only placeholder e-mail is never sent", () => {
    expect(server.adEmail("01812345678@phone.invalid")).toBeUndefined()
    expect(server.adPhone("01712345678")).toBe("8801712345678")
  })
})
