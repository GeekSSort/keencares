import { listBundles } from "@lib/data/bundles"
import { getT } from "@lib/i18n/server"
import BundleCard from "@modules/bundles/components/bundle-card"
import Breadcrumbs from "@modules/common/components/breadcrumbs"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Icon } from "@modules/common/icons/kc-icons"
import { LargeTitle } from "@modules/mobile/list"
import { Metadata } from "next"

export const metadata: Metadata = {
  title: "Bundles & combo offers",
  alternates: { canonical: `/${process.env.NEXT_PUBLIC_DEFAULT_REGION || "bd"}/bundles` },
  description: "Save more when you buy supplements and care products together at KeenCares.",
}

export default async function BundlesPage(props: { params: Promise<{ countryCode: string }> }) {
  const { countryCode } = await props.params
  const bundles = await listBundles(countryCode)
  const best = bundles.reduce((m, b) => Math.max(m, b.saving_percent), 0)
  const t = await getT()
  const title = t("Bundles", "কম্বো অফার")
  const sub = t(`Handpicked combos at a lower price${best ? ` - save up to ${best}%` : ""}.`, `বাছাই করা কম্বো, কম দামে${best ? ` - ${best}% পর্যন্ত ছাড়` : ""}।`)
  return (
    <>
      <LargeTitle title={title} sub={sub} />
      <section className="hidden border-b-2 border-blk-ink bg-blk-lime small:block">
        <div className="content-container py-10 small:py-16">
          <Breadcrumbs countryCode={countryCode} items={[{ label: title }]} className="mb-6" />
          {/* not an <h1>: the phone title above is the page's one <h1>; this is the same title for wide screens */}
          <p role="heading" aria-level={1} className="kc-shout text-[72px] small:text-[140px] leading-[0.85]">{title}</p>
          <p className="mt-4 max-w-xl text-[18px] font-medium">
            {sub} {t("One tap adds the whole set to your bag.", "এক ট্যাপে পুরো সেট ব্যাগে যোগ হবে।")}
          </p>
        </div>
      </section>
      <div className="content-container pb-10 pt-3 small:py-16">
        {bundles.length ? (
          <div className="grid gap-4 small:grid-cols-2 small:gap-6 large:grid-cols-3">
            {bundles.map((b) => <BundleCard key={b.id} bundle={b} compact />)}
          </div>
        ) : (
          <div className="rounded-[28px] border-2 border-dashed border-blk-ink/30 px-6 py-12 text-center small:rounded-[32px] small:p-14">
            <Icon name="gift" size={48} className="mx-auto" />
            <p className="kc-shout mt-2 text-[32px] small:text-[36px]">{t("New bundles coming soon", "নতুন কম্বো অফার আসছে")}</p>
            <LocalizedClientLink href="/store" className="mt-6 inline-flex h-12 items-center rounded-full border-2 border-blk-ink bg-blk-ink px-6 font-bold text-white">{t("Shop all products", "সব পণ্য দেখুন")}</LocalizedClientLink>
          </div>
        )}
      </div>
    </>
  )
}
