import { believableWas } from "@lib/util/old-price"
import { getDeliveryRules, getShopDetails } from "@lib/data/kc"
import { getLang, getT } from "@lib/i18n/server"
import { SITE, daysLabel } from "@lib/site"
import { getProductPrice } from "@lib/util/get-product-price"
import { productFaq, type Faq } from "@lib/util/product-faq"
import { HttpTypes } from "@medusajs/types"
import { Icon } from "@modules/common/icons/kc-icons"
import { SectionHead } from "@modules/mobile/list"
import { WhatsAppIcon } from "@modules/products/components/product-actions"
import FaqList from "./faq-list"

/** The product's questions, worked out here so the page and its search-engine markup always say the same thing. */
export async function faqFor(product: HttpTypes.StoreProduct): Promise<Faq[]> {
  const lang = await getLang()
  const t = await getT()
  const m = (product.metadata || {}) as Record<string, any>
  const price = getProductPrice({ product }).cheapestPrice
  const mrp = believableWas(m.kc_mrp, price?.calculated_price_number)
  const when = m.kc_expiry ? new Date(`${m.kc_expiry}-01`) : null
  return productFaq({
    title: product.title,
    t,
    price: price?.calculated_price,
    mrp: mrp ? `৳${mrp.toLocaleString("en-IN")}` : null,
    meta: m,
    site: { ...SITE, delivery: { ...SITE.delivery, ...(await getDeliveryRules()) } },
    days: (r) => daysLabel(r, lang),
    expiry: when && !isNaN(+when) ? when.toLocaleDateString(lang === "bn" ? "bn-BD-u-nu-latn" : "en-GB", { month: "long", year: "numeric" }) : null,
  })
}

/** "Still have a question?": the shop's own WhatsApp and phone (from `SITE`), so a doubt that is not on the list can be asked on the spot. */
async function AskCard({ title }: { title: string }) {
  const shop = await getShopDetails()
  const t = await getT()
  const lang = (await getLang()) === "bn" ? "bn" : "en"
  const text = encodeURIComponent(`Hi KeenCares, I have a question about: ${title}`)
  return (
    <div className="rounded-[24px] bg-blk-sage p-5">
      <p className="text-[18px] font-bold">{t("Still have a question?", "আরও কিছু জানার আছে?")}</p>
      <p className="mt-1 text-[15px] text-blk-ink/70">{t(`Ask a pharmacist. We answer ${(lang === "bn" ? shop.hoursBn : shop.hours)}.`, `ফার্মাসিস্টকে জিজ্ঞেস করুন। আমরা উত্তর দিই ${(lang === "bn" ? shop.hoursBn : shop.hours)}।`)}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {shop.whatsapp && (
          <a href={`https://wa.me/${shop.whatsapp}?text=${text}`} target="_blank" rel="noreferrer" className="inline-flex h-12 items-center gap-2 rounded-full border-2 border-blk-ink/15 bg-white px-5 text-[16px] font-bold">
            <WhatsAppIcon /> WhatsApp
          </a>
        )}
        <a href={`tel:${shop.phone}`} className="inline-flex h-12 items-center gap-2 rounded-full border-2 border-blk-ink bg-blk-ink px-5 text-[16px] font-bold text-white">
          <Icon name="phone" size={18} className="shrink-0" />
          {t("Call us", "কল করুন")}
        </a>
      </div>
    </div>
  )
}

/**
 * "Questions about this product". Computers: the heading, a line of intro and the "Still have a question?" card stay in view on the left while
 * the shopper reads the answers on the right; phones: the list, then the card. The questions are worked out in `faqFor`, so the page and its
 * search-engine markup always say the same thing.
 */
export default async function ProductFaq({ title, faq }: { title: string; faq: Faq[] }) {
  if (!faq.length) return null
  const t = await getT()
  const heading = t("Questions about this product", "পণ্য নিয়ে প্রশ্ন")
  return (
    <>
      <div className="small:hidden"><SectionHead title={heading} /></div>
      <div className="grid gap-8 small:grid-cols-[300px_minmax(0,1fr)] small:gap-12">
        <div className="hidden small:sticky small:top-[220px] small:block small:self-start">
          <h2 className="kc-shout text-[52px] leading-none">{heading}</h2>
          <p className="mt-3 text-[16px] text-blk-ink/70">{t("The answers shoppers look for most, in one place.", "ক্রেতারা যা সবচেয়ে বেশি জানতে চান, এক জায়গায়।")}</p>
          <div className="mt-6"><AskCard title={title} /></div>
        </div>
        <div className="min-w-0 max-w-[860px]">
          <FaqList
            items={faq}
            topicLabels={{ product: t("This product", "এই পণ্য"), delivery: t("Delivery and payment", "ডেলিভারি ও পেমেন্ট"), returns: t("Returns", "রিটার্ন") }}
            linkLabels={{ delivery: t("Read the delivery policy", "ডেলিভারি নীতি পড়ুন"), returns: t("Read the returns policy", "রিটার্ন নীতি পড়ুন") }}
            allLabel={t("All", "সব")}
            moreLabel={t("More questions ({n})", "আরও প্রশ্ন ({n})")}
            listLabel={t(`Questions about ${title}`, `${title} নিয়ে প্রশ্ন`)}
            filterLabel={t("Filter questions by topic", "বিষয় অনুযায়ী প্রশ্ন বাছুন")}
          />
          <div className="mt-6 small:hidden"><AskCard title={title} /></div>
        </div>
      </div>
    </>
  )
}
