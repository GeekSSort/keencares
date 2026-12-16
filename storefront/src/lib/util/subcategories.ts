/**
 * The subcategories a shopper may see, in the owner's order. Medusa's Store API leaves a hidden top category out, but still lists a hidden
 * (or internal) one among its parent's `category_children`, so every place that names subcategories goes through here.
 */
export function shopSubcategories<T extends { handle?: string | null; rank?: number | null }>(children: T[] | null | undefined): T[] {
  return (children ?? [])
    .filter((c) => {
      const flags = c as { is_active?: boolean; is_internal?: boolean }
      return !!c.handle && flags.is_active !== false && flags.is_internal !== true
    })
    .sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0))
}
