import { Icon, IconName } from "@modules/common/icons/kc-icons"
import { getT } from "@lib/i18n/server"

const CARDS: { cls: string; ico: string; icon: IconName }[] = [
  { cls: "bg-blk-sage", ico: "bg-white/70", icon: "sparkle" },
  { cls: "bg-blk-lime", ico: "bg-white/70", icon: "check" },
  { cls: "bg-blk-deep text-white", ico: "bg-blk-lime text-blk-ink", icon: "shield" },
]

/**
 * "What you get": the product's own benefit lines (the owner writes them in admin > the product > Highlights) shown as up to three big
 * cards, so a shopper who scrolls past the buy box sees the reasons again before the facts. It only shows when the product has at least
 * two lines: nothing is made up, and a product with no benefits written shows no section.
 */
export default async function WhyChoose({ highlights }: { highlights: string[] }) {
  const t = await getT()
  const items = highlights.slice(0, 3)
  if (items.length < 2) return null
  return (
    <div data-testid="why-choose">
      <h3 className="kc-shout mb-5 text-[36px] leading-none small:text-[44px]">{t("What you get", "যা পাচ্ছেন")}</h3>
      <ul className={`grid gap-3 ${items.length === 3 ? "medium:grid-cols-3" : "medium:grid-cols-2"}`}>
        {items.map((h, i) => (
          <li key={i} className={`kc-light grid content-start gap-3 rounded-[26px] p-5 small:p-6 ${CARDS[i].cls}`}>
            <span className={`flex h-11 w-11 items-center justify-center rounded-2xl ${CARDS[i].ico}`}>
              <Icon name={CARDS[i].icon} size={22} />
            </span>
            <p className="text-[18px] font-bold leading-snug">{h}</p>
          </li>
        ))}
      </ul>
    </div>
  )
}
