import { Icon } from "@modules/common/icons/kc-icons"

/**
 * The round arrow that ends a call to action or a card: dark with a white arrow (cards) or lime with a dark arrow (on a dark button).
 * Decorative: the link or button around it carries the name. Put hover motion on it with `className`.
 */
export default function ArrowCircle({ tone = "dark", small = false, large = false, className = "" }: { tone?: "dark" | "lime"; small?: boolean; large?: boolean; className?: string }) {
  const box = small ? "h-8 w-8" : large ? "h-11 w-11" : tone === "lime" ? "h-10 w-10" : "h-12 w-12"
  return (
    <span aria-hidden className={`flex shrink-0 items-center justify-center rounded-full ${box} ${tone === "lime" ? "bg-blk-lime text-blk-ink" : "bg-blk-ink text-white"} ${className}`}>
      <Icon name="arrow" size={small ? 16 : tone === "lime" ? 20 : 24} />
    </span>
  )
}
