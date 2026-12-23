import { Metadata } from "next"

import { listBrands } from "@lib/data/brands"
import { getT } from "@lib/i18n/server"
import { groupBrands } from "@lib/util/brand-index"
import { publicPath } from "@lib/util/country-path"
import { getBaseURL } from "@lib/util/env"
import { jsonLd } from "@lib/util/json-ld"
import { OG_IMAGE, ogCommon } from "@lib/util/seo"
import Breadcrumbs from "@modules/common/components/breadcrumbs"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

export async function generateMetadata(props: { params: Promise<{ countryCode: string }> }): Promise<Metadata> {
  const { countryCode } = await props.params
  const title = "Original Health & Beauty Brands in Bangladesh"
  const description = "Shop by brand: original supplements, healthcare, beauty and baby care brands at KeenCares, with prices in BDT and cash on delivery all over Bangladesh."
  const canonical = `${getBaseURL()}${publicPath(countryCode, "/brands")}`
  return { title, description, alternates: { canonical }, openGraph: { ...ogCommon(canonical), type: "website", title, description, images: [OG_IMAGE] } }
}

/** Every brand the shop sells, A to Z: a page for people who shop by brand ("NOW Foods", "Olay") and a hub that links every brand page. */
export default async function BrandsPage(props: { params: Promise<{ countryCode: string }> }) {
  const { countryCode } = await props.params
  const t = await getT()
  const brands = await listBrands().catch(() => [])
  const groups = groupBrands(brands)

  const origin = getBaseURL().replace(/\/$/, "")
  const url = (path: string) => `${origin}${publicPath(countryCode, path)}`
  const ld = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Brands",
    url: url("/brands"),
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: brands.length,
      itemListElement: [...brands].sort((a, b) => b.count - a.count).slice(0, 50).map((b, n) => ({ "@type": "ListItem", position: n + 1, url: url(`/collections/${b.handle}`), name: b.title })),
    },
  }

  return (
    <div className="content-container py-6 small:py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(ld) }} />
      <Breadcrumbs countryCode={countryCode} items={[{ label: t("Brands", "ব্র্যান্ড"), href: "/brands" }]} className="mb-4" />
      <h1 className="kc-shout text-[40px] leading-none small:text-[64px]">{t("Shop by brand", "ব্র্যান্ড দেখে কিনুন")}</h1>
      <p className="mt-4 max-w-2xl text-[16px] text-blk-ink/80 small:text-[18px]">
        {t(
          "Original supplements, healthcare, beauty and baby care from the brands you know, with prices in BDT and cash on delivery all over Bangladesh.",
          "আপনার চেনা ব্র্যান্ডের অরিজিনাল সাপ্লিমেন্ট, হেলথকেয়ার, বিউটি ও বেবি কেয়ার পণ্য, দাম টাকায় এবং সারা দেশে ক্যাশ অন ডেলিভারি।",
        )}
      </p>

      {groups.length > 0 && (
        <nav aria-label={t("Jump to a letter", "অক্ষর বেছে নিন")} className="mt-6 flex flex-wrap gap-2">
          {groups.map((g) => (
            <a key={g.letter} href={`#brands-${g.letter === "#" ? "other" : g.letter}`} className="kc-hit inline-flex h-11 min-w-11 items-center justify-center rounded-full bg-blk-paper px-3 text-[16px] font-bold">
              {g.letter}
            </a>
          ))}
        </nav>
      )}

      <div className="mt-8 grid gap-10">
        {groups.map((g) => (
          <section key={g.letter} id={`brands-${g.letter === "#" ? "other" : g.letter}`} className="scroll-mt-32">
            <h2 className="kc-shout text-[28px] leading-none text-blk-leaf">{g.letter}</h2>
            <ul className="mt-4 grid grid-cols-1 gap-x-6 gap-y-1 xsmall:grid-cols-2 small:grid-cols-3 medium:grid-cols-4">
              {g.brands.map((b) => (
                <li key={b.handle}>
                  <LocalizedClientLink href={`/collections/${b.handle}`} className="flex min-h-11 items-center justify-between gap-3 rounded-xl px-3 text-[16px] font-medium hover:bg-blk-paper">
                    <span className="min-w-0 truncate">{b.title}</span>
                    <span className="shrink-0 text-[14px] text-blk-ink/70">{b.count}</span>
                  </LocalizedClientLink>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {groups.length === 0 && <p className="text-[16px] text-blk-ink/80">{t("Brands will appear here soon.", "ব্র্যান্ডের তালিকা শিগগিরই আসছে।")}</p>}
      </div>
    </div>
  )
}
