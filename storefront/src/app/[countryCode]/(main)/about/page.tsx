import { getShopDetails } from "@lib/data/kc"
import { getLang, getT } from "@lib/i18n/server"
import { pillClass } from "@modules/common/components/pill"
import InfoPage from "@modules/info/info-page"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Icon, IconName } from "@modules/common/icons/kc-icons"
import { ListGroup, ListRow } from "@modules/mobile/list"
import { Metadata } from "next"

export const metadata: Metadata = {
  title: "About us",
  alternates: { canonical: "/about" },
  description: "KeenCares brings original supplements, health care, beauty and baby care to every corner of Bangladesh - checked, fairly priced and delivered with cash on delivery.",
}

const PROMISE_ICONS: { icon: IconName; tint: string }[] = [
  { icon: "shield", tint: "bg-blk-green text-white" },
  { icon: "calendar", tint: "bg-blk-lime text-blk-ink" },
  { icon: "cash", tint: "bg-blk-lime text-blk-ink" },
  { icon: "phone", tint: "bg-blk-green text-white" },
]
const STEP_ICONS: IconName[] = ["bag", "check", "box", "truck"]

export default async function AboutPage(props: { params: Promise<{ countryCode: string }> }) {
  const { countryCode } = await props.params
  const t = await getT()
  const shop = await getShopDetails()
  const hours = (await getLang()) === "bn" ? shop.hoursBn : shop.hours
  const PROMISES = [
    { title: t("Original, or we don't sell it.", "অরিজিনাল না হলে আমরা বেচি না।"), text: t("We buy only from authorised importers and distributors. Product pages show origin, importer, batch and expiry where the pack prints them, so you can check for yourself.", "আমরা শুধু অনুমোদিত আমদানিকারক ও ডিস্ট্রিবিউটরের কাছ থেকে কিনি। পণ্যের পেজে (প্যাকেটে ছাপা থাকলে) দেশ, আমদানিকারক, ব্যাচ ও মেয়াদ লেখা থাকে, নিজেই মিলিয়ে নিতে পারেন।") },
    { title: t("Fresh dates.", "মেয়াদ দেখে দিই।"), text: t("We check the expiry before packing. If it would run out soon after it reaches you, it doesn't leave the shop.", "প্যাক করার আগে মেয়াদ দেখি। হাতে পাওয়ার কিছুদিনের মধ্যেই মেয়াদ শেষ হবে, এমন পণ্য দোকান থেকে বের হয় না।") },
    { title: t("Pay when it arrives.", "হাতে পেয়ে টাকা দিন।"), text: t("Cash on delivery all over Bangladesh - or bKash, Nagad, Rocket or card if you'd rather pay now.", "সারা বাংলাদেশে ক্যাশ অন ডেলিভারি। আগে দিতে চাইলে বিকাশ, নগদ, রকেট বা কার্ডেও দেওয়া যায়।") },
    { title: t("A person picks up.", "ফোন ধরে মানুষ।"), text: t("Questions about a product or an order? Call or message us and someone who knows the shelf answers.", "পণ্য বা অর্ডার নিয়ে প্রশ্ন? কল বা মেসেজ করুন, যিনি পণ্য চেনেন তিনিই উত্তর দেবেন।") },
  ]
  const STEPS = [
    [t("You order", "আপনি অর্ডার করেন"), t("No account needed - just your phone number.", "অ্যাকাউন্ট লাগে না, শুধু মোবাইল নম্বর।")],
    [t("We confirm", "আমরা কনফার্ম করি"), t("A quick SMS or call to confirm cash-on-delivery orders.", "ক্যাশ অন ডেলিভারির অর্ডার SMS বা কলে কনফার্ম করি।")],
    [t("We pack & ship", "প্যাক করে পাঠাই"), t("Checked, sealed and handed to a trusted courier.", "দেখে, সিল করে বিশ্বস্ত কুরিয়ারে দিই।")],
    [t("You receive", "আপনি হাতে পান"), t("Track it any time. Pay cash when it arrives.", "যেকোনো সময় ট্র্যাক করুন। হাতে পেয়ে টাকা দিন।")],
  ]
  const why = t(
    <>
      <p>Buying supplements and skin care online in Bangladesh too often means fakes, old stock or prices that change by the hour. We started KeenCares to be the shop we wanted ourselves: honest labels, real stock, clear prices and someone you can call.</p>
      <p>Where the pack prints them, a product page shows where it comes from, who imported it, and its batch and expiry. Reviews come from people who bought it - we mark them as <b>verified buyer</b> - and we never hide honest criticism.</p>
    </>,
    <>
      <p>বাংলাদেশে অনলাইনে সাপ্লিমেন্ট আর স্কিন কেয়ার কিনতে গেলে প্রায়ই নকল, পুরনো স্টক বা ঘণ্টায় ঘণ্টায় বদলানো দামের মুখে পড়তে হয়। নিজেরা যেমন দোকান চাইতাম, KeenCares তেমনই: সঠিক লেবেল, আসল স্টক, পরিষ্কার দাম আর কল করলে কথা বলার মানুষ।</p>
      <p>পণ্যের গায়ে ছাপা থাকলে পাতায় লেখা থাকে কোন দেশের, কে আমদানি করেছে, ব্যাচ ও মেয়াদ। রিভিউ দেন যাঁরা কিনেছেন তাঁরাই, আমরা তাঁদের <b>যাচাই করা ক্রেতা</b> হিসেবে চিহ্নিত করি। খারাপ রিভিউও আমরা লুকাই না।</p>
    </>
  )
  return (
    <InfoPage
      countryCode={countryCode}
      current="/about"
      title={t("Your partner in wellness", "সুস্থতার সঙ্গী")}
      bg="bg-blk-lime"
      intro={t(
        <>KeenCares is a Dhaka shop with one simple job: get <b>original</b> health, supplement, beauty and baby-care products to people across Bangladesh - at a fair price, with fresh dates, and without the guesswork.</>,
        <>KeenCares ঢাকার একটি দোকান। আমাদের কাজ একটাই: সারা বাংলাদেশে <b>অরিজিনাল</b> হেলথকেয়ার, সাপ্লিমেন্ট, বিউটি ও বেবি কেয়ার পণ্য পৌঁছে দেওয়া। ন্যায্য দামে, মেয়াদ দেখে, ক্যাশ অন ডেলিভারিতে।</>
      )}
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
          <h2 className="text-[20px] font-extrabold leading-tight tracking-[-0.01em]">{t("Why we started", "কেন শুরু করলাম")}</h2>
          <div className="kc-prose-info mt-2 text-[16px] leading-[1.55] text-blk-ink/85">
            {why}
          </div>
        </section>
        <section>
          <h2 className="mb-3 text-[20px] font-extrabold leading-tight tracking-[-0.01em]">{t("How an order works", "অর্ডার যেভাবে হয়")}</h2>
          <ol className="overflow-hidden rounded-2xl bg-blk-paper [&>*+*]:border-t [&>*+*]:border-blk-ink/10">
            {STEPS.map(([h, d], i) => (
              <li key={h} className="flex items-start gap-3 px-4 py-3">
                <span className="mt-0.5 flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full bg-blk-green text-white"><Icon name={STEP_ICONS[i]} size={17} /></span>
                <span className="min-w-0">
                  <span className="block text-[16px] font-semibold">{h}</span>
                  <span className="block text-[14px] leading-snug text-blk-ink/70">{d}</span>
                </span>
              </li>
            ))}
          </ol>
        </section>
        <ListGroup title={t("Come and see us", "দোকানে আসুন")} footer={hours} className="[&>div]:bg-blk-paper">
          <ListRow title={t("Open in Maps", "ম্যাপে দেখুন")} subtitle={shop.address} icon="pin" tint="bg-blk-ink text-white" href={shop.mapUrl} external />
          <ListRow title={t("Contact us", "যোগাযোগ")} icon="chat" tint="bg-blk-green text-white" href="/contact" />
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
          <h2 className="text-[28px] font-black leading-tight">{t("Why we started", "কেন শুরু করলাম")}</h2>
          <div className="kc-prose-info mt-3 text-[16px] leading-relaxed text-blk-ink/85">
            {why}
          </div>
        </section>

        <section className="rounded-[24px] border-2 border-blk-ink bg-white p-5 small:p-7">
          <h2 className="text-[28px] font-black leading-tight">{t("How an order works", "অর্ডার যেভাবে হয়")}</h2>
          <ol className="mt-5 grid gap-x-8 gap-y-5 small:grid-cols-2 medium:grid-cols-4">
            {STEPS.map(([h, d], i) => (
              <li key={h} className="border-t-2 border-blk-ink pt-3">
                <p className="kc-shout text-[44px] leading-none text-blk-leaf">{i + 1}</p>
                <p className="mt-1 text-[18px] font-black">{h}</p>
                <p className="mt-1 text-[16px] leading-snug text-blk-ink/75">{d}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="grid gap-4 rounded-[24px] border-2 border-blk-ink bg-blk-paper p-5 small:grid-cols-[1fr_auto] small:items-center small:p-7">
          <div>
            <h2 className="text-[28px] font-black leading-tight">{t("Come and see us", "দোকানে আসুন")}</h2>
            <p className="mt-1 text-[16px]">{shop.address} · {hours}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a href={shop.mapUrl} target="_blank" rel="noreferrer" className={pillClass({ variant: "white", size: "btn-sm", className: "shadow-[3px_3px_0_rgb(var(--kc-shadow))] transition-transform hover:-translate-y-0.5" })}>{t("Open map", "ম্যাপে দেখুন")}</a>
            <LocalizedClientLink href="/contact" className="inline-flex h-12 items-center rounded-full border-2 border-blk-ink bg-blk-ink px-5 text-[16px] font-bold text-white transition-transform hover:-translate-y-0.5">{t("Contact us", "যোগাযোগ")}</LocalizedClientLink>
          </div>
        </section>
      </div>
    </InfoPage>
  )
}
