import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { costOf } from "./counter-rules"
import { purchaseFacts } from "./purchases"
import { kc } from "./kc-service"

const names = new Map<string, string>()
/** The login's e-mail for a user id, cached; "someone" when it cannot be read. Also used to sign loyalty ledger rows. */
export async function actorName(container: MedusaContainer, userId?: string) {
  if (!userId) return "someone"
  if (!names.has(userId)) {
    const user = await container.resolve(Modules.USER).retrieveUser(userId, { select: ["id", "email"] }).catch(() => null)
    names.set(userId, user?.email || userId)
  }
  return names.get(userId)!
}

/**
 * Writes one line of the shop's history: who changed what, and from what to what. Called by the routes that
 * correct or delete something, or change a price, stock or setting. It never throws: a history line that could
 * not be written must not undo the change itself.
 */
export async function record(req: MedusaRequest, kind: string, title: string, detail?: string | null) {
  try {
    const actor = await actorName(req.scope, (req as any).auth_context?.actor_id)
    await kc(req.scope).createActivities({ actor, kind, title: title.slice(0, 200), detail: detail ? detail.slice(0, 300) : null } as any)
  } catch (e: any) {
    req.scope.resolve(ContainerRegistrationKeys.LOGGER).error(`[history] ${kind} ${title}: ${e.message}`)
  }
}

/** A product's name and its numbers as they are now, read just before a change so the history can say "from". */
export async function variantNow(container: MedusaContainer, variantId: string) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "variant", fields: ["id", "metadata", "product.id", "product.title", "product.metadata"], filters: { id: variantId } })
  const v = data[0] as any
  const facts = await purchaseFacts(container, variantId).catch(() => ({ stocked: null, cost: null }))
  return { title: (v?.product?.title || "A product") as string, cost: costOf(v), stocked: facts.stocked as number | null }
}

export async function productTitle(container: MedusaContainer, productId: string) {
  const [p] = await container.resolve(Modules.PRODUCT).listProducts({ id: productId }, { take: 1, select: ["id", "title", "metadata"] })
  return { title: p?.title || "A product", expiry: (p?.metadata?.kc_expiry as string | null) || null }
}

export const tk = (n: number | null | undefined) => (n == null ? "nothing" : "৳" + (Math.round(Number(n) * 100) / 100).toLocaleString("en-IN"))

/** What the History page's "what" filter offers, and the kinds of line each one covers (by the start of `kind`). */
export const HISTORY_GROUPS: Record<string, string[]> = {
  sales: ["sale.", "due.", "closing."],
  stock: ["stock.", "cost.", "price.", "expiry.", "product.", "autosale.", "offer."],
  buying: ["purchase.", "supplier.", "expense."],
  customers: ["crm.", "loyalty.", "customer.", "adpage."],
  settings: ["rules.", "staff.", "tax.", "medusa.", "display.", "delivery.", "receipt.", "device."],
}

/** The history, newest first, for the admin History page. `from` / `to` are Dhaka days, "YYYY-MM-DD". */
export async function listActivity(container: MedusaContainer, opts: { q?: string; group?: string; actor?: string; from?: string; to?: string; offset?: number; limit?: number }) {
  const take = Math.min(opts.limit || 50, 200)
  const word = (opts.q || "").trim()
  const and: any[] = []
  if (word) and.push({ $or: [{ title: { $ilike: `%${word}%` } }, { actor: { $ilike: `%${word}%` } }, { detail: { $ilike: `%${word}%` } }] })
  if (opts.group && HISTORY_GROUPS[opts.group]) and.push({ $or: HISTORY_GROUPS[opts.group].map((start) => ({ kind: { $like: `${start}%` } })) })
  if (opts.actor) and.push({ actor: opts.actor })
  const day = /^\d{4}-\d{2}-\d{2}$/
  if (opts.from && day.test(opts.from)) and.push({ created_at: { $gte: new Date(`${opts.from}T00:00:00+06:00`) } })
  if (opts.to && day.test(opts.to)) and.push({ created_at: { $lte: new Date(`${opts.to}T23:59:59.999+06:00`) } })
  const [[items, count], actors] = await Promise.all([
    kc(container).listAndCountActivities(and.length ? { $and: and } : {}, { order: { created_at: "DESC" }, skip: opts.offset || 0, take }),
    // everyone who has a line, for the "who" filter
    (container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any)("kc_activity").distinct("actor").whereNull("deleted_at").orderBy("actor").pluck("actor") as Promise<string[]>,
  ])
  return { items, count, actors, offset: opts.offset || 0, limit: take }
}

