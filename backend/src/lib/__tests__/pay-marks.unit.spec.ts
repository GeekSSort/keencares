import { readFileSync } from "fs"
import { join } from "path"
import { LOGOS_OF, PAY_LOGO, PAY_MARK } from "../../admin/lib/pay-marks"
import { PAY } from "../../admin/lib/colors"

// The offline till (desktop/till.html) draws the payment marks from its own copy: a change to one side must reach the other.
describe("payment marks", () => {
  const till = readFileSync(join(__dirname, "../../../../desktop/till.html"), "utf8")

  it("has a mark for every way money moves", () => {
    for (const key of Object.keys(PAY)) expect(PAY_MARK[key as keyof typeof PAY_MARK]).toBeTruthy()
  })

  it("the offline till carries the same cash mark and logos", () => {
    expect(till).toContain(PAY_MARK.cash.body)
    for (const k of Object.keys(PAY_LOGO) as (keyof typeof PAY_LOGO)[]) {
      expect(till).toContain(PAY_LOGO[k].body)
      expect(till).toContain(`viewBox="${PAY_LOGO[k].viewBox}"`)
    }
  })

  it("the logos share no style class or id (several sit on one page)", () => {
    for (const k of Object.keys(PAY_LOGO) as (keyof typeof PAY_LOGO)[]) expect(PAY_LOGO[k].body).not.toMatch(/class=|id=|<style/)
    expect(LOGOS_OF.card).toEqual(["visa", "mastercard"])
  })
})
