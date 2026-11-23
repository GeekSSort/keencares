import ArrowCircle from "@modules/common/components/arrow-circle"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

// The main call to action: a dark pill with a lime arrow in a circle that tilts on hover. `size="sm"` is the phone banner version.
const BASE = "group/cta inline-flex w-fit items-center rounded-full bg-blk-ink font-bold text-white transition-transform hover:-translate-y-0.5 active:translate-y-0.5"
const SIZE = {
  md: "h-14 gap-3 pl-8 pr-2 text-[18px]",
  lg: "h-[60px] gap-4 pl-9 pr-2 text-[20px]",
  sm: "h-11 gap-2 pl-4 pr-1.5 text-[14px]",
} as const

export default function CtaButton({ href, children, size = "md", className = "" }: { href: string; children: React.ReactNode; size?: keyof typeof SIZE; className?: string }) {
  return (
    <LocalizedClientLink href={href} className={`${BASE} ${SIZE[size]} ${className}`}>
      {children}
      <ArrowCircle tone="lime" small={size === "sm"} large={size === "lg"} className="transition-transform duration-300 group-hover/cta:rotate-[-35deg]" />
    </LocalizedClientLink>
  )
}
