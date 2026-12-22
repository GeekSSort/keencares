import { productFaq, type Faq } from "./product-faq.ts"

type Site = Parameters<typeof productFaq>[0]["site"]

/**
 * The questions on a category or brand page. The answers are the product page's own standard answers (original, cash on delivery, delivery
 * time and charges, returns, all districts), so a policy number changes in one place; only the questions are reworded for a group of products.
 * Plus one question the page can answer from its own products: the price range today. Nothing is invented. Pure (checked by hub-faq.check.mts).
 */
export function hubFaq(c: {
  name: string
  t: (en: string, bn: string) => string
  site: Site
  days: (range: [number, number]) => string
  /** the cheapest and dearest price today, formatted ("৳450"); left out when unknown or when there is only one price */
  range?: { min: string; max: string } | null
  count: number
}): Faq[] {
  const base = productFaq({ title: "x", t: c.t, site: c.site, days: c.days })
  const find = (re: RegExp) => base.find((f) => re.test(f.q))
  const { t, name } = c
  // a long name makes every question a mouthful
  const n = name.length <= 40 ? name : t("these products", "এই পণ্যগুলো")
  const out: Faq[] = []
  const orig = find(/original|আসল/i)
  const cod = find(/cash on delivery|ক্যাশ/i)
  const time = find(/how long does delivery|ডেলিভারি পেতে/i)
  const ret = find(/return or replace|ফেরত বা বদল/i)
  const all = find(/deliver all over|সারা বাংলাদেশে/i)
  if (orig) out.push({ ...orig, q: t(`Are the ${n} products on KeenCares original?`, `KeenCares-এ ${n} পণ্য কি আসল?`) })
  if (c.range && c.count > 1) {
    out.push({
      topic: "product",
      q: t(`What are the prices of ${n} in Bangladesh?`, `বাংলাদেশে ${n}-এর দাম কত?`),
      a: t(
        `Today the ${c.count} products here cost from ${c.range.min} to ${c.range.max}. The price on each product page is the price you pay, and you can pay cash on delivery.`,
        `আজ এখানকার ${c.count}টি পণ্যের দাম ${c.range.min} থেকে ${c.range.max}। প্রতিটি পণ্যের পাতায় যে দাম দেখানো আছে সেটিই আপনার দাম, এবং ক্যাশ অন ডেলিভারিতে দিতে পারবেন।`
      ),
    })
  }
  if (cod) out.push({ ...cod, q: t(`Can I pay cash on delivery for ${n}?`, `${n} কি ক্যাশ অন ডেলিভারিতে পাওয়া যায়?`) })
  if (time) out.push(time)
  if (ret) out.push(ret)
  if (all) out.push(all)
  return out
}

/** Plain text for the search-engine markup (the answer has no HTML, so this is the answer as is). */
export function faqPageLd(items: Faq[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  }
}

/** The cheapest and dearest of some prices, or null when there are fewer than two different ones. */
export function priceRange(prices: number[]): { min: number; max: number } | null {
  const p = prices.filter((x) => Number.isFinite(x) && x > 0)
  if (!p.length) return null
  const min = Math.min(...p)
  const max = Math.max(...p)
  return min === max ? null : { min, max }
}
