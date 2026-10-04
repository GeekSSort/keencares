import Breadcrumbs from "@modules/common/components/breadcrumbs"
import TrackForm from "@modules/kc/track-form"
import { LargeTitle } from "@modules/mobile/list"
import { Metadata } from "next"

export const metadata: Metadata = { title: "Track your order", description: "Check where your KeenCares order is with your phone number and order number.", robots: { index: false, follow: false }, }

export default async function TrackPage(props: { params: Promise<{ countryCode: string }>; searchParams: Promise<{ phone?: string; order?: string }> }) {
  const { countryCode } = await props.params
  const { phone, order } = await props.searchParams
  return (
    <div className="min-h-[70dvh] bg-blk-paper pb-10 dark:bg-transparent small:min-h-0 small:bg-transparent small:pb-0">
      <LargeTitle title="Track order" sub="Use the mobile number you ordered with and the order number from your SMS." />
      <section className="hidden border-b-2 border-blk-ink bg-blk-paper small:block">
        <div className="content-container py-10 small:py-14">
          <Breadcrumbs countryCode={countryCode} items={[{ label: "Track order" }]} className="mb-5" />
          {/* not an <h1>: the phone title above is the page's one <h1>; this is the same title for wide screens */}
          <p role="heading" aria-level={1} className="kc-shout text-[64px] small:text-[120px] leading-[0.85]">Track order</p>
          <p className="mt-3 max-w-lg text-[16px] font-medium">Enter the mobile number you ordered with and your order number (it&apos;s in your SMS).</p>
        </div>
      </section>
      <div className="content-container pt-3 small:py-10">
        <TrackForm initial={{ phone, order }} />
      </div>
    </div>
  )
}
