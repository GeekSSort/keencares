import { SITE } from "@lib/site"
import { getLang, getT } from "@lib/i18n/server"
import { Icon } from "@modules/common/icons/kc-icons"
import { ListGroup, ListRow } from "@modules/mobile/list"
/** Delivery promise: fee, estimated arrival dates (Dhaka time) and the free-delivery threshold. */
const FREE_OVER = Number(process.env.NEXT_PUBLIC_FREE_DELIVERY_OVER || 0)
const INSIDE = Number(process.env.NEXT_PUBLIC_INSIDE_DHAKA_FEE || 70)
const OUTSIDE = Number(process.env.NEXT_PUBLIC_OUTSIDE_DHAKA_FEE || 130)

function arrival(loc: string, minDays: number, maxDays: number, short = false) {
  const now = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Dhaka" }))
  // orders after 5pm ship next day
  const start = new Date(now)
  if (now.getHours() >= 17) start.setDate(start.getDate() + 1)
  const fmt = (d: Date) => d.toLocaleDateString(loc, { weekday: "short", day: "numeric", month: "short" })
  const a = new Date(start); a.setDate(a.getDate() + minDays)
  const b = new Date(start); b.setDate(b.getDate() + maxDays)
  if (!short) return minDays === maxDays ? fmt(a) : `${fmt(a)} - ${fmt(b)}`
  // phones: "5-6 Oct" (or "30 Sep - 2 Oct"), short enough to share a line with the place and the fee
  const dm = (d: Date) => d.toLocaleDateString(loc, { day: "numeric", month: "short" })
  if (minDays === maxDays) return dm(a)
  return a.getMonth() === b.getMonth() ? `${a.getDate()}-${dm(b)}` : `${dm(a)} - ${dm(b)}`
}

