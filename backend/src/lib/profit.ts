import { MedusaContainer } from "@medusajs/framework/types"
import { graphAll } from "./read-all"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { costOf } from "./counter-rules"
import { ProfitLine } from "./finance"

/** The order fields profit is worked out from. */
export const PROFIT_FIELDS = ["items.id", "items.variant_id", "items.quantity", "items.total", "items.tax_total", "items.detail.return_requested_quantity", "items.detail.return_received_quantity"]

/**
 * What each sold piece cost the shop. The cost saved on the order line when it was sold wins; orders from before
 * that was recorded fall back to today's cost price. Read from the line items themselves: an order read returns
 * the versioned order-item metadata instead, which does not carry what the order.placed subscriber wrote.
 */
export async function costLookup(container: MedusaContainer, since: Date) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: costs } = await graphAll(query, { entity: "variant", fields: ["id", "metadata"] })
  const costNow = new Map((costs as any[]).map((v) => [v.id as string, costOf(v)]))
  // every line since then: past the old 20,000 cap the cost saved when the sale was made was not found, and profit fell back to today's cost price
  const { data: lines } = await graphAll(query, {
    entity: "order_line_item",
    fields: ["id", "metadata"],
    filters: { created_at: { $gte: new Date(since.getTime() - 60_000) } } as any,
  })
  const costThen = new Map((lines as any[]).map((l) => [l.id as string, costOf(l)]))
  return { costNow, unitCost: (i: { id: string; variant_id: string }) => costThen.get(i.id) ?? costNow.get(i.variant_id) ?? null }
}

/**
 * One order line as profit sees it, or null when every piece came back. Sales include discounts and cover only
 * the pieces not returned; the tax in the price is not the shop's money, so it is taken out.
 */
export function profitLine(i: any, unitCost: (i: any) => number | null): ProfitLine | null {
  const pieces = Number(i.quantity) - Number(i.detail?.return_requested_quantity || 0) - Number(i.detail?.return_received_quantity || 0)
  if (pieces <= 0) return null
  return { sales: Number(i.total) - Number(i.tax_total || 0), pieces, unitCost: unitCost(i) }
}
