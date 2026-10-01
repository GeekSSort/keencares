import { getConfirmation } from "@lib/data/kc"
import ConfirmOrder from "@modules/kc/confirm-order"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Metadata } from "next"

export const metadata: Metadata = { title: "Confirm your order", robots: { index: false } }

export default async function ConfirmPage(props: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ t?: string }>
}) {
  const { id } = await props.params
  const { t = "" } = await props.searchParams
  const order = t ? await getConfirmation(id, t) : null

  if (!order) {
    return (
      <section className="content-container py-24 text-center">
        <p className="kc-shout text-[56px] small:text-[96px] text-blk-green">Link expired</p>
        <p className="mx-auto mt-4 max-w-md text-[17px] text-blk-ink/75">
          This confirmation link isn&apos;t valid. If you placed an order, we&apos;ll call you to confirm it.
        </p>
        <LocalizedClientLink href="/" className="mt-8 inline-flex h-12 items-center rounded-full border-2 border-blk-ink bg-blk-lime px-6 font-bold text-blk-ink transition-transform hover:-translate-y-0.5">
          Back to the shop
        </LocalizedClientLink>
      </section>
    )
  }
  return <ConfirmOrder initial={order} token={t} />
}
