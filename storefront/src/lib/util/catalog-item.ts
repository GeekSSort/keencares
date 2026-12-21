import { getProductPrice } from "@lib/util/get-product-price"
import { HttpTypes } from "@medusajs/types"
import type { CatalogItem } from "./catalog.ts"
import { cardData } from "../tracking/item.ts"

const inStock = (v: HttpTypes.StoreProductVariant) => !v.manage_inventory || !!v.allow_backorder || (v.inventory_quantity ?? 0) > 0

/**
 * A shop product as the catalogue pages need it (the Winter page, every category), plus its saving (for a hero's sale badge).
 * `typesOf` says which of the page's own kinds the product is (Winter passes its name rules; a category passes none).
 */
export function toCatalogItem(p: HttpTypes.StoreProduct, typesOf: (title: string) => string[] = () => []): { item: CatalogItem; saving: number } {
  const { cheapestPrice } = getProductPrice({ product: p })
  const sale = cheapestPrice?.price_type === "sale"
  const variants = p.variants ?? []
  const single = variants.length === 1 ? variants[0] : null
  return {
    item: {
      id: p.id,
      handle: p.handle,
      title: p.title,
      thumbnail: p.thumbnail || p.images?.[0]?.url || null,
      price: cheapestPrice?.calculated_price ?? null,
      priceNumber: cheapestPrice?.calculated_price_number ?? 0,
      original: sale ? cheapestPrice!.original_price : null,
      brand: p.collection ? { handle: p.collection.handle, title: p.collection.title } : null,
      inStock: variants.some(inStock),
      variantId: single && inStock(single) ? single.id : null,
      created: p.created_at ? new Date(p.created_at).getTime() : 0,
      types: typesOf(p.title),
      track: cardData(p),
    },
    saving: sale ? Number(cheapestPrice!.percentage_diff) || 0 : 0,
  }
}
