import { getT } from "@lib/i18n/server"
import { getConfirmation } from "@lib/data/kc"
import ConfirmOrder from "@modules/kc/confirm-order"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Metadata } from "next"

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getT())("Confirm your order", "অর্ডার নিশ্চিত করুন"), robots: { index: false } })

export default async function ConfirmPage(props: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ t?: string }>
}) {
  const { id } = await props.params
  const { t = "" } = await props.searchParams
  const order = t ? await getConfirmation(id, t) : null

  if (!order) {
    const tr = await getT()
    return (
      <section className="content-container py-24 text-center">
        <p className="kc-shout text-[56px] small:text-[96px] text-blk-leaf">{tr("Link expired", "লিংকটি আর কাজ করছে না")}</p>
        <p className="mx-auto mt-4 max-w-md text-[16px] text-blk-ink/75">
          {tr("This confirmation link isn't valid. If you placed an order, we'll call you to confirm it.", "এই লিংকটি সঠিক নয়। অর্ডার করে থাকলে আমরা ফোন করে নিশ্চিত করে নেব।")}
        </p>
        <LocalizedClientLink href="/" className="mt-8 inline-flex h-12 items-center rounded-full border-2 border-blk-ink bg-blk-lime px-6 font-bold text-blk-ink transition-transform hover:-translate-y-0.5">
          {tr("Back to the shop", "শপে ফিরে যান")}
        </LocalizedClientLink>
      </section>
    )
  }
  return (
    <div data-private data-clarity-mask="true">
      <ConfirmOrder initial={order} token={t} />
    </div>
  )
}
