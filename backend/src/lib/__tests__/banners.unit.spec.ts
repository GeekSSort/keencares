import { isLive } from "../banners"
import { cacheable } from "../cache-headers"

describe("isLive", () => {
  const now = Date.parse("2026-11-10T00:00:00Z")
  it("open ends are live", () => expect(isLive({}, now)).toBe(true))
  it("not before its start", () => expect(isLive({ starts_at: "2026-11-11T00:00:00Z" }, now)).toBe(false))
  it("not after its end", () => expect(isLive({ ends_at: "2026-11-09T00:00:00Z" }, now)).toBe(false))
  it("inside its dates", () => expect(isLive({ starts_at: new Date("2026-11-01"), ends_at: new Date("2026-11-30") }, now)).toBe(true))
})

describe("cacheable", () => {
  it("a plain GET is", () => expect(cacheable({ method: "GET", headers: {} })).toBe(true))
  it("not with a sign-in header or a session cookie", () => {
    expect(cacheable({ method: "GET", headers: { authorization: "Bearer x" } })).toBe(false)
    expect(cacheable({ method: "GET", headers: { cookie: "connect.sid=1" } })).toBe(false)
  })
  it("not a POST", () => expect(cacheable({ method: "POST", headers: {} })).toBe(false))
})
