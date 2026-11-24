/**
 * The big condensed title that opens a home section ("Shop by category", "Top Products"): deep green on the pale page, light in dark mode.
 * 44px on a computer (it was 56px, as on the live site, until the desktop was made about 20% smaller; line height 50px, letter spacing
 * -0.01em) and on a phone.
 */
export default function SectionHeading({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <h2 className={`kc-shout text-[44px] leading-none text-blk-deep dark:text-blk-ink small:text-[44px] small:leading-[50px] small:tracking-[-0.01em] ${className}`}>{children}</h2>
  )
}
