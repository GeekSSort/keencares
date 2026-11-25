// A rounded label or link-shaped tag. Colours come from the shared tokens (blk-lime, blk-ink), so a palette
// change reaches every pill. `pillClass()` is for links and buttons that need the same look on their own element.
export type PillVariant = "lime" | "dark" | "outline" | "ink" | "white"
export type PillSize = "sm" | "md" | "lg" | "xl" | "2xl" | "btn" | "btn-sm" | "chip"

const VARIANT: Record<PillVariant, string> = {
  lime: "bg-blk-lime text-blk-ink",
  dark: "bg-blk-ink text-white",
  outline: "border-2 border-blk-ink text-blk-ink",
  // the outlined buttons of the info, order and account pages: an ink or white pill with the ink border
  ink: "border-2 border-blk-ink bg-blk-ink text-white",
  white: "border-2 border-blk-ink bg-white text-blk-ink",
}
/**
 * sm: menu and header pills · md: small badges ("42% OFF") · lg: the big phone / call-to-action pill
 * xl: section tabs (Trending, New arrivals…) · 2xl: the "See all products" button.
 * lg, xl and 2xl use the fluid unit (`uh-`, `upx-`, `fs-` in tailwind.config.js): their numbers are the design's pixels at 1728 x 1000
 * and they shrink with the window. xl and 2xl keep a phone size below 1024px.
 */
const SIZE: Record<PillSize, string> = {
  sm: "h-10 px-4 text-[14px] medium:text-[16px]",
  md: "h-9 px-4 text-[16px] medium:text-[18px]",
  lg: "uh-[50] upx-[30] fs-[22]",
  xl: "h-11 px-5 text-[16px] small:uh-[60] small:upx-[32] small:fs-[24]",
  "2xl": "h-12 px-8 text-[16px] small:uh-[68] small:upx-[48] small:fs-[28]",
  /** btn: a 48px button (call-to-action on a plain page) · btn-sm: the same, a little narrower · chip: a small label that has no fixed height */
  btn: "h-12 px-6 text-[16px]",
  "btn-sm": "h-12 px-5 text-[16px]",
  chip: "px-4 py-1.5 text-[14px]",
}

export const pillClass = ({ variant = "lime", size = "md", className = "" }: { variant?: PillVariant; size?: PillSize; className?: string } = {}) =>
  `inline-flex items-center justify-center whitespace-nowrap rounded-full font-bold ${VARIANT[variant]} ${SIZE[size]} ${className}`

export default function Pill({
  variant,
  size,
  className,
  children,
  ...rest
}: { variant?: PillVariant; size?: PillSize } & React.HTMLAttributes<HTMLSpanElement>) {
  return (
    <span className={pillClass({ variant, size, className })} {...rest}>
      {children}
    </span>
  )
}
