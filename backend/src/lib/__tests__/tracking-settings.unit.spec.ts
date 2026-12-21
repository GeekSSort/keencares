process.env.COOKIE_SECRET = process.env.COOKIE_SECRET || "unit-test-secret-unit-test-secret"
import { adminTracking, cleanAds, cleanGa4, cleanGtm, cleanPixel, nextSaved, publicTracking, resolveTracking, trackingProblems } from "../tracking-settings"

describe("ads and analytics tags", () => {
  it("cleans typed ids and refuses wrong ones with a reason", () => {
    expect(cleanGtm(" gtm-ab12cd ")).toBe("GTM-AB12CD")
    expect(cleanGa4("g-abc123def4")).toBe("G-ABC123DEF4")
    expect(cleanPixel("1234 5678 9012 345")).toBe("123456789012345")
    expect(cleanAds("123456789")).toBe("AW-123456789")
    expect(trackingProblems({ ga4: "UA-1234-1", pixel: "abc" })).toHaveLength(2)
    expect(trackingProblems({ ga4: "", pixel: "" })).toEqual([])
  })

  it("never gives a secret to the website or the admin screen", () => {
    const saved = nextSaved({}, { pixel: "123456789012345", capi_token: "x".repeat(150), ga4: "G-ABC123", ga4_secret: "s".repeat(22) }, "2026-12-20")
    expect(saved.capi_token).toMatch(/^enc:/)
    const c = resolveTracking(saved, {})
    expect(c.capiToken).toBe("x".repeat(150))
    const pub = JSON.stringify(publicTracking(c))
    const admin = JSON.stringify(adminTracking(saved, c))
    for (const s of [pub, admin]) { expect(s).not.toContain("xxxxxxxx"); expect(s).not.toContain("ssssssss") }
    expect(publicTracking(c).capi).toBe(true)
    expect(adminTracking(saved, c).capi_token).toBe("saved")
  })

  it("starts the order-stage events on the day the server events are first switched on, never the shop's past", () => {
    expect(nextSaved({}, { capi_token: "x".repeat(150) }, "2026-12-20").since).toBe("2026-12-20")
    expect(nextSaved({ since: "2026-11-01" }, { capi_token: "x".repeat(150) }, "2026-12-20").since).toBe("2026-11-01")
    expect(nextSaved({}, { ga4: "G-ABC123" }, "2026-12-20").since).toBeUndefined()
  })

  it("keeps a saved secret when its box is left empty, and forgets it only when asked", () => {
    const s1 = nextSaved({}, { capi_token: "x".repeat(150) }, "2026-12-20")
    const s2 = nextSaved(s1, { capi_token: "", pixel: "123456789012345" }, "2026-12-20")
    expect(s2.capi_token).toBe(s1.capi_token)
    expect(nextSaved(s2, { clear: ["capi_token"] }, "2026-12-20").capi_token).toBeUndefined()
  })

  it("falls back to the stack's environment", () => {
    const c = resolveTracking({}, { META_PIXEL_ID: "123456789012345", META_CAPI_TOKEN: "t".repeat(120), GA4_ID: "G-XYZ999" })
    expect(c.pixel).toBe("123456789012345")
    expect(c.ga4).toBe("G-XYZ999")
    expect(adminTracking({}, c).capi_token).toBe("env")
  })
})
