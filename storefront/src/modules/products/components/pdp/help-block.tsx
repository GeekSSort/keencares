import { Icon } from "@modules/common/icons/kc-icons"
import { getT } from "@lib/i18n/server"
import { SITE, hoursLabel } from "@lib/site"

/** The last thing on the product page: a person to talk to. The phone number and hours come from `SITE`. */
export default async function HelpBlock() {
  const t = await getT()
  return (
    <section className="content-container pb-6 pt-2" data-testid="help-block">
      <div className="kc-light flex flex-wrap items-center justify-between gap-5 rounded-[28px] bg-blk-deep px-6 py-8 text-white small:px-8">
        <div>
          <h2 className="kc-shout text-[32px] leading-none small:text-[36px]">{t("Need help choosing?", "কোনটা নেবেন বুঝতে পারছেন না?")}</h2>
          <p className="mt-2 text-white/80">{t(`Our pharmacists answer ${hoursLabel("en")}.`, `আমাদের ফার্মাসিস্ট উত্তর দেন ${hoursLabel("bn")}।`)}</p>
        </div>
        <a href={`tel:${SITE.phone}`} className="inline-flex h-12 items-center gap-2 rounded-full border-2 border-blk-ink bg-blk-lime px-6 text-[16px] font-black text-blk-ink">
          <Icon name="phone" size={18} className="shrink-0" />
          {t(`Call ${SITE.phoneDisplay}`, `কল করুন ${SITE.phoneDisplay}`)}
        </a>
      </div>
    </section>
  )
}
