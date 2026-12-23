"use client"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { pillClass } from "@modules/common/components/pill"
import SectionHeading from "@modules/common/components/section-heading"
import SkeletonProductPreview from "@modules/skeletons/components/skeleton-product-preview"
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react"
import { TAB_ITEM, TAB_LIST } from "./styles"

export type HomeTab = { key: string; label: string; hint: string; href: string; seeAll: string; hash?: string; /** the product ids of the tab, used to load its cards when it is first opened */ ids?: string[] }

/**
 * One block for the shop's shelves: Trending, New arrivals, Best sellers, On sale. A big heading with the tabs beside it, each tab
 * showing its own row of products, and a "See all" button under them. Only the first tab is drawn with the page (`panels`); the other
 * tabs' cards are drawn by the server when a tab is first opened or touched (`loadTab`), which keeps about 30 product cards out of the
 * home page's HTML (it was 1.25 MB). A link such as `#best-sellers` opens the matching tab. Arrow keys move between tabs.
 * The tab's one-line hint is kept for screen readers (it is announced when the tab changes) but not drawn.
 */
export default function ProductTabs({ id, title, subtitle, tabs, panels, loadTab }: { id?: string; title: string; subtitle?: string; tabs: HomeTab[]; panels: Record<string, ReactNode>; loadTab?: (ids: string[]) => Promise<ReactNode[]> }) {
  const [active, setActive] = useState(tabs[0]?.key)
  const [loaded, setLoaded] = useState<Record<string, ReactNode[]>>({})
  const asked = useRef(new Set<string>())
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

  const current = tabs.find((t) => t.key === active) ?? tabs[0]
  // draw a tab's cards the first time it is opened (or hovered, focused, touched: the click usually follows a moment later)
  const ensure = useCallback(
    (key: string) => {
      const t = tabs.find((x) => x.key === key)
      if (!t || panels[key] || asked.current.has(key) || !t.ids?.length || !loadTab) return
      asked.current.add(key)
      loadTab(t.ids)
        .then((nodes) => setLoaded((s) => ({ ...s, [key]: nodes })))
        .catch(() => asked.current.delete(key))
    },
    [tabs, panels, loadTab]
  )
  useEffect(() => {
    if (current) ensure(current.key)
  }, [current, ensure])
  const onKey = (e: React.KeyboardEvent, i: number) => {
    const to = e.key === "ArrowRight" ? (i + 1) % tabs.length : e.key === "ArrowLeft" ? (i - 1 + tabs.length) % tabs.length : e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : -1
    if (to < 0) return
    e.preventDefault()
    setActive(tabs[to].key)
    refs.current[to]?.focus()
  }

  return (
    <section id={id} className="scroll-mt-40" aria-label={title}>
      <div className="content-wide py-8 small:py-16">
        <div className="flex flex-col gap-4 small:flex-row small:items-center small:justify-between">
          <div className="min-w-0">
            <SectionHeading>{tabs.length === 1 ? current.label : title}</SectionHeading>
            {subtitle && <p className="sr-only">{subtitle}</p>}
          </div>
          <div role="tablist" aria-label={title} hidden={tabs.length === 1} className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 small:mx-0 small:flex-wrap small:gap-3 small:overflow-visible small:px-0 small:pb-0">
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
                  onPointerEnter={() => ensure(t.key)}
                  onFocus={() => ensure(t.key)}
                  onTouchStart={() => ensure(t.key)}
                  onKeyDown={(e) => onKey(e, i)}
                  className={pillClass({ variant: on ? "dark" : "outline", size: "xl", className: `shrink-0 font-semibold transition-colors ${on ? "" : "bg-white hover:bg-blk-lime"}` })}
                >
                  {t.label}
                </button>
              )
            })}
          </div>
        </div>

        <p className="sr-only" aria-live="polite">{current.hint}</p>

        <div className="mt-6 small:mt-[clamp(16px,4vh,48px)]">
          {tabs.map((t) => (
            <div key={t.key} data-track-list={`home_${t.key.replace(/-/g, "_")}`} data-track-list-name={`Home ${t.key}`} role="tabpanel" id={`${uid}-panel-${t.key}`} aria-labelledby={`${uid}-tab-${t.key}`} hidden={t.key !== current.key}>
              {panels[t.key] ??
                (loaded[t.key] ? (
                  <ul className={TAB_LIST}>{loaded[t.key]}</ul>
                ) : (
                  <ul className={TAB_LIST} aria-busy="true" aria-label={t.label}>
                    {Array.from({ length: 5 }, (_, n) => (
                      <li key={n} className={TAB_ITEM}>
                        <div className="w-full"><SkeletonProductPreview /></div>
                      </li>
                    ))}
                  </ul>
                ))}
            </div>
          ))}
        </div>

        <div className="mt-6 flex justify-center small:mt-[clamp(16px,4vh,48px)]">
          <LocalizedClientLink
            href={current.href}
            className={pillClass({ variant: "outline", size: "2xl", className: "w-full gap-3 bg-white transition-colors hover:bg-blk-ink hover:text-white active:scale-[0.99] small:w-auto" })}
          >
            {current.seeAll} <span aria-hidden>→</span>
          </LocalizedClientLink>
        </div>
      </div>
    </section>
  )
}
