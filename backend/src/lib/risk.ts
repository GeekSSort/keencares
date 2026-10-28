import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { normalizeBdPhone } from "./bd"
import { pathaoSuccessRate } from "./couriers"

export type Risk = {
  level: "low" | "medium" | "high" | "new"
  score: number
  orders: number
  delivered: number
  cancelled: number
  courier: { total: number; successful: number } | null
  reasons: string[]
}

const variants = (p: string) => [p, "+88" + p, "88" + p, p.slice(1), "+880" + p.slice(1)]

/** How much we trust a COD order from this phone number, from our own history plus Pathao's. */
export async function phoneRisk(container: MedusaContainer, rawPhone: string | null | undefined, excludeOrderId?: string): Promise<Risk> {
  const phone = normalizeBdPhone(rawPhone)
  const reasons: string[] = []
  if (!phone) return { level: "high", score: 0, orders: 0, delivered: 0, cancelled: 0, courier: null, reasons: ["Invalid phone number"] }

  const orderService = container.resolve(Modules.ORDER)
  const ids = (
    await orderService.listOrders({ shipping_address: { phone: variants(phone) } } as any, { select: ["id"], take: 200 })
  )
    .map((o: any) => o.id)
    .filter((id: string) => id !== excludeOrderId)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const past = ids.length
    ? (await query.graph({ entity: "order", fields: ["id", "status", "fulfillments.delivered_at"], filters: { id: ids } })).data
    : []

  const delivered = past.filter((o: any) => (o.fulfillments || []).some((f: any) => f.delivered_at)).length
  const cancelled = past.filter((o: any) => o.status === "canceled").length
  const courier = await pathaoSuccessRate(container, phone)

  let score = 60
  if (delivered) { score += Math.min(30, delivered * 10); reasons.push(`${delivered} delivered order(s) with us`) }
  if (cancelled) { score -= Math.min(40, cancelled * 15); reasons.push(`${cancelled} cancelled order(s) with us`) }
  if (courier && courier.total > 0) {
    const rate = courier.successful / courier.total
    score = Math.round(score * 0.5 + rate * 100 * 0.5)
    reasons.push(`Courier record: ${courier.successful}/${courier.total} parcels accepted (${Math.round(rate * 100)}%)`)
  }
  score = Math.max(0, Math.min(100, score))
  const isNew = !past.length && !(courier && courier.total)
  if (isNew) reasons.push("First order from this number")
  const level = isNew ? "new" : score >= 70 ? "low" : score >= 45 ? "medium" : "high"
  return { level, score, orders: past.length, delivered, cancelled, courier, reasons }
}
