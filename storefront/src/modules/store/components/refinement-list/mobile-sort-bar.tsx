"use client"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Icon } from "@modules/common/icons/kc-icons"
import Sheet from "@modules/mobile/sheet"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useCallback, useState } from "react"

import { SortOptions } from "./sort-products"

export const PHONE_SORT_OPTIONS: { value: SortOptions; label: string; short: string }[] = [
  { value: "created_at", label: "Newest", short: "Newest" },
  { value: "price_asc", label: "Price: low to high", short: "Price ↑" },
  { value: "price_desc", label: "Price: high to low", short: "Price ↓" },
]

const chip =
  "inline-flex h-9 shrink-0 snap-start items-center gap-1.5 rounded-full px-3.5 text-[14px] font-semibold transition active:scale-[0.97] active:opacity-70"

/**
 * Phone-only sticky chip row under the top bar: a Sort chip that opens a bottom
 * sheet (same `sortBy` URL param as the desktop list), then optional link chips
 * (subcategories). Hidden on desktop.
 */
export default function MobileSortBar({
  sortBy,
  links = [],
}: {
  sortBy: SortOptions
  links?: { href: string; label: string }[]
}) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  const current = PHONE_SORT_OPTIONS.find((o) => o.value === sortBy) ?? PHONE_SORT_OPTIONS[0]

  const choose = (value: SortOptions) => {
    setOpen(false)
    if (value === sortBy) return
    const params = new URLSearchParams(searchParams)
    params.set("sortBy", value)
    params.delete("page")
    router.push(`${pathname}?${params.toString()}`, { scroll: false })
  }

  return (
    <div className="sticky top-[var(--kc-head)] z-30 -mx-4 mb-4 border-b border-blk-ink/10 bg-white/85 backdrop-blur-xl backdrop-saturate-150 small:hidden">
      <div className="no-scrollbar flex snap-x gap-2 overflow-x-auto scroll-px-4 px-4 py-2.5">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={`${chip} bg-blk-ink text-white`}
          aria-haspopup="dialog"
          data-testid="mobile-sort-chip"
        >
          <Icon name="sort" size={16} />
          {current.short}
          <Icon name="down" size={14} className="opacity-70" />
        </button>
        {links.map((l) => (
          <LocalizedClientLink key={l.href} href={l.href} className={`${chip} bg-blk-paper text-blk-ink`}>
            {l.label}
          </LocalizedClientLink>
        ))}
      </div>

      <Sheet open={open} onClose={close} title="Sort by">
        <div role="radiogroup" aria-label="Sort by" className="overflow-hidden rounded-2xl bg-blk-paper [&>*+*]:border-t [&>*+*]:border-blk-ink/10">
          {PHONE_SORT_OPTIONS.map((o) => {
            const on = o.value === sortBy
            return (
              <button
                key={o.value}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => choose(o.value)}
                className="flex min-h-[52px] w-full items-center gap-3 px-4 text-left text-[16px] transition-colors active:bg-blk-ink/5"
              >
                <span className={`flex-1 ${on ? "font-semibold" : ""}`}>{o.label}</span>
                {on && <Icon name="check" size={20} className="text-blk-green" />}
              </button>
            )
          })}
        </div>
      </Sheet>
    </div>
  )
}
