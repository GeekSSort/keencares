import { Icon } from "@modules/common/icons/kc-icons"
import { getProductPage, getShopDetails } from "@lib/data/kc"
import { getLang, getT } from "@lib/i18n/server"
import { fill, pick } from "@lib/util/page-text"

/** The last thing on the product page: a person to talk to. The phone number and hours come from `SITE`. */
export default async function HelpBlock() {
  const shop = await getShopDetails()
  const t = await getT()
  const lang = (await getLang()) === "bn" ? "bn" : "en"
  const page = (await getProductPage()).help
  if (!page.on) return null
  // the owner's wording (Settings > Store > Product page), or the standard text when a box is empty; {hours} is the opening hours
  const title = pick(page.title, lang) || t("Need help choosing?", "কোনটা নেবেন বুঝতে পারছেন না?")
  const text = fill(pick(page.text, lang), { hours: (lang === "bn" ? shop.hoursBn : shop.hours) }) || t(`Our pharmacists answer ${shop.hours}.`, `আমাদের ফার্মাসিস্ট উত্তর দেন ${shop.hoursBn}।`)
  return (
    <section className="content-container pb-6 pt-2" data-testid="help-block">
      <div className="kc-light flex flex-wrap items-center justify-between gap-5 rounded-[28px] bg-blk-deep px-6 py-8 text-white small:px-8">
        <div>
          <h2 className="kc-shout text-[32px] leading-none small:text-[36px]">{title}</h2>
          <p className="mt-2 text-white/80">{text}</p>
        </div>
        <a href={`tel:${shop.phone}`} className="inline-flex h-12 items-center gap-2 rounded-full border-2 border-blk-ink bg-blk-lime px-6 text-[16px] font-black text-blk-ink">
          <Icon name="phone" size={18} className="shrink-0" />
          {t(`Call ${shop.phoneDisplay}`, `কল করুন ${shop.phoneDisplay}`)}
        </a>
      </div>
    </section>
  )
}
