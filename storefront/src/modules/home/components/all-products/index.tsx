"use client"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { pillClass } from "@modules/common/components/pill"
import SectionHeading from "@modules/common/components/section-heading"
import { useMemo, useState, type ReactNode } from "react"

export type AllProductsItem = {
  key: string
  /** handles of the categories the product is in, for the chips */
  cats: string[]
  /** the product card, drawn on the server */
  node: ReactNode
}

/** products shown at first, and added by each press of "Show more" */
const STEP = 10

/**
 * "All products": the newest products the home page already loaded, with category chips that filter them at once and a "Show more"
 * button (no page numbers). The cards are drawn on the server and handed in, so this only decides which of them are shown. When
 * everything is showing, a button goes on to the full shop (or the chosen category).
 */
export default function AllProducts({
  title,
  allLabel,
  moreLabel,
  seeAllLabel,
  groupLabel,
  chips,
  items,
}: {
  title: string
  allLabel: string
  moreLabel: string
  seeAllLabel: string
  groupLabel: string
  chips: { handle: string; name: string }[]
  items: AllProductsItem[]
}) {
  const [cat, setCat] = useState<string | null>(null)
  const [shown, setShown] = useState(STEP)
  const list = useMemo(() => (cat ? items.filter((i) => i.cats.includes(cat)) : items), [items, cat])
  const more = list.length > shown

  const choose = (handle: string | null) => {
    setCat(handle)
    setShown(STEP)
  }

  return (
    <section className="scroll-mt-40" aria-label={title}>
      <div className="content-wide py-8 small:py-12">
        <SectionHeading>{title}</SectionHeading>

        <div role="group" aria-label={groupLabel} className="no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 xsmall:-mx-6 xsmall:px-6 small:mx-0 small:mt-6 small:flex-wrap small:gap-2.5 small:overflow-visible small:px-0 small:pb-0">
          {[{ handle: null as string | null, name: allLabel }, ...chips].map((c) => {
            const on = cat === c.handle
            return (
              <button
                key={c.handle ?? "all"}
                type="button"
                aria-pressed={on}
                onClick={() => choose(c.handle)}
                className={pillClass({ variant: on ? "dark" : "outline", size: "sm", className: `shrink-0 font-semibold transition-colors max-small:!h-11 ${on ? "" : "bg-white hover:bg-blk-lime"}` })}
              >
                {c.name}
              </button>
            )
          })}
        </div>

        <ul className="mt-6 grid grid-cols-2 gap-3 xsmall:grid-cols-3 small:grid-cols-4 small:gap-4 medium:grid-cols-5" aria-live="polite">
          {list.slice(0, shown).map((i) => (
            <li key={i.key} className="flex">
              {i.node}
            </li>
          ))}
        </ul>

        <div className="mt-6 flex justify-center small:mt-8">
          {more ? (
            <button
              type="button"
              onClick={() => setShown((n) => n + STEP)}
              className={pillClass({ variant: "outline", size: "2xl", className: "w-full gap-3 bg-white transition-colors hover:bg-blk-ink hover:text-white active:scale-[0.99] small:w-auto" })}
            >
              {moreLabel}
            </button>
          ) : (
            <LocalizedClientLink
              href={cat ? `/categories/${cat}` : "/store"}
              className={pillClass({ variant: "outline", size: "2xl", className: "w-full gap-3 bg-white transition-colors hover:bg-blk-ink hover:text-white active:scale-[0.99] small:w-auto" })}
            >
              {seeAllLabel} <span aria-hidden>→</span>
            </LocalizedClientLink>
          )}
        </div>
      </div>
    </section>
  )
}
