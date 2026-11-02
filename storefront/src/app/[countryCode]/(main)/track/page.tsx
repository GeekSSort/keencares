import { getT } from "@lib/i18n/server"
import Breadcrumbs from "@modules/common/components/breadcrumbs"
import TrackForm from "@modules/kc/track-form"
import { LargeTitle } from "@modules/mobile/list"
import { Metadata } from "next"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("Track your order", "অর্ডার ট্র্যাক করুন"), description: t("Check where your KeenCares order is with your phone number and order number.", "মোবাইল নম্বর ও অর্ডার নম্বর দিয়ে দেখুন আপনার KeenCares অর্ডার কোথায় আছে।"), robots: { index: false, follow: false } }
}

export default async function TrackPage(props: { params: Promise<{ countryCode: string }>; searchParams: Promise<{ phone?: string; order?: string }> }) {
  const { countryCode } = await props.params
  const { phone, order } = await props.searchParams
  const t = await getT()
  const title = t("Track order", "অর্ডার ট্র্যাক")
  return (
    <div className="min-h-[70dvh] bg-blk-paper pb-10 dark:bg-transparent small:min-h-0 small:bg-transparent small:pb-0">
      <LargeTitle title={title} sub={t("Use the mobile number you ordered with and your order number.", "যে মোবাইল নম্বরে অর্ডার করেছেন সেটি আর আপনার অর্ডার নম্বর দিন।")} />
      <section className="hidden border-b-2 border-blk-ink bg-blk-paper small:block">
        <div className="content-container py-10 small:py-14">
          <Breadcrumbs countryCode={countryCode} items={[{ label: title, href: "/track" }]} className="mb-5" />
          {/* not an <h1>: the phone title above is the page's one <h1>; this is the same title for wide screens */}
          <p role="heading" aria-level={1} className="kc-shout text-[64px] small:text-[120px] leading-[0.85]">{title}</p>
          <p className="mt-3 max-w-lg text-[16px] font-medium">{t("Enter the mobile number you ordered with and your order number (shown on your order confirmation).", "যে মোবাইল নম্বরে অর্ডার করেছেন সেটি আর অর্ডার নম্বর দিন (অর্ডার কনফার্মেশনে পাবেন)।")}</p>
        </div>
      </section>
      <div className="content-container pt-3 small:py-10">
        <TrackForm initial={{ phone, order }} />
      </div>
    </div>
  )
}
