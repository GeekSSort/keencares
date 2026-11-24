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

const SHOWN = 5

/** "Questions about this product": a fold-out list. The first answer is open and the rest wait behind "More questions", so the page does not turn into a wall of boxes; every answer is plain text, so nothing needs a script. */
export default async function ProductFaq({ title, faq }: { title: string; faq: Faq[] }) {
  if (!faq.length) return null
  const t = await getT()
  const heading = t("Questions about this product", "পণ্য নিয়ে প্রশ্ন")
  const item = (x: Faq, i: number) => (
    <li key={i} className="border-b border-blk-ink/15">
      <details open={i === 0} className="group">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 py-3.5 text-[16px] font-bold outline-none focus-visible:ring-2 focus-visible:ring-blk-green [&::-webkit-details-marker]:hidden">
          <span>{x.q}</span>
          <span aria-hidden className="shrink-0 text-[22px] font-semibold leading-none text-blk-ink/60 group-open:hidden">+</span>
          <span aria-hidden className="hidden shrink-0 text-[22px] font-semibold leading-none text-blk-ink/60 group-open:inline">–</span>
        </summary>
        <p className="pb-4 text-[16px] leading-relaxed text-blk-ink/75">{x.a}</p>
      </details>
    </li>
  )
  const rest = faq.slice(SHOWN)
  return (
    <>
      <div className="small:hidden"><SectionHead title={heading} /></div>
      <h2 className="kc-shout mb-6 hidden text-[52px] leading-none small:block">{heading}</h2>
      <ul className="grid max-w-[860px] border-t border-blk-ink/15" aria-label={t(`Questions about ${title}`, `${title} নিয়ে প্রশ্ন`)}>
        {faq.slice(0, SHOWN).map(item)}
      </ul>
      {rest.length > 0 && (
        <details className="group/more mt-3 max-w-[860px] [&_summary::-webkit-details-marker]:hidden">
          <summary className="inline-flex min-h-[44px] cursor-pointer list-none items-center font-bold text-blk-leaf underline underline-offset-4 group-open/more:sr-only">
            {t(`More questions (${rest.length})`, `আরও প্রশ্ন (${rest.length})`)}
          </summary>
          <ul className="grid">{rest.map((x, i) => item(x, SHOWN + i + 1))}</ul>
        </details>
      )}
    </>
  )
}
