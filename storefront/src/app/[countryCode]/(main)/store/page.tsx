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
  const { page } = await props.searchParams
  const n = Math.max(1, Number(page) || 1)
  return {
    title: n > 1 ? `All products, page ${n}` : "All products",
    description: DESCRIPTION,
    // page 2, 3... are real pages of their own; sort and search variants are not, so they point back here
    alternates: { canonical: `${publicPath(countryCode, "/store")}${n > 1 ? `?page=${n}` : ""}` },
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
