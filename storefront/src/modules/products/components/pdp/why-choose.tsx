import { Icon, IconName } from "@modules/common/icons/kc-icons"
import { benefitParts } from "@lib/util/benefit"
import { getT } from "@lib/i18n/server"

const CARDS: { cls: string; ico: string; icon: IconName }[] = [
  { cls: "bg-blk-sage", ico: "bg-white/70", icon: "sparkle" },
  { cls: "bg-blk-lime", ico: "bg-white/70", icon: "pill" },
  { cls: "bg-blk-deep text-white", ico: "bg-blk-lime text-blk-ink", icon: "clock" },
]

/**
 * "Why people choose it": the product's own benefit lines (the owner writes them in admin > the product > Key benefits) as up to three big
 * cards. A line written "Title | one sentence" puts the sentence under the title; a plain line is the title alone. It only shows when the
 * product has at least two lines: nothing is made up, and a product with no benefits written shows no section.
 */
export default async function WhyChoose({ highlights }: { highlights: string[] }) {
  const t = await getT()
  const items = highlights.slice(0, 3).map(benefitParts)
  if (items.length < 2) return null
  return (
    <div data-testid="why-choose">
      <h3 className="kc-shout mb-5 text-[36px] leading-none small:text-[52px]">{t("Why people choose it", "কেন এটি বেছে নেন")}</h3>
      <ul className={`grid gap-3.5 ${items.length === 3 ? "medium:grid-cols-3" : "medium:grid-cols-2"}`}>
        {items.map((h, i) => (
          <li key={i} className={`kc-light grid min-h-[200px] content-start gap-2.5 rounded-[26px] p-6 ${CARDS[i].cls}`}>
            <span className={`mb-1 flex h-12 w-12 items-center justify-center rounded-2xl ${CARDS[i].ico}`}>
              <Icon name={CARDS[i].icon} size={24} />
            </span>
            <p className="kc-shout text-[26px] leading-tight">{h.title}</p>
            {h.text && <p className="text-[16px] opacity-90">{h.text}</p>}
          </li>
        ))}
      </ul>
    </div>
  )
}
