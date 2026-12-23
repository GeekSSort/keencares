import { getShopDetails } from "@lib/data/kc"
import { getDeliveryRules } from "@lib/data/kc"
import { getLang, getT } from "@lib/i18n/server"
import { SITE } from "@lib/site"
import { Icon } from "@modules/common/icons/kc-icons"
import { faqGroups } from "@modules/info/faq-data"
import InfoPage from "@modules/info/info-page"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Metadata } from "next"
import { jsonLd as toLd } from "@lib/util/json-ld"
import { faqId } from "@lib/tracking/events"

export const metadata: Metadata = {
  title: "FAQ",
  alternates: { canonical: "/faq" },
  description: "Answers about originality, payments, cash on delivery, delivery times, returns and your KeenCares account.",
}

export default async function FaqPage(props: { params: Promise<{ countryCode: string }> }) {
  const shop = await getShopDetails()
  const { countryCode } = await props.params
  const t = await getT()
  const GROUPS = faqGroups(await getLang(), await getDeliveryRules())
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: GROUPS.flatMap((g) => g.items).map((i) => ({ "@type": "Question", name: i.q, acceptedAnswer: { "@type": "Answer", text: i.a } })),
  }
  return (
    <InfoPage
      countryCode={countryCode}
      current="/faq"
      title={t("Questions? Answers.", "প্রশ্ন? উত্তর।")}
      bg="bg-blk-lime"
      intro={t(
        <>The things people ask us most. Can&apos;t find yours? <LocalizedClientLink href="/contact" className="kc-hit font-bold underline underline-offset-4">Contact us</LocalizedClientLink> or call {shop.phoneDisplay}.</>,
        <>ক্রেতারা যা সবচেয়ে বেশি জানতে চান। আপনার প্রশ্ন নেই? <LocalizedClientLink href="/contact" className="kc-hit font-bold underline underline-offset-4">আমাদের লিখুন</LocalizedClientLink> অথবা কল করুন {shop.phoneDisplay}।</>
      )}
    >
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: toLd(jsonLd) }} />
      {/* phones: grouped expandable rows */}
      <div className="grid gap-7 small:hidden">
        {GROUPS.map((g) => (
          <section key={g.id}>
            <h2 className="flex items-center gap-2 px-4 pb-1.5 text-[16px] font-semibold text-blk-ink/70">
              <span className={`flex h-[22px] w-[22px] items-center justify-center rounded-[6px] text-blk-ink ${g.bg === "bg-white" ? "bg-blk-ink/10" : g.bg}`}><Icon name={g.icon} size={14} /></span>
              {g.title}
            </h2>
            <div className="overflow-hidden rounded-2xl bg-blk-paper [&>*+*]:border-t [&>*+*]:border-blk-ink/10">
              {g.items.map((i, n) => (
                <details key={i.q} data-faq={faqId(i.q, n)} data-faq-context="faq" className="group">
                  <summary className="flex min-h-[52px] cursor-pointer list-none items-center gap-3 px-4 py-3 text-[16px] font-medium leading-snug transition-colors active:bg-blk-ink/5 [&::-webkit-details-marker]:hidden">
                    <span className="flex-1">{i.q}</span>
                    <Icon name="down" size={18} className="shrink-0 text-blk-ink/70 transition-transform duration-300 group-open:rotate-180" />
                  </summary>
                  <div className="px-4 pb-4 text-[16px] leading-[1.55] text-blk-ink/75">
                    <p className="max-w-[68ch]">{i.a}</p>
                    {i.link && (
                      <LocalizedClientLink href={i.link.href} className="mt-1 inline-flex min-h-11 items-center gap-1 font-semibold text-blk-leaf">{i.link.label}<Icon name="forward" size={16} /></LocalizedClientLink>
                    )}
                  </div>
                </details>
              ))}
            </div>
          </section>
        ))}
      </div>

      <nav aria-label={t("FAQ topics", "প্রশ্নের বিষয়")} className="mb-6 hidden flex-wrap gap-2 small:flex">
        {GROUPS.map((g) => (
          <a key={g.id} href={`#faq-${g.id}`} className={`inline-flex h-10 items-center gap-1.5 rounded-full border-2 border-blk-ink px-4 text-[14px] font-bold transition-transform hover:-translate-y-0.5 ${g.bg}`}>
            <Icon name={g.icon} size={16} />{g.title}
          </a>
        ))}
      </nav>
      <div className="hidden gap-8 small:grid">
        {GROUPS.map((g) => (
          <section key={g.id} id={`faq-${g.id}`} className="scroll-mt-[190px] small:scroll-mt-[170px]">
            <h2 className="mb-3 flex items-center gap-2 text-[28px] font-black">
              <span className={`flex h-10 w-10 items-center justify-center rounded-full border-2 border-blk-ink ${g.bg}`}>
                <Icon name={g.icon} size={20} />
              </span>
              {g.title}
            </h2>
            <div className="grid gap-2">
              {g.items.map((i, n) => (
                <details key={i.q} data-faq={faqId(i.q, n)} data-faq-context="faq" className="group rounded-[20px] border-2 border-blk-ink bg-white open:shadow-[4px_4px_0_rgb(var(--kc-shadow))] transition-shadow">
                  <summary className="flex min-h-[56px] cursor-pointer list-none items-center gap-3 px-5 py-3 text-[16px] font-bold [&::-webkit-details-marker]:hidden">
                    <span className="flex-1">{i.q}</span>
                    <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blk-paper text-[20px] leading-none transition-transform duration-300 group-open:rotate-45 group-open:bg-blk-lime">+</span>
                  </summary>
                  <div className="px-5 pb-5 text-[16px] leading-relaxed text-blk-ink/85">
                    <p className="max-w-[68ch]">{i.a}</p>
                    {i.link && (
                      <LocalizedClientLink href={i.link.href} className="mt-1 inline-flex min-h-11 items-center font-bold text-blk-leaf underline underline-offset-4">{i.link.label} →</LocalizedClientLink>
                    )}
                  </div>
                </details>
              ))}
            </div>
          </section>
        ))}
      </div>
    </InfoPage>
  )
}
