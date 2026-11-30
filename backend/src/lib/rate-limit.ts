import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { BlockList, isIP } from "node:net"

// Peers allowed to tell us the shopper's IP: Caddy and the storefront on the Docker network, or localhost in dev.
// ponytail: trust = "connected from a private address". Holds while the backend port is only published on
// 127.0.0.1 (docker-compose.yml). If it is ever exposed publicly or put behind a proxy on a public IP,
// switch to a shared-secret header.
const internal = new BlockList()
internal.addSubnet("127.0.0.0", 8)
internal.addSubnet("10.0.0.0", 8)
internal.addSubnet("172.16.0.0", 12)
internal.addSubnet("192.168.0.0", 16)
internal.addAddress("::1", "ipv6")
internal.addSubnet("fc00::", 7, "ipv6")

type IpSource = { headers: Record<string, string | string[] | undefined>; socket: { remoteAddress?: string } }

/**
 * The shopper's IP when an internal peer sent it, otherwise the socket address. Behind Cloudflare the real visitor is in
 * CF-Connecting-IP (X-Forwarded-For then starts with, or is rewritten to, a Cloudflare address), so that comes first.
 * ponytail: CF-Connecting-IP is only as trustworthy as "the origin accepts traffic from Cloudflare only"; until the
 * server firewall allows only Cloudflare's ranges (deploy/cloudflare-only.sh, not yet applied), a direct caller could set it (same exposure XFF already had).
 */
export function clientIp(req: IpSource): string {
  const peer = (req.socket.remoteAddress || "").replace(/^::ffff:/, "")
  const family = isIP(peer)
  if (!family || !internal.check(peer, family === 6 ? "ipv6" : "ipv4")) return peer
  const first = (name: string) => String(req.headers[name] || "").split(",")[0].trim()
  const cf = first("cf-connecting-ip")
  if (isIP(cf)) return cf
  const forwarded = first("x-forwarded-for")
  return isIP(forwarded) ? forwarded : peer
}

/** Tiny in-memory limiter (per IP + route). Good enough for one server; stops spam bursts. */
export function rateLimit(max: number, windowMs: number) {
  const hits = new Map<string, number[]>()
  return (req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) => {
    // the path is normalised, so "/x/" and "/X" share the bucket of "/x" and cannot be used to start a fresh count
    const key = `${clientIp(req)}:${req.path.toLowerCase().replace(/\/+$/, "")}`
    const now = Date.now()
    const list = (hits.get(key) || []).filter((t) => now - t < windowMs)
    if (list.length >= max) {
      res.status(429).json({ message: "Too many attempts. Please wait a few minutes." })
      return
    }
    list.push(now)
    hits.set(key, list)
    if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k)
    next()
  }
}

/**
 * A limit on tries that fail, per IP + route, for a sign-in: `max` wrong ones in the window and the address waits, whatever it sends next.
 * A try is counted as it arrives and given back when it succeeds, so a burst sent all at once cannot slip past, while a shop whose staff
 * share one address can sign in as often as it likes with the right password.
 */
export function failedTryLimit(max: number, windowMs: number) {
  const tries = new Map<string, number[]>()
  return (req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) => {
    const key = `${clientIp(req)}:${req.path.toLowerCase().replace(/\/+$/, "")}`
    const now = Date.now()
    const list = (tries.get(key) || []).filter((t) => now - t < windowMs)
    if (list.length >= max) {
      res.status(429).json({ message: "Too many attempts. Please wait a few minutes." })
      return
    }
    list.push(now)
    tries.set(key, list)
    res.once("finish", () => {
      if (res.statusCode >= 400) return
      const kept = tries.get(key)
      const at = kept ? kept.indexOf(now) : -1
      if (kept && at >= 0) kept.splice(at, 1)
    })
    if (tries.size > 5000) for (const [k, v] of tries) if (!v.some((t) => now - t < windowMs)) tries.delete(k)
    next()
  }
}

/**
 * A cap per key (a phone number, say) rather than per IP: `allow(key)` is true while the key has used fewer than `max` in the
 * window, and counts the use. For things one caller could aim at someone else, such as an SMS sent to any number typed in a form.
 */
export function budget(max: number, windowMs: number) {
  const used = new Map<string, number[]>()
  return (key: string): boolean => {
    const now = Date.now()
    const list = (used.get(key) || []).filter((t) => now - t < windowMs)
    if (list.length >= max) {
      used.set(key, list)
      return false
    }
    list.push(now)
    used.set(key, list)
    if (used.size > 5000) for (const [k, v] of used) if (!v.some((t) => now - t < windowMs)) used.delete(k)
    return true
  }
}

/**
 * A cap per caller per window on something that writes to the server's disk. `POST /store/reviews/uploads` is open to anyone and keeps what it
 * is sent for good (up to 4 files of 6 MB a request), so the 10-per-10-minutes limit alone still allowed about 20 GB a day from one address.
 * Answers 429 past `max` requests in `windowMs`.
 */
export function windowCap(max: number, windowMs: number) {
  const allowed = budget(max, windowMs)
  return (req: IpSource & { path?: string }, res: { status: (c: number) => { json: (b: unknown) => unknown } }, next: () => void) => {
    if (!allowed(clientIp(req))) return res.status(429).json({ message: "Too many uploads from this address today. Try again tomorrow." })
    next()
  }
}
