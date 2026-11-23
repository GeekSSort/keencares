// A soft, borderless card with a light lift on hover. The colour is a token, so the whole family follows the palette:
// sage = pale green surface, deep = deep green with white text, lime = bright accent.
// A card that is itself a link uses `softCardClass()` on its own element instead.
export type SoftCardTone = "sage" | "deep" | "lime"

const TONE: Record<SoftCardTone, string> = {
  sage: "bg-blk-sage",
  deep: "bg-blk-deep text-white",
  lime: "bg-blk-lime",
}

export const softCardClass = (tone: SoftCardTone, className = "") =>
  `group kc-light relative flex overflow-hidden transition-transform duration-300 hover:-translate-y-0.5 min-h-[210px] rounded-[28px] px-10 py-[22px] ${TONE[tone]} ${className}`

export default function SoftCard({
  tone,
  className,
  children,
  ...rest
}: { tone: SoftCardTone; className?: string } & React.HTMLAttributes<HTMLElement>) {
  return (
    <section className={softCardClass(tone, className)} {...rest}>
      {children}
    </section>
  )
}
