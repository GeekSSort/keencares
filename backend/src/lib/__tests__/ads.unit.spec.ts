import { adsReport, channelOf } from "../ads"

describe("channelOf", () => {
  it("Facebook ads carry fbclid, Google Ads carry gclid", () => {
    expect(channelOf({ fbclid: "abc" })).toBe("facebook")
    expect(channelOf({ gclid: "abc" })).toBe("google_ads")
  })
  it("tells a free Facebook post from an ad by utm_medium, and a Google search from Google Ads", () => {
    expect(channelOf({ fbclid: "x", utm_medium: "social" })).toBe("facebook_free")
    expect(channelOf({ utm_source: "facebook", utm_medium: "paid_social" })).toBe("facebook")
    expect(channelOf({ utm_source: "google", utm_medium: "cpc" })).toBe("google_ads")
    expect(channelOf({ ref: "www.google.com" })).toBe("search")
  })
  it("a referrer from Facebook or Instagram counts as Facebook; other sites are 'other'; nothing is direct", () => {
    expect(channelOf({ ref: "l.facebook.com" })).toBe("facebook")
    expect(channelOf({ ref: "www.youtube.com" })).toBe("other")
    expect(channelOf(null)).toBe("direct")
    expect(channelOf({})).toBe("direct")
  })
})

describe("adsReport", () => {
  const o = (total: number, counts: boolean, attr: any) => ({ total, counts, attr })
  const r = adsReport([
    o(1000, true, { fbclid: "a", utm_campaign: "eid" }), o(500, false, { fbclid: "b", utm_campaign: "eid" }), o(2000, true, { gclid: "c", utm_campaign: "brand" }),
    o(300, true, null), o(700, true, { ref: "www.google.com" }),
  ], 1500)
  it("groups by channel with sales that count and the cancelled share", () => {
    expect(r.channels.find((c) => c.channel === "facebook")).toMatchObject({ orders: 2, kept: 1, cancelled: 1, sales: 1000, cancel_rate: 50 })
    expect(r.channels.find((c) => c.channel === "direct")).toMatchObject({ orders: 1, sales: 300 })
  })
  it("groups by campaign", () => {
    expect(r.campaigns.find((c) => c.campaign === "eid")).toMatchObject({ channel: "facebook", orders: 2, sales: 1000 })
  })
  it("compares the paid channels with the ad spend", () => {
    expect(r.ads).toMatchObject({ sales: 3000, kept: 2, spend: 1500, roas: 2, cost_per_order: 750 })
    expect(adsReport([], 0).ads).toMatchObject({ roas: null, cost_per_order: null })
  })
  it("counts how many orders have a source at all", () => {
    expect([r.tagged, r.total]).toEqual([4, 5])
  })
})
