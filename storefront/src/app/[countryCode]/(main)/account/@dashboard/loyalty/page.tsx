import { retrieveCustomer } from "@lib/data/customer"
import { retrieveLoyalty } from "@lib/data/loyalty"
import { getT } from "@lib/i18n/server"
import { convertToLocale } from "@lib/util/money"
import RedeemButton from "@modules/account/components/loyalty/redeem-button"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { LargeTitle } from "@modules/mobile/list"
import { Metadata } from "next"
import { notFound } from "next/navigation"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("Loyalty points", "লয়ালটি পয়েন্ট"), description: "The points you earn on every KeenCares order, and how to spend them." }
}

const when = (at: string, locale: string) =>
  new Date(at).toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" })

/**
 * The customer's loyalty points: the balance, the rules in one line, a Redeem button that turns the
 * balance into a voucher code, and the movements so far. Points are earned when an order is delivered.
 */
export default async function LoyaltyPage() {
  const customer = await retrieveCustomer()
  if (!customer) notFound()
  const t = await getT()
  const loyalty = await retrieveLoyalty()
  if (!loyalty) notFound()
  const { on, settings, balance, value_taka, can_redeem, entries } = loyalty
  const noPhone = on === false && loyalty.reason === "no_phone"
  const rules = t(
    `1 point for every ৳${settings.earn_per_taka} of products · 1 point = ৳${settings.point_taka} · redeem from ${settings.min_redeem} points`,
    `৳${settings.earn_per_taka} কেনাকাটায় ১ পয়েন্ট · ১ পয়েন্ট = ৳${settings.point_taka} · ${settings.min_redeem} পয়েন্ট থেকে খরচ করা যাবে`
  )
  const kind = (k: string) => (k === "earn" ? t("Earned", "অর্জিত") : k === "redeem" ? t("Redeemed", "খরচ") : t("Adjusted", "সমন্বয়"))

  return (
    <div className="w-full" data-testid="loyalty-page-wrapper">
      <LargeTitle title={t("Loyalty points", "লয়ালটি পয়েন্ট")} className="-mx-4" />
      <div className="mb-4 hidden small:block">
        <h2 className="kc-shout text-[44px] leading-none">{t("Loyalty points", "লয়ালটি পয়েন্ট")}</h2>
        <p className="mt-1 text-[16px] text-blk-ink/70">{rules}</p>
      </div>

      {!on && !noPhone ? (
        <div className="rounded-[28px] border-2 border-blk-ink bg-blk-paper p-6 text-center small:p-10">
          <p className="kc-shout text-[32px] leading-none">{t("Points are resting", "পয়েন্ট এখন বন্ধ")}</p>
          <p className="mx-auto mt-3 max-w-[420px] text-[16px] text-blk-ink/80">{t("The shop is not giving loyalty points right now. Anything you have earned is kept safe.", "দোকান এখন লয়ালটি পয়েন্ট দিচ্ছে না। আপনার অর্জিত পয়েন্ট থাকছে।")}</p>
        </div>
      ) : noPhone ? (
        <div className="rounded-[28px] border-2 border-blk-ink bg-blk-paper p-6 text-center small:p-10">
          <p className="kc-shout text-[32px] leading-none">{t("Add your mobile number", "আপনার মোবাইল নম্বর দিন")}</p>
          <p className="mx-auto mt-3 max-w-[420px] text-[16px] text-blk-ink/80">{t("Your points are kept against your number, so orders from the shop counter count too.", "পয়েন্ট আপনার নম্বরে জমা হয়, যেন দোকানের কাউন্টারের কেনাকাটাও গোনা হয়।")}</p>
          <LocalizedClientLink href="/account/profile" className="mt-5 inline-flex h-12 items-center rounded-full border-2 border-blk-ink bg-blk-lime px-6 text-[16px] font-bold shadow-[4px_4px_0_rgb(var(--kc-shadow))] transition-transform hover:-translate-y-0.5">{t("Go to your profile", "প্রোফাইলে যান")}</LocalizedClientLink>
        </div>
      ) : (
        <>
          <div className="rounded-[28px] border-2 border-blk-ink bg-blk-green p-6 text-white small:p-8" data-testid="loyalty-balance">
            <p className="text-[14px] font-bold uppercase tracking-wide text-white/80">{t("Your balance", "আপনার ব্যালেন্স")}</p>
            <p className="kc-shout mt-1 text-[64px] leading-[0.9] tabular-nums">{balance.toLocaleString("en-IN")}</p>
            <p className="mt-1 text-[15px] text-white/90">
              {value_taka !== null
                ? t(`Worth ${convertToLocale({ amount: value_taka, currency_code: "bdt" })} off`, `${convertToLocale({ amount: value_taka, currency_code: "bdt" })} ছাড়ের মূল্য`)
                : t(`Reach ${settings.min_redeem} points for a voucher`, `${settings.min_redeem} পয়েন্ট হলে ভাউচার`)}
            </p>
            {can_redeem && <div className="mt-5"><RedeemButton balance={balance} /></div>}
          </div>
          <p className="mt-3 text-[14px] text-blk-ink/70 small:hidden">{rules}</p>

          {!!entries.length && (
            <div className="mt-7">
              <h3 className="text-[20px] font-extrabold">{t("How your points moved", "পয়েন্টের হিসাব")}</h3>
              <ul className="mt-3 grid gap-2">
                {entries.map((e) => (
                  <li key={e.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 rounded-2xl border-2 border-blk-ink bg-white px-4 py-3 text-[15px]">
                    <span className={`font-bold tabular-nums ${e.points >= 0 ? "text-blk-leaf" : "text-red-700"}`}>
                      {e.points >= 0 ? "+" : "−"}{Math.abs(e.points).toLocaleString("en-IN")}
                    </span>
                    <span>{kind(e.kind)}</span>
                    {e.code && <span className="font-mono text-[13px] text-blk-ink/70">{e.code}</span>}
                    <span className="ml-auto text-[13px] text-blk-ink/60 tabular-nums">{when(e.created_at, t("en-GB", "bn-BD-u-nu-latn"))}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </div>
  )
}
