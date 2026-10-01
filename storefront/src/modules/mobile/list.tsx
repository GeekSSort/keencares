import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Icon, IconName } from "@modules/common/icons/kc-icons"
import React from "react"

/**
 * iOS "inset grouped" list: a rounded white group on the paper background,
 * hairline separators, optional heading and footnote.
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
      {title && <h2 className="px-4 pb-1.5 text-[15px] font-semibold text-blk-ink/70">{title}</h2>}
      <div className="overflow-hidden rounded-2xl bg-white [&>*+*]:border-t [&>*+*]:border-blk-ink/10">{children}</div>
      {footer && <p className="px-4 pt-1.5 text-[13px] leading-snug text-blk-ink/70">{footer}</p>}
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
        <span className={`flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[8px] ${tint}`}>
          <Icon name={icon} size={18} />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className={`block text-[16px] leading-snug ${danger ? "font-semibold text-red-600" : ""}`}>{title}</span>
        {subtitle && <span className="mt-0.5 block text-[13px] leading-snug text-blk-ink/70">{subtitle}</span>}
      </span>
      {value != null && <span className="shrink-0 text-[15px] text-blk-ink/70">{value}</span>}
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

/** Phone large title (34px) with an optional line under it. Desktop pages keep their own heroes. */
export function LargeTitle({ title, sub, className = "" }: { title: React.ReactNode; sub?: React.ReactNode; className?: string }) {
  return (
    <div className={`px-4 pb-3 pt-1 text-center small:hidden ${className}`}>
      <h1 className="text-[34px] font-extrabold leading-[1.1] tracking-[-0.02em]">{title}</h1>
      {sub && <p className="mt-1 text-[15px] text-blk-ink/70">{sub}</p>}
    </div>
  )
}

/** Section heading for phone screens: 20px title, optional "See all" on the right. */
export function SectionHead({ title, href, action = "See all" }: { title: React.ReactNode; href?: string; action?: string }) {
  return (
    <div className="relative mb-3 text-center">
      <h2 className={`text-[21px] font-extrabold leading-tight tracking-[-0.01em] ${href ? "px-16" : ""}`}>{title}</h2>
      {href && (
        <LocalizedClientLink href={href} className="absolute -right-2 bottom-0 shrink-0 rounded-lg px-2 py-1 text-[15px] font-semibold text-blk-leaf active:bg-blk-green/10">
          {action}
        </LocalizedClientLink>
      )}
    </div>
  )
}
