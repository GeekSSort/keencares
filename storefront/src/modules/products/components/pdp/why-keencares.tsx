import { Icon } from "@modules/common/icons/kc-icons"
import { getProductPage } from "@lib/data/kc"
import { getLang, getT } from "@lib/i18n/server"
import { fill, pick } from "@lib/util/page-text"
import { SITE } from "@lib/site"

/**
 * "Why buy it from KeenCares": what the shop promises on every order next to what is not always the case with other online sellers.
 * The left column restates the shop's own policy (the returns days come from `SITE`, so they cannot drift from the policy page).
 * The wording of the right column is the owner's to approve: it makes a comparison with other sellers.
 */
export default async function WhyKeenCares() {
  const t = await getT()
  const lang = (await getLang()) === "bn" ? "bn" : "en"
  const page = (await getProductPage()).compare
  if (!page.on) return null
  const vars = { request_days: SITE.returns.requestDays, return_days: SITE.returns.returnDays }
  const standard = [
    {
      q: t("Where it comes from", "কোথা থেকে আসে"),
      us: t("Authorised importers and distributors", "অনুমোদিত আমদানিকারক ও ডিস্ট্রিবিউটর"),
      them: t("Not always shown", "সব সময় জানানো হয় না"),
    },
    {
      q: t("Batch and expiry", "ব্যাচ ও মেয়াদ"),
      us: t("Checked before packing, shown on the product page", "প্যাক করার আগে দেখা হয়, পণ্যের পাতায় দেওয়া থাকে"),
      them: t("Rarely shown", "প্রায়ই দেখানো হয় না"),
    },
    {
      q: t("How you pay", "কীভাবে টাকা দেবেন"),
      us: t("Open the parcel, then pay on delivery", "পার্সেল খুলে দেখে, তারপর টাকা দিন"),
      them: t("Often pay first", "অনেক সময় আগে টাকা দিতে হয়"),
    },
    {
      q: t("If something is wrong", "কিছু ঠিক না হলে"),
      us: t(`Tell us within ${SITE.returns.requestDays} days, send it back within ${SITE.returns.returnDays}`, `${SITE.returns.requestDays} দিনের মধ্যে জানান, ${SITE.returns.returnDays} দিনের মধ্যে ফেরত পাঠান`),
      them: t("Return rules are not always clear", "রিটার্নের নিয়ম সব সময় স্পষ্ট নয়"),
    },
  ]
  // any complete row the owner wrote replaces the whole standard table
  const rows = page.rows.length ? page.rows.map((r) => ({ q: fill(pick(r.q, lang), vars), us: fill(pick(r.us, lang), vars), them: fill(pick(r.them, lang), vars) })) : standard
  return (
    <div data-testid="why-keencares">
      <h2 className="kc-shout mb-6 text-[36px] leading-none small:text-[52px]">{pick(page.title, lang) || t("Why buy it from KeenCares", "কেন কিনবেন কিনকেয়ার্স থেকে")}</h2>
      <div className="overflow-hidden rounded-[26px] border border-blk-ink/15 bg-white">
        <div className="kc-light grid grid-cols-[1fr_1fr] bg-blk-deep text-[16px] font-bold text-white small:grid-cols-[200px_1fr_1fr] small:text-[18px]">
          <span className="hidden px-5 py-4 small:block" />
          <span className="bg-blk-green px-4 py-4 small:px-5">KeenCares</span>
          <span className="px-4 py-4 small:px-5">{t("Other online sellers", "অন্যান্য অনলাইন বিক্রেতা")}</span>
        </div>
        <dl>
          {rows.map((r) => (
            <div key={r.q} className="grid grid-cols-[1fr_1fr] border-t-2 border-blk-ink/10 small:grid-cols-[200px_1fr_1fr]">
              <dt className="col-span-2 px-4 pb-0 pt-3 text-[14px] font-bold uppercase tracking-wide text-blk-ink/60 small:col-span-1 small:px-5 small:py-4 small:text-[16px] small:normal-case small:tracking-normal small:text-blk-ink">{r.q}</dt>
              <dd className="flex items-start gap-2 bg-blk-sage px-4 py-3 text-[15px] font-semibold small:px-5 small:py-4 small:text-[16px]">
                <Icon name="check" size={18} className="mt-0.5 shrink-0 text-blk-leaf" />
                {r.us}
              </dd>
              <dd className="flex items-start gap-2 px-4 py-3 text-[15px] text-blk-ink/75 small:px-5 small:py-4 small:text-[16px]">
                <Icon name="x" size={18} className="mt-0.5 shrink-0 text-red-600" />
                {r.them}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  )
}
