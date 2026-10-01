import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { completeCartWorkflow } from "@medusajs/medusa/core-flows"
import BkashProviderService from "../modules/bkash/service"
import SslcommerzProviderService from "../modules/sslcommerz/service"
import { countryPath, env, storefrontUrl } from "./bd"

export const SSL_PROVIDER = "pp_sslcommerz_sslcommerz"
export const BKASH_PROVIDER = "pp_bkash_bkash"

export function sslClient(container: MedusaContainer) {
  return new SslcommerzProviderService({ logger: container.resolve("logger") } as any, {
    store_id: env("SSLCOMMERZ_STORE_ID"),
    store_passwd: env("SSLCOMMERZ_STORE_PASSWORD"),
    live: env("SSLCOMMERZ_LIVE") === "true",
    base_url: env("SSLCOMMERZ_BASE_URL") || undefined,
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
    live: env("BKASH_LIVE") === "true",
    base_url: env("BKASH_BASE_URL") || undefined,
  })
  return bkash
}

/** Cart with what a payment gateway needs, plus its pending session for `providerId`. */
export async function cartForPayment(container: MedusaContainer, cartId: string, providerId: string) {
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

/** Place the order for a paid cart. Returns the order id (also when it was already placed). */
export async function placeOrder(container: MedusaContainer, cartId: string): Promise<string> {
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
