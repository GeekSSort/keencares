import { Metadata } from "next"
import { notFound } from "next/navigation"

import { getCategoryByHandle } from "@lib/data/categories"
import { getBaseURL } from "@lib/util/env"
import { StoreRegion } from "@medusajs/types"
import CategoryTemplate from "@modules/categories/templates"
import { SortOptions } from "@modules/store/components/refinement-list/sort-products"
import { publicPath } from "@lib/util/country-path"
import { OG_IMAGE, ogCommon } from "@lib/util/seo"

type Props = {
  params: Promise<{ category: string[]; countryCode: string }>
  searchParams: Promise<{
    sortBy?: SortOptions
    page?: string
    brand?: string
  }>
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params
  // A failed lookup (the backend is down) must not look like a missing category: this used to be a try/catch around the whole function that
  // answered 404, so an outage made every category page a 404 that a search engine could drop. Now a failure throws (an error page, never
  // cached) and only a lookup that succeeded and found nothing is a 404.
  const productCategory = await getCategoryByHandle(params.category)
  if (!productCategory) notFound()

  const title = `Buy ${productCategory.name} Online in Bangladesh`
  // a category's own description when it says enough; a one-liner is too thin for a search result
  const description =
    (productCategory.description || "").length >= 70
      ? productCategory.description
      : `Shop original ${productCategory.name} online in Bangladesh at KeenCares. ${productCategory.description ? productCategory.description + " " : ""}Cash on delivery all over the country.`

  const canonical = `${getBaseURL()}${publicPath(params.countryCode, `/categories/${params.category.join("/")}`)}`

  return {
    title,
    description,
    // the list has no pages: it loads as the shopper scrolls
    alternates: { canonical },
    openGraph: { ...ogCommon(canonical), type: "website", title, description, images: [OG_IMAGE] },
  }
}

export default async function CategoryPage(props: Props) {
  const searchParams = await props.searchParams
  const params = await props.params
  const { sortBy, brand } = searchParams

  const productCategory = await getCategoryByHandle(params.category)

  if (!productCategory) {
    notFound()
  }

  return (
    <CategoryTemplate
      category={productCategory}
      sortBy={sortBy}
      brand={brand}
      countryCode={params.countryCode}
    />
  )
}
