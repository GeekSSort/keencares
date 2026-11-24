import { arrival } from "@lib/util/arrival"
import { getLang, getT } from "@lib/i18n/server"
import { SITE } from "@lib/site"
import { Icon } from "@modules/common/icons/kc-icons"

/**
 * Computers: a deep-green line above the product page with the three promises that matter most before buying: original, cash on
 * delivery, and the real arrival dates inside Dhaka. Phones skip it (their top bar floats over the photo).
 */
export default async function PromiseStrip() {
  const t = await getT()
  const loc = (await getLang()) === "bn" ? "bn-BD-u-nu-latn" : "en-GB"
  const items = [
    { icon: "shield" as const, text: t("100% original, from authorised distributors", "100% অরিজিনাল, অনুমোদিত ডিস্ট্রিবিউটর থেকে") },
    { icon: "cash" as const, text: t("Cash on delivery", "ক্যাশ অন ডেলিভারি") },
    { icon: "truck" as const, text: t(`Dhaka delivery ${arrival(loc, ...SITE.delivery.insideDays, true)}`, `ঢাকায় ডেলিভারি ${arrival(loc, ...SITE.delivery.insideDays, true)}`) },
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
