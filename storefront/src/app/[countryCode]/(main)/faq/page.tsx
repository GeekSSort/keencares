import { daysLabel, SITE } from "@lib/site"
import { Icon, IconName } from "@modules/common/icons/kc-icons"
import InfoPage from "@modules/info/info-page"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Metadata } from "next"

export const metadata: Metadata = {
  title: "FAQ",
  description: "Answers about originality, payments, cash on delivery, delivery times, returns and your KeenCares account.",
}

const D = SITE.delivery
type QA = { q: string; a: string; link?: { href: string; label: string } }
const GROUPS: { title: string; icon: IconName; bg: string; items: QA[] }[] = [
  {
    title: "Products", icon: "pill", bg: "bg-blk-lime",
    items: [
      { q: "Are your products original?", a: "Yes. We buy only from authorised importers and distributors. Each product page shows the country of origin, importer, batch number and expiry date, so you can check for yourself." },
      { q: "How fresh are expiry dates?", a: "We check the expiry before packing every order. The expiry shown on the product page is the batch we're currently sending." },
      { q: "Can I order prescription medicine?", a: "Not online. Prescription medicines are marked on their page — call us or visit the shop with a valid prescription and our team will help." },
      { q: "Which product is right for me?", a: "Call or message us and we'll explain the options. For health conditions, pregnancy or if you take medicine, please ask your doctor first — our product information is not medical advice." },
      { q: "An item is out of stock. Will it come back?", a: "Tap “Notify me” on the product page and leave your number — we'll SMS you when it's back." },
    ],
  },
  {
    title: "Orders & payment", icon: "cash", bg: "bg-blk-sun",
    items: [
      { q: "Do I need an account to order?", a: "No. Just your name, phone number and address. An account lets you see past orders and re-order quickly." },
      { q: "How can I pay?", a: "Cash on delivery anywhere in Bangladesh, or pay online with bKash, or via SSLCommerz with Nagad, Rocket, Visa, Mastercard, Amex or internet banking." },
      { q: "Why did I get an SMS asking me to confirm?", a: "For cash-on-delivery orders we confirm before shipping, to stop fake orders. Tap the link in the SMS (or answer our call) — unconfirmed orders aren't sent." },
      { q: "Can I change or cancel my order?", a: "Yes, until it's handed to the courier. Use the link in your SMS, or call us." },
      { q: "Do you give a receipt?", a: "Yes. Every parcel has an invoice, and you can download it from your order page any time." },
      { q: "Do you have bundle offers?", a: "Yes — bundles of products that work well together, at a lower price than buying separately.", link: { href: "/bundles", label: "See bundles" } },
    ],
  },
  {
    title: "Delivery", icon: "truck", bg: "bg-blk-sky",
    items: [
      { q: "How much is delivery?", a: `Inside Dhaka City ৳${D.insideFee}, outside Dhaka ৳${D.outsideFee}.${D.freeOver ? ` Free on orders over ৳${D.freeOver.toLocaleString("en-IN")}.` : ""}` },
      { q: "How long does delivery take?", a: `Usually ${daysLabel(D.insideDays)} inside Dhaka City and ${daysLabel(D.outsideDays)} outside Dhaka, from when your order is confirmed.` },
      { q: "How do I track my parcel?", a: "We SMS you the courier and tracking code when it ships. You can also track it with your phone and order number.", link: { href: "/track", label: "Track order" } },
      { q: "Can I check the product before paying?", a: "Yes — open the parcel and check it in front of the rider. If it's wrong or damaged, refuse it and you pay nothing." },
    ],
  },
  {
    title: "Returns", icon: "return", bg: "bg-blk-rose",
    items: [
      { q: "Can I return a product?", a: `Yes, if it's unused and sealed and you ask within ${SITE.returns.requestDays} days of delivery. Opened supplements, cosmetics and medicines can't be returned for hygiene and safety.`, link: { href: "/returns", label: "Full return policy" } },
      { q: "I received a damaged or wrong item.", a: `Tell us within ${SITE.returns.damagedHours} hours with photos. We'll replace it or refund you in full, including delivery.` },
      { q: "How fast are refunds?", a: `Within ${SITE.returns.refundBusinessDays} working days after we receive the return — to your bKash/Nagad wallet, card, or bank account.` },
    ],
  },
  {
    title: "Your account", icon: "user", bg: "bg-white",
    items: [
      { q: "How do I sign in?", a: "With your mobile number and password — or tap “Sign in with a code” and we'll SMS you a one-time code." },
      { q: "I forgot my password.", a: "On the sign-in page tap “Forgot password”. We'll SMS a code so you can set a new one." },
      { q: "I ordered as a guest. Can I see my orders?", a: "Yes. Sign in or create an account with the same mobile number and your earlier orders appear automatically." },
    ],
  },
]

