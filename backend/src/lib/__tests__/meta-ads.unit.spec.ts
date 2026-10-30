import { accountId, joinMeta, parseInsights, toTaka } from "../meta-ads"

describe("parseInsights", () => {
  it("turns Meta's strings into numbers and finds the purchases", () => {
    const [r] = parseInsights([{ campaign_name: " Eid Sale ", spend: "123.45", impressions: "1000", clicks: "20", reach: "900", actions: [{ action_type: "link_click", value: "20" }, { action_type: "purchase", value: "3" }] }])
    expect(r).toEqual({ campaign: "Eid Sale", spend: 123.45, impressions: 1000, clicks: 20, reach: 900, purchases: 3 })
  })
  it("prefers omni_purchase and copes with a campaign that has no actions", () => {
    expect(parseInsights([{ campaign_name: "a", actions: [{ action_type: "purchase", value: "1" }, { action_type: "omni_purchase", value: "4" }] }])[0].purchases).toBe(4)
    expect(parseInsights([{ campaign_name: "b", spend: "5" }])[0]).toMatchObject({ spend: 5, purchases: 0, clicks: 0 })
  })
})

describe("toTaka", () => {
  it("keeps taka, converts with the rate, and says nothing without one", () => {
    expect(toTaka(500, "BDT", null)).toBe(500)
    expect(toTaka(10, "USD", 122.5)).toBe(1225)
    expect(toTaka(10, "USD", null)).toBeNull()
  })
})

describe("accountId", () => {
  it("accepts act_123, 123 and a pasted id with spaces or dashes", () => {
    expect(accountId("act_1234567890")).toBe("1234567890")
    expect(accountId(" 123-456 ")).toBe("123456")
  })
})

describe("joinMeta", () => {
  const real = [{ campaign: "Eid Sale", channel: "facebook", orders: 11, kept: 6, cancelled: 5, sales: 13200, cancel_rate: 45 }, { campaign: "Eid Sale", channel: "google_ads", orders: 2, kept: 2, cancelled: 0, sales: 900, cancel_rate: 0 }]
  const rows = [{ campaign: "eid sale", spend: 10, impressions: 0, clicks: 5, reach: 0, purchases: 8, spend_bdt: 1200 }, { campaign: "No tag", spend: 1, impressions: 0, clicks: 1, reach: 0, purchases: 0, spend_bdt: 120 }]
  it("matches a campaign by name (any case) among Facebook orders only, and works out the real ROAS", () => {
    const [a, b] = joinMeta(rows, real)
    expect(a.real).toMatchObject({ orders: 11, sales: 13200 })
    expect(a.roas).toBe(11)
    expect(b.real).toBeNull()
    expect(b.roas).toBeNull()
  })
  it("has no ROAS while the spend could not be turned into taka", () => {
    expect(joinMeta([{ ...rows[0], spend_bdt: null }], real)[0].roas).toBeNull()
  })
})
