import { getLang, getT } from "@lib/i18n/server"
import { daysLabel, hoursLabel, SITE } from "@lib/site"
import { Mascot } from "@modules/common/components/cartoons"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Icon, IconName } from "@modules/common/icons/kc-icons"
import { faqGroups } from "@modules/info/faq-data"
import { SectionHead } from "@modules/mobile/list"

const D = SITE.delivery

/** Home page: why shop here, as six colour blocks. One screen on desktop. */
export default async function WhyKeenCares() {
  const t = await getT()
  const POINTS: { icon: IconName; bg: string; title: string; text: string }[] = [
    { icon: "shield", bg: "bg-blk-lime", title: t("100% original", "100% অরিজিনাল"), text: t("Bought only from authorised importers and distributors. We check the expiry before packing every order.", "শুধু অনুমোদিত আমদানিকারক ও ডিস্ট্রিবিউটরের কাছ থেকে কেনা। প্রতিটি অর্ডার প্যাক করার আগে মেয়াদ দেখে নিই।") },
    { icon: "cash", bg: "bg-blk-paper", title: t("Cash on delivery", "ক্যাশ অন ডেলিভারি"), text: t("Pay when it arrives, anywhere in Bangladesh. bKash and cards work too.", "পণ্য হাতে পেয়ে টাকা দিন, সারা দেশে। বিকাশ ও কার্ডেও দেওয়া যায়।") },
    { icon: "truck", bg: "bg-blk-green text-white", title: t("Quick delivery", "দ্রুত ডেলিভারি"), text: t(`${daysLabel(D.insideDays)} inside Dhaka City (৳${D.insideFee}), ${daysLabel(D.outsideDays)} outside (৳${D.outsideFee}).`, `ঢাকার ভিতরে ${daysLabel(D.insideDays, "bn")} (৳${D.insideFee}), ঢাকার বাইরে ${daysLabel(D.outsideDays, "bn")} (৳${D.outsideFee})।`) },
    { icon: "box", bg: "kc-light bg-blk-ink text-white", title: t("Check before you pay", "দেখে তারপর টাকা দিন"), text: t("Open the parcel in front of the rider. Wrong or damaged? Refuse it and pay nothing.", "রাইডারের সামনে পার্সেল খুলে দেখুন। ভুল বা নষ্ট পণ্য? ফেরত দিন, কোনো টাকা লাগবে না।") },
    { icon: "return", bg: "bg-blk-lime", title: t("Easy returns", "সহজ রিটার্ন"), text: t(`Unused and sealed? Ask within ${SITE.returns.requestDays} days of delivery.`, `পণ্য অব্যবহৃত ও সিল করা থাকলে ডেলিভারির ${SITE.returns.requestDays} দিনের মধ্যে জানান।`) },
    { icon: "phone", bg: "bg-blk-paper", title: t("Real people", "সরাসরি কথা বলুন"), text: t(`Call ${SITE.phoneDisplay}. ${hoursLabel()}.`, `কল করুন ${SITE.phoneDisplay}। ${hoursLabel("bn")}।`) },
  ]
  return (
    <section className="kc-screen py-7 small:py-[clamp(24px,5vh,96px)]">
      <div className="content-container w-full">
        <div className="small:hidden"><SectionHead title={t("Why KeenCares", "কেন KeenCares")} /></div>
        <h2 className="kc-shout hidden text-[clamp(52px,10vh,96px)] text-blk-ink small:block">{t("Why KeenCares", "কেন KeenCares")}</h2>
        <p className="mt-3 hidden text-[20px] text-blk-ink/70 small:block">{t("The right product, the right care", "সঠিক পণ্য, সঠিক যত্ন")}</p>
        <ul tabIndex={0} aria-label={t("Why shop with KeenCares", "কেন KeenCares থেকে কিনবেন")} className="no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 xsmall:-mx-6 xsmall:scroll-px-6 xsmall:px-6 small:mx-0 small:mt-[clamp(16px,4vh,48px)] small:grid small:grid-cols-3 small:gap-4 small:overflow-visible small:px-0 small:pb-0">
          {POINTS.map((p) => (
            <li key={p.title} className={`w-[62%] shrink-0 snap-start small:w-auto rounded-2xl border-2 border-blk-ink p-3.5 motion-safe:transition-transform motion-safe:duration-300 motion-safe:hover:-translate-y-1 small:rounded-[28px] small:p-6 ${p.bg}`}>
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-blk-ink small:h-12 small:w-12" aria-hidden><Icon name={p.icon} size={20} /></span>
              <p className="mt-3 text-[16px] font-black leading-tight small:mt-5 small:text-[28px]">{p.title}</p>
              <p className="mt-1 text-[14px] font-medium leading-snug small:mt-2 small:text-[16px]">{p.text}</p>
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
    <section className="kc-screen py-7 small:py-[clamp(24px,5vh,96px)]">
      <div className="content-container w-full">
        <div className="grid gap-4 small:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] small:gap-12">
          <div>
            <div className="small:hidden"><SectionHead title={t("Quick answers", "চটজলদি উত্তর")} href="/faq" action={t("See all", "সব দেখুন")} /></div>
            <h2 className="kc-shout hidden text-[clamp(48px,9vh,72px)] text-blk-ink small:block">{t("Quick answers", "চটজলদি উত্তর")}</h2>
            <LocalizedClientLink href="/faq" className="mt-6 hidden h-12 items-center gap-2 rounded-full border-2 border-blk-ink px-6 text-[16px] font-bold text-blk-ink transition-colors hover:bg-blk-ink hover:text-white small:inline-flex">
              {t("All questions", "সব প্রশ্ন")} <span aria-hidden>→</span>
            </LocalizedClientLink>
            <div className="mt-[clamp(16px,5vh,56px)] hidden items-end gap-4 small:flex">
              <Mascot className="h-[clamp(120px,22vh,190px)] w-auto shrink-0" />
            </div>
          </div>
          <div className="grid gap-2">
            {QUESTIONS.map((i) => (
              <details key={i.q} className="group rounded-2xl border-2 border-blk-ink bg-white transition-shadow open:shadow-[4px_4px_0_rgb(var(--kc-shadow))] small:rounded-[20px]">
                <summary className="flex min-h-[52px] cursor-pointer list-none items-center gap-3 px-4 py-3 text-[16px] font-bold small:min-h-[56px] small:px-5 small:text-[16px] [&::-webkit-details-marker]:hidden">
                  <span className="flex-1">{i.q}</span>
                  <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blk-paper text-[20px] leading-none transition-transform duration-300 group-open:rotate-45 group-open:bg-blk-lime">+</span>
                </summary>
                <p className="max-w-[68ch] px-4 pb-4 text-[16px] leading-relaxed text-blk-ink/85 small:px-5 small:pb-5">{i.a}</p>
              </details>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
