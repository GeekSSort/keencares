import { SITE } from "@lib/site"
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
  const cards = [
    { icon: "phone" as IconName, tint: "bg-blk-green text-white", label: "Call us", value: SITE.phoneDisplay, sub: SITE.hours, href: `tel:${SITE.phone}`, bg: "bg-blk-lime" },
    ...(SITE.altPhone ? [{ icon: "phone" as IconName, tint: "bg-blk-lime text-blk-ink", label: "Second line", value: SITE.altPhoneDisplay, sub: "If the main line is busy", href: `tel:${SITE.altPhone}`, bg: "bg-blk-paper" }] : []),
    ...(SITE.whatsapp ? [{ icon: "chat" as IconName, tint: "bg-[#25D366] text-[#fff]", label: "WhatsApp", value: "Chat with us", sub: "Photos of prescriptions welcome", href: `https://wa.me/${SITE.whatsapp}`, bg: "bg-[#25D366]" }] : []),
    { icon: "mail" as IconName, tint: "bg-blk-green text-white", label: "E-mail", value: SITE.email, sub: "We reply within 24 hours", href: `mailto:${SITE.email}`, bg: "bg-blk-green text-white" },
    { icon: "pin" as IconName, tint: "bg-blk-ink text-white", label: "Visit our shop", value: "Azimpur, Dhaka", sub: SITE.address, href: SITE.mapUrl, bg: "bg-blk-ink text-white" },
  ]
  const quick = [
    { href: "/track", icon: "box" as IconName, tint: "bg-blk-lime text-blk-ink", t: "Where is my order?", d: "Track it with your phone + order number" },
    { href: "/returns", icon: "return" as IconName, tint: "bg-blk-ink text-white", t: "Return or refund", d: `Ask within ${SITE.returns.requestDays} days of delivery` },
    { href: "/delivery", icon: "truck" as IconName, tint: "bg-blk-ink text-white", t: "Delivery times & fees", d: "Inside and outside Dhaka" },
    { href: "/faq", icon: "help" as IconName, tint: "bg-blk-lime text-blk-ink", t: "FAQ", d: "Payments, originality, prescriptions…" },
  ]
  return (
    <InfoPage
      countryCode={countryCode}
      current="/contact"
      title="Contact us"
      bg="bg-blk-paper"
      intro={<>Questions about a product, an order or a delivery? Call us {SITE.hours.toLowerCase()} - or send a message below and you&apos;ll get a ticket number by SMS.</>}
      bangla={<p>ফোন করুন <b>{SITE.phoneDisplay}</b> (সকাল ৯টা - রাত ৯টা)। অথবা নিচের ফর্মে লিখুন - টিকিট নম্বর SMS-এ পাবেন, ৭২ ঘণ্টার মধ্যে উত্তর দেব।</p>}
    >
      {/* phones: contact methods as a list, then the form, then quick links */}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-8 small:hidden">
        <ListGroup title="Get in touch" className="[&>div]:bg-blk-paper">
          {cards.map((c) => (
            <ListRow key={c.label} title={c.label} subtitle={<><span className="text-blk-ink/80">{c.value}</span>{c.sub ? <> · {c.sub}</> : null}</>} icon={c.icon} tint={c.tint} href={c.href} external />
          ))}
        </ListGroup>
        <ContactForm phone={SITE.phone} phoneDisplay={SITE.phoneDisplay} />
        <ListGroup title="Quicker answers" className="[&>div]:bg-blk-paper">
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
            <h2 className="text-[18px] font-black">Quicker answers</h2>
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
