"use client"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Children, useEffect, useId, useRef, useState, type ReactNode } from "react"

export type HomeTab = { key: string; label: string; hint: string; href: string; seeAll: string; hash?: string }

/**
 * One block for the shop's shelves: Trending, New arrivals, Best sellers, On sale. The tabs sit under the heading and each shows its own
 * row of products (all are drawn on the server; this only swaps which one is visible, so switching is instant). A link such as
 * `#best-sellers` opens the matching tab. Arrow keys move between tabs.
 */
export default function ProductTabs({ id, title, subtitle, tabs, children }: { id?: string; title: string; subtitle?: string; tabs: HomeTab[]; children: ReactNode }) {
  const [active, setActive] = useState(tabs[0]?.key)
  const panels = Children.toArray(children)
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
  const onKey = (e: React.KeyboardEvent, i: number) => {
    const to = e.key === "ArrowRight" ? (i + 1) % tabs.length : e.key === "ArrowLeft" ? (i - 1 + tabs.length) % tabs.length : e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : -1
    if (to < 0) return
    e.preventDefault()
    setActive(tabs[to].key)
    refs.current[to]?.focus()
  }

  return (
    <section id={id} className="scroll-mt-40" aria-label={title}>
      <div className="content-container py-8 small:py-16">
        <div className="flex flex-col gap-4 small:flex-row small:items-end small:justify-between">
          <div className="min-w-0">
            <h2 className="kc-shout text-[44px] leading-none small:text-[clamp(48px,7vh,72px)]">{tabs.length === 1 ? current.label : title}</h2>
            {(tabs.length === 1 ? current.hint : subtitle) && <p className="mt-3 text-[16px] font-medium text-blk-ink/70 small:text-[18px]">{tabs.length === 1 ? current.hint : subtitle}</p>}
          </div>
          <div role="tablist" aria-label={title} hidden={tabs.length === 1} className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 small:mx-0 small:flex-wrap small:overflow-visible small:px-0 small:pb-0">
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
                  className={`inline-flex h-11 shrink-0 items-center rounded-full border-2 border-blk-ink px-5 text-[16px] font-bold transition-colors ${on ? "bg-blk-ink text-white" : "bg-white hover:bg-blk-lime"}`}
                >
                  {t.label}
                </button>
              )
            })}
          </div>
        </div>

        {tabs.length > 1 && <p className="mt-4 text-[14px] font-semibold text-blk-ink/70 small:mt-6 small:text-[16px]" aria-live="polite">{current.hint}</p>}

        <div className="mt-4 small:mt-6">
          {tabs.map((t, i) => (
            <div key={t.key} role="tabpanel" id={`${uid}-panel-${t.key}`} aria-labelledby={`${uid}-tab-${t.key}`} hidden={t.key !== current.key}>
              {panels[i]}
            </div>
          ))}
        </div>

        <div className="mt-6 flex justify-center small:mt-[clamp(16px,3vh,40px)]">
          <LocalizedClientLink
            href={current.href}
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full border-2 border-blk-ink px-8 text-[16px] font-bold text-blk-ink transition-colors hover:bg-blk-ink hover:text-white active:scale-[0.99] small:w-auto"
          >
            {current.seeAll} <span aria-hidden>→</span>
          </LocalizedClientLink>
        </div>
      </div>
    </section>
  )
}