export default async function FaqPage(props: { params: Promise<{ countryCode: string }> }) {
  const { countryCode } = await props.params
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: GROUPS.flatMap((g) => g.items).map((i) => ({ "@type": "Question", name: i.q, acceptedAnswer: { "@type": "Answer", text: i.a } })),
  }
  return (
    <InfoPage
      countryCode={countryCode}
      current="/faq"
      title="Questions? Answers."
      bg="bg-blk-lime"
      intro={<>The things people ask us most. Can&apos;t find yours? <LocalizedClientLink href="/contact" className="font-bold underline underline-offset-4">Contact us</LocalizedClientLink> or call {SITE.phoneDisplay}.</>}
      bangla={<p>আসল পণ্য, ক্যাশ অন ডেলিভারি, ডেলিভারি সময়, রিটার্ন ও অ্যাকাউন্ট নিয়ে সাধারণ প্রশ্নের উত্তর। আরও জানতে কল করুন {SITE.phoneDisplay}।</p>}
    >
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      {/* phones: grouped expandable rows */}
      <div className="grid gap-7 small:hidden">
        {GROUPS.map((g) => (
          <section key={g.title}>
            <h2 className="flex items-center gap-2 px-4 pb-1.5 text-[15px] font-semibold text-blk-ink/60">
              <span className={`flex h-[22px] w-[22px] items-center justify-center rounded-[6px] text-blk-ink ${g.bg === "bg-white" ? "bg-blk-ink/10" : g.bg}`}><Icon name={g.icon} size={14} /></span>
              {g.title}
            </h2>
            <div className="overflow-hidden rounded-2xl bg-blk-paper [&>*+*]:border-t [&>*+*]:border-blk-ink/10">
              {g.items.map((i) => (
                <details key={i.q} className="group">
                  <summary className="flex min-h-[52px] cursor-pointer list-none items-center gap-3 px-4 py-3 text-[16px] font-medium leading-snug transition-colors active:bg-blk-ink/5 [&::-webkit-details-marker]:hidden">
                    <span className="flex-1">{i.q}</span>
                    <Icon name="down" size={18} className="shrink-0 text-blk-ink/35 transition-transform duration-300 group-open:rotate-180" />
                  </summary>
                  <div className="px-4 pb-4 text-[16px] leading-[1.55] text-blk-ink/75">
                    <p>{i.a}</p>
                    {i.link && (
                      <LocalizedClientLink href={i.link.href} className="mt-2 inline-flex items-center gap-1 font-semibold text-blk-green">{i.link.label}<Icon name="forward" size={16} /></LocalizedClientLink>
                    )}
                  </div>
                </details>
              ))}
            </div>
          </section>
        ))}
      </div>

      <nav aria-label="FAQ topics" className="mb-6 hidden flex-wrap gap-2 small:flex">
        {GROUPS.map((g) => (
          <a key={g.title} href={`#faq-${g.title.toLowerCase().replace(/\W+/g, "-")}`} className={`inline-flex h-10 items-center gap-1.5 rounded-full border-2 border-blk-ink px-4 text-[14px] font-bold transition-transform hover:-translate-y-0.5 ${g.bg}`}>
            <Icon name={g.icon} size={16} />{g.title}
          </a>
        ))}
      </nav>
      <div className="hidden gap-8 small:grid">
        {GROUPS.map((g) => (
          <section key={g.title} id={`faq-${g.title.toLowerCase().replace(/\W+/g, "-")}`} className="scroll-mt-[190px] small:scroll-mt-[170px]">
            <h2 className="mb-3 flex items-center gap-2 text-[26px] font-black">
              <span className={`flex h-10 w-10 items-center justify-center rounded-full border-2 border-blk-ink ${g.bg}`}>
                <Icon name={g.icon} size={20} />
              </span>
              {g.title}
            </h2>
            <div className="grid gap-2">
              {g.items.map((i) => (
                <details key={i.q} className="group rounded-[20px] border-2 border-blk-ink bg-white open:shadow-[4px_4px_0_rgb(var(--kc-shadow))] transition-shadow">
                  <summary className="flex min-h-[56px] cursor-pointer list-none items-center gap-3 px-5 py-3 text-[17px] font-bold [&::-webkit-details-marker]:hidden">
                    <span className="flex-1">{i.q}</span>
                    <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blk-paper text-[20px] leading-none transition-transform duration-300 group-open:rotate-45 group-open:bg-blk-lime">+</span>
                  </summary>
                  <div className="px-5 pb-5 text-[16px] leading-relaxed text-blk-ink/85">
                    <p>{i.a}</p>
                    {i.link && (
                      <LocalizedClientLink href={i.link.href} className="mt-2 inline-block font-bold text-blk-green underline underline-offset-4">{i.link.label} →</LocalizedClientLink>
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
