import { getDeliveryRules } from "@lib/data/kc"
import { getLang, getT } from "@lib/i18n/server"
import { SITE, daysLabel } from "@lib/site"
import type { CatalogItem } from "@lib/util/catalog"
import { faqPageLd, hubFaq, priceRange } from "@lib/util/hub-faq"
import { jsonLd } from "@lib/util/json-ld"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

export type HubLink = { href: string; label: string; n?: number }

/**
 * Under a category's or brand's products: a short true summary (how many products, which brands or categories, the price range), links to
 * the related pages, and the questions shoppers ask (original, cash on delivery, delivery, returns) with their search-engine markup. Every
 * figure is read from the page's own products and the shop's settings; nothing is written by hand.
 */
export default async function HubInfo({
  name,
  items,
  related,
  relatedLabel,
}: {
  name: string
  items: CatalogItem[]
  related: HubLink[]
  /** "Popular brands" / "Also in these categories" */
  relatedLabel: string
}) {
  if (!items.length) return null
  const [t, lang, rules] = await Promise.all([getT(), getLang(), getDeliveryRules()])
  const fmt = (n: number) => `৳${n.toLocaleString("en-IN")}`
  const r = priceRange(items.map((i) => i.priceNumber))
  const faq = hubFaq({
    name,
    t,
    site: { ...SITE, delivery: { ...SITE.delivery, ...rules } },
    days: (x) => daysLabel(x, lang),
    range: r ? { min: fmt(r.min), max: fmt(r.max) } : null,
    count: items.length,
  })
  const inStock = items.filter((i) => i.inStock).length
  return (
    <section className="content-container py-10 small:py-14" aria-labelledby="hub-about">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(faqPageLd(faq)) }} />
      <div className="grid gap-10 small:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] small:gap-14">
        <div>
          <h2 id="hub-about" className="kc-shout text-[32px] leading-none small:text-[44px]">
            {t(`About ${name} at KeenCares`, `KeenCares-এ ${name}`)}
          </h2>
          <p className="mt-4 text-[16px] leading-relaxed text-blk-ink/80 small:text-[18px]">
            {t(
              `KeenCares has ${items.length} ${items.length === 1 ? "product" : "products"} in ${name}${r ? `, priced from ${fmt(r.min)} to ${fmt(r.max)}` : ""}, ${inStock} in stock today. Every product is original, and you can pay cash on delivery anywhere in Bangladesh.`,
              `KeenCares-এ ${name}-এ ${items.length}টি পণ্য আছে${r ? `, দাম ${fmt(r.min)} থেকে ${fmt(r.max)}` : ""}, আজ ${inStock}টি স্টকে আছে। সব পণ্য আসল, এবং সারা বাংলাদেশে ক্যাশ অন ডেলিভারিতে পাবেন।`
            )}
          </p>
          {related.length > 0 && (
            <>
              <h3 className="mt-6 text-[18px] font-bold">{relatedLabel}</h3>
              <ul className="mt-3 flex flex-wrap gap-2">
                {related.map((l) => (
                  <li key={l.href}>
                    <LocalizedClientLink href={l.href} className="inline-flex h-11 items-center gap-2 rounded-full bg-blk-paper px-4 text-[14px] font-semibold hover:bg-blk-sage">
                      {l.label}
                      {l.n ? <span className="text-blk-ink/70">{l.n}</span> : null}
                    </LocalizedClientLink>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
        <div>
          <h2 className="kc-shout text-[32px] leading-none small:text-[44px]">{t("Questions shoppers ask", "ক্রেতাদের প্রশ্ন")}</h2>
          <div className="mt-5 grid gap-2">
            {faq.map((f, i) => (
              <details key={f.q} name="kc-hub-faq" open={i === 0} className="group rounded-2xl border border-blk-ink/15 bg-white px-5 py-1">
                <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 text-[16px] font-bold [&::-webkit-details-marker]:hidden">
                  <span>{f.q}</span>
                  <span aria-hidden className="shrink-0 text-[20px] transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="pb-4 text-[16px] leading-relaxed text-blk-ink/80">{f.a}</p>
                {f.link && (
                  <LocalizedClientLink href={`/${f.link}`} className="mb-4 inline-block text-[14px] font-semibold text-blk-leaf underline">
                    {f.link === "delivery" ? t("Read the delivery policy", "ডেলিভারি নীতি পড়ুন") : t("Read the returns policy", "রিটার্ন নীতি পড়ুন")}
                  </LocalizedClientLink>
                )}
              </details>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
