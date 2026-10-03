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

/** The shopper's IP: X-Forwarded-For when an internal peer sent it, otherwise the socket address. */
export function clientIp(req: IpSource): string {
  const peer = (req.socket.remoteAddress || "").replace(/^::ffff:/, "")
  const family = isIP(peer)
  if (!family || !internal.check(peer, family === 6 ? "ipv6" : "ipv4")) return peer
  const forwarded = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim()
  return isIP(forwarded) ? forwarded : peer
}

/** Tiny in-memory limiter (per IP + route). Good enough for one server; stops spam bursts. */
export function rateLimit(max: number, windowMs: number) {
  const hits = new Map<string, number[]>()
  return (req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) => {
    const key = `${clientIp(req)}:${req.path}`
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
