import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaContainer } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"

/**
 * Staff roles. A user is the owner (sees everything) unless user.metadata.kc_role says otherwise.
 * "cashier" can only work the till: sell, take returns, print receipts and close the day.
 * The owner sets the role on Shop settings > Staff.
 */
export const ROLES = ["owner", "cashier"] as const
export type Role = (typeof ROLES)[number]

/** What a login may do. "removed": the user no longer exists (a session can outlive the login the owner removed). */
export type Access = Role | "removed"

// ponytail: 30 s in-memory cache per process, so a role change takes up to 30 s to bite; fine on one server
const cache = new Map<string, { role: Access; at: number }>()
export async function accessOf(container: MedusaContainer, userId: string): Promise<Access> {
  const hit = cache.get(userId)
  if (hit && Date.now() - hit.at < 30_000) return hit.role
  let user: { metadata?: Record<string, unknown> | null } | null = null
  try {
    user = await container.resolve(Modules.USER).retrieveUser(userId, { select: ["id", "metadata"] })
  } catch (e: any) {
    // "not found" is an answer (the login was removed); anything else is not
    if (e?.type === "not_found") {
      cache.set(userId, { role: "removed", at: Date.now() })
      return "removed"
    }
  }
  // A lookup that FAILED is not "an owner": it used to become owner and was kept for 30 s, so a database blip handed a cashier the whole admin.
  // Now the guard treats a failed lookup as a cashier (refuses everything outside the till) and does not remember it.
  if (!user) return "cashier"
  const role: Role = user.metadata?.kc_role === "cashier" ? "cashier" : "owner"
  cache.set(userId, { role, at: Date.now() })
  return role
}
export async function roleOf(container: MedusaContainer, userId: string): Promise<Role> {
  const access = await accessOf(container, userId)
  return access === "removed" ? "cashier" : access
}
export const forgetRole = (userId: string) => cache.delete(userId)

// what a cashier may call: the till itself, in full...
const TILL = /^\/admin\/kc\/(counter\/(items|sales|returns|barcode|customer|closing|dues|held|offline|loyalty)|print)(\/|$)/
// ...and the few things the admin screen needs to load, read-only
const SHELL = /^\/admin\/(users\/me|product-categories|stores|feature-flags)(\/|$)/
// the admin bell (Medusa's notification feed) is handled on its own: a cashier's bell loads but shows nothing
const NOTIF_PATH = /^\/admin\/notifications(\/|$)/

const STORE_PATH = /^\/admin\/stores(\/|$)/
/** The shop's settings a cashier must not read: saved provider keys (encrypted), the ad account, the owner's rules (his phone number). */
export const CASHIER_HIDDEN_STORE_KEYS = ["kc_couriers", "kc_meta", "kc_rules"] as const

/** Pure: a store response without the metadata a cashier must not read (the store, or a list of stores). */
export function scrubStoreForCashier<T>(body: T): T {
  const clean = (store: any) => {
    if (!store || typeof store !== "object" || !store.metadata || typeof store.metadata !== "object") return store
    const metadata = { ...store.metadata }
    for (const k of CASHIER_HIDDEN_STORE_KEYS) delete metadata[k]
    return { ...store, metadata }
  }
  const b = body as any
  if (b && typeof b === "object") {
    if (b.store) return { ...b, store: clean(b.store) }
    if (Array.isArray(b.stores)) return { ...b, stores: b.stores.map(clean) }
  }
  return body
}

/**
 * Pure: a notification-list response with nothing in it (the bell's shape kept). The admin bell's feed carries website
 * order, payment and SMS content — confirm links, OTP codes, customer phone numbers — none of which a cashier may read.
 */
export function emptyFeed<T>(body: T): T {
  const b = body as any
  if (b && typeof b === "object" && ("notifications" in b || Array.isArray(b.notifications))) {
    return { ...b, notifications: [], count: 0 }
  }
  return body
}

/** Refuses everything outside the till for cashiers. The rule lives on the server, so hiding menus is not the protection. */
export async function cashierGuard(req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) {
  const auth = (req as any).auth_context
  if (auth?.actor_type !== "user" || !auth.actor_id) return next()
  const access = await accessOf(req.scope, auth.actor_id)
  // a removed login still holds its session cookie: without this it kept the till (a missing user counted as a cashier)
  if (access === "removed") return void res.status(401).json({ type: "unauthorized", message: "This login was removed. Ask the owner." })
  if (access !== "cashier") return next()
  const path = req.baseUrl + req.path
  // the admin screen needs the store record to load, and it carries the shop's secrets in its metadata (the encrypted courier and Meta keys, the
  // owner's phone): a cashier gets the record without them
  if (req.method === "GET" && STORE_PATH.test(path)) {
    const json = res.json.bind(res)
    res.json = ((body: unknown) => json(scrubStoreForCashier(body))) as typeof res.json
    return next()
  }
  // the admin bell loads for a cashier, but its feed is blanked: it would otherwise carry website-order, payment and SMS content
  if (req.method === "GET" && NOTIF_PATH.test(path)) {
    const json = res.json.bind(res)
    res.json = ((body: unknown) => json(emptyFeed(body))) as typeof res.json
    return next()
  }
  if (TILL.test(path) || (req.method === "GET" && SHELL.test(path))) return next()
  // a cashier sets up the till computer they work at (the desktop app); listing and switching computers off stays the owner's
  if (req.method === "POST" && path.replace(/\/$/, "") === "/admin/kc/devices") return next()
  res.status(403).json({ type: "not_allowed", message: "This login can only use the counter. Ask the owner if you need more." })
}
