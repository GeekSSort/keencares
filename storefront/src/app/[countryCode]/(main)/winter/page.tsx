import { Metadata } from "next"
import { notFound } from "next/navigation"
import { Suspense } from "react"

import { listCollections } from "@lib/data/collections"
import { listProducts } from "@lib/data/products"
import { getTagIds } from "@lib/data/tags"
import { getT } from "@lib/i18n/server"
import { themeFor } from "@lib/util/category-theme"
import { publicPath } from "@lib/util/country-path"
import { getBaseURL } from "@lib/util/env"
import { OG_IMAGE, ogCommon } from "@lib/util/seo"
import Breadcrumbs from "@modules/common/components/breadcrumbs"
import { LargeTitle } from "@modules/mobile/list"
import SkeletonProductGrid from "@modules/skeletons/templates/skeleton-product-grid"
import RefinementList from "@modules/store/components/refinement-list"
import MobileSortBar from "@modules/store/components/refinement-list/mobile-sort-bar"
import { SortOptions } from "@modules/store/components/refinement-list/sort-products"
import PaginatedProducts from "@modules/store/templates/paginated-products"

type Props = {
  params: Promise<{ countryCode: string }>
  searchParams: Promise<{ sortBy?: SortOptions; page?: string; brand?: string }>
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { countryCode } = await props.params
  const title = "Winter care"
  const description = "Moisturisers, body lotions, creams, hair oil and shampoos for the dry winter months. Original products at KeenCares, cash on delivery all over Bangladesh."
  const canonical = `${getBaseURL()}${publicPath(countryCode, "/winter")}`
  return { title, description, alternates: { canonical }, openGraph: { ...ogCommon(canonical), type: "website", title, description, images: [OG_IMAGE] } }
}

/**
 * Every product tagged `winter` (admin > Products > the product > Tags). The home page's Winter shelf links here.
 * Laid out like a category page (`modules/categories/templates`): the phone large title, the colour banner on wide screens,
 * sort and brand filters, then the products. The banner is the brand green of the home page's Winter shelf.
 */
export default async function WinterPage(props: Props) {
  const { countryCode } = await props.params
  const { sortBy, page, brand } = await props.searchParams
  const tagId = (await getTagIds(["winter"])).winter
  if (!tagId) notFound()
  const t = await getT()
  const sort = sortBy || "created_at"
  const theme = themeFor("supplements")
  const title = t("Winter care", "শীতের যত্ন")
  const crumbs = [{ label: title, href: "/winter" }]

  const count = await listProducts({ countryCode, queryParams: { tag_id: [tagId], limit: 1, fields: "id" } })
    .then(({ response }) => response.count)
    .catch(() => null)
  // brands that actually have winter products
  const brands = await listProducts({ countryCode, queryParams: { tag_id: [tagId], limit: 100, fields: "id,*collection" } })
    .then(({ response }) => {
      const seen = new Map<string, string>()
      response.products.forEach((p) => p.collection && seen.set(p.collection.handle, p.collection.title))
      return Array.from(seen, ([handle, title]) => ({ handle, title })).sort((a, b) => a.title.localeCompare(b.title))
    })
    .catch(() => [])
  const activeBrand = brands.length ? await listCollections({ fields: "id,handle", limit: "100" }).then(({ collections }) => collections.find((c) => c.handle === brand)).catch(() => undefined) : undefined

  return (
    <>
      <div className="content-container pt-3 small:hidden [&_ol]:justify-center">
        <Breadcrumbs countryCode={countryCode} items={crumbs} />
      </div>
      {/* Phone: large title (the top bar has the back button) */}
      <LargeTitle title={title} sub={count != null ? t(`${count} ${count === 1 ? "product" : "products"}`, `${count}টি পণ্য`) : undefined} />
      {/* Desktop: colour-block banner */}
      <section className="hidden border-b-2 border-blk-ink small:block" style={{ background: theme.bg, color: theme.fg }}>
        <div className="content-container py-12 small:py-16">
          <Breadcrumbs schema={false} className="mb-3 !text-inherit [&_[aria-current]]:!text-inherit [&_a:hover]:!text-inherit" countryCode={countryCode} items={crumbs} />
          {/* not an <h1>: the phone title above is the page's one <h1>; this is the same title for wide screens */}
          <p role="heading" aria-level={1} className="kc-shout text-[64px] small:text-[128px] motion-safe:animate-kc-fade-up">
            {title}
          </p>
          <p className="mt-4 max-w-prose text-[16px] font-medium">
            {t("Moisturisers, lotions, creams and hair care for the dry season. Original products, cash on delivery.", "শুষ্ক মৌসুমের জন্য ময়েশ্চারাইজার, লোশন, ক্রিম ও হেয়ার কেয়ার। আসল পণ্য, ক্যাশ অন ডেলিভারি।")}
          </p>
        </div>
      </section>
      <div className="content-container flex flex-col pb-6 small:flex-row small:items-start small:py-6">
        <MobileSortBar sortBy={sort} links={[]} brands={brands} activeBrand={activeBrand?.handle} />
        <RefinementList sortBy={sort} brands={brands} activeBrand={activeBrand?.handle} data-testid="sort-by-container" />
        <div className="w-full">
          <Suspense fallback={<SkeletonProductGrid numberOfProducts={8} />}>
            <PaginatedProducts sortBy={sort} page={page ? parseInt(page) : 1} tagId={tagId} collectionId={activeBrand?.id} countryCode={countryCode} />
          </Suspense>
        </div>
      </div>
    </>
  )
}
