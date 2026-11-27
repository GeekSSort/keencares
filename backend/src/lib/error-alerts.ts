import { tellOwner, TG } from "./telegram"

/**
 * Tells the owner on Telegram when something breaks for a visitor: the backend answered a request with a 5xx, or a page in the browser
 * reached its error screen. Built so a bad hour cannot flood the chat: the same problem is reported at most once every 15 minutes (and
 * says how many times it happened since), and no more than 6 messages go out in an hour whatever happens. Never includes who it was, never
 * throws. Without the Telegram settings the text is only logged ([telegram:dev]).
 */

type Gate = (key: string, now?: number) => { send: boolean; count: number }

/** `perKeyMs`: how long one problem stays quiet after it was reported; `max` per `windowMs`: the cap over everything. */
export function makeAlertGate(perKeyMs = 15 * 60_000, max = 6, windowMs = 60 * 60_000): Gate {
  const lastSent = new Map<string, number>()
  const since = new Map<string, number>()   // how many times a problem happened since it was last reported
  let recent: number[] = []
  return (key, now = Date.now()) => {
    since.set(key, (since.get(key) || 0) + 1)
    recent = recent.filter((t) => now - t < windowMs)
    const quiet = now - (lastSent.get(key) ?? -Infinity) < perKeyMs
    if (quiet || recent.length >= max) return { send: false, count: since.get(key)! }
    lastSent.set(key, now)
    recent.push(now)
    const count = since.get(key)!
    since.set(key, 0)
    if (lastSent.size > 500) for (const [k, t] of lastSent) if (now - t > perKeyMs) { lastSent.delete(k); since.delete(k) }
    return { send: true, count }
  }
}

/** Ids and long tokens in an address become ":id", so one broken route is one problem however many orders or products it was about. */
export function routeKey(path: string): string {
  return (path.split("?")[0] || "/")
    .split("/")
    .map((seg) => (/^[0-9]+$/.test(seg) || /^[a-z]+_[0-9A-Z]{10,}$/i.test(seg) || /^[0-9a-f-]{16,}$/i.test(seg) ? ":id" : seg))
    .join("/")
    .slice(0, 120)
}

// Separate budgets: the browser-error route is open to anyone, and every distinct fake address burned a slot of the shared hour, so a real payment 5xx
// later in the same hour was silent. A server error and a page crash now have six slots each.
const gates = { server: makeAlertGate(), page: makeAlertGate() }

/** `where` is already a route key (no ids). Returns true when a message was sent. */
export async function reportError(input: { kind: "server" | "page"; where: string; detail?: string }): Promise<boolean> {
  try {
    const g = gates[input.kind](`${input.kind}:${input.where}`)
    if (!g.send) return false
    return await tellOwner(TG.error({ ...input, count: g.count }))
  } catch {
    return false
  }
}

/**
 * Middleware for every route: when the response turns out to be a 5xx, tell the owner (de-duplicated, see above). It only looks at the
 * finished response, so it cannot change an answer or slow one down. The health check (a 503 while the server starts is normal) and the
 * browser-error route itself are left out.
 */
export function reportServerErrors(req: { method: string; path?: string; originalUrl?: string }, res: { statusCode: number; on: (e: "finish", cb: () => void) => unknown }, next: () => void) {
  // originalUrl, not path: inside a mounted route `path` is only what is left after the mount ("/"), which would hide where it broke
  const path = (req.originalUrl || req.path || "/").split("?")[0] || "/"
  if (path === "/health" || path.startsWith("/store/kc/client-error")) return next()
  res.on("finish", () => {
    if (res.statusCode >= 500) void reportError({ kind: "server", where: `${req.method} ${routeKey(path)}`, detail: `HTTP ${res.statusCode}` })
  })
  next()
}
