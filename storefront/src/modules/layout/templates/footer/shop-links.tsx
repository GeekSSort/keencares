"use client"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { useId, useState } from "react"

export type ShopLink = { id: string; name: string; handle: string; dot: string }

/**
 * The footer's "Shop" list of categories. One list in the page, two looks:
 *  - phone: a fold-out row like Help and KeenCares (one line until tapped, then every category in two columns; it used to be a sideways
 *    swipe row that hid six of nine categories),
 *  - computer: the plain link list of the Help and KeenCares columns, two columns wide.
 * `data-testid`s stay as they were (`footer-categories`, `category-link`).
 */
export default function ShopLinks({ title, links }: { title: string; links: ShopLink[] }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  return (
    <div className="max-small:rounded-2xl max-small:bg-blk-paper">
      {/* computers: a plain heading */}
      <p className="mb-3 hidden text-[14px] font-bold uppercase tracking-wide small:mb-2 small:block">{title}</p>
      {/* phones: the row that opens the list */}
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-12 w-full items-center justify-between px-4 text-[14px] font-bold uppercase tracking-wide small:hidden"
      >
        {title}
        <span aria-hidden className={`text-[20px] leading-none transition-transform duration-300 ${open ? "rotate-45" : ""}`}>+</span>
      </button>
      <ul id={id} data-testid="footer-categories" className={`${open ? "grid" : "max-small:hidden"} grid-cols-2 gap-x-3 px-4 pb-2 text-[16px] font-medium small:grid small:gap-x-4 small:gap-y-1 small:p-0 small:text-[14px]`}>
        {links.map((c) => (
          <li key={c.id} className="min-w-0">
            <LocalizedClientLink
              href={`/categories/${c.handle}`}
              className="flex min-h-11 items-center gap-2 underline-offset-4 transition-colors hover:text-blk-leaf hover:underline small:min-h-7"
              data-testid="category-link"
            >
              <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-blk-ink/30" style={{ background: c.dot }} />
              <span className="min-w-0">{c.name}</span>
            </LocalizedClientLink>
          </li>
        ))}
      </ul>
    </div>
  )
}
