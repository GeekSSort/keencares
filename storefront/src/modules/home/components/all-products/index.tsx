"use client"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { pillClass } from "@modules/common/components/pill"
import SectionHeading from "@modules/common/components/section-heading"
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react"

export type AllProductsItem = {
  key: string
  /** handles of the categories the product is in, for the chips */
  cats: string[]
  /** the product card, drawn on the server; null for the ones past the first screen, which `loadCards` draws when they are wanted */
  node: ReactNode | null
}

/** products shown at first, and added by each press of "Show more" */
const STEP = 10
/** on a phone only this many show at first (3 rows of 2); the first press of "Show more" there shows the rest of the ten, so the section is not a third of the page */
const PHONE_FIRST = 6

/**
 * "All products": the newest products the home page already loaded, with category chips that filter them at once and a "Show more"
 * button (no page numbers). The first cards are drawn on the server with the page; the rest are drawn by `loadCards` (a server action),
 * which starts as soon as the shopper hovers, touches or tabs into the section, so by "Show more" or a chip they are usually here already
 * and the page's HTML does not carry cards nobody has asked for. When everything is showing, a button goes on to the full shop (or the
 * chosen category).
 */
export default function AllProducts({
  title,
  allLabel,
  moreLabel,
  seeAllLabel,
  groupLabel,
  chips,
  items,
  loadCards,
}: {
  title: string
  allLabel: string
  moreLabel: string
  seeAllLabel: string
  groupLabel: string
  chips: { handle: string; name: string }[]
  items: AllProductsItem[]
  /** draws the cards of these products (at most 12 at a time) */
  loadCards: (ids: string[]) => Promise<{ id: string; node: ReactNode }[]>
}) {
  const [cat, setCat] = useState<string | null>(null)
  const [shown, setShown] = useState(STEP)
  // phones: false = only the first PHONE_FIRST cards show (the others are in the page but hidden); computers ignore it
  const [expanded, setExpanded] = useState(false)
  const [late, setLate] = useState<Record<string, ReactNode>>({})
  const asked = useRef(new Set<string>())
  const list = useMemo(() => (cat ? items.filter((i) => i.cats.includes(cat)) : items), [items, cat])
  const more = list.length > shown
  const phoneFolded = !expanded && Math.min(list.length, shown) > PHONE_FIRST
  const nodeOf = (i: AllProductsItem) => i.node ?? late[i.key] ?? null

  // draw the cards that were left out of the page, 12 at a time; a failed request is forgotten so the next hover or tap tries again
  const fetchMissing = (keys: string[]) => {
    const wanted = keys.filter((k) => !asked.current.has(k)).slice(0, 12)
    if (!wanted.length) return
    wanted.forEach((k) => asked.current.add(k))
    loadCards(wanted)
      .then((cards) => setLate((prev) => ({ ...prev, ...Object.fromEntries(cards.map((c) => [c.id, c.node])) })))
      .catch(() => wanted.forEach((k) => asked.current.delete(k)))
  }
  const missingKeys = () => items.filter((i) => !i.node && !late[i.key]).map((i) => i.key)
  const warm = () => fetchMissing(missingKeys())

  // what is on screen right now but not drawn yet (after a chip or "Show more" that came before the warm-up finished)
  const visibleMissing = list.slice(0, shown).filter((i) => !nodeOf(i)).map((i) => i.key)
  useEffect(() => {
    if (visibleMissing.length) fetchMissing(visibleMissing)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibleMissing.join(",")])

  const choose = (handle: string | null) => {
    setCat(handle)
    setShown(STEP)
    setExpanded(false)
  }

  return (
    <section className="scroll-mt-40" aria-label={title} data-track-list="home_all_products" data-track-list-name="Home all products" onPointerEnter={warm} onFocusCapture={warm} onTouchStart={warm}>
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
          {list.slice(0, shown).map((i, n) => (
            <li key={i.key} className={`flex ${phoneFolded && n >= PHONE_FIRST ? "max-small:hidden" : ""}`}>
              {nodeOf(i) ?? <span aria-hidden className="aspect-[4/5] w-full motion-safe:animate-pulse rounded-[22px] bg-blk-sage" />}
            </li>
          ))}
        </ul>

        {/* phones, first: one press shows the rest of the ten; the usual button (more / see all) comes back after it */}
        {phoneFolded && (
          <div className="mt-6 flex justify-center small:hidden">
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className={pillClass({ variant: "outline", size: "2xl", className: "w-full gap-3 bg-white transition-colors hover:bg-blk-ink hover:text-white active:scale-[0.99]" })}
            >
              {moreLabel}
            </button>
          </div>
        )}
        <div className={`mt-6 flex justify-center small:mt-8 ${phoneFolded ? "max-small:hidden" : ""}`}>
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
