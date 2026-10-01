import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Image from "next/image"

export function orderStage(o: HttpTypes.StoreOrder) {
  const m: any = o.metadata || {}
  const f: any[] = (o as any).fulfillments || []
  if (o.status === "canceled" || m.kc_confirmation === "cancelled") return { label: "Cancelled", colour: "bg-blk-rose" }
  if (f.some((x) => x.delivered_at) || m.kc_courier?.status === "delivered") return { label: "Delivered", colour: "bg-blk-green text-white" }
  if (f.length || m.kc_courier) return { label: "On the way", colour: "bg-blk-sky" }
  if (m.kc_confirmation === "confirmed") return { label: "Confirmed", colour: "bg-blk-lime" }
  return { label: "Placed", colour: "bg-blk-sun" }
}

/** One order as a card: status, photos, total. */
export default function OrderRow({ order, index = 0 }: { order: HttpTypes.StoreOrder; index?: number }) {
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
          <span key={i.id} className="relative h-14 w-14 overflow-hidden rounded-2xl border-2 border-blk-ink bg-kc-mint" style={{ transform: `rotate(${(n - 1) * 6}deg)`, zIndex: 3 - n }}>
            {i.thumbnail && <Image src={i.thumbnail} alt="" fill sizes="56px" className="object-contain p-1 mix-blend-multiply" />}
          </span>
        ))}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[17px] font-black" data-testid="order-id" data-value={order.display_id}>#{order.display_id}</span>
          <span className={`rounded-full border-2 border-blk-ink px-2.5 py-0.5 text-[12px] font-black ${stage.colour}`}>{stage.label}</span>
        </div>
        <p className="mt-0.5 text-[13px] text-blk-ink/60" data-testid="order-created-date">
          {new Date(order.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })} · {count} item{count === 1 ? "" : "s"}
        </p>
      </div>
      <span className="text-right">
        <span className="block text-[17px] font-black" data-testid="order-amount">{convertToLocale({ amount: Number(order.total), currency_code: order.currency_code })}</span>
        <span className="text-[13px] font-bold text-blk-green group-hover:underline">Details →</span>
      </span>
    </LocalizedClientLink>
  )
}
