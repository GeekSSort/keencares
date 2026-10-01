import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

/** Tiny in-memory limiter (per IP + route). Good enough for one server; stops spam bursts. */
export function rateLimit(max: number, windowMs: number) {
  const hits = new Map<string, number[]>()
  return (req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) => {
    const ip = String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim()
    const key = `${ip}:${req.path}`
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
