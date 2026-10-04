/**
 * Sales tax (VAT / GST) on a cart or an order. The shop's owner sets the tax in the admin; it may be inside the
 * shelf prices or added on top, and some shops charge none.
 */
type Line = { unit_price?: number | null; quantity?: number | null; is_tax_inclusive?: boolean | null; tax_lines?: { description?: string | null; code?: string | null }[] | null }
type Totals = { items?: Line[] | null; tax_total?: number | null }

/**
 * What the items come to at the prices the shopper saw. `item_subtotal` cannot be used for this: when prices
 * include tax it has the tax taken out, so the difference would show up as a discount that was never given.
 */
export const shelfSubtotal = (x: Totals | null | undefined) =>
  (x?.items || []).reduce((s, i) => s + Number(i.unit_price || 0) * Number(i.quantity || 0), 0)

/** The tax on a cart or order: how much, what the shop calls it, and whether it is already inside the prices. */
export function taxLine(x: Totals | null | undefined) {
  const amount = Number(x?.tax_total || 0)
  if (!(amount > 0)) return null
  const first = (x?.items || []).find((i) => i.tax_lines?.length)
  return { amount, name: first?.tax_lines?.[0]?.description || "Tax", included: !!(x?.items || [])[0]?.is_tax_inclusive }
}
