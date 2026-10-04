import { SITE } from "@lib/site"
import InfoPage from "@modules/info/info-page"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Icon, IconName } from "@modules/common/icons/kc-icons"
import { ListGroup, ListRow } from "@modules/mobile/list"
import { Metadata } from "next"

export const metadata: Metadata = {
  title: "About us",
  alternates: { canonical: `/${process.env.NEXT_PUBLIC_DEFAULT_REGION || "bd"}/about` },
  description: "KeenCares brings original supplements, health care, beauty and baby care to every corner of Bangladesh - checked, fairly priced and delivered with cash on delivery.",
}

const PROMISE_ICONS: { icon: IconName; tint: string }[] = [
  { icon: "shield", tint: "bg-blk-green text-white" },
  { icon: "calendar", tint: "bg-blk-lime text-blk-ink" },
  { icon: "cash", tint: "bg-blk-lime text-blk-ink" },
  { icon: "phone", tint: "bg-blk-green text-white" },
]
const STEP_ICONS: IconName[] = ["bag", "check", "box", "truck"]

const PROMISES = [
  { title: "Original, or we don't sell it.", text: "We buy only from authorised importers and distributors. Every product page shows origin, importer, batch and expiry, so you can check for yourself." },
  { title: "Fresh dates.", text: "We check the expiry before packing. If it would run out soon after it reaches you, it doesn't leave the shop." },
  { title: "Pay when it arrives.", text: "Cash on delivery all over Bangladesh - or bKash, Nagad, Rocket or card if you'd rather pay now." },
  { title: "A person picks up.", text: "Questions about a product or an order? Call or message us and someone who knows the shelf answers." },
]

const STEPS = [
  ["You order", "No account needed - just your phone number."],
  ["We confirm", "A quick SMS or call to confirm cash-on-delivery orders."],
  ["We pack & ship", "Checked, sealed and handed to a trusted courier."],
  ["You receive", "Track it any time. Pay cash when it arrives."],
]

