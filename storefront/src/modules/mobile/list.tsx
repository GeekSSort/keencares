import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Icon, IconName } from "@modules/common/icons/kc-icons"
import React from "react"

/**
 * Phone grouped list: a white group with the shop's ink outline on the paper background,
 * hairline separators inside, optional heading and footnote.
 */
export function ListGroup({
  title,
  footer,
  children,
  className = "",
}: {
  title?: React.ReactNode
  footer?: React.ReactNode
  children: React.ReactNode
  className?: string
}) {
  return (
    <section className={className}>
      {title && <h2 className="kc-shout px-1 pb-2 text-center text-[24px] text-blk-ink">{title}</h2>}
      <div className="overflow-hidden rounded-[20px] border-2 border-blk-ink bg-white [&>*+*]:border-t [&>*+*]:border-blk-ink/10">{children}</div>
      {footer && <p className="px-4 pt-1.5 text-center text-[14px] leading-snug text-blk-ink/70">{footer}</p>}
    </section>
  )
}

type RowProps = {
  title: React.ReactNode
  subtitle?: React.ReactNode
  value?: React.ReactNode
  icon?: IconName
  /** colour block + icon colour behind the icon (Tailwind classes) — the bold accent */
  tint?: string
  href?: string
  external?: boolean
  onClick?: () => void
  chevron?: boolean
  danger?: boolean
  trailing?: React.ReactNode
}

export function ListRow({ title, subtitle, value, icon, tint = "bg-blk-green text-white", href, external, onClick, chevron, danger, trailing }: RowProps) {
  const showChevron = chevron ?? !!(href || onClick)
  const body = (
    <span className="flex min-h-[52px] items-center gap-3 px-4 py-2.5">
      {icon && (
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-blk-ink ${tint}`}>
          <Icon name={icon} size={18} />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className={`block text-[16px] leading-snug ${danger ? "font-semibold text-red-600" : ""}`}>{title}</span>
        {subtitle && <span className="mt-0.5 block text-[14px] leading-snug text-blk-ink/70">{subtitle}</span>}
      </span>
      {value != null && <span className="shrink-0 text-[16px] text-blk-ink/70">{value}</span>}
      {trailing}
      {showChevron && <Icon name="forward" size={18} className="shrink-0 text-blk-ink/70" />}
    </span>
  )
  const cls = "block w-full text-left transition-colors active:bg-blk-paper"
  if (href && external)
    return (
      <a href={href} className={cls} target={href.startsWith("http") ? "_blank" : undefined} rel="noreferrer">
        {body}
      </a>
    )
  if (href)
    return (
      <LocalizedClientLink href={href} className={cls}>
        {body}
      </LocalizedClientLink>
    )
  if (onClick)
    return (
      <button type="button" onClick={onClick} className={cls}>
        {body}
      </button>
    )
  return <div>{body}</div>
}

const bn = (t: React.ReactNode) => (typeof t === "string" && /[ঀ-৿]/.test(t) ? " kc-bn" : "")

/** Phone page title in the shop's shout type, with an optional line under it. Desktop pages keep their own heroes. */
export function LargeTitle({ title, sub, className = "" }: { title: React.ReactNode; sub?: React.ReactNode; className?: string }) {
  return (
    <div className={`px-4 pb-3 pt-2 text-center small:hidden ${className}`}>
      <h1 className={`kc-shout${bn(title)} text-[48px] leading-[0.95]`}>{title}</h1>
      {sub && <p className="mt-1 text-[16px] text-blk-ink/70">{sub}</p>}
    </div>
  )
}

/**
 * The title that opens a section, one component for every screen: the deep-green shout title (36px on a phone, 44px on a computer, as the old
 * `SectionHeading` drew it), with an optional "See all" pill on the right that only a phone shows (a computer has its own button elsewhere).
 * It replaces the pair of a phone `SectionHead` and a computer `SectionHeading`, each hidden by CSS on the other screen.
 */
export function SectionHead({ title, href, action = "See all" }: { title: React.ReactNode; href?: string; action?: string }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3 small:mb-0">
      <h2 className={`kc-shout${bn(title)} min-w-0 text-[36px] leading-[0.95] text-blk-deep dark:text-blk-ink small:text-[44px] small:leading-[50px] small:tracking-[-0.01em]`}>{title}</h2>
      {href && (
        <LocalizedClientLink href={href} className="inline-flex h-11 shrink-0 items-center rounded-full border-2 border-blk-ink bg-white px-4 text-[14px] font-semibold text-blk-ink active:bg-blk-ink active:text-white small:hidden">
          {action}
        </LocalizedClientLink>
      )}
    </div>
  )
}
