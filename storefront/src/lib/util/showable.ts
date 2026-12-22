import type { HttpTypes } from "@medusajs/types"

/**
 * What a page may show without being asked: in stock, with a photo, and not prescription-only. Intimate products (Sexual Wellness) stay out of
 * mixed rows (the home hero and tabs, "popular right now") and appear only on their own shelf, which asks for them with `intimate`.
 */
export function isShowable(p: HttpTypes.StoreProduct, intimate = false): boolean {
  return (
    !!p.thumbnail &&
    p.metadata?.kc_restricted !== true &&
    p.metadata?.kc_restricted !== "true" &&
    (intimate || !p.categories?.some((c) => c.handle === "sexual-wellness")) &&
    !!p.variants?.some((v: any) => !v.manage_inventory || v.allow_backorder || (v.inventory_quantity ?? 0) > 0)
  )
}

/** Every version is counted, has none left and takes no backorders. */
export const isSoldOut = (product: HttpTypes.StoreProduct) =>
  !!product.variants?.length &&
  product.variants.every(
    (v: any) => v.manage_inventory && !v.allow_backorder && (v.inventory_quantity ?? 0) <= 0
  )
