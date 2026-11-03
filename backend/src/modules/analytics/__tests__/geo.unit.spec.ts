import AnalyticsModuleService from "../service"

// enrichWithGeoIP does not touch the database, so it can be called without building the service
const enrich = (event: object, headers: Record<string, string | string[] | undefined>) =>
  AnalyticsModuleService.prototype.enrichWithGeoIP.call({} as never, { session_id: "s", type: "page_view", ...event } as never, headers)

describe("visitor country", () => {
  const realFetch = global.fetch
  beforeEach(() => { global.fetch = jest.fn(() => { throw new Error("a visitor lookup must never call out") }) as never })
  afterEach(() => { global.fetch = realFetch })

  it("takes the country from Cloudflare's header, lower case", async () => {
    expect((await enrich({}, { "cf-ipcountry": "BD" })).country_code).toBe("bd")
  })

  it("never sends an IP address anywhere, whatever the headers say", async () => {
    const out = await enrich({}, { "cf-connecting-ip": "203.0.113.9", "x-forwarded-for": "198.51.100.7", "cf-ipcountry": "US" })
    expect(out.country_code).toBe("us")
    expect(out).not.toHaveProperty("city")
    expect(global.fetch).not.toHaveBeenCalled()
  })

  it("ignores Cloudflare's 'unknown' markers and missing or odd values", async () => {
    for (const cc of ["XX", "T1", "", "bangladesh", undefined]) expect((await enrich({}, { "cf-ipcountry": cc })).country_code).toBeUndefined()
  })

  it("keeps a country the event already carries, and reads headers given as a list", async () => {
    expect((await enrich({ country_code: "in" }, { "cf-ipcountry": "BD" })).country_code).toBe("in")
    expect((await enrich({}, { "cf-ipcountry": ["BD", "US"] })).country_code).toBe("bd") // a header sent twice: the first value
  })
})
