import { budget, clientIp, rateLimit } from "../rate-limit"

const STOREFRONT = "::ffff:172.18.0.5" // a container on the Docker network
const OUTSIDER = "203.0.113.9" // a public address connecting directly

/** Sends one request through the limiter and returns the HTTP status it produced. */
function hit(limiter: ReturnType<typeof rateLimit>, remoteAddress: string, forwarded?: string) {
  let status = 200
  const req: any = { path: "/store/otp/request", socket: { remoteAddress }, headers: forwarded ? { "x-forwarded-for": forwarded } : {} }
  const res: any = { status: (s: number) => ((status = s), { json: () => undefined }) }
  limiter(req, res, () => undefined)
  return status
}

describe("rateLimit", () => {
  it("gives each shopper behind the storefront their own bucket", () => {
    const limiter = rateLimit(1, 60_000)
    expect(hit(limiter, STOREFRONT, "198.51.100.1")).toBe(200)
    expect(hit(limiter, STOREFRONT, "198.51.100.2")).toBe(200)
    expect(hit(limiter, STOREFRONT, "198.51.100.1")).toBe(429)
  })

  it("does not let a direct caller pick its bucket with X-Forwarded-For", () => {
    const limiter = rateLimit(1, 60_000)
    expect(hit(limiter, OUTSIDER, "198.51.100.1")).toBe(200)
    expect(hit(limiter, OUTSIDER, "198.51.100.2")).toBe(429)
  })

  it("uses Cloudflare's CF-Connecting-IP over a rewritten X-Forwarded-For, only from an internal peer", () => {
    const headers = { "cf-connecting-ip": "198.51.100.7", "x-forwarded-for": "104.21.81.193" }
    expect(clientIp({ headers, socket: { remoteAddress: STOREFRONT } })).toBe("198.51.100.7")
    expect(clientIp({ headers, socket: { remoteAddress: OUTSIDER } })).toBe(OUTSIDER)
    expect(clientIp({ headers: { ...headers, "cf-connecting-ip": "junk" }, socket: { remoteAddress: STOREFRONT } })).toBe("104.21.81.193")
  })

  it("falls back to the socket address when the forwarded value is missing or junk", () => {
    expect(clientIp({ headers: {}, socket: { remoteAddress: STOREFRONT } })).toBe("172.18.0.5")
    expect(clientIp({ headers: { "x-forwarded-for": "not-an-ip" }, socket: { remoteAddress: "127.0.0.1" } })).toBe("127.0.0.1")
    expect(clientIp({ headers: { "x-forwarded-for": "198.51.100.1, 10.0.0.2" }, socket: { remoteAddress: "::1" } })).toBe("198.51.100.1")
  })
})

describe("rateLimit paths", () => {
  it("counts /x, /x/ and /X as one route", () => {
    const limiter = rateLimit(1, 60_000)
    const send = (path: string) => {
      let status = 200
      const req: any = { path, socket: { remoteAddress: OUTSIDER }, headers: {} }
      limiter(req, { status: (s: number) => ((status = s), { json: () => undefined }) } as any, () => undefined)
      return status
    }
    expect(send("/store/otp/request")).toBe(200)
    expect(send("/store/otp/request/")).toBe(429)
    expect(send("/Store/OTP/Request")).toBe(429)
  })
})

describe("budget", () => {
  it("allows a key a few uses, then says no, and keeps keys apart", () => {
    const allow = budget(2, 60_000)
    expect(allow("01711111111")).toBe(true)
    expect(allow("01711111111")).toBe(true)
    expect(allow("01711111111")).toBe(false)
    expect(allow("01722222222")).toBe(true)
  })
})
