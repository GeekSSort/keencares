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
  try {
    const productCategory = await getCategoryByHandle(params.category)

    const n = Math.max(1, Number((await props.searchParams).page) || 1)
    const title = n > 1 ? `${productCategory.name}, page ${n}` : productCategory.name
    // a category's own description when it says enough; a one-liner is too thin for a search result
    const description =
      (productCategory.description || "").length >= 70
        ? productCategory.description
        : `Shop original ${productCategory.name} online in Bangladesh at KeenCares. ${productCategory.description ? productCategory.description + " " : ""}Cash on delivery all over the country.`

    const canonical = `${getBaseURL()}${publicPath(params.countryCode, `/categories/${params.category.join("/")}`)}${n > 1 ? `?page=${n}` : ""}`

    return {
      title,
      description,
      // page 2, 3... are real pages of their own, so crawlers can walk through them to every product
      alternates: { canonical },
      openGraph: { ...ogCommon(canonical), type: "website", title, description, images: [OG_IMAGE] },
    }
  } catch {
    notFound()
  }
}

export default async function CategoryPage(props: Props) {
  const searchParams = await props.searchParams
  const params = await props.params
  const { sortBy, page, brand } = searchParams

  const productCategory = await getCategoryByHandle(params.category)

  if (!productCategory) {
    notFound()
  }

  return (
    <CategoryTemplate
      category={productCategory}
      sortBy={sortBy}
      page={page}
      brand={brand}
      countryCode={params.countryCode}
    />
  )
}
