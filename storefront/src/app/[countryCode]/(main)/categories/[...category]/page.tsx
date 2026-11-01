import { Metadata } from "next"
import { notFound } from "next/navigation"

import { getCategoryByHandle, listCategories } from "@lib/data/categories"
import { listRegions } from "@lib/data/regions"
import { getBaseURL } from "@lib/util/env"
import { StoreRegion } from "@medusajs/types"
import CategoryTemplate from "@modules/categories/templates"
import { SortOptions } from "@modules/store/components/refinement-list/sort-products"
import { publicPath } from "@lib/util/country-path"

type Props = {
  params: Promise<{ category: string[]; countryCode: string }>
  searchParams: Promise<{
    sortBy?: SortOptions
    page?: string
    brand?: string
  }>
}

export async function generateStaticParams() {
  // Tolerate a backend that is down at build time: return no params so these pages render on
  // demand instead of failing the build.
  try {
    const product_categories = await listCategories()

    if (!product_categories) {
      return []
    }

    const countryCodes = await listRegions().then((regions: StoreRegion[]) =>
      regions?.map((r) => r.countries?.map((c) => c.iso_2)).flat()
    )

    const categoryHandles = product_categories.map(
      (category: any) => category.handle
    )

    const staticParams = countryCodes
      ?.map((countryCode: string | undefined) =>
        categoryHandles.map((handle: any) => ({
          countryCode,
          category: [handle],
        }))
      )
      .flat()

    return staticParams
  } catch (error) {
    console.error(
      `Failed to generate static paths for category pages: ${
        error instanceof Error ? error.message : "Unknown error"
      }.`
    )
    return []
  }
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

    return {
      title,
      description,
      alternates: {
        // page 2, 3... are real pages of their own, so crawlers can walk through them to every product
        canonical: `${getBaseURL()}${publicPath(params.countryCode, `/categories/${params.category.join("/")}`)}${n > 1 ? `?page=${n}` : ""}`,
      },
      openGraph: { title, description },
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