export default async function AboutPage(props: { params: Promise<{ countryCode: string }> }) {
  const { countryCode } = await props.params
  return (
    <InfoPage
      countryCode={countryCode}
      current="/about"
      title="Your partner in wellness"
      bg="bg-blk-lime"
      intro={<>KeenCares is a Dhaka shop with one simple job: get <b>original</b> health, supplement, beauty and baby-care products to people across Bangladesh - at a fair price, with fresh dates, and without the guesswork.</>}
      bangla={<p>কিনকেয়ার্স ঢাকার একটি দোকান। আমরা সারা বাংলাদেশে আসল সাপ্লিমেন্ট, স্বাস্থ্য, সৌন্দর্য ও শিশু-যত্নের পণ্য পৌঁছে দিই - ন্যায্য দামে, মেয়াদ দেখে, ক্যাশ অন ডেলিভারিতে।</p>}
    >
      {/* phones: reading mode */}
      <div className="grid gap-8 small:hidden">
        <ul className="grid gap-5">
          {PROMISES.map((p, i) => (
            <li key={p.title} className="flex gap-3.5">
              <span className={`mt-0.5 flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[9px] ${PROMISE_ICONS[i].tint}`}><Icon name={PROMISE_ICONS[i].icon} size={19} /></span>
              <span className="min-w-0">
                <span className="block text-[16px] font-semibold leading-snug">{p.title}</span>
                <span className="mt-1 block text-[16px] leading-[1.5] text-blk-ink/70">{p.text}</span>
              </span>
            </li>
          ))}
        </ul>
        <section>
          <h2 className="text-[20px] font-extrabold leading-tight tracking-[-0.01em]">Why we started</h2>
          <div className="kc-prose-info mt-2 text-[16px] leading-[1.55] text-blk-ink/85">
            <p>Buying supplements and skin care online in Bangladesh too often means fakes, old stock or prices that change by the hour. We started KeenCares to be the shop we wanted ourselves: honest labels, real stock, clear prices and someone you can call.</p>
            <p>Every product we list shows where it comes from, who imported it, its batch and its expiry. Reviews come from people who bought it - we mark them as <b>verified buyer</b> - and we never hide honest criticism.</p>
          </div>
        </section>
        <section>
          <h2 className="mb-3 text-[20px] font-extrabold leading-tight tracking-[-0.01em]">How an order works</h2>
          <ol className="overflow-hidden rounded-2xl bg-blk-paper [&>*+*]:border-t [&>*+*]:border-blk-ink/10">
            {STEPS.map(([t, d], i) => (
              <li key={t} className="flex items-start gap-3 px-4 py-3">
                <span className="mt-0.5 flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full bg-blk-green text-white"><Icon name={STEP_ICONS[i]} size={17} /></span>
                <span className="min-w-0">
                  <span className="block text-[16px] font-semibold">{t}</span>
                  <span className="block text-[14px] leading-snug text-blk-ink/70">{d}</span>
                </span>
              </li>
            ))}
          </ol>
        </section>
        <ListGroup title="Come and see us" footer={SITE.hours} className="[&>div]:bg-blk-paper">
          <ListRow title="Open in Maps" subtitle={SITE.address} icon="pin" tint="bg-blk-ink text-white" href={SITE.mapUrl} external />
          <ListRow title="Contact us" icon="chat" tint="bg-blk-green text-white" href="/contact" />
        </ListGroup>
      </div>

      <div className="hidden gap-8 small:grid">
        <ul className="border-t-2 border-blk-ink">
          {PROMISES.map((p) => (
            <li key={p.title} className="grid gap-2 border-b-2 border-blk-ink py-6 medium:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] medium:gap-10">
              <p className="kc-shout text-[40px] leading-[0.95] small:text-[48px]">{p.title}</p>
              <p className="max-w-[60ch] self-center text-[16px] leading-relaxed text-blk-ink/80">{p.text}</p>
            </li>
          ))}
        </ul>

        <section className="rounded-[24px] border-2 border-blk-ink bg-white p-5 small:p-7">
          <h2 className="text-[28px] font-black leading-tight">Why we started</h2>
          <div className="kc-prose-info mt-3 text-[16px] leading-relaxed text-blk-ink/85">
            <p>Buying supplements and skin care online in Bangladesh too often means fakes, old stock or prices that change by the hour. We started KeenCares to be the shop we wanted ourselves: honest labels, real stock, clear prices and someone you can call.</p>
            <p>Every product we list shows where it comes from, who imported it, its batch and its expiry. Reviews come from people who bought it - we mark them as <b>verified buyer</b> - and we never hide honest criticism.</p>
          </div>
        </section>

        <section className="rounded-[24px] border-2 border-blk-ink bg-white p-5 small:p-7">
          <h2 className="text-[28px] font-black leading-tight">How an order works</h2>
          <ol className="mt-5 grid gap-x-8 gap-y-5 small:grid-cols-2 medium:grid-cols-4">
            {STEPS.map(([t, d], i) => (
              <li key={t} className="border-t-2 border-blk-ink pt-3">
                <p className="kc-shout text-[44px] leading-none text-blk-leaf">{i + 1}</p>
                <p className="mt-1 text-[18px] font-black">{t}</p>
                <p className="mt-1 text-[16px] leading-snug text-blk-ink/75">{d}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="grid gap-4 rounded-[24px] border-2 border-blk-ink bg-blk-paper p-5 small:grid-cols-[1fr_auto] small:items-center small:p-7">
          <div>
            <h2 className="text-[28px] font-black leading-tight">Come and see us</h2>
            <p className="mt-1 text-[16px]">{SITE.address} · {SITE.hours}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a href={SITE.mapUrl} target="_blank" rel="noreferrer" className="inline-flex h-12 items-center rounded-full border-2 border-blk-ink bg-white px-5 text-[16px] font-bold shadow-[3px_3px_0_rgb(var(--kc-shadow))] transition-transform hover:-translate-y-0.5">Open map</a>
            <LocalizedClientLink href="/contact" className="inline-flex h-12 items-center rounded-full border-2 border-blk-ink bg-blk-ink px-5 text-[16px] font-bold text-white transition-transform hover:-translate-y-0.5">Contact us</LocalizedClientLink>
          </div>
        </section>
      </div>
    </InfoPage>
  )
}
