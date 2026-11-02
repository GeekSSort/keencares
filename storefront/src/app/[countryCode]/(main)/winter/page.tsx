import { Metadata } from "next"
import { notFound } from "next/navigation"
import { Suspense } from "react"

import { getTagIds } from "@lib/data/tags"
import { getT } from "@lib/i18n/server"
import { getBaseURL } from "@lib/util/env"
import { publicPath } from "@lib/util/country-path"
import { OG_IMAGE, ogCommon } from "@lib/util/seo"
import SkeletonProductGrid from "@modules/skeletons/templates/skeleton-product-grid"
import PaginatedProducts from "@modules/store/templates/paginated-products"

type Props = {
  params: Promise<{ countryCode: string }>
  searchParams: Promise<{ page?: string }>
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { countryCode } = await props.params
  const title = "Winter care"
  const description = "Moisturisers, body lotions, creams, hair oil and shampoos for the dry winter months. Original products at KeenCares, cash on delivery all over Bangladesh."
  const canonical = `${getBaseURL()}${publicPath(countryCode, "/winter")}`
  return { title, description, alternates: { canonical }, openGraph: { ...ogCommon(canonical), type: "website", title, description, images: [OG_IMAGE] } }
}

/** Every product tagged `winter` (admin > Products > the product > Tags). The home page's Winter shelf links here. */
export default async function WinterPage(props: Props) {
  const { countryCode } = await props.params
  const { page } = await props.searchParams
  const tagId = (await getTagIds(["winter"])).winter
  if (!tagId) notFound()
  const t = await getT()
  return (
    <div className="content-container py-6 small:py-10">
      <header className="mb-8">
        <h1 className="kc-shout text-[48px] leading-none small:text-[72px]">{t("Winter care", "শীতের যত্ন")}</h1>
        <p className="mt-3 max-w-2xl text-[16px] font-medium text-blk-ink/70 small:text-[18px]">
          {t("Moisturisers, lotions, creams and hair care for the dry season. Original products, cash on delivery.", "শুষ্ক মৌসুমের জন্য ময়েশ্চারাইজার, লোশন, ক্রিম ও হেয়ার কেয়ার। আসল পণ্য, ক্যাশ অন ডেলিভারি।")}
        </p>
      </header>
      <Suspense fallback={<SkeletonProductGrid numberOfProducts={8} />}>
        <PaginatedProducts sortBy="created_at" page={page ? parseInt(page) : 1} tagId={tagId} countryCode={countryCode} />
      </Suspense>
    </div>
  )
}
