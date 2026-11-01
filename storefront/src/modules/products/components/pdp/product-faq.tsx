import { getLang, getT } from "@lib/i18n/server"
import { SITE, daysLabel } from "@lib/site"
import { getProductPrice } from "@lib/util/get-product-price"
import { productFaq, type Faq } from "@lib/util/product-faq"
import { HttpTypes } from "@medusajs/types"
import { SectionHead } from "@modules/mobile/list"

/** The product's questions, worked out here so the page and its search-engine markup always say the same thing. */
export async function faqFor(product: HttpTypes.StoreProduct): Promise<Faq[]> {
  const lang = await getLang()
  const t = await getT()
  const m = (product.metadata || {}) as Record<string, any>
  const price = getProductPrice({ product }).cheapestPrice
  const mrp = Number(m.kc_mrp) || 0
  const when = m.kc_expiry ? new Date(`${m.kc_expiry}-01`) : null
  return productFaq({
    title: product.title,
    t,
    price: price?.calculated_price,
    mrp: mrp > (price?.calculated_price_number ?? Infinity) ? `৳${mrp.toLocaleString("en-IN")}` : null,
    meta: m,
    site: SITE,
    days: (r) => daysLabel(r, lang),
    expiry: when && !isNaN(+when) ? when.toLocaleDateString(lang === "bn" ? "bn-BD-u-nu-latn" : "en-GB", { month: "long", year: "numeric" }) : null,
  })
}

/** "Questions about this product": a fold-out list. The first answer is open; every one is plain text, so nothing needs a script. */
export default async function ProductFaq({ title, faq }: { title: string; faq: Faq[] }) {
  if (!faq.length) return null
  const t = await getT()
  const heading = t("Questions about this product", "পণ্য নিয়ে প্রশ্ন")
  return (
    <>
      <div className="small:hidden"><SectionHead title={heading} /></div>
      <h2 className="kc-shout mb-6 hidden text-[56px] leading-none small:block">{heading}</h2>
      <ul className="grid max-w-[900px] gap-3" aria-label={t(`Questions about ${title}`, `${title} নিয়ে প্রশ্ন`)}>
        {faq.map((x, i) => (
          <li key={i}>
            <details open={i === 0} className="group rounded-[20px] border-2 border-blk-ink bg-white open:bg-blk-paper">
              <summary className="flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-4 px-5 py-3 text-[16px] font-bold outline-none focus-visible:ring-2 focus-visible:ring-blk-green [&::-webkit-details-marker]:hidden small:text-[18px]">
                <span>{x.q}</span>
                <span aria-hidden className="shrink-0 text-[24px] leading-none transition-transform group-open:rotate-45">+</span>
              </summary>
              <p className="px-5 pb-5 text-[16px] leading-relaxed text-blk-ink/80 small:text-[17px]">{x.a}</p>
            </details>
          </li>
        ))}
      </ul>
    </>
  )
}
