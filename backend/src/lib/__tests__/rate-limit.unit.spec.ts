import { budget, clientIp, failedTryLimit, rateLimit } from "../rate-limit"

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

describe("failedTryLimit: wrong sign-ins are limited, right ones are not counted", () => {
  /** One sign-in through the limiter; `answer` is what the route would reply. Returns the status the caller sees. */
  function attempt(limiter: ReturnType<typeof failedTryLimit>, answer: number, address = OUTSIDER) {
    let status = answer
    let done: () => void = () => undefined
    let passed = false
    const req: any = { path: "/auth/user/emailpass", socket: { remoteAddress: address }, headers: {} }
    const res: any = { statusCode: answer, status: (s: number) => ((status = s), { json: () => undefined }), once: (_: string, f: () => void) => (done = f) }
    limiter(req, res, () => (passed = true))
    if (passed) done()
    return status
  }

  it("stops an address after max wrong tries, and then refuses the right password too", () => {
    const limiter = failedTryLimit(3, 60_000)
    expect([1, 2, 3].map(() => attempt(limiter, 401))).toEqual([401, 401, 401])
    expect(attempt(limiter, 401)).toBe(429)
    expect(attempt(limiter, 200)).toBe(429)
    expect(attempt(limiter, 401, "203.0.113.10")).toBe(401)
  })

  it("never counts a sign-in that worked", () => {
    const limiter = failedTryLimit(2, 60_000)
    expect([1, 2, 3, 4, 5].map(() => attempt(limiter, 200))).toEqual([200, 200, 200, 200, 200])
    expect(attempt(limiter, 401)).toBe(401)
    expect(attempt(limiter, 200)).toBe(200)
    expect(attempt(limiter, 401)).toBe(401)
    expect(attempt(limiter, 401)).toBe(429)
  })

  it("counts a burst before any answer is known", () => {
    const limiter = failedTryLimit(2, 60_000)
    const seen: number[] = []
    for (let i = 0; i < 4; i++) {
      let status = 200
      limiter({ path: "/auth/user/emailpass", socket: { remoteAddress: OUTSIDER }, headers: {} } as any, { status: (s: number) => ((status = s), { json: () => undefined }), once: () => undefined } as any, () => undefined)
      seen.push(status)
    }
    expect(seen).toEqual([200, 200, 429, 429])
  })
})
