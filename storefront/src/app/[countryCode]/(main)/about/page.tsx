import { SITE } from "@lib/site"
import InfoPage from "@modules/info/info-page"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Metadata } from "next"

export const metadata: Metadata = {
  title: "About us",
  description: "KeenCares brings original supplements, health care, beauty and baby care to every corner of Bangladesh — checked, fairly priced and delivered with cash on delivery.",
}

const PROMISES = [
  { emoji: "✅", title: "100% original", text: "We buy from authorised importers and distributors only. Every product page shows origin, importer, batch and expiry.", bg: "bg-blk-lime" },
  { emoji: "📅", title: "Fresh dates", text: "We check expiry before packing. If it would expire soon after delivery, it doesn't leave the shop.", bg: "bg-blk-sky" },
  { emoji: "💵", title: "Pay on delivery", text: "Cash on delivery all over Bangladesh, or pay online with bKash, Nagad, Rocket or card.", bg: "bg-blk-sun" },
  { emoji: "💬", title: "Real people", text: "Questions about a product? Call or message us — a person answers, not a bot.", bg: "bg-blk-rose" },
]

export default async function AboutPage(props: { params: Promise<{ countryCode: string }> }) {
  const { countryCode } = await props.params
  return (
    <InfoPage
      countryCode={countryCode}
      current="/about"
      kicker="About KeenCares"
      title="Your partner in wellness"
      bg="bg-blk-lime"
      intro={<>KeenCares is a Dhaka shop with one simple job: get <b>original</b> health, supplement, beauty and baby-care products to people across Bangladesh — at a fair price, with fresh dates, and without the guesswork.</>}
      bangla={<p>কিনকেয়ার্স ঢাকার একটি দোকান। আমরা সারা বাংলাদেশে আসল সাপ্লিমেন্ট, স্বাস্থ্য, সৌন্দর্য ও শিশু-যত্নের পণ্য পৌঁছে দিই — ন্যায্য দামে, মেয়াদ দেখে, ক্যাশ অন ডেলিভারিতে।</p>}
    >
      <div className="grid gap-8">
        <ul className="grid gap-3 xsmall:grid-cols-2">
          {PROMISES.map((p, i) => (
            <li
              key={p.title}
              className={`rounded-[24px] border-2 border-blk-ink p-5 shadow-[4px_4px_0_#10201A] motion-safe:animate-kc-fade-up ${p.bg}`}
              style={{ animationDelay: `${i * 70}ms` }}
            >
              <span className="text-[32px]" aria-hidden>{p.emoji}</span>
              <p className="mt-1 text-[22px] font-black leading-tight">{p.title}</p>
              <p className="mt-1 text-[15px] leading-relaxed">{p.text}</p>
            </li>
          ))}
        </ul>

        <div className="grid gap-3 rounded-[28px] border-2 border-blk-ink bg-blk-green p-6 text-white small:grid-cols-3 small:p-8">
          {[
            ["97%", "of customers say they trust us"],
            ["64", "districts we deliver to"],
            ["7 days", "a week — we answer the phone"],
          ].map(([n, l]) => (
            <div key={l}>
              <p className="kc-shout text-[64px] leading-none text-blk-lime">{n}</p>
              <p className="text-[15px] font-semibold text-white/85">{l}</p>
            </div>
          ))}
        </div>

        <section className="rounded-[24px] border-2 border-blk-ink bg-white p-5 small:p-7">
          <h2 className="text-[26px] font-black leading-tight">Why we started</h2>
          <div className="kc-prose-info mt-3 text-[16px] leading-relaxed text-blk-ink/85">
            <p>Buying supplements and skin care online in Bangladesh too often means fakes, old stock or prices that change by the hour. We started KeenCares to be the shop we wanted ourselves: honest labels, real stock, clear prices and someone you can call.</p>
            <p>Every product we list shows where it comes from, who imported it, its batch and its expiry. Reviews come from people who bought it — we mark them as <b>verified buyer</b> — and we never hide honest criticism.</p>
          </div>
        </section>

        <section className="rounded-[24px] border-2 border-blk-ink bg-white p-5 small:p-7">
          <h2 className="text-[26px] font-black leading-tight">How an order works</h2>
          <ol className="mt-4 grid gap-3 medium:grid-cols-4">
            {[
              ["🛒", "You order", "No account needed — just your phone number."],
              ["📲", "We confirm", "A quick SMS or call to confirm cash-on-delivery orders."],
              ["📦", "We pack & ship", "Checked, sealed and handed to a trusted courier."],
              ["🏠", "You receive", "Track it any time. Pay cash when it arrives."],
            ].map(([e, t, d], i) => (
              <li key={t} className="rounded-2xl bg-blk-paper p-4">
                <p className="text-[13px] font-black text-blk-green">STEP {i + 1}</p>
                <p className="mt-1 text-[18px] font-black"><span aria-hidden>{e}</span> {t}</p>
                <p className="mt-1 text-[14px] leading-snug text-blk-ink/75">{d}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="grid gap-4 rounded-[24px] border-2 border-blk-ink bg-blk-sky p-5 small:grid-cols-[1fr_auto] small:items-center small:p-7">
          <div>
            <h2 className="text-[26px] font-black leading-tight">Come and see us</h2>
            <p className="mt-1 text-[16px]">{SITE.address} · {SITE.hours}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a href={SITE.mapUrl} target="_blank" rel="noreferrer" className="inline-flex h-12 items-center rounded-full border-2 border-blk-ink bg-white px-5 text-[15px] font-bold shadow-[3px_3px_0_#10201A] transition-transform hover:-translate-y-0.5">Open map</a>
            <LocalizedClientLink href="/contact" className="inline-flex h-12 items-center rounded-full border-2 border-blk-ink bg-blk-ink px-5 text-[15px] font-bold text-white transition-transform hover:-translate-y-0.5">Contact us</LocalizedClientLink>
          </div>
        </section>
      </div>
    </InfoPage>
  )
}
