import { sha256 } from "../tokens"
import { customerList, googleRetractions } from "../ad-exports"
import type { AdOrder } from "../ad-events"

const o = (n: number, phone: string, extra: Partial<AdOrder> = {}): AdOrder => ({
  id: `order_${n}`, display_id: n, created_at: "2026-12-01T10:00:00Z", total: 1070, shipping_total: 70, metadata: {},
  shipping_address: { first_name: "Rahim", last_name: "Uddin", phone, city: "Dhaka City" }, ...extra,
})
const delivered = o(1, "01712345678", { metadata: { kc_courier: { status: "delivered" } } })
const cancelled = o(2, "01812345678", { metadata: { kc_confirmation: "cancelled" } })
const returned = o(3, "01912345678", { metadata: { kc_courier: { status: "cancelled" } } })
const again = o(4, "01712345678", { metadata: { kc_courier: { status: "delivered" } } })

describe("ad team downloads", () => {
  it("lists each delivered buyer once, hashed, with no phone in plain text", () => {
    const list = customerList([delivered, again, cancelled], "delivered", "meta")
    const lines = list.trim().split("\n")
    expect(lines).toHaveLength(2)
    expect(lines[1].split(",")[0]).toBe(sha256("8801712345678"))
    expect(list).not.toContain("01712345678")
  })
  it("puts cancelled and refused orders on the exclusion list", () => {
    const lines = customerList([delivered, cancelled, returned], "cancelled", "meta").trim().split("\n")
    expect(lines).toHaveLength(3)
  })
  it("hashes Google's phone with its plus sign and names the country plainly", () => {
    const row = customerList([delivered], "delivered", "google").trim().split("\n")[1].split(",")
    expect(row[0]).toBe(sha256("+8801712345678"))
    expect(row[4]).toBe("BD")
  })
  it("retracts the Google conversions of cancelled and returned orders, by transaction id", () => {
    const f = googleRetractions([delivered, cancelled, returned], "Purchase", new Date("2026-12-20T00:00:00Z"))
    const lines = f.trim().split("\n")
    expect(lines[0]).toBe("Parameters:TimeZone=+0600")
    expect(lines.slice(2).map((l) => l.split(",")[0])).toEqual(["KC2", "KC3"])
    expect(lines[2]).toBe("KC2,RETRACT,2026-12-20 06:00:00,1000,BDT,Purchase")
  })
})
