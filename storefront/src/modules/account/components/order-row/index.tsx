import { T } from "@lib/i18n"
import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Image from "next/image"

export function orderStage(o: HttpTypes.StoreOrder) {
  const m: any = o.metadata || {}
  const f: any[] = (o as any).fulfillments || []
  if (o.status === "canceled" || m.kc_confirmation === "cancelled") return { label: "Cancelled", colour: "kc-light bg-red-100" }
  if (f.some((x) => x.delivered_at) || m.kc_courier?.status === "delivered") return { label: "Delivered", colour: "bg-blk-green text-white" }
  if (f.length || m.kc_courier) return { label: "On the way", colour: "bg-blk-ink text-white" }
  if (m.kc_confirmation === "confirmed") return { label: "Confirmed", colour: "bg-blk-lime" }
  return { label: "Placed", colour: "bg-blk-paper" }
}

/** orderStage().label is also a key other code compares against, so it stays English; this is the text to show. */
export const stageLabel = (label: string, t: T) =>
  ({
    Cancelled: t("Cancelled", "বাতিল"),
    Delivered: t("Delivered", "ডেলিভারি হয়েছে"),
    "On the way": t("On the way", "পথে আছে"),
    Confirmed: t("Confirmed", "কনফার্ম হয়েছে"),
    Placed: t("Placed", "অর্ডার হয়েছে"),
  })[label] || label

/** "5 Oct 2026 · 2 items" */
const dateAndCount = (order: HttpTypes.StoreOrder, count: number, t: T) =>
  `${new Date(order.created_at).toLocaleDateString(t("en-GB", "bn-BD-u-nu-latn"), { day: "numeric", month: "short", year: "numeric" })} · ${t(`${count} item${count === 1 ? "" : "s"}`, `${count}টি পণ্য`)}`

/** One order as a card: status, photos, total. `t` comes from the page (this file has no language of its own). */
export default function OrderRow({ order, index = 0, t }: { order: HttpTypes.StoreOrder; index?: number; t: T }) {
  const stage = orderStage(order)
  const items = order.items || []
  const count = items.reduce((n, i) => n + Number(i.quantity), 0)
  return (
    <LocalizedClientLink
      href={`/account/orders/details/${order.id}`}
      className="group flex items-center gap-4 rounded-[24px] border-2 border-blk-ink bg-white p-4 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[4px_4px_0_rgb(var(--kc-shadow))] motion-safe:animate-kc-fade-up"
      style={{ animationDelay: `${index * 60}ms` }}
      data-testid="order-wrapper"
      data-value={order.id}
    >
      <div className="flex -space-x-4">
        {items.slice(0, 3).map((i, n) => (
          <span key={i.id} className="relative h-14 w-14 overflow-hidden rounded-2xl border-2 border-blk-ink bg-blk-photo" style={{ transform: `rotate(${(n - 1) * 6}deg)`, zIndex: 3 - n }}>
            {i.thumbnail && <Image src={i.thumbnail} alt="" fill sizes="56px" className="object-contain p-1 mix-blend-multiply" />}
          </span>
        ))}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[16px] font-black" data-testid="order-id" data-value={order.display_id}>#{order.display_id}</span>
          <span className={`rounded-full border-2 border-blk-ink px-2.5 py-0.5 text-[12px] font-black ${stage.colour}`}>{stageLabel(stage.label, t)}</span>
        </div>
        <p className="mt-0.5 text-[14px] text-blk-ink/70" data-testid="order-created-date">
          {dateAndCount(order, count, t)}
        </p>
      </div>
      <span className="text-right">
        <span className="block text-[16px] font-black" data-testid="order-amount">{convertToLocale({ amount: Number(order.total), currency_code: order.currency_code })}</span>
        <span className="text-[14px] font-bold text-blk-leaf group-hover:underline">{t("Details →", "বিস্তারিত →")}</span>
      </span>
    </LocalizedClientLink>
  )
}

/** Phones: one order as an inset-grouped list row (photo, number + status, date, total). */
export function OrderListRow({ order, t }: { order: HttpTypes.StoreOrder; t: T }) {
  const stage = orderStage(order)
  const items = order.items || []
  const count = items.reduce((n, i) => n + Number(i.quantity), 0)
  const first = items[0]
  return (
    <LocalizedClientLink href={`/account/orders/details/${order.id}`} className="flex min-h-[72px] items-center gap-3 px-4 py-3 transition-colors active:bg-blk-paper">
      <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-blk-photo">
        {first?.thumbnail && <Image src={first.thumbnail} alt="" fill sizes="48px" className="object-contain p-1 mix-blend-multiply" />}
        {items.length > 1 && <span className="absolute bottom-0.5 right-0.5 rounded-full bg-blk-ink/80 px-1.5 text-[12px] font-bold leading-[16px] text-white">+{items.length - 1}</span>}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="text-[16px] font-semibold">{t("Order", "অর্ডার")} #{order.display_id}</span>
          <span className={`rounded-full px-2 py-px text-[12px] font-bold ${stage.colour}`}>{stageLabel(stage.label, t)}</span>
        </span>
        <span className="mt-0.5 block text-[14px] text-blk-ink/70">
          {dateAndCount(order, count, t)}
        </span>
      </span>
      <span className="shrink-0 text-[16px] font-semibold">{convertToLocale({ amount: Number(order.total), currency_code: order.currency_code })}</span>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-blk-ink/70" aria-hidden><path d="M9 6l6 6-6 6" /></svg>
    </LocalizedClientLink>
  )
}
