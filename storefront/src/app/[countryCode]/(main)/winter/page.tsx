import { Metadata } from "next"
import { notFound } from "next/navigation"

import { listProducts } from "@lib/data/products"
import { getTagIds } from "@lib/data/tags"
import { publicPath } from "@lib/util/country-path"
import { getBaseURL } from "@lib/util/env"
import { toCatalogItem } from "@lib/util/catalog-item"
import { collectionLd } from "@lib/util/collection-ld"
import { jsonLd } from "@lib/util/json-ld"
import { OG_IMAGE, ogCommon } from "@lib/util/seo"
import { isWinterType, typesOf } from "@lib/util/winter"
import { HttpTypes } from "@medusajs/types"
import { getDisplay } from "@lib/data/kc"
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

/**
 * Every product tagged `winter` (admin > Products > the product > Tags), laid out as the Figma "KeenCares — Winter Care" frames:
 * the blue hero, then the catalogue with its filters. The home page's Winter shelf and the menu's Winter pill link here;
 * `?type=body-lotions` (the hero's chips) opens it with that filter on.
 */
export default async function WinterPage(props: Props) {
  const { countryCode } = await props.params
  const { type } = await props.searchParams
  const displayP = getDisplay() // cached a minute; never rejects
  const tagId = (await getTagIds(["winter"])).winter
  if (!tagId) notFound()

  const products = await listProducts({ countryCode, queryParams: { tag_id: [tagId], limit: 100 } })
    .then(({ response }) => response.products)
    .catch(() => [] as HttpTypes.StoreProduct[])
  const rows = products.map((p) => toCatalogItem(p, typesOf))
  const sale = Math.round(Math.max(0, ...rows.map((r) => r.saving)))
  const initialType = isWinterType(type) ? type : undefined

  const display = await displayP
  // search engines: the page is a list of products (the first 24 are named; the sitemap reaches the rest)
  const origin = getBaseURL().replace(/\/$/, "")
  const url = (path: string) => `${origin}${publicPath(countryCode, path)}`
  const ld = collectionLd({
    name: "Winter care",
    description: "Moisturisers, body lotions, creams, hair oil and shampoos for the dry winter months, original, with cash on delivery all over Bangladesh.",
    pageUrl: url("/winter"),
    url,
    items: rows.map((r) => r.item),
    crumbs: [], // the hero (modules/winter/hero.tsx) already writes the breadcrumb markup
  })
  return (
    <div className="bg-white">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(ld) }} />
      <WinterHero countryCode={countryCode} sale={sale} />
      <WinterCatalog key={initialType ?? "all"} items={rows.map((r) => r.item)} initialType={initialType} mark={display.photo_mark} />
    </div>
  )
}
