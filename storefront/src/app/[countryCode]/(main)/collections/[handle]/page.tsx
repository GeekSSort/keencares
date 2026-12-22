import { Metadata } from "next"
import { notFound } from "next/navigation"

import { getCollectionByHandle } from "@lib/data/collections"
import { StoreCollection, StoreRegion } from "@medusajs/types"
import CollectionTemplate from "@modules/collections/templates"
import { SortOptions } from "@modules/store/components/refinement-list/sort-products"
import { publicPath } from "@lib/util/country-path"
import { listProducts } from "@lib/data/products"
import { getBaseURL } from "@lib/util/env"
import { collectionLd } from "@lib/util/collection-ld"
import { jsonLd } from "@lib/util/json-ld"

type Props = {
  params: Promise<{ handle: string; countryCode: string }>
  searchParams: Promise<{
    page?: string
    sortBy?: SortOptions
  }>
}

export const PRODUCT_LIMIT = 12

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params
  const collection = await getCollectionByHandle(params.handle)

  if (!collection) {
    notFound()
  }

  // how many products the brand holds, for the description under the result (one cheap read; the page reads the same list)
  const count = await listProducts({ countryCode: params.countryCode, queryParams: { collection_id: [collection.id], limit: 1 } }).then(({ response }) => response.count).catch(() => 0)
  const metadata = {
    // the site's title template adds "| KeenCares"; "Price in Bangladesh" is the phrase shoppers type
    title: `${collection.title} Products Price in Bangladesh`,
    description: `Buy original ${collection.title} products online in Bangladesh${count ? `: ${count} product${count === 1 ? "" : "s"} with prices in BDT` : ""}. Cash on delivery all over the country.`,
    alternates: { canonical: publicPath(params.countryCode, `/collections/${params.handle}`) },
  } as Metadata

  return metadata
}

export default async function CollectionPage(props: Props) {
  const searchParams = await props.searchParams
  const params = await props.params
  const { sortBy, page } = searchParams

  const collection = await getCollectionByHandle(params.handle).then(
    (collection: StoreCollection) => collection
  )

  if (!collection) {
    notFound()
  }

  // search engines: the page is a list of products (the first 24 are named; the sitemap reaches the rest)
  const named = await listProducts({ countryCode: params.countryCode, queryParams: { collection_id: [collection.id], limit: 24 } })
    .then(({ response }) => response)
    .catch(() => ({ products: [], count: 0 }))
  const origin = getBaseURL().replace(/\/$/, "")
  const url = (path: string) => `${origin}${publicPath(params.countryCode, path)}`
  const ld = collectionLd({
    name: collection.title,
    description: `Original ${collection.title} products at KeenCares, with cash on delivery all over Bangladesh.`,
    pageUrl: url(`/collections/${params.handle}`),
    url,
    items: named.products.map((p) => ({ handle: p.handle, title: p.title })),
    total: named.count,
    crumbs: [{ name: "Home", url: url("/") }, { name: collection.title, url: url(`/collections/${params.handle}`) }],
  })

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(ld) }} />
      <CollectionTemplate
        collection={collection}
        page={page}
        sortBy={sortBy}
        countryCode={params.countryCode}
      />
    </>
  )
}
