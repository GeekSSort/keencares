/**
 * The questions on a product page. Pure (it imports nothing), so it is checked on its own (product-faq.check.mts).
 *  - questions the owner wrote for this product (`metadata.kc_faq`, edited in the admin product page) come first
 *  - then answers worked out from what the shop already knows: it is original, the price, cash on delivery, how long delivery
 *    takes, returns, and, when the product has them, how to use it, its expiry, how long a pack lasts and its warnings
 */
export type FaqTopic = "product" | "delivery" | "returns"
/** `topic` groups the question under a chip on the page; `link` is the policy page that has the full answer (the owner's own questions have neither: they are "product" questions). */
export type Faq = { q: string; a: string; topic?: FaqTopic; link?: "delivery" | "returns" }

type Site = {
  delivery: { insideFee: number; outsideFee: number; freeOver: number; insideDays: [number, number]; outsideDays: [number, number] }
  returns: { requestDays: number; returnDays: number; damagedHours: number; refundBusinessDays: number }
}

export type FaqContext = {
  title: string
  /** `t("English", "বাংলা")` in the shopper's language */
  t: (en: string, bn: string) => string
  /** formatted, e.g. "৳4,590" */
  price?: string | null
  mrp?: string | null
  meta?: Record<string, any> | null
  site: Site
  /** a range of days in the shopper's language: "1-2 days" / "১-২ দিন" */
  days: (range: [number, number]) => string
  /** the expiry as words ("March 2028"), when the product has one */
  expiry?: string | null
}

const clip = (s: string, n: number) => {
  const x = s.replace(/\s+/g, " ").trim()
  return x.length <= n ? x : x.slice(0, n).replace(/\s+\S*$/, "") + "…"
}

/** What the owner wrote for this product; anything that is not a question with an answer is ignored. */
export function customFaq(meta: FaqContext["meta"], max = 10): Faq[] {
  let raw: unknown = meta?.kc_faq
  if (typeof raw === "string") {
    try {
      raw = JSON.parse(raw)
    } catch {
      raw = []
    }
  }
  if (!Array.isArray(raw)) return []
  return raw
    .map((x: any) => ({ q: String(x?.q ?? "").trim(), a: String(x?.a ?? "").trim() }))
    .filter((x) => x.q && x.a)
    .slice(0, max)
}

