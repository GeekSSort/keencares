import { SITE } from "@lib/site"
/** Delivery promise: fee, estimated arrival dates (Dhaka time) and the free-delivery threshold. */
const FREE_OVER = Number(process.env.NEXT_PUBLIC_FREE_DELIVERY_OVER || 0)
const INSIDE = Number(process.env.NEXT_PUBLIC_INSIDE_DHAKA_FEE || 70)
const OUTSIDE = Number(process.env.NEXT_PUBLIC_OUTSIDE_DHAKA_FEE || 130)

function arrival(minDays: number, maxDays: number) {
  const now = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Dhaka" }))
  // orders after 5pm ship next day
  const start = new Date(now)
  if (now.getHours() >= 17) start.setDate(start.getDate() + 1)
  const fmt = (d: Date) => d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })
  const a = new Date(start); a.setDate(a.getDate() + minDays)
  const b = new Date(start); b.setDate(b.getDate() + maxDays)
  return minDays === maxDays ? fmt(a) : `${fmt(a)} – ${fmt(b)}`
}

export default function DeliveryBox({ price }: { price?: number }) {
  const free = FREE_OVER > 0 && price !== undefined && price >= FREE_OVER
  const rows = [
    { where: "Inside Dhaka", fee: INSIDE, when: arrival(...SITE.delivery.insideDays) },
    { where: "Outside Dhaka", fee: OUTSIDE, when: arrival(...SITE.delivery.outsideDays) },
  ]
  return (
    <div className="overflow-hidden rounded-3xl border-2 border-blk-ink bg-white">
      <div className="flex items-center justify-between bg-blk-ink px-5 py-3 text-white">
        <p className="text-[15px] font-bold">🚚 Delivery</p>
        {FREE_OVER > 0 && (
          <p className={`text-[13px] font-bold ${free ? "text-blk-lime" : "text-white/80"}`}>
            {free ? "This item ships free!" : `Free over ৳${FREE_OVER.toLocaleString("en-IN")}`}
          </p>
        )}
      </div>
      <ul className="divide-y-2 divide-dashed divide-blk-ink/10">
        {rows.map((r) => (
          <li key={r.where} className="flex items-center justify-between gap-3 px-5 py-3 text-[15px]">
            <span className="font-bold">{r.where}</span>
            <span className="text-right text-blk-ink/70">
              Arrives <span className="font-bold text-blk-ink">{r.when}</span>
              <span className="ml-2 rounded-full bg-blk-paper px-2 py-0.5 text-[13px] font-bold text-blk-ink">
                {free ? <><s className="text-blk-ink/40">৳{r.fee}</s> Free</> : `৳${r.fee}`}
              </span>
            </span>
          </li>
        ))}
      </ul>
      <div className="grid grid-cols-3 border-t-2 border-blk-ink text-center text-[12px] font-bold leading-tight">
        <span className="bg-blk-lime px-2 py-3">✔ 100% original</span>
        <span className="border-x-2 border-blk-ink bg-blk-sun px-2 py-3">💵 Cash on delivery</span>
        <span className="bg-blk-sky px-2 py-3">📱 bKash &amp; card</span>
      </div>
    </div>
  )
}
