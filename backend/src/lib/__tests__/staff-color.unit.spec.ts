import { STAFF_COLORS, staffColor } from "../staff-color"
import { STAFF, staffColor as adminStaffColor } from "../../admin/lib/colors"

describe("staff colours", () => {
  it("the server and the admin give everyone the same colour", () => {
    expect([...STAFF]).toEqual([...STAFF_COLORS])
    for (const id of ["user_01JABC", "user_01JXYZ", "", "u1", "user_01KAAAAAAAAAAAAAAAAAAAAAAA"]) expect(adminStaffColor(id)).toBe(staffColor(id))
  })

  it("a person keeps their colour, and people get different ones", () => {
    expect(staffColor("user_1")).toBe(staffColor("user_1"))
    const seen = new Set(Array.from({ length: 40 }, (_, i) => staffColor(`user_${i}`)))
    expect(seen.size).toBeGreaterThanOrEqual(6)
  })
})
