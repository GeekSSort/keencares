/**
 * The big condensed title that opens a home section ("Shop by category", "Top Products"): deep green on the pale page, light in dark mode.
 * 56px on a computer, as on the live site (line height 64px, letter spacing -0.01em); 44px on a phone.
 */
export default function SectionHeading({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <h2 className={`kc-shout text-[44px] leading-none text-blk-deep dark:text-blk-ink small:text-[56px] small:leading-[64px] small:tracking-[-0.01em] ${className}`}>{children}</h2>
  )
}
