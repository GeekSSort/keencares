import { getProductPage } from "@lib/data/kc"
import { arrival } from "@lib/util/arrival"
import { fill, pick } from "@lib/util/page-text"
import { getLang, getT } from "@lib/i18n/server"
import { SITE } from "@lib/site"
import { Icon } from "@modules/common/icons/kc-icons"

/**
 * Computers: a deep-green line above the product page with the three promises that matter most before buying: original, cash on
 * delivery, and the real arrival dates inside Dhaka. Phones skip it (their top bar floats over the photo).
 */
export default async function PromiseStrip() {
  const t = await getT()
  const lang = (await getLang()) === "bn" ? "bn" : "en"
  const page = (await getProductPage()).strip
  if (!page.on) return null
  const loc = lang === "bn" ? "bn-BD-u-nu-latn" : "en-GB"
  const dhaka = arrival(loc, ...SITE.delivery.insideDays, true)
  // the owner's wording for a position (Settings > Store > Product page), or the standard promise when that box is empty
  const own = (i: number) => fill(pick(page.lines[i], lang), { dhaka })
  const items = [
    { icon: "shield" as const, text: own(0) || t("100% original, from authorised distributors", "100% অরিজিনাল, অনুমোদিত ডিস্ট্রিবিউটর থেকে") },
    { icon: "cash" as const, text: own(1) || t("Cash on delivery", "ক্যাশ অন ডেলিভারি") },
    { icon: "truck" as const, text: own(2) || t(`Dhaka delivery ${dhaka}`, `ঢাকায় ডেলিভারি ${dhaka}`) },
  ]
  return (
    <div className="kc-light hidden bg-blk-deep text-white small:block" data-testid="promise-strip">
      <ul className="content-container flex flex-wrap items-center justify-center gap-x-8 gap-y-1 py-2.5 text-[14px] font-semibold">
        {items.map((i) => (
          <li key={i.text} className="inline-flex items-center gap-2">
            <Icon name={i.icon} size={16} className="shrink-0 text-blk-lime" />
            {i.text}
          </li>
        ))}
      </ul>
    </div>
  )
}
