import { HttpTypes } from "@medusajs/types"

export type CartLine = HttpTypes.StoreCartLineItem
export type CartGroup =
  | { kind: "item"; key: string; item: CartLine }
  | { kind: "bundle"; key: string; title: string; items: CartLine[]; total: number; compare: number }

/** Items added as a bundle share metadata.kc_bundle_group — show them together as one card. */
export function groupCartItems(items: CartLine[] = []): CartGroup[] {
  const out: CartGroup[] = []
  const bundles = new Map<string, Extract<CartGroup, { kind: "bundle" }>>()
  const sorted = [...items].sort((a, b) => ((a.created_at ?? "") > (b.created_at ?? "") ? -1 : 1))
  for (const item of sorted) {
    const group = (item.metadata as any)?.kc_bundle_group as string | undefined
    if (!group) {
      out.push({ kind: "item", key: item.id, item })
      continue
    }
    let g = bundles.get(group)
    if (!g) {
      g = { kind: "bundle", key: group, title: String((item.metadata as any)?.kc_bundle_title || "Bundle"), items: [], total: 0, compare: 0 }
      bundles.set(group, g)
      out.push(g)
    }
    g.items.push(item)
    g.total += Number(item.unit_price) * Number(item.quantity)
    g.compare += Number((item as any).compare_at_unit_price ?? item.unit_price) * Number(item.quantity)
  }
  return out
}

export const itemCount = (cart?: HttpTypes.StoreCart | null) =>
  cart?.items?.reduce((n, i) => n + Number(i.quantity), 0) || 0

export const FREE_DELIVERY_OVER = Number(process.env.NEXT_PUBLIC_FREE_DELIVERY_OVER || 0)
