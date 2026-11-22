"use client"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { useEffect, useId, useRef, useState } from "react"
import { useT } from "@lib/i18n/client"
import { ArrowRight, CardData, chip, H2, HomeCard, OUTLINE, SECTION, VIEW_ALL, WRAP } from "../home-ui"

export type HomeTab = { key: string; label: string; href: string; seeAll: string; hash?: string }

/**
 * "Top Products" (Figma frame of that name): Trending, New arrivals, Best sellers, On sale as chips beside the heading, one row of
 * products under them. Every tab is drawn up front; a chip only swaps which one is visible, so switching is instant. A link such as
 * `#best-sellers` opens the matching tab. Arrow keys move between tabs.
 */
export default function ProductTabs({ id, title, tabs, soldOutLabel }: { id?: string; title: string; tabs: (HomeTab & { cards: CardData[] })[]; soldOutLabel: string }) {
  const tr = useT()
  const [active, setActive] = useState(tabs[0]?.key)
  const uid = useId()
  const refs = useRef<(HTMLButtonElement | null)[]>([])

  useEffect(() => {
    const fromHash = () => {
      const h = location.hash.replace("#", "")
      const hit = tabs.find((t) => t.hash === h || t.key === h)
      if (hit) setActive(hit.key)
    }
    fromHash()
    addEventListener("hashchange", fromHash)
    return () => removeEventListener("hashchange", fromHash)
  }, [tabs])

  if (!tabs.length) return null
  const current = tabs.find((t) => t.key === active) ?? tabs[0]
  const onKey = (e: React.KeyboardEvent, i: number) => {
    const to = e.key === "ArrowRight" ? (i + 1) % tabs.length : e.key === "ArrowLeft" ? (i - 1 + tabs.length) % tabs.length : e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : -1
    if (to < 0) return
    e.preventDefault()
    setActive(tabs[to].key)
    refs.current[to]?.focus()
  }

  return (
    <section id={id} className={`${SECTION} scroll-mt-40`} aria-label={title}>
      <div className={WRAP}>
        <div className="flex flex-col gap-4 small:flex-row small:items-center small:justify-between">
          <div className="flex items-center justify-between gap-3">
            <h2 className={H2}>{tabs.length === 1 ? current.label : title}</h2>
            <LocalizedClientLink href={current.href} className={VIEW_ALL}>
              {tr("View all", "সব দেখুন")} <ArrowRight size={16} />
            </LocalizedClientLink>
          </div>
          <div role="tablist" aria-label={title} hidden={tabs.length === 1} className="no-scrollbar -mx-4 flex gap-2.5 overflow-x-auto px-4 xsmall:-mx-6 xsmall:px-6 small:mx-0 small:overflow-visible small:px-0">
            {tabs.map((t, i) => {
              const on = t.key === current.key
              return (
                <button
                  key={t.key}
                  ref={(el) => { refs.current[i] = el }}
                  role="tab"
                  type="button"
                  id={`${uid}-tab-${t.key}`}
                  aria-selected={on}
                  aria-controls={`${uid}-panel-${t.key}`}
                  tabIndex={on ? 0 : -1}
                  onClick={() => setActive(t.key)}
                  onKeyDown={(e) => onKey(e, i)}
                  className={chip(on)}
                >
                  {t.label}
                </button>
              )
            })}
          </div>
        </div>

        <div className="mt-6">
          {tabs.map((t, ti) => (
            <div key={t.key} role="tabpanel" id={`${uid}-panel-${t.key}`} aria-labelledby={`${uid}-tab-${t.key}`} hidden={t.key !== current.key}>
              {/* phones: a swipe row; wide screens: one row of five */}
              <ul className="grid grid-cols-2 gap-3 max-small:[&>li:nth-child(n+5)]:hidden small:grid-cols-5 small:gap-6 small:[&>li:nth-child(n+6)]:hidden">
                {t.cards.map((c, ci) => (
                  <li key={c.id} className="flex min-w-0">
                    <HomeCard card={c} eager={ti === 0 && ci < 5} soldOutLabel={soldOutLabel} addLabel={tr("Add to bag", "ব্যাগে যোগ করুন")} viewLabel={tr("View", "দেখুন")} offLabel={tr("OFF", "ছাড়")} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-6 flex justify-center max-small:hidden">
          <LocalizedClientLink href={current.href} className={OUTLINE}>
            {current.seeAll} <ArrowRight />
          </LocalizedClientLink>
        </div>
      </div>
    </section>
  )
}
