import { STAFF_COLORS, staffColor } from "../staff-color"
import { STAFF, staffColor as adminStaffColor } from "../../admin/lib/colors"

describe("staff colours", () => {
  it("the server and the admin give everyone the same colour", () => {
    expect([...STAFF]).toEqual([...STAFF_COLORS])
    for (const id of ["owner@keencares.com", "Rina@KeenCares.com", "", "cashier1@shop.test", "x@y.z"]) expect(adminStaffColor(id)).toBe(staffColor(id))
  })

  it("a person keeps their colour, and people get different ones", () => {
    expect(staffColor("rina@shop.test")).toBe(staffColor(" Rina@Shop.test "))
    const seen = new Set(Array.from({ length: 40 }, (_, i) => staffColor(`person${i}@shop.test`)))
    expect(seen.size).toBeGreaterThanOrEqual(6)
  })
})
