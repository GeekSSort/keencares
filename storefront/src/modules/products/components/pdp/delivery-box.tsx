import { SITE } from "@lib/site"
import { Icon } from "@modules/common/icons/kc-icons"
import { ListGroup, ListRow } from "@modules/mobile/list"
/** Delivery promise: fee, estimated arrival dates (Dhaka time) and the free-delivery threshold. */
const FREE_OVER = Number(process.env.NEXT_PUBLIC_FREE_DELIVERY_OVER || 0)
const INSIDE = Number(process.env.NEXT_PUBLIC_INSIDE_DHAKA_FEE || 70)
const OUTSIDE = Number(process.env.NEXT_PUBLIC_OUTSIDE_DHAKA_FEE || 130)

function arrival(minDays: number, maxDays: number, short = false) {
  const now = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Dhaka" }))
  // orders after 5pm ship next day
  const start = new Date(now)
  if (now.getHours() >= 17) start.setDate(start.getDate() + 1)
  const fmt = (d: Date) => d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })
  const a = new Date(start); a.setDate(a.getDate() + minDays)
  const b = new Date(start); b.setDate(b.getDate() + maxDays)
  if (!short) return minDays === maxDays ? fmt(a) : `${fmt(a)} - ${fmt(b)}`
  // phones: "5-6 Oct" (or "30 Sep - 2 Oct"), short enough to share a line with the place and the fee
  const dm = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short" })
  if (minDays === maxDays) return dm(a)
  return a.getMonth() === b.getMonth() ? `${a.getDate()}-${dm(b)}` : `${dm(a)} - ${dm(b)}`
}

export default function DeliveryBox({ price, online = "" }: { price?: number; /** online payment methods switched on, e.g. "bKash & card" */ online?: string }) {
  const free = FREE_OVER > 0 && price !== undefined && price >= FREE_OVER
  const rows = [
    { where: "Inside Dhaka", fee: INSIDE, when: arrival(...SITE.delivery.insideDays) },
    { where: "Outside Dhaka", fee: OUTSIDE, when: arrival(...SITE.delivery.outsideDays) },
  ]
  const fee = (n: number) =>
    free ? (
      <>
        <s className="mr-1 text-blk-ink/70">৳{n}</s>
        <span className="font-semibold text-blk-leaf">Free</span>
      </>
    ) : (
      `৳${n}`
    )
  return (
    <>
      {/* phones: inset grouped list */}
      <ListGroup
        className="small:hidden [&>div]:bg-blk-paper"
        title="Delivery"
        footer={FREE_OVER > 0 ? (free ? "This item ships free." : `Free delivery on orders over ৳${FREE_OVER.toLocaleString("en-IN")}.`) : undefined}
      >
        <ListRow icon="truck" tint="bg-blk-green text-white" title="Inside Dhaka" value={<>{arrival(...SITE.delivery.insideDays, true)} · {fee(INSIDE)}</>} />
        <ListRow icon="pin" tint="bg-blk-lime text-blk-ink" title="Outside Dhaka" value={<>{arrival(...SITE.delivery.outsideDays, true)} · {fee(OUTSIDE)}</>} />
        <ListRow icon="cash" tint="bg-blk-lime text-blk-ink" title="Cash on delivery" value={online ? `or ${online}` : undefined} />
        <ListRow icon="box" tint="bg-blk-green text-white" title="Check before you pay" />
        <ListRow icon="return" tint="bg-blk-lime text-blk-ink" title="Easy returns" value={`within ${SITE.returns.requestDays} days`} />
      </ListGroup>
    <div className="hidden overflow-hidden rounded-3xl border-2 border-blk-ink bg-white small:block">
      <div className="kc-light flex items-center justify-between bg-blk-ink px-5 py-3 text-white">
        <p className="inline-flex items-center gap-2 text-[16px] font-bold"><Icon name="truck" size={18} className="shrink-0" />Delivery</p>
        {FREE_OVER > 0 && (
          <p className={`text-[14px] font-bold ${free ? "text-blk-lime" : "text-white/80"}`}>
            {free ? "This item ships free!" : `Free over ৳${FREE_OVER.toLocaleString("en-IN")}`}
          </p>
        )}
      </div>
      <ul className="divide-y-2 divide-dashed divide-blk-ink/10">
        {rows.map((r) => (
          <li key={r.where} className="flex items-center justify-between gap-3 px-5 py-3 text-[16px]">
            <span className="font-bold">{r.where}</span>
            <span className="text-right text-blk-ink/70">
              Arrives <span className="font-bold text-blk-ink">{r.when}</span>
              <span className="ml-2 rounded-full bg-blk-paper px-2 py-0.5 text-[14px] font-bold text-blk-ink">
                {free ? <><s className="text-blk-ink/70">৳{r.fee}</s> Free</> : `৳${r.fee}`}
              </span>
            </span>
          </li>
        ))}
      </ul>
      <div className="grid grid-cols-3 border-t-2 border-blk-ink text-center text-[12px] font-bold leading-tight">
        <span className="flex items-center justify-center gap-1.5 bg-blk-lime px-2 py-3"><Icon name="check" size={16} className="shrink-0" />100% original</span>
        <span className="flex items-center justify-center gap-1.5 border-x-2 border-blk-ink bg-blk-paper px-2 py-3"><Icon name="cash" size={16} className="shrink-0" />Cash on delivery</span>
        <span className="flex items-center justify-center gap-1.5 bg-blk-paper px-2 py-3"><Icon name={online ? "mobile" : "box"} size={16} className="shrink-0" />{online || "Check before you pay"}</span>
      </div>
    </div>
    </>
  )
}
