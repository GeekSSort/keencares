import { getLang, getT } from "@lib/i18n/server"
import { daysLabel, hoursLabel, SITE } from "@lib/site"
import { cardTone } from "@lib/util/category-theme"
import { Mascot } from "@modules/common/components/cartoons"
import { pillClass } from "@modules/common/components/pill"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import SectionHeading from "@modules/common/components/section-heading"
import { Icon, IconName } from "@modules/common/icons/kc-icons"
import { faqGroups } from "@modules/info/faq-data"
import { SectionHead } from "@modules/mobile/list"

const D = SITE.delivery

/** Home page: why shop here, as six soft cards (the same pastel colours as the category cards). One screen on desktop. */
export default async function WhyKeenCares() {
  const t = await getT()
  const POINTS: { icon: IconName; title: string; text: string }[] = [
    { icon: "shield", title: t("100% original", "100% অরিজিনাল"), text: t("Bought only from authorised importers and distributors. We check the expiry before packing every order.", "শুধু অনুমোদিত আমদানিকারক ও ডিস্ট্রিবিউটরের কাছ থেকে কেনা। প্রতিটি অর্ডার প্যাক করার আগে মেয়াদ দেখে নিই।") },
    { icon: "cash", title: t("Cash on delivery", "ক্যাশ অন ডেলিভারি"), text: t("Pay when it arrives, anywhere in Bangladesh. bKash and cards work too.", "পণ্য হাতে পেয়ে টাকা দিন, সারা দেশে। বিকাশ ও কার্ডেও দেওয়া যায়।") },
    { icon: "truck", title: t("Quick delivery", "দ্রুত ডেলিভারি"), text: t(`${daysLabel(D.insideDays)} inside Dhaka City (৳${D.insideFee}), ${daysLabel(D.outsideDays)} outside (৳${D.outsideFee}).`, `ঢাকার ভিতরে ${daysLabel(D.insideDays, "bn")} (৳${D.insideFee}), ঢাকার বাইরে ${daysLabel(D.outsideDays, "bn")} (৳${D.outsideFee})।`) },
    { icon: "box", title: t("Check before you pay", "দেখে তারপর টাকা দিন"), text: t("Open the parcel in front of the rider. Wrong or damaged? Refuse it and pay nothing.", "রাইডারের সামনে পার্সেল খুলে দেখুন। ভুল বা নষ্ট পণ্য? ফেরত দিন, কোনো টাকা লাগবে না।") },
    { icon: "return", title: t("Easy returns", "সহজ রিটার্ন"), text: t(`Unused and sealed? Ask within ${SITE.returns.requestDays} days of delivery.`, `পণ্য অব্যবহৃত ও সিল করা থাকলে ডেলিভারির ${SITE.returns.requestDays} দিনের মধ্যে জানান।`) },
    { icon: "phone", title: t("Real people", "সরাসরি কথা বলুন"), text: t(`Call ${SITE.phoneDisplay}. ${hoursLabel()}.`, `কল করুন ${SITE.phoneDisplay}। ${hoursLabel("bn")}।`) },
  ]
  return (
    <section className="kc-screen py-4 small:py-6">
      <div className="content-wide">
        <div className="small:hidden"><SectionHead title={t("Why KeenCares", "কেন KeenCares")} /></div>
        <SectionHeading className="hidden small:block">{t("Why KeenCares", "কেন KeenCares")}</SectionHeading>
        <p className="mt-3 hidden text-[20px] text-blk-ink/70 small:block">{t("The right product, the right care", "সঠিক পণ্য, সঠিক যত্ন")}</p>
        <ul tabIndex={0} aria-label={t("Why shop with KeenCares", "কেন KeenCares থেকে কিনবেন")} className="no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 xsmall:-mx-6 xsmall:scroll-px-6 xsmall:px-6 small:mx-0 small:mt-[clamp(16px,4vh,48px)] small:grid small:grid-cols-3 small:overflow-visible small:px-0 small:pb-0 small:ugap-[18]">
          {POINTS.map((p, i) => (
            <li
              key={p.title}
              className="kc-light w-[66%] shrink-0 snap-start rounded-[22px] p-3.5 text-blk-ink motion-safe:transition-transform motion-safe:duration-300 motion-safe:hover:-translate-y-1 small:w-auto small:urd-[28] small:upx-[32] small:upy-[28]"
              style={{ background: cardTone(i) }}
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-blk-deep small:uh-[56] small:uw-[56]" aria-hidden><Icon name={p.icon} size={22} /></span>
              <p className="mt-2 text-[18px] font-black leading-tight small:mt-5 small:fs-[28]">{p.title}</p>
              <p className="mt-1 text-[14px] font-medium leading-snug text-blk-ink/80 small:mt-2 small:text-[16px]">{p.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

/** Home page: the most-asked questions, with a link to the full FAQ. One screen on desktop. */
export async function QuickAnswers() {
  const t = await getT()
  const lang = await getLang()
  const QUESTIONS = faqGroups(lang).flatMap((g) => g.items).filter((i) => i.home)
  return (
    <section className="kc-screen py-4 small:py-6">
      <div className="content-wide">
        <div className="grid gap-4 small:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] small:gap-12">
          <div>
            <div className="small:hidden"><SectionHead title={t("Quick answers", "চটজলদি উত্তর")} href="/faq" action={t("See all", "সব দেখুন")} /></div>
            <SectionHeading className="hidden small:block">{t("Quick answers", "চটজলদি উত্তর")}</SectionHeading>
            <LocalizedClientLink href="/faq" className={pillClass({ variant: "outline", size: "xl", className: "mt-6 hidden gap-2 bg-white transition-colors hover:bg-blk-ink hover:text-white small:inline-flex" })}>
              {t("All questions", "সব প্রশ্ন")} <span aria-hidden>→</span>
            </LocalizedClientLink>
            <div className="mt-[clamp(16px,5vh,56px)] hidden items-end gap-4 small:flex">
              <Mascot className="h-[clamp(120px,22vh,190px)] w-auto shrink-0" />
            </div>
          </div>
          {/* phones: the first four questions; "See all" in the heading row opens the rest */}
          <div className="grid gap-3 max-small:gap-2 max-small:[&>details:nth-child(n+5)]:hidden">
            {QUESTIONS.map((i) => (
              <details key={i.q} className="kc-light group rounded-[22px] bg-white text-blk-ink transition-colors open:bg-blk-sage small:urd-[28]">
                <summary className="flex min-h-[52px] cursor-pointer list-none items-center gap-3 px-4 py-2 text-[16px] font-bold small:min-h-[64px] small:py-3 small:px-6 small:text-[18px] [&::-webkit-details-marker]:hidden">
                  <span className="flex-1">{i.q}</span>
                  <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blk-paper text-[22px] leading-none transition-transform duration-300 group-open:rotate-45 group-open:bg-blk-lime">+</span>
                </summary>
                <p className="max-w-[68ch] px-5 pb-5 text-[16px] leading-relaxed text-blk-ink/85 small:px-6 small:pb-6">{i.a}</p>
              </details>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