/* ---------- changes made on Medusa's own screens ---------- */

// what each part of the admin API is called in the history
const THINGS: Record<string, string> = {
  products: "Product", orders: "Order", customers: "Customer", "customer-groups": "Customer group", promotions: "Discount code", campaigns: "Campaign",
  "price-lists": "Price list", "product-categories": "Category", collections: "Collection", "inventory-items": "Stock item", reservations: "Reservation",
  stores: "Store settings", regions: "Region", "shipping-options": "Delivery option", "shipping-profiles": "Delivery profile", "stock-locations": "Stock location",
  "tax-regions": "Tax region", "tax-rates": "Tax rate", users: "Login", invites: "Invite", "api-keys": "API key", "sales-channels": "Sales channel",
  returns: "Return", claims: "Claim", exchanges: "Exchange", "draft-orders": "Draft order", payments: "Payment", "return-reasons": "Return reason",
  "product-types": "Product type", "product-tags": "Product tag", "blog-posts": "Blog post",
}
// never recorded: signing in, file uploads and the screen's own housekeeping
const QUIET = /^\/admin\/(auth|uploads|notifications|views|workflows-executions)(\/|$)/

/** The name a person would use for the thing behind an id, when it is cheap to find. */
async function nameOf(container: MedusaContainer, thing: string, id: string) {
  try {
    if (thing === "products") return (await productTitle(container, id)).title
    if (thing === "orders") return `KC-${(await container.resolve(Modules.ORDER).retrieveOrder(id, { select: ["id", "display_id"] })).display_id}`
    if (thing === "promotions") return (await container.resolve(Modules.PROMOTION).retrievePromotion(id, { select: ["id", "code"] })).code || id
    if (thing === "users") return (await container.resolve(Modules.USER).retrieveUser(id, { select: ["id", "email"] })).email
  } catch { /* deleted or not readable: the id will do */ }
  return id
}

/**
 * Records changes made on Medusa's own screens (Products, Orders, Settings...), which call Medusa's API directly
 * and never pass through the shop's own routes. It runs on every /admin request that changes something outside
 * /admin/kc, and writes one line once the request has succeeded: who, what kind of thing, which one, and the names
 * of the fields that were sent. Values are not recorded (a request body can hold a password or a key), so unlike
 * the shop's own pages these lines say what was touched, not "from X to Y".
 */
export async function auditNative(req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) {
  const path = req.baseUrl + req.path
  if (!["POST", "DELETE", "PUT", "PATCH"].includes(req.method) || /^\/admin\/kc(\/|$)/.test(path) || QUIET.test(path)) return next()
  const [thing, id, part] = path.replace(/^\/admin\//, "").split("/")
  // looked up before the change, so a deleted product still has its name
  // a new thing has no id yet: its title, name or code from the request names it (these are never secrets)
  const b = (req.body || {}) as Record<string, unknown>
  const given = [b.title, b.name, b.code, b.email].find((v) => typeof v === "string" && v) as string | undefined
  const name = id && id !== "batch" ? await nameOf(req.scope, thing, id) : (given || "").slice(0, 80)
  res.on("finish", () => {
    if (res.statusCode >= 400) return
    const did = req.method === "DELETE" ? "deleted" : !id ? "added" : part ? `${part.replace(/-/g, " ")} changed` : "changed"
    const fields = req.body && typeof req.body === "object" ? Object.keys(req.body as object).slice(0, 12).join(", ") : ""
    void record(req, `medusa.${thing}`, `${THINGS[thing] || thing.replace(/-/g, " ")}${name ? ` ${name}` : ""}: ${did}`, fields ? `Fields: ${fields}` : null)
  })
  next()
}
