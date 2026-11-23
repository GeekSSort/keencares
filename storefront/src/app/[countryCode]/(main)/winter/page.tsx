import { Metadata } from "next"
import { notFound } from "next/navigation"

import { listProducts } from "@lib/data/products"
import { getTagIds } from "@lib/data/tags"
import { publicPath } from "@lib/util/country-path"
import { getBaseURL } from "@lib/util/env"
import { getProductPrice } from "@lib/util/get-product-price"
import { OG_IMAGE, ogCommon } from "@lib/util/seo"
import { isWinterType, typesOf, type WinterItem } from "@lib/util/winter"
import { HttpTypes } from "@medusajs/types"
import WinterCatalog from "@modules/winter/catalog"
import WinterHero from "@modules/winter/hero"

type Props = {
  params: Promise<{ countryCode: string }>
  searchParams: Promise<{ type?: string }>
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { countryCode } = await props.params
  const title = "Winter care"
  const description = "Moisturisers, body lotions, creams, hair oil and shampoos for the dry winter months. Original products at KeenCares, cash on delivery all over Bangladesh."
  const canonical = `${getBaseURL()}${publicPath(countryCode, "/winter")}`
  return { title, description, alternates: { canonical }, openGraph: { ...ogCommon(canonical), type: "website", title, description, images: [OG_IMAGE] } }
}

const inStock = (v: HttpTypes.StoreProductVariant) => !v.manage_inventory || !!v.allow_backorder || (v.inventory_quantity ?? 0) > 0

/** a shop product as the winter page needs it, plus its saving (for the hero's sale badge) */
function toItem(p: HttpTypes.StoreProduct): { item: WinterItem; saving: number } {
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
    },
    saving: sale ? Number(cheapestPrice!.percentage_diff) || 0 : 0,
  }
}

/**
 * Every product tagged `winter` (admin > Products > the product > Tags), laid out as the Figma "KeenCares — Winter Care" frames:
 * the blue hero, then the catalogue with its filters. The home page's Winter shelf and the menu's Winter pill link here;
 * `?type=body-lotions` (the hero's chips) opens it with that filter on.
 */
export default async function WinterPage(props: Props) {
  const { countryCode } = await props.params
  const { type } = await props.searchParams
  const tagId = (await getTagIds(["winter"])).winter
  if (!tagId) notFound()

  const products = await listProducts({ countryCode, queryParams: { tag_id: [tagId], limit: 100 } })
    .then(({ response }) => response.products)
    .catch(() => [] as HttpTypes.StoreProduct[])
  const rows = products.map(toItem)
  const sale = Math.round(Math.max(0, ...rows.map((r) => r.saving)))
  const initialType = isWinterType(type) ? type : undefined

  return (
    <div className="bg-white">
      <WinterHero countryCode={countryCode} sale={sale} />
      <WinterCatalog key={initialType ?? "all"} items={rows.map((r) => r.item)} initialType={initialType} />
    </div>
  )
}