export function productFaq(c: FaqContext): Faq[] {
  const { t, site, days } = c
  // a long product name makes every question a mouthful: past this length the questions say "this product"
  const title = c.title.length <= 48 ? c.title : t("this product", "এই পণ্যটি")
  const m = c.meta || {}
  const d = site.delivery
  const free = d.freeOver > 0 ? t(` Delivery is free on orders over ৳${d.freeOver.toLocaleString("en-IN")}.`, ` ৳${d.freeOver.toLocaleString("en-IN")}-এর বেশি অর্ডারে ডেলিভারি ফ্রি।`) : ""
  const auto: Faq[] = []

  auto.push({
    topic: "product",
    q: t(`Is ${title} original?`, `${title} কি আসল?`),
    a: t(
      "Yes. We buy only from authorised importers and distributors, check the expiry before packing, and show the batch and expiry on the product page where the pack prints them. Open the parcel in front of the rider and refuse it if it is not what you ordered.",
      "হ্যাঁ। আমরা শুধু অনুমোদিত আমদানিকারক ও পরিবেশকের কাছ থেকে কিনি, প্যাক করার আগে মেয়াদ দেখে নিই, এবং ব্যাচ ও মেয়াদ (প্যাকেটে ছাপা থাকলে) পণ্যের পাতায় দেখাই। রাইডারের সামনে পার্সেল খুলে দেখুন; অর্ডারের সঙ্গে না মিললে ফেরত দিন।"
    ),
  })
  if (c.price) {
    auto.push({
      topic: "product",
      q: t(`What is the price of ${title} in Bangladesh?`, `বাংলাদেশে ${title}-এর দাম কত?`),
      a: t(
        `The price today is ${c.price}${c.mrp ? ` (MRP ${c.mrp})` : ""}. You can pay cash on delivery, or online when it is switched on.`,
        `আজকের দাম ${c.price}${c.mrp ? ` (MRP ${c.mrp})` : ""}। ক্যাশ অন ডেলিভারিতে বা (চালু থাকলে) অনলাইনে পেমেন্ট করা যায়।`
      ),
    })
  }
  auto.push({
    topic: "delivery",
    q: t(`Can I pay cash on delivery for ${title}?`, `${title} কি ক্যাশ অন ডেলিভারিতে পাওয়া যায়?`),
    a: t(
      "Yes. Pay the rider when the parcel arrives, and check the product before you pay.",
      "হ্যাঁ। পার্সেল হাতে পেয়ে রাইডারকে টাকা দিন, এবং টাকা দেওয়ার আগে পণ্যটি দেখে নিন।"
    ),
  })
  auto.push({
    topic: "delivery",
    link: "delivery",
    q: t("How long does delivery take?", "ডেলিভারি পেতে কত সময় লাগে?"),
    a: t(
      `Inside Dhaka city: ${days(d.insideDays)}, delivery charge ৳${d.insideFee}. Outside Dhaka: ${days(d.outsideDays)}, delivery charge ৳${d.outsideFee}.${free}`,
      `ঢাকা সিটির ভেতরে ${days(d.insideDays)}, ডেলিভারি চার্জ ৳${d.insideFee}। ঢাকার বাইরে ${days(d.outsideDays)}, ডেলিভারি চার্জ ৳${d.outsideFee}।${free}`
    ),
  })
  auto.push({
    topic: "delivery",
    link: "delivery",
    q: t("Do you deliver all over Bangladesh?", "সারা বাংলাদেশে কি ডেলিভারি দেন?"),
    a: t("Yes, to all 64 districts, by trusted couriers. We text you the tracking number once the parcel is booked.", "হ্যাঁ, সব ৬৪ জেলায়, বিশ্বস্ত কুরিয়ারের মাধ্যমে। পার্সেল বুক হলে ট্র্যাকিং নম্বর এসএমএসে পাঠিয়ে দিই।"),
  })
  if (String(m.kc_how_to_use || "").trim()) {
    auto.push({ topic: "product", q: t(`How do I use ${title}?`, `${title} কীভাবে ব্যবহার করবেন?`), a: clip(String(m.kc_how_to_use), 420) })
  }
  if (c.expiry) {
    auto.push({
      topic: "product",
      q: t(`What is the expiry date of ${title}?`, `${title}-এর মেয়াদ কবে শেষ হবে?`),
      a: t(
        `The batch we sell now is good until ${c.expiry}. The batch number and expiry are also listed under Product facts and printed on the pack.`,
        `এখন যে ব্যাচ বিক্রি হচ্ছে তার মেয়াদ ${c.expiry} পর্যন্ত। ব্যাচ নম্বর ও মেয়াদ "পণ্যের তথ্য"-এও আছে এবং প্যাকেটে ছাপা থাকে।`
      ),
    })
  }
  const lasts = Number(m.kc_refill_days)
  if (Number.isFinite(lasts) && lasts > 0) {
    auto.push({
      topic: "product",
      q: t("How long does one pack last?", "একটি প্যাক কতদিন চলে?"),
      a: t(`About ${lasts} days when used as directed.`, `নির্দেশ অনুযায়ী ব্যবহার করলে প্রায় ${lasts} দিন।`),
    })
  }
  if (String(m.kc_warnings || "").trim()) {
    auto.push({ topic: "product", q: t(`Are there any warnings for ${title}?`, `${title}-এর ক্ষেত্রে কোনো সতর্কতা আছে কি?`), a: clip(String(m.kc_warnings), 420) })
  }
  const r = site.returns
  auto.push({
    topic: "returns",
    link: "returns",
    q: t("Can I return or replace it?", "ফেরত বা বদল করা যাবে কি?"),
    a: t(
      `Yes. If it arrives damaged or wrong, tell us within ${r.damagedHours} hours and we replace it. Unused and sealed products: tell us within ${r.requestDays} days of delivery and send them back within ${r.returnDays} days; refunds take up to ${r.refundBusinessDays} working days.`,
      `হ্যাঁ। ক্ষতিগ্রস্ত বা ভুল পণ্য এলে ${r.damagedHours} ঘণ্টার মধ্যে জানান, আমরা বদলে দেব। অব্যবহৃত ও সিল করা পণ্য ডেলিভারির ${r.requestDays} দিনের মধ্যে জানান এবং ${r.returnDays} দিনের মধ্যে ফেরত পাঠান; রিফান্ড হতে সর্বোচ্চ ${r.refundBusinessDays} কর্মদিবস লাগে।`
    ),
  })

  // the owner's own questions first; a standard question is left out when the owner already asked about that
  const own = customFaq(c.meta)
  const asked = (re: RegExp) => own.some((x) => re.test(x.q))
  const SAME: [RegExp, RegExp][] = [
    [/original|authentic|genuine|আসল|অরিজিনাল|নকল/i, /original|আসল/i],
    [/price|cost|দাম|মূল্য/i, /price|দাম/i],
    [/cash on delivery|\bcod\b|ক্যাশ/i, /cash on delivery|ক্যাশ/i],
    [/deliver.*(time|long|days|district|all over)|(time|long|days).*deliver|ডেলিভারি.*(সময়|কত)|জেলা/i, /how long does delivery|deliver all over|ডেলিভারি পেতে|সারা বাংলাদেশে/i],
    [/return|replace|refund|ফেরত|রিফান্ড|বদল/i, /return|replace|ফেরত/i],
    [/expir|মেয়াদ/i, /expir|মেয়াদ/i],
    [/how (do|to|can).*use|কীভাবে ব্যবহার/i, /how do i use|কীভাবে ব্যবহার/i],
  ]
  const covered = (q: string) => SAME.some(([asks, ours]) => asked(asks) && ours.test(q))
  // the doubts that stop an order come first: original, cash on delivery, delivery time, returns; then what this product needs (price, use,
  // expiry, how long a pack lasts, warnings) and, last, the delivery-coverage answer. The sort is stable, so ties keep the order they were built in.
  const RANK = [/original|আসল/i, /cash on delivery|ক্যাশ/i, /how long does delivery|ডেলিভারি পেতে/i, /return or replace|ফেরত বা বদল/i]
  const rank = (q: string) => {
    const i = RANK.findIndex((re) => re.test(q))
    return i === -1 ? (/deliver all over|সারা বাংলাদেশে/i.test(q) ? 99 : 10) : i
  }
  const rest = auto.filter((x) => !covered(x.q)).sort((a, b) => rank(a.q) - rank(b.q))
  return [...own.map((x) => ({ ...x, topic: "product" as const })), ...rest]
}
