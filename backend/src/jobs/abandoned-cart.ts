import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { countryPath, storefrontUrl } from "../lib/urls"
import { normalizeBdPhone } from "../lib/phone"
import { SMS } from "../lib/sms-texts"
import { sendSms } from "../lib/sms"
import { graphAll } from "../lib/read-all"

/**
 * Every 30 minutes: one text to shoppers who left products in the bag. Only carts that ticked "SMS updates"
 * at checkout (cart.metadata.kc_sms_ok), gave a number, were last touched 1 to 24 hours ago, and whose number
 * has not ordered since. A cart is texted once (metadata.kc_abandoned_sms).
 */
export default async function abandonedCart(container: MedusaContainer) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const now = Date.now()
  // every cart in the window, not the first 500: carts that do not qualify (no SMS consent, no number) are never marked, so they kept the 500 slots and
  // the ones that did qualify were never reached on a busy day
  const { data } = await graphAll(query, {
    entity: "cart",
    fields: ["id", "metadata", "completed_at", "updated_at", "items.id", "shipping_address.phone"],
    filters: { completed_at: null, updated_at: { $gte: new Date(now - 24 * 3600_000), $lte: new Date(now - 3600_000) } } as any,
  })
  const carts = container.resolve(Modules.CART)
  const orders = container.resolve(Modules.ORDER)
  for (const c of data as any[]) {
    const m = c.metadata || {}
    const phone = normalizeBdPhone(m.kc_phone || c.shipping_address?.phone)
    if (!m.kc_sms_ok || m.kc_abandoned_sms || !phone || !(c.items || []).length) continue
    // they finished the order another way (a new cart, a call, the shop counter)
    const since = await orders.listOrders({ shipping_address: { phone: [phone, "+88" + phone, "88" + phone] }, created_at: { $gte: c.updated_at } } as any, { select: ["id"], take: 1 })
    // marked either way, so the same cart is never looked at twice
    await carts.updateCarts(c.id, { metadata: { ...m, kc_abandoned_sms: new Date().toISOString() } })
    if (!since.length) await sendSms(container, phone, SMS.abandoned(`${storefrontUrl()}/${countryPath()}/cart`), "abandoned-cart")
  }
}

export const config = { name: "kc-abandoned-cart", schedule: "*/30 * * * *" }