export default async function DeliveryBox({ price, online = "" }: { price?: number; /** online payment methods switched on, e.g. "bKash & card" */ online?: string }) {
  const t = await getT()
  // Bangla day and month names, digits kept as 0-9 like the prices
  const loc = (await getLang()) === "bn" ? "bn-BD-u-nu-latn" : "en-GB"
  const freeWord = t("Free", "ফ্রি")
  const free = FREE_OVER > 0 && price !== undefined && price >= FREE_OVER
  const rows = [
    { where: t("Inside Dhaka", "ঢাকার ভিতরে"), fee: INSIDE, when: arrival(loc, ...SITE.delivery.insideDays) },
    { where: t("Outside Dhaka", "ঢাকার বাইরে"), fee: OUTSIDE, when: arrival(loc, ...SITE.delivery.outsideDays) },
  ]
  const fee = (n: number) =>
    free ? (
      <>
        <s className="mr-1 text-blk-ink/70">৳{n}</s>
        <span className="font-semibold text-blk-leaf">{freeWord}</span>
      </>
    ) : (
      `৳${n}`
    )
  return (
    <>
      {/* phones: inset grouped list */}
      <ListGroup
        className="small:hidden [&>div]:bg-blk-paper"
        title={t("Delivery", "ডেলিভারি")}
        footer={FREE_OVER > 0 ? (free ? t("This item ships free.", "এই পণ্যে ডেলিভারি ফ্রি।") : t(`Free delivery on orders over ৳${FREE_OVER.toLocaleString("en-IN")}.`, `৳${FREE_OVER.toLocaleString("en-IN")}-এর বেশি অর্ডারে ফ্রি ডেলিভারি।`)) : undefined}
      >
        <ListRow icon="truck" tint="bg-blk-green text-white" title={t("Inside Dhaka", "ঢাকার ভিতরে")} value={<>{arrival(loc, ...SITE.delivery.insideDays, true)} · {fee(INSIDE)}</>} />
        <ListRow icon="pin" tint="bg-blk-lime text-blk-ink" title={t("Outside Dhaka", "ঢাকার বাইরে")} value={<>{arrival(loc, ...SITE.delivery.outsideDays, true)} · {fee(OUTSIDE)}</>} />
        <ListRow icon="cash" tint="bg-blk-lime text-blk-ink" title={t("Cash on delivery", "ক্যাশ অন ডেলিভারি")} value={online ? t(`or ${online}`, `অথবা ${online}`) : undefined} />
        <ListRow icon="box" tint="bg-blk-green text-white" title={t("Check before you pay", "দেখে নিয়ে টাকা দিন")} />
        <ListRow icon="return" tint="bg-blk-lime text-blk-ink" title={t("Easy returns", "সহজ রিটার্ন")} value={t(`${SITE.returns.requestDays} days to ask, ${SITE.returns.returnDays} to send back`, `জানাতে ${SITE.returns.requestDays} দিন, ফেরত পাঠাতে ${SITE.returns.returnDays} দিন`)} />
      </ListGroup>
    <div className="hidden overflow-hidden rounded-3xl border-2 border-blk-ink bg-white small:block">
      <div className="kc-light flex items-center justify-between bg-blk-ink px-5 py-3 text-white">
        <p className="inline-flex items-center gap-2 text-[16px] font-bold"><Icon name="truck" size={18} className="shrink-0" />{t("Delivery", "ডেলিভারি")}</p>
        {FREE_OVER > 0 && (
          <p className={`text-[14px] font-bold ${free ? "text-blk-lime" : "text-white/80"}`}>
            {free ? t("This item ships free!", "এই পণ্যে ডেলিভারি ফ্রি!") : t(`Free over ৳${FREE_OVER.toLocaleString("en-IN")}`, `৳${FREE_OVER.toLocaleString("en-IN")}-এর বেশি হলে ফ্রি`)}
          </p>
        )}
      </div>
      <ul className="divide-y-2 divide-dashed divide-blk-ink/10">
        {rows.map((r) => (
          <li key={r.where} className="flex items-center justify-between gap-3 px-5 py-3 text-[16px]">
            <span className="font-bold">{r.where}</span>
            <span className="text-right text-blk-ink/70">
              {t("Arrives", "পৌঁছাবে")} <span className="font-bold text-blk-ink">{r.when}</span>
              <span className="ml-2 rounded-full bg-blk-paper px-2 py-0.5 text-[14px] font-bold text-blk-ink">
                {free ? <><s className="text-blk-ink/70">৳{r.fee}</s> {freeWord}</> : `৳${r.fee}`}
              </span>
            </span>
          </li>
        ))}
      </ul>
      <div className="grid grid-cols-2 border-t-2 border-blk-ink text-[14px] font-bold leading-tight">
        <span className="flex items-center gap-2 bg-blk-lime px-4 py-3"><Icon name="shield" size={18} className="shrink-0" />{t("100% original", "100% অরিজিনাল")}</span>
        <span className="flex items-center gap-2 border-l-2 border-blk-ink bg-blk-paper px-4 py-3"><Icon name="box" size={18} className="shrink-0" />{t("Open the parcel before you pay", "দেখে নিয়ে টাকা দিন")}</span>
        <span className="flex items-center gap-2 border-t-2 border-blk-ink bg-blk-paper px-4 py-3"><Icon name="return" size={18} className="shrink-0" />{t(`Easy returns, ${SITE.returns.requestDays} + ${SITE.returns.returnDays} days`, `সহজ রিটার্ন, ${SITE.returns.requestDays} + ${SITE.returns.returnDays} দিন`)}</span>
        <span className="flex items-center gap-2 border-l-2 border-t-2 border-blk-ink bg-blk-paper px-4 py-3"><Icon name={online ? "mobile" : "cash"} size={18} className="shrink-0" />{online ? t(`Cash or ${online}`, `ক্যাশ বা ${online}`) : t("Cash on delivery", "ক্যাশ অন ডেলিভারি")}</span>
      </div>
    </div>
    </>
  )
}
