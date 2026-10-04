import { getLang, getT } from "@lib/i18n/server"
import { hoursLabel, SITE } from "@lib/site"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Icon, IconName } from "@modules/common/icons/kc-icons"
import ContactForm from "@modules/info/contact-form"
import InfoPage from "@modules/info/info-page"
import { ListGroup, ListRow } from "@modules/mobile/list"
import { Metadata } from "next"

export const metadata: Metadata = {
  title: "Contact us",
  alternates: { canonical: `/${process.env.NEXT_PUBLIC_DEFAULT_REGION || "bd"}/contact` },
  description: `Call ${SITE.phoneDisplay} (${SITE.hours}), e-mail ${SITE.email} or visit our shop in Azimpur, Dhaka.`,
}

export default async function ContactPage(props: { params: Promise<{ countryCode: string }> }) {
  const { countryCode } = await props.params
  const t = await getT()
  const hours = hoursLabel(await getLang())
  const cards = [
    { icon: "phone" as IconName, tint: "bg-blk-green text-white", label: t("Call us", "কল করুন"), value: SITE.phoneDisplay, sub: hours, href: `tel:${SITE.phone}`, bg: "bg-blk-lime" },
    ...(SITE.altPhone ? [{ icon: "phone" as IconName, tint: "bg-blk-lime text-blk-ink", label: t("Second line", "দ্বিতীয় নম্বর"), value: SITE.altPhoneDisplay, sub: t("If the main line is busy", "প্রথম নম্বর ব্যস্ত থাকলে"), href: `tel:${SITE.altPhone}`, bg: "bg-blk-paper" }] : []),
    ...(SITE.whatsapp ? [{ icon: "chat" as IconName, tint: "bg-[#25D366] text-[#fff]", label: "WhatsApp", value: t("Chat with us", "চ্যাট করুন"), sub: t("Photos of prescriptions welcome", "প্রেসক্রিপশনের ছবি পাঠাতে পারেন"), href: `https://wa.me/${SITE.whatsapp}`, bg: "bg-[#25D366]" }] : []),
    { icon: "mail" as IconName, tint: "bg-blk-green text-white", label: t("E-mail", "ই-মেইল"), value: SITE.email, sub: t("We reply within 24 hours", "24 ঘণ্টার মধ্যে উত্তর দিই"), href: `mailto:${SITE.email}`, bg: "bg-blk-green text-white" },
    { icon: "pin" as IconName, tint: "bg-blk-ink text-white", label: t("Visit our shop", "দোকানে আসুন"), value: t("Azimpur, Dhaka", "আজিমপুর, ঢাকা"), sub: SITE.address, href: SITE.mapUrl, bg: "bg-blk-ink text-white" },
  ]
  const quick = [
    { href: "/track", icon: "box" as IconName, tint: "bg-blk-lime text-blk-ink", t: t("Where is my order?", "আমার অর্ডার কোথায়?"), d: t("Track it with your phone + order number", "মোবাইল নম্বর ও অর্ডার নম্বর দিয়ে দেখুন") },
    { href: "/returns", icon: "return" as IconName, tint: "bg-blk-ink text-white", t: t("Return or refund", "রিটার্ন বা রিফান্ড"), d: t(`Ask within ${SITE.returns.requestDays} days of delivery`, `ডেলিভারির ${SITE.returns.requestDays} দিনের মধ্যে জানান`) },
    { href: "/delivery", icon: "truck" as IconName, tint: "bg-blk-ink text-white", t: t("Delivery times & fees", "ডেলিভারির সময় ও চার্জ"), d: t("Inside and outside Dhaka", "ঢাকার ভিতরে ও বাইরে") },
    { href: "/faq", icon: "help" as IconName, tint: "bg-blk-lime text-blk-ink", t: t("FAQ", "সাধারণ প্রশ্ন"), d: t("Payments, originality, prescriptions…", "পেমেন্ট, অরিজিনাল পণ্য, প্রেসক্রিপশন…") },
  ]
  return (
    <InfoPage
      countryCode={countryCode}
      current="/contact"
      title={t("Contact us", "যোগাযোগ")}
      bg="bg-blk-paper"
      intro={t(
        `Questions about a product, an order or a delivery? Call us ${hours.toLowerCase()} - or send a message below and you'll get a ticket number by SMS.`,
        `পণ্য, অর্ডার বা ডেলিভারি নিয়ে প্রশ্ন? কল করুন ${SITE.phoneDisplay} (${hours})। অথবা নিচের ফর্মে লিখুন, টিকিট নম্বর SMS-এ পাবেন।`
      )}
    >
      {/* phones: contact methods as a list, then the form, then quick links */}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-8 small:hidden">
        <ListGroup title={t("Get in touch", "যোগাযোগের উপায়")} className="[&>div]:bg-blk-paper">
          {cards.map((c) => (
            <ListRow key={c.label} title={c.label} subtitle={<><span className="text-blk-ink/80">{c.value}</span>{c.sub ? <> · {c.sub}</> : null}</>} icon={c.icon} tint={c.tint} href={c.href} external />
          ))}
        </ListGroup>
        <ContactForm phone={SITE.phone} phoneDisplay={SITE.phoneDisplay} />
        <ListGroup title={t("Quicker answers", "চটজলদি উত্তর")} className="[&>div]:bg-blk-paper">
          {quick.map((l) => <ListRow key={l.href} title={l.t} subtitle={l.d} icon={l.icon} tint={l.tint} href={l.href} />)}
        </ListGroup>
      </div>

      <div className="hidden gap-8 small:grid">
        <ul className="grid gap-3 xsmall:grid-cols-2">
          {cards.map((c) => (
            <li key={c.label}>
              <a
                href={c.href}
                target={c.href.startsWith("http") ? "_blank" : undefined}
                rel={c.href.startsWith("http") ? "noreferrer" : undefined}
                className="group flex h-full items-start gap-3 rounded-[24px] border-2 border-blk-ink bg-white p-4 shadow-[4px_4px_0_rgb(var(--kc-shadow))] transition-transform duration-300 hover:-translate-y-1 active:translate-y-0.5"
              >
                <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-blk-ink transition-transform duration-300 group-hover:-rotate-12 ${c.bg}`}>
                  <Icon name={c.icon} size={22} />
                </span>
                <span className="min-w-0">
                  <span className="block text-[12px] font-black uppercase tracking-[0.12em] text-blk-leaf">{c.label}</span>
                  <span className="block break-words text-[18px] font-black leading-tight">{c.value}</span>
                  <span className="mt-0.5 block text-[14px] leading-snug text-blk-ink/70">{c.sub}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>

        <div className="grid gap-6 medium:grid-cols-[minmax(0,1fr)_280px]">
          <ContactForm phone={SITE.phone} phoneDisplay={SITE.phoneDisplay} />
          <aside className="grid content-start gap-3">
            <h2 className="text-[18px] font-black">{t("Quicker answers", "চটজলদি উত্তর")}</h2>
            {quick.map((l) => (
              <LocalizedClientLink key={l.href} href={l.href} className="group flex items-center gap-3 rounded-2xl border-2 border-blk-ink/15 bg-white p-3 transition-colors hover:border-blk-ink">
                <Icon name={l.icon} size={22} className="shrink-0 text-blk-leaf" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[16px] font-black">{l.t}</span>
                  <span className="block text-[14px] text-blk-ink/70">{l.d}</span>
                </span>
                <span className="transition-transform group-hover:translate-x-1" aria-hidden>→</span>
              </LocalizedClientLink>
            ))}
          </aside>
        </div>
      </div>
    </InfoPage>
  )
}
