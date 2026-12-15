import { getDeliveryRules, getShopDetails } from "@lib/data/kc"
import { getReviews } from "@lib/data/pdp"
import type { AdPage } from "@lib/data/ad-pages"
import { SITE, daysLabel } from "@lib/site"
import { bnDigits, packLine, taka, videoEmbed } from "@lib/util/ad-page"
import { canOptimise } from "@lib/util/banner-image"
import { productFaq } from "@lib/util/product-faq"
import { HttpTypes } from "@medusajs/types"
import { Icon } from "@modules/common/icons/kc-icons"
import Image from "next/image"
import { Gallery, InfoBlocks, Testimonials } from "./extras"
import AdOrderForm from "./order-form"
import { AdTracker, StickyOrderBar, VideoPlayer } from "./parts"

const INK = "text-[#0E281A]"
const CARD = "rounded-[22px] border border-[#0E281A]/10 bg-white p-5 small:p-6"

/** The big green button of the first screen: it jumps to the order form. */
function OrderButton({ label }: { label: string }) {
  return (
    <a href="#order" className="mt-5 flex h-14 w-full items-center justify-center gap-2 rounded-full bg-[#00873F] px-8 text-[18px] font-bold text-white shadow-[0_8px_24px_rgba(0,135,63,0.35)] transition-transform active:scale-[0.98] motion-safe:hover:-translate-y-0.5" data-testid="ad-order-now">
      <Icon name="bag" size={20} />{label}
    </a>
  )
}

/** A stored text as lines: a blank line or a new line starts a new one. */
const lines = (s: unknown) => String(s || "").split("\n").map((l) => l.replace(/^[-•*]\s*/, "").trim()).filter(Boolean)

/**
 * The ad page: one product, top to bottom the way Bangladeshi ad pages are read on a phone: the headline that matches the ad, the photos
 * and the price with an Order button, why buy it, a video, the owner's information blocks and pictures (extras.tsx) with the Order button
 * again, how to use it, customers' messages and reviews, the order form, questions, and a call box.
 * Fixed light colours on purpose: an ad page looks the same in a phone's dark mode.
 */
