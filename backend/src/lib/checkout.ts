import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { completeCartWorkflow } from "@medusajs/medusa/core-flows"
import BkashProviderService from "../modules/bkash/service"
import SslcommerzProviderService from "../modules/sslcommerz/service"
import { countryPath, env, storefrontUrl } from "./urls"
import { flag, realBaseUrl } from "./flags"

export const SSL_PROVIDER = "pp_sslcommerz_sslcommerz"
export const BKASH_PROVIDER = "pp_bkash_bkash"

export function sslClient(container: MedusaContainer) {
  return new SslcommerzProviderService({ logger: container.resolve("logger") } as any, {
    store_id: env("SSLCOMMERZ_STORE_ID"),
    store_passwd: env("SSLCOMMERZ_STORE_PASSWORD"),
    live: flag("SSLCOMMERZ_LIVE", env("SSLCOMMERZ_LIVE")),
    base_url: realBaseUrl("SSLCOMMERZ_BASE_URL", env("SSLCOMMERZ_BASE_URL")),
  })
}

// One client per process so the bKash token is reused
let bkash: BkashProviderService | null = null
export function bkashClient(container: MedusaContainer) {
  bkash ??= new BkashProviderService({ logger: container.resolve("logger") } as any, {
    app_key: env("BKASH_APP_KEY"),
    app_secret: env("BKASH_APP_SECRET"),
    username: env("BKASH_USERNAME"),
    password: env("BKASH_PASSWORD"),
    live: flag("BKASH_LIVE", env("BKASH_LIVE")),
    base_url: realBaseUrl("BKASH_BASE_URL", env("BKASH_BASE_URL")),
  })
  return bkash
}

/**
 * A cart id taken from an address or a request body, or a refusal. It must be one plain string: a lookup with no id matches whatever
 * row comes first, and a query string can send a list or a filter where an id is expected.
 */
export function requireCartId(id: unknown): string {
  if (typeof id !== "string" || !/^cart_[A-Za-z0-9_]+$/.test(id)) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Cart id is required")
  return id
}

/** Cart with what a payment gateway needs, plus its pending session for `providerId`. */
export async function cartForPayment(container: MedusaContainer, cartId: string, providerId: string) {
  requireCartId(cartId)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "cart",
    fields: [
      "id", "total", "currency_code", "email", "completed_at",
      "shipping_address.*", "items.title", "items.quantity",
      "payment_collection.id", "payment_collection.payment_sessions.*",
    ],
    filters: { id: cartId },
  })
  const cart = data[0] as any
  if (!cart) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Cart not found")
  if (cart.completed_at) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This order is already placed")
  const session = (cart.payment_collection?.payment_sessions || []).find(
    (s: any) => s.provider_id === providerId && s.status !== "canceled"
  )
  if (!session) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Choose the payment method again")
  return { cart, session }
}

/** The order a cart became, or null while it is still a cart. */
export async function orderForCart(container: MedusaContainer, cartId: string): Promise<string | null> {
  requireCartId(cartId)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "cart", fields: ["completed_at", "order.id"], filters: { id: cartId } })
  return ((data[0] as any)?.order?.id as string) || null
}

/**
 * One payment step per cart at a time, so two gateway returns for the same bag (two tabs, a double click, a
 * reload) cannot both take the money before either has placed the order.
 */
// ponytail: an in-memory lock, right for the single server this runs on; move it to Redis if it ever scales out
const cartLocks = new Map<string, Promise<unknown>>()
export async function withCartLock<T>(cartId: string, run: () => Promise<T>): Promise<T> {
  const before = cartLocks.get(cartId) || Promise.resolve()
  const mine = before.catch(() => undefined).then(run)
  cartLocks.set(cartId, mine)
  try {
    return await mine
  } finally {
    if (cartLocks.get(cartId) === mine) cartLocks.delete(cartId)
  }
}

/** Place the order for a paid cart. Returns the order id (also when it was already placed). */
export async function placeOrder(container: MedusaContainer, cartId: string): Promise<string> {
  requireCartId(cartId)
  try {
    const { result } = await completeCartWorkflow(container).run({ input: { id: cartId } })
    return result.id
  } catch (e) {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({ entity: "cart", fields: ["order.id"], filters: { id: cartId } })
    const orderId = (data[0] as any)?.order?.id
    if (orderId) return orderId
    throw e
  }
}

export const successRedirect = (orderId: string) =>
  `${storefrontUrl()}/${countryPath()}/checkout/complete?order=${encodeURIComponent(orderId)}`

export const failRedirect = (message: string) =>
  `${storefrontUrl()}/${countryPath()}/checkout?step=payment&payment_error=${encodeURIComponent(message)}`
