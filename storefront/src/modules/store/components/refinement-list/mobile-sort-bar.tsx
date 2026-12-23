"use client"

import { useT } from "@lib/i18n/client"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Icon } from "@modules/common/icons/kc-icons"
import Sheet from "@modules/mobile/sheet"
import { useListNav } from "@modules/store/components/list-nav"
import { useCallback, useState } from "react"

import type { SortOptions } from "@lib/util/sort-products"

export const PHONE_SORT_OPTIONS: { value: SortOptions; label: [string, string]; short: [string, string] }[] = [
  { value: "created_at", label: ["Newest", "নতুন আগে"], short: ["Newest", "নতুন"] },
  { value: "price_asc", label: ["Price: low to high", "দাম: কম থেকে বেশি"], short: ["Price ↑", "দাম ↑"] },
  { value: "price_desc", label: ["Price: high to low", "দাম: বেশি থেকে কম"], short: ["Price ↓", "দাম ↓"] },
]

const chip =
  "inline-flex h-11 shrink-0 snap-start items-center gap-1.5 rounded-full px-3.5 text-[14px] font-semibold transition active:scale-[0.97] active:opacity-70"

/**
 * Phone-only sticky chip row under the top bar: a Sort chip that opens a bottom
 * sheet (same `sortBy` URL param as the desktop list), a Brand chip with its own
 * sheet (same `brand` param), then optional link chips (subcategories). Hidden on desktop.
 */
export default function MobileSortBar({
  sortBy,
  links = [],
  brands = [],
  activeBrand,
}: {
  sortBy: SortOptions
  links?: { href: string; label: string }[]
  brands?: { handle: string; title: string }[]
  activeBrand?: string
}) {
  const t = useT()
  const { go, busy } = useListNav()
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  const [brandOpen, setBrandOpen] = useState(false)
  const closeBrand = useCallback(() => setBrandOpen(false), [])
  const brand = brands.find((b) => b.handle === activeBrand)
  const chooseBrand = (handle: string) => {
    setBrandOpen(false)
    if (handle === (activeBrand ?? "")) return
    go((params) => {
      if (handle) params.set("brand", handle)
      else params.delete("brand")
      params.delete("page")
    })
  }
  const current = PHONE_SORT_OPTIONS.find((o) => o.value === sortBy) ?? PHONE_SORT_OPTIONS[0]

  const choose = (value: SortOptions) => {
    setOpen(false)
    if (value === sortBy) return
    go((params) => {
      params.set("sortBy", value)
      params.delete("page")
    })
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
          {t(...current.short)}
          <Icon name="down" size={14} className="opacity-70" />
        </button>
        {brands.length > 1 && (
          <button
            type="button"
            onClick={() => setBrandOpen(true)}
            className={`${chip} ${brand ? "bg-blk-lime text-blk-ink" : "bg-blk-paper text-blk-ink"}`}
            aria-haspopup="dialog"
            data-testid="mobile-brand-chip"
          >
            <Icon name="sliders" size={16} />
            <span className="max-w-[140px] truncate">{brand ? brand.title : t("Brand", "ব্র্যান্ড")}</span>
            <Icon name="down" size={14} className="opacity-70" />
          </button>
        )}
        {links.map((l) => (
          <LocalizedClientLink key={l.href} href={l.href} className={`${chip} bg-blk-paper text-blk-ink`}>
            {l.label}
          </LocalizedClientLink>
        ))}
      </div>

      <Sheet open={open} onClose={close} title={t("Sort by", "সাজান")}>
        <div role="radiogroup" aria-label={t("Sort by", "সাজান")} className="overflow-hidden rounded-2xl bg-blk-paper [&>*+*]:border-t [&>*+*]:border-blk-ink/10">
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
                <span className={`flex-1 ${on ? "font-semibold" : ""}`}>{t(...o.label)}</span>
                {on && <Icon name="check" size={20} className="text-blk-leaf" />}
              </button>
            )
          })}
        </div>
      </Sheet>

      <Sheet open={brandOpen} onClose={closeBrand} title={t("Brand", "ব্র্যান্ড")}>
        <div role="radiogroup" aria-label={t("Brand", "ব্র্যান্ড")} className="max-h-[60svh] overflow-y-auto rounded-2xl bg-blk-paper [&>*+*]:border-t [&>*+*]:border-blk-ink/10">
          {[{ handle: "", title: t("All brands", "সব ব্র্যান্ড") }, ...brands].map((b) => {
            const on = (activeBrand ?? "") === b.handle
            return (
              <button
                key={b.handle || "all"}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => chooseBrand(b.handle)}
                className="flex min-h-[52px] w-full items-center gap-3 px-4 text-left text-[16px] transition-colors active:bg-blk-ink/5"
              >
                <span className={`min-w-0 flex-1 truncate ${on ? "font-semibold" : ""}`}>{b.title}</span>
                {on && <Icon name="check" size={20} className="shrink-0 text-blk-leaf" />}
              </button>
            )
          })}
        </div>
      </Sheet>
      {busy}
    </div>
  )
}
