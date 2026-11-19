import { getT } from "@lib/i18n/server"
import { SITE } from "@lib/site"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Icon, IconName } from "@modules/common/icons/kc-icons"
import QuickAdd from "@modules/products/components/quick-add"
import Image from "next/image"
import type { DealItem } from "../../figma-sync"

/**
 * Under the hero (Figma frames "Deal & help row" and "Trust strip"), as designed: the deal with its Add button, a dark card to call
 * a person, then the four promises in one line. Wide screens only: the phone hero already carries a deal and the promises.
 * A deal from the shop (`real`) shows its current price and rating and adds to the bag; the designed one opens its page.
 */
export default async function DealRow({ deal }: { deal: DealItem }) {
  const variantId = deal.variantId
  const t = await getT()

  const TRUST: { icon: IconName; t: string; s: string }[] = [
    { icon: "shield", t: t("100% original", "100% অরিজিনাল"), s: t("authorised importers only", "শুধু অনুমোদিত আমদানিকারক") },
    { icon: "calendar", t: t("Fresh expiry", "মেয়াদ দেখে দেওয়া"), s: t("batch & date on every page", "প্রতি পেজে ব্যাচ ও তারিখ") },
    { icon: "cash", t: t("Cash on delivery", "ক্যাশ অন ডেলিভারি"), s: t("all 64 districts", "64 জেলাতেই") },
    { icon: "return", t: t("Easy returns", "সহজ রিটার্ন"), s: t("damaged? replaced free", "নষ্ট হলে ফ্রি বদল") },
  ]
  const add = "inline-flex h-12 shrink-0 items-center gap-2 rounded-full bg-[#0f3a22] pl-6 pr-7 text-[20px] font-semibold leading-6 text-white transition-colors hover:bg-blk-green disabled:opacity-80"

  return (
    <div className="kc-light hidden small:block">
      <div className="mx-auto grid w-full max-w-[1440px] grid-cols-[680fr_656fr] gap-6 px-6 pb-6">
        <section aria-label={t("Today's top deal", "আজকের সেরা অফার")} data-product-card className="group flex min-h-[210px] min-w-0 items-center gap-6 rounded-[28px] bg-[#edf3df] p-6 text-[#10261a]">
          <LocalizedClientLink href={deal.href ?? `/products/${deal.handle}`} className="relative h-40 w-[168px] shrink-0">
            {deal.real ? (
              <span className="absolute inset-0 overflow-hidden rounded-3xl bg-white shadow-[0_6px_16px_rgba(0,0,0,0.06)]">
                <Image src={deal.image} alt={deal.title} fill sizes="168px" className="object-contain p-2 transition-transform duration-500 group-hover:scale-105" />
              </span>
            ) : (
              // the Figma export already has the white tile, its corners and its shadow
              <span className="absolute" style={{ left: -16, top: -10, width: 200, height: 192 }}>
                <Image src={deal.image} alt={deal.title} fill sizes="200px" className="object-contain transition-transform duration-500 group-hover:scale-105" />
              </span>
            )}
          </LocalizedClientLink>
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            {deal.rating ? (
            <p className="flex items-center gap-1.5 text-[17px] leading-6">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="#f59e0b" aria-hidden><path d="m12 2.5 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5-4.8-4.6 6.6-.9z" /></svg>
              <b className="font-semibold text-[#f59e0b]">{deal.rating}</b>
              <span className="text-[#8a938d]">{deal.reviews}</span>
            </p>
            ) : (
              <p className="text-[17px] font-semibold leading-6 text-[#8a938d]">{t("Top deal today", "আজকের সেরা অফার")}</p>
            )}
            <LocalizedClientLink href={deal.href ?? `/products/${deal.handle}`} className="truncate text-[24px] font-semibold leading-8 hover:underline">
              {deal.title}
            </LocalizedClientLink>
            <div className="flex items-center justify-between gap-3">
              <p className="flex items-baseline gap-3.5">
                <span className="text-[40px] font-bold leading-[48px]">{deal.price}</span>
                {deal.old && <span className="text-[24px] leading-5 text-[#8a938d] line-through">{deal.old}</span>}
              </p>
              {variantId ? (
                <QuickAdd variantId={variantId} title={deal.title} iconSize={20} className={add} />
              ) : (
                <LocalizedClientLink href={deal.href ?? `/products/${deal.handle}`} className={add}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden><path d="M12 5v14M5 12h14" /></svg>
                  {t("Add", "যোগ")}
                </LocalizedClientLink>
              )}
            </div>
          </div>
        </section>

        <section aria-label={t("Talk to a person", "সরাসরি কথা বলুন")} className="flex min-h-[210px] flex-col justify-center gap-2 rounded-[28px] bg-[#0f3a22] p-6 text-white">
          <h2 className="text-[30px] font-bold leading-10">{t("Need help choosing a product?", "কোন পণ্য নেবেন বুঝতে পারছেন না?")}</h2>
          <p className="text-[18px] font-medium leading-7">{t("Our pharmacists are available every day, 9 AM – 9 PM.", "আমাদের ফার্মাসিস্টরা প্রতিদিন আছেন, সকাল 9টা – রাত 9টা।")}</p>
          <a href={`tel:${SITE.phone}`} className="mt-2 inline-flex h-12 w-fit items-center gap-3 rounded-full bg-[#ddf55c] pl-[26px] pr-7 text-[22px] font-bold leading-6 text-[#10261a] transition-transform hover:-translate-y-0.5 active:translate-y-0.5">
            <Icon name="phone" size={22} /> +880 1621-020044
          </a>
        </section>
      </div>

      <div className="mx-auto w-full max-w-[1440px] px-6 pb-6 pt-2">
        <ul className="flex items-center justify-between gap-4 border-y border-[#10201a] py-3">
          {TRUST.map((x) => (
            <li key={x.t} className="flex min-w-0 items-center gap-2.5">
              <Icon name={x.icon} size={22} className="shrink-0 text-blk-leaf" />
              <p className="truncate text-[16px] leading-[22px] text-[#10201a]">
                <b className="font-bold">{x.t}</b> <span className="text-[#10201a]/70">· {x.s}</span>
              </p>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
