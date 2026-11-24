import { Metadata } from "next"

import { SortOptions } from "@modules/store/components/refinement-list/sort-products"
import StoreTemplate from "@modules/store/templates"
import { publicPath } from "@lib/util/country-path"

const DESCRIPTION =
  "Browse every product at KeenCares: original supplements, health care, beauty, baby care and medical devices, with cash on delivery all over Bangladesh."

type Params = {
  searchParams: Promise<{
    sortBy?: SortOptions
    page?: string
    q?: string
    brand?: string
  }>
  params: Promise<{
    countryCode: string
  }>
}

export async function generateMetadata(props: Params): Promise<Metadata> {
  const { countryCode } = await props.params
  return {
    title: "All products",
    description: DESCRIPTION,
    // the list has no pages (it loads as you scroll); sort and search variants point back here
    alternates: { canonical: publicPath(countryCode, "/store") },
  }
}

export default async function StorePage(props: Params) {
  const params = await props.params;
  const searchParams = await props.searchParams;
  const { sortBy, page, q, brand } = searchParams

  return (
    <StoreTemplate
      sortBy={sortBy}
      page={page}
      q={q}
      brand={brand}
      countryCode={params.countryCode}
    />
  )
}
