import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { countryPath, SMS, storefrontUrl } from "../lib/bd"
import { countsAsSale } from "../lib/finance"
import { orderPhone, setOrderMeta } from "../lib/orders"
import { sendSms } from "../lib/sms"

const EARLY = 5 // text this many days before the pack should run out
const LATE = 10 // an order found later than this after that day is left alone (the job was off, or the product is new)

/**
 * Once a day (11 am in Dhaka): a text when a product the customer bought should be running out, with a link to
 * buy it again. A product says how long a pack lasts in metadata.kc_refill_days (product page > "Lasts about").
 * Only for orders whose customer ticked "SMS updates" at checkout (metadata.kc_sms_ok), once per order.
 */
export default async function refillReminder(container: MedusaContainer) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: products } = await query.graph({ entity: "product", fields: ["id", "title", "handle", "status", "metadata"], pagination: { take: 5000 } })
  const lasts = new Map((products as any[]).filter((p) => p.status === "published" && Number(p.metadata?.kc_refill_days) > 0).map((p) => [p.id as string, { days: Number(p.metadata.kc_refill_days), title: p.title as string, handle: p.handle as string }]))
  if (!lasts.size) return
  const longest = Math.max(...[...lasts.values()].map((p) => p.days)) * 3 + LATE
  const { data: orders } = await query.graph({
    entity: "order",
    fields: ["id", "created_at", "status", "metadata", "shipping_address.phone", "items.product_id", "items.quantity"],
    filters: { created_at: { $gte: new Date(Date.now() - longest * 86_400_000) } } as any,
    // ponytail: scans the orders of the longest refill period in memory; fine to a few thousand
    pagination: { take: 10000 },
  })
  for (const o of orders as any[]) {
    if (!o.metadata?.kc_sms_ok || o.metadata.kc_refill_sms || !countsAsSale(o)) continue
    const age = (Date.now() - new Date(o.created_at).getTime()) / 86_400_000
    // two packs last twice as long
    const due = ((o.items || []) as any[]).map((i) => ({ p: lasts.get(i.product_id), runsOut: (lasts.get(i.product_id)?.days || 0) * Math.min(Number(i.quantity), 3) }))
      .find((x) => x.p && age >= x.runsOut - EARLY && age <= x.runsOut + LATE)
    if (!due?.p) continue
    await setOrderMeta(container, o, { kc_refill_sms: new Date().toISOString() })
    await sendSms(container, orderPhone(o), SMS.refill(due.p.title, `${storefrontUrl()}/${countryPath()}/products/${due.p.handle}`), "refill")
  }
}

export const config = { name: "kc-refill-reminder", schedule: "0 5 * * *" }
