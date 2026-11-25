import { listOrders } from "@lib/data/orders"
import { pillClass } from "@modules/common/components/pill"
import { listProducts } from "@lib/data/products"
import { getT } from "@lib/i18n/server"
import { convertToLocale } from "@lib/util/money"
import { LOW_DAYS, shelfFrom } from "@lib/util/shelf"
import RefillButton from "@modules/account/components/shelf/refill-button"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { LargeTitle } from "@modules/mobile/list"
import { Metadata } from "next"
import Image from "next/image"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("Your shelf", "আপনার শেলফ"), description: "What you bought from KeenCares and how many days each has left." }
}

/**
 * The customer's shelf: what they bought, each counting down the days it has left, soonest first, with one tap
 * to buy it again. The countdown needs "Lasts about (days)" on the product; a product without it is listed
 * with no number. The app's home screen shows the same thing from the same rule (lib/util/shelf.ts).
 */
export default async function Shelf(props: { params: Promise<{ countryCode: string }> }) {
  const { countryCode } = await props.params
  const t = await getT()
  const orders = (await listOrders(50)) || []
  const ids = [...new Set(orders.flatMap((o) => (o.items || []).map((i) => i.product_id)).filter(Boolean))] as string[]
  const products = ids.length ? (await listProducts({ countryCode, queryParams: { id: ids, limit: 100 } })).response.products : []
  const items = shelfFrom(orders, products)
  const low = items.filter((i) => i.daysLeft !== null && i.daysLeft <= LOW_DAYS).length
  const sub = items.length
    ? t(`${items.length} product${items.length === 1 ? "" : "s"}${low ? `, ${low} running low` : ""}`, `${items.length}টি পণ্য${low ? `, ${low}টি শেষের দিকে` : ""}`)
    : undefined

  return (
    <div className="w-full" data-testid="shelf-page-wrapper">
      <LargeTitle title={t("Your shelf", "আপনার শেলফ")} sub={sub} className="-mx-4" />
      <div className="mb-4 hidden small:block">
        <h2 className="kc-shout text-[44px] leading-none">{t("Your shelf", "আপনার শেলফ")}</h2>
        {sub && <p className="mt-1 text-[16px] text-blk-ink/70">{sub}</p>}
      </div>

      {!items.length ? (
        <div className="rounded-[28px] border-2 border-blk-ink bg-blk-paper p-6 text-center small:p-10">
          <p className="kc-shout text-[32px] leading-none">{t("Nothing on your shelf yet", "শেলফে এখনো কিছু নেই")}</p>
          <p className="mx-auto mt-3 max-w-[420px] text-[16px] text-blk-ink/80">{t("What you order shows here and counts down, so you know when to buy it again.", "যা অর্ডার করবেন তা এখানে থাকবে আর দিন গুনবে, যেন বোঝেন কখন আবার কিনতে হবে।")}</p>
          <LocalizedClientLink href="/store" className="mt-5 inline-flex h-12 items-center rounded-full border-2 border-blk-ink bg-blk-lime px-6 text-[16px] font-bold shadow-[4px_4px_0_rgb(var(--kc-shadow))] transition-transform hover:-translate-y-0.5">{t("Go to the shop", "দোকানে যান")}</LocalizedClientLink>
        </div>
      ) : (
        <ul className="grid gap-3" data-testid="shelf-list">
          {items.map(({ product: p, daysLeft, boughtAt, quantity }, n) => {
            const variants = p.variants || []
            const v = variants[0]
            const price = v?.calculated_price?.calculated_amount
            const stocked = !!v && (!v.manage_inventory || !!v.allow_backorder || (v.inventory_quantity ?? 0) > 0)
            const restricted = p.metadata?.kc_restricted === true || p.metadata?.kc_restricted === "true"
            // one size, in stock, no prescription: one tap. Anything else is decided on the product page.
            const oneTap = variants.length === 1 && stocked && !restricted && price != null
            const out = daysLeft === 0
            const soon = daysLeft !== null && daysLeft <= LOW_DAYS
            const when = new Date(boughtAt).toLocaleDateString(t("en-GB", "bn-BD-u-nu-latn"), { day: "numeric", month: "long" })
            return (
              <li key={p.id} data-testid="shelf-item" style={{ animationDelay: `${n * 60}ms` }}
                className="grid grid-cols-[72px_minmax(0,1fr)] items-center gap-x-4 gap-y-3 rounded-[24px] border-2 border-blk-ink bg-white p-4 motion-safe:animate-kc-fade-up small:grid-cols-[88px_minmax(0,1fr)_auto]">
                <LocalizedClientLink href={`/products/${p.handle}`} className="relative block aspect-square overflow-hidden rounded-2xl border-2 border-blk-ink bg-blk-photo">
                  {p.thumbnail && <Image src={p.thumbnail} alt="" fill sizes="88px" className="object-contain p-1.5 mix-blend-multiply" />}
                </LocalizedClientLink>
                <div className="min-w-0">
                  {daysLeft !== null && (
                    <p className="flex items-baseline gap-2">
                      <span className="kc-shout text-[44px] leading-[0.9] tabular-nums">{daysLeft}</span>
                      <span className={`rounded-full px-2.5 py-0.5 text-[14px] font-bold ${out ? "kc-light bg-red-100" : soon ? "kc-light bg-amber-200" : "bg-blk-paper"}`}>
                        {out ? t("ran out", "শেষ") : t(`day${daysLeft === 1 ? "" : "s"} left`, "দিন বাকি")}
                      </span>
                    </p>
                  )}
                  <LocalizedClientLink href={`/products/${p.handle}`} className="mt-1 line-clamp-2 text-[16px] font-bold leading-snug hover:underline">{p.title}</LocalizedClientLink>
                  <p className="text-[14px] text-blk-ink/70">{t(`${quantity > 1 ? `${quantity} packs, ` : ""}bought ${when}`, `${quantity > 1 ? `${quantity} প্যাক, ` : ""}${when} কেনা`)}</p>
                </div>
                <div className="col-span-2 small:col-span-1">
                  {oneTap ? (
                    <RefillButton variantId={v.id} label={t(`Refill ${convertToLocale({ amount: price!, currency_code: "bdt" })}`, `আবার কিনুন ${convertToLocale({ amount: price!, currency_code: "bdt" })}`)} />
                  ) : (
                    <LocalizedClientLink href={`/products/${p.handle}`} className={pillClass({ variant: "white", size: "btn-sm" })}>
                      {!stocked ? t("Out of stock. See product", "স্টক নেই। পণ্য দেখুন") : t("Buy again", "আবার কিনুন")}
                    </LocalizedClientLink>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
