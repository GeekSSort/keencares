import { listBundles } from "@lib/data/bundles"
import BundleCard from "@modules/bundles/components/bundle-card"
import Breadcrumbs from "@modules/common/components/breadcrumbs"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Icon } from "@modules/common/icons/kc-icons"
import { LargeTitle } from "@modules/mobile/list"
import { Metadata } from "next"

export const metadata: Metadata = {
  title: "Bundles & combo offers",
  description: "Save more when you buy supplements and care products together at KeenCares.",
}

export default async function BundlesPage(props: { params: Promise<{ countryCode: string }> }) {
  const { countryCode } = await props.params
  const bundles = await listBundles(countryCode)
  const best = bundles.reduce((m, b) => Math.max(m, b.saving_percent), 0)
  return (
    <>
      <LargeTitle title="Bundles" sub={`Handpicked combos at a lower price${best ? ` — save up to ${best}%` : ""}.`} />
      <section className="hidden border-b-2 border-blk-ink bg-blk-lime small:block">
        <div className="content-container py-10 small:py-16">
          <Breadcrumbs countryCode={countryCode} items={[{ label: "Bundles" }]} className="mb-6" />
          <h1 className="kc-shout text-[72px] small:text-[140px] leading-[0.85]">Bundles</h1>
          <p className="mt-4 max-w-xl text-[18px] font-medium">
            Handpicked combos at a lower price{best ? ` — save up to ${best}%` : ""}. One tap adds the whole set to your bag.
          </p>
        </div>
      </section>
      <div className="content-container pb-10 pt-3 small:py-16">
        {bundles.length ? (
          <div className="grid gap-4 small:grid-cols-2 small:gap-6 large:grid-cols-3">
            {bundles.map((b) => <BundleCard key={b.id} bundle={b} compact />)}
          </div>
        ) : (
          <div className="rounded-2xl bg-blk-paper px-6 py-12 text-center small:rounded-[32px] small:border-2 small:border-dashed small:border-blk-ink/30 small:bg-transparent small:p-14">
            <Icon name="gift" size={48} className="mx-auto" />
            <p className="kc-shout mt-2 text-[32px] small:text-[36px]">New bundles coming soon</p>
            <LocalizedClientLink href="/store" className="mt-6 inline-flex h-12 items-center rounded-full border-2 border-blk-ink bg-blk-ink px-6 font-bold text-white">Shop all products</LocalizedClientLink>
          </div>
        )}
      </div>
    </>
  )
}