export default async function AdPageTemplate({ page, product }: { page: AdPage; product: HttpTypes.StoreProduct }) {
  const lang = page.lang
  const t = (en: string, bn: string) => (lang === "bn" ? bn : en)
  const [rules, shop, reviews] = await Promise.all([
    getDeliveryRules(),
    getShopDetails(),
    page.sections.includes("reviews") ? getReviews(product.id, { limit: 3 }) : Promise.resolve(null),
  ])
  const variant = product.variants?.find((v) => v.id === page.variant_id) || product.variants?.[0]
  const regular = Number(variant?.calculated_price?.calculated_amount ?? 0)
  const meta = (product.metadata || {}) as Record<string, any>
  const original = Math.max(Number(variant?.calculated_price?.original_amount ?? 0), Number(meta.kc_mrp) || 0)
  const inStock = !variant?.manage_inventory || !!variant?.allow_backorder || Number(variant?.inventory_quantity ?? 0) > 0
  const packs = page.packs.map((p) => ({ ...p, ...packLine(p, regular, original) }))
  const first = packs[0]
  const points = page.points.length ? page.points : lines(meta.kc_highlights).map((l) => l.split(" | ")[0]).slice(0, 8)
  const photos = [page.image, ...(product.images || []).map((i) => i.url), product.thumbnail].filter((u, i, a): u is string => !!u && a.indexOf(u) === i).slice(0, 6)
  const video = videoEmbed(page.video_url)
  const howTo = page.sections.includes("how_to_use") ? lines(meta.kc_how_to_use) : []
  const ingredients = page.sections.includes("ingredients") ? lines(meta.kc_ingredients) : []
  // a Bangla page writes its numbers in Bangla digits ("১-২ দিন"), like the rest of its lines
  const days = (r: [number, number]) => (lang === "bn" ? bnDigits(daysLabel(r, lang)) : daysLabel(r, lang))
  const faq = page.sections.includes("faq")
    ? productFaq({ title: product.title, t, price: taka(first.total / first.qty), meta, site: { ...SITE, delivery: { ...SITE.delivery, ...rules } }, days }).slice(0, 6)
    : []
  const rating = reviews && reviews.summary.count > 0 ? reviews.summary : null
  const wa = shop.whatsapp ? `https://wa.me/${shop.whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(t(`Hi, I want to order: ${product.title}`, `আমি অর্ডার করতে চাই: ${product.title}`))}` : ""
  const head = lang === "bn" ? "kc-shout kc-bn" : "kc-shout"

  return (
    <div className={`kc-light min-h-dvh bg-[#FAF8F4] ${INK}`} lang={lang} data-testid="ad-page">
      <AdTracker handle={page.handle} productId={product.id} value={first.total} />
      <header className="sticky top-0 z-30 border-b border-[#0E281A]/10 bg-[#FAF8F4]/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-[1040px] items-center justify-between px-4">
          {/* not a link: the page is the whole visit */}
          <img src="/keencares-logo.svg" alt="KeenCares" width={2000} height={567} className="h-8 w-auto" />
          <a href={`tel:${shop.phone}`} className="flex h-10 items-center gap-2 rounded-full border border-[#0E281A]/15 bg-white px-4 text-[14px] font-semibold"><Icon name="phone" size={16} />{shop.phoneDisplay}</a>
        </div>
      </header>

      <main className="mx-auto max-w-[1040px] px-4 pb-28 small:pb-16">
        {/* the first screen: headline, photos, price, order button */}
        <section className="grid gap-6 pt-5 small:grid-cols-2 small:items-center small:gap-10 small:pt-10">
          <div className="small:order-2">
            <h1 className={`${head} text-[32px] leading-[1.1] small:text-[48px]`}>{page.title}</h1>
            {page.subline && <p className="mt-3 text-[17px] leading-relaxed text-[#0E281A]/80 small:text-[19px]">{page.subline}</p>}
            {rating && (
              <p className="mt-3 flex items-center gap-1.5 text-[15px]"><span className="text-[#E49B00]" aria-hidden>★★★★★</span><span className="font-semibold">{rating.average.toFixed(1)}</span><span className="text-[#0E281A]/70">({t(`${rating.count} reviews`, `${rating.count}টি রিভিউ`)})</span></p>
            )}
          </div>
          <div className="small:order-1 small:row-span-2">
            <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto rounded-[24px] [scrollbar-width:none]" aria-label={t("Photos", "ছবি")}>
              {photos.map((src, i) => (
                <div key={src} className="relative aspect-square w-full shrink-0 snap-center overflow-hidden rounded-[24px] bg-[#DCEFF8]">
                  <Image src={src} alt={i === 0 ? product.title : ""} fill sizes="(min-width: 1024px) 500px, 100vw" className="object-contain p-[4%]" priority={i === 0} unoptimized={!canOptimise(src)} />
                </div>
              ))}
            </div>
            {photos.length > 1 && <p className="mt-2 text-center text-[13px] text-[#0E281A]/60">{t(`Swipe for more photos (${photos.length})`, `আরও ছবি দেখতে সরান (${photos.length})`)}</p>}
          </div>
          <div className="small:order-3">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="text-[36px] font-bold leading-none text-[#00873F]">{taka(first.total)}</span>
              {first.was && <s className="text-[20px] text-[#0E281A]/50">{taka(first.was)}</s>}
              {first.save > 0 && <span className="rounded-full bg-[#E0FA58] px-3 py-1 text-[14px] font-bold">{t(`Save ${taka(first.save)}`, `${taka(first.save)} সাশ্রয়`)}</span>}
            </div>
            {first.qty > 1 && <p className="mt-1 text-[14px] text-[#0E281A]/70">{t(`${first.qty} pieces`, `${bnDigits(String(first.qty))} পিস`)}</p>}
            <ul className="mt-4 grid grid-cols-2 gap-2 text-[14px] font-medium">
              {[["shield", t("100% original", "১০০% অরিজিনাল")], ["cash", t("Cash on delivery", "ক্যাশ অন ডেলিভারি")], ["truck", t(`Dhaka ${days(SITE.delivery.insideDays)}`, `ঢাকায় ${days(SITE.delivery.insideDays)}`)], ["return", t("Easy returns", "সহজ রিটার্ন")]].map(([icon, label]) => (
                <li key={icon} className="flex items-center gap-2 rounded-xl bg-white px-3 py-2.5 ring-1 ring-[#0E281A]/10"><Icon name={icon as any} size={18} className="shrink-0 text-[#00873F]" />{label}</li>
              ))}
            </ul>
            {inStock ? <OrderButton label={t("Order now", "অর্ডার করুন")} /> : <p className="mt-5 rounded-2xl bg-red-100 p-4 text-[15px] font-semibold">{t("Sold out just now. Call us and we will tell you when it is back.", "এই মুহূর্তে স্টকে নেই। ফোন করুন, ফিরে এলে জানিয়ে দেব।")}</p>}
          </div>
        </section>

        <div className="mx-auto mt-10 max-w-[720px] space-y-6 small:mt-14">
          {points.length > 0 && (
            <section className={CARD} aria-labelledby="ad-why">
              <h2 id="ad-why" className={`${head} text-[26px] small:text-[32px]`}>{t("Why people buy it", "কেন কিনবেন")}</h2>
              <ul className="mt-4 space-y-3">
                {points.map((p) => <li key={p} className="flex gap-3 text-[17px] leading-snug"><span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#00873F] text-white"><Icon name="check" size={14} /></span>{p}</li>)}
              </ul>
            </section>
          )}

          {video && <VideoPlayer video={video} title={t("Watch the video", "ভিডিওটি দেখুন")} />}

          <InfoBlocks blocks={page.blocks} head={head} />
          <Gallery pics={page.gallery} title={t("Pictures", "ছবি")} />
          {/* a long page offers the order again halfway, as the ad pages shoppers know do */}
          {inStock && (page.blocks.length > 0 || page.gallery.length > 0) && <div className="-mt-1"><OrderButton label={t("Order now", "অর্ডার করুন")} /></div>}

          {(howTo.length > 0 || ingredients.length > 0) && (
            <section className={`${CARD} grid gap-6 ${howTo.length && ingredients.length ? "small:grid-cols-2" : ""}`}>
              {howTo.length > 0 && <div><h2 className="text-[20px] font-bold">{t("How to use", "ব্যবহারের নিয়ম")}</h2><ol className="mt-3 list-decimal space-y-1.5 pl-5 text-[16px] leading-relaxed">{howTo.map((l) => <li key={l}>{l}</li>)}</ol></div>}
              {ingredients.length > 0 && <div><h2 className="text-[20px] font-bold">{t("Ingredients", "উপাদান")}</h2><ul className="mt-3 list-disc space-y-1.5 pl-5 text-[16px] leading-relaxed">{ingredients.map((l) => <li key={l}>{l}</li>)}</ul></div>}
            </section>
          )}

          <Testimonials items={page.testimonials} head={head} title={t("What our customers say", "ক্রেতাদের মতামত")} sub={t("Messages from people who bought it.", "যাঁরা কিনেছেন তাঁদের পাঠানো মেসেজ।")} open={t("Open the message full size", "মেসেজটি বড় করে দেখুন")} />

          {reviews && reviews.reviews.length > 0 && (
            <section className={CARD} aria-labelledby="ad-reviews">
              <h2 id="ad-reviews" className={`${head} text-[26px] small:text-[32px]`}>{t("What buyers say", "ক্রেতারা যা বলছেন")}</h2>
              <ul className="mt-4 space-y-3">
                {reviews.reviews.map((r) => (
                  <li key={r.id} className="rounded-2xl bg-[#F3F6F1] p-4">
                    <p className="text-[15px]"><span className="text-[#E49B00]" aria-label={t(`${r.rating} of 5`, `৫-এ ${r.rating}`)}>{"★".repeat(r.rating)}</span> <span className="font-semibold">{r.name}</span>{r.verified && <span className="ml-2 text-[13px] text-[#00873F]">✓ {t("bought it", "কিনেছেন")}</span>}</p>
                    {r.title && <p className="mt-1 font-semibold">{r.title}</p>}
                    {r.body && <p className="mt-1 text-[15px] leading-relaxed text-[#0E281A]/85">{r.body}</p>}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section id="order" className="scroll-mt-20 rounded-[26px] border-2 border-[#00873F] bg-white p-5 small:p-7" aria-labelledby="ad-order">
            <h2 id="ad-order" className={`${head} text-[28px] small:text-[34px]`}>{t("Order here", "এখানে অর্ডার করুন")}</h2>
            <p className="mt-1 text-[15px] text-[#0E281A]/75">{t("Fill in the form and press the button. Pay in cash when the parcel arrives.", "ফর্মটি পূরণ করে বোতাম চাপুন। পার্সেল হাতে পেয়ে টাকা দিন।")}</p>
            {inStock ? (
              <AdOrderForm
                handle={page.handle} lang={lang} title={product.title} thumbnail={product.thumbnail} productId={product.id}
                packs={packs.map(({ qty, label, total, was, save }) => ({ qty, label, total, was, save }))} unit={regular} original={original}
                rules={rules} shopPhone={shop.phone} shopPhoneDisplay={shop.phoneDisplay}
              />
            ) : <p className="mt-4 rounded-2xl bg-red-100 p-4 text-[15px] font-semibold">{t("Sold out just now. Call us and we will tell you when it is back.", "এই মুহূর্তে স্টকে নেই। ফোন করুন, ফিরে এলে জানিয়ে দেব।")}</p>}
          </section>

          {faq.length > 0 && (
            <section className={CARD} aria-labelledby="ad-faq">
              <h2 id="ad-faq" className={`${head} text-[26px] small:text-[32px]`}>{t("Questions", "প্রশ্ন ও উত্তর")}</h2>
              <div className="mt-3 divide-y divide-[#0E281A]/10">
                {faq.map((f, i) => (
                  <details key={f.q} name="ad-faq" open={i === 0} className="group py-3">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[16px] font-semibold [&::-webkit-details-marker]:hidden">{f.q}<span className="text-[22px] leading-none text-[#00873F] transition-transform group-open:rotate-45" aria-hidden>+</span></summary>
                    <p className="mt-2 text-[15px] leading-relaxed text-[#0E281A]/80">{f.a}</p>
                  </details>
                ))}
              </div>
            </section>
          )}

          <section className="rounded-[22px] bg-[#0D331D] p-6 text-white">
            <p className="text-[20px] font-bold">{t("Want to order by phone?", "ফোনে অর্ডার করতে চান?")}</p>
            <p className="mt-1 text-[15px] text-white/80">{t("Call or WhatsApp us, we will take the order for you.", "ফোন বা WhatsApp করুন, আমরাই অর্ডার নিয়ে নেব।")}</p>
            <div className="mt-4 flex flex-wrap gap-3">
              <a href={`tel:${shop.phone}`} className="flex h-12 items-center gap-2 rounded-full bg-[#E0FA58] px-5 text-[16px] font-bold text-[#0E281A]"><Icon name="phone" size={18} />{shop.phoneDisplay}</a>
              {wa && <a href={wa} target="_blank" rel="noreferrer" className="flex h-12 items-center gap-2 rounded-full border border-white/30 px-5 text-[16px] font-semibold">WhatsApp</a>}
            </div>
          </section>
        </div>
      </main>

      <footer className="border-t border-[#0E281A]/10 py-6 text-center text-[13px] text-[#0E281A]/60">
        © KeenCares · {t("100% original products · Cash on delivery all over Bangladesh", "১০০% অরিজিনাল পণ্য · সারা বাংলাদেশে ক্যাশ অন ডেলিভারি")}
      </footer>
      {inStock && <StickyOrderBar price={taka(first.total)} label={t("Order now", "অর্ডার করুন")} />}
    </div>
  )
}
