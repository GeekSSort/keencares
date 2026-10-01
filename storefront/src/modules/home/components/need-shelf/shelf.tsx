"use client"

import { themeFor } from "@lib/util/category-theme"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { useRef, useState } from "react"

type Tab = { handle: string; name: string; description: string; panel: React.ReactNode }

export default function Shelf({ tabs }: { tabs: Tab[] }) {
  const [active, setActive] = useState(0)
  const buttons = useRef<(HTMLButtonElement | null)[]>([])
  const current = tabs[active]
  const t = themeFor(current.handle)

  const onKeyDown = (e: React.KeyboardEvent) => {
    const next =
      e.key === "ArrowRight" || e.key === "ArrowDown"
        ? (active + 1) % tabs.length
        : e.key === "ArrowLeft" || e.key === "ArrowUp"
        ? (active - 1 + tabs.length) % tabs.length
        : null
    if (next === null) return
    e.preventDefault()
    setActive(next)
    buttons.current[next]?.focus()
  }

  return (
    // The whole section repaints in the chosen category's colour
    <section
      className="small:border-y-2 border-blk-ink py-7 small:py-24 transition-colors duration-500 ease-out"
      style={{ background: t.bg, color: t.fg }}
    >
      <div className="content-container">
        <h2 className="text-[21px] font-extrabold leading-tight small:kc-shout small:text-[88px] small:font-normal">Shop by need</h2>

        <div
          role="tablist"
          aria-label="Categories"
          onKeyDown={onKeyDown}
          className="-mx-4 px-4 xsmall:-mx-6 xsmall:px-6 mt-3 small:mt-6 flex gap-2 overflow-x-auto no-scrollbar small:mx-0 small:px-0 small:flex-wrap"
        >
          {tabs.map((tab, i) => {
            const on = i === active
            const tt = themeFor(tab.handle)
            return (
              <button
                key={tab.handle}
                ref={(el) => {
                  buttons.current[i] = el
                }}
                role="tab"
                id={`need-tab-${tab.handle}`}
                aria-selected={on}
                aria-controls="need-panel"
                tabIndex={on ? 0 : -1}
                onClick={() => setActive(i)}
                className={`flex h-11 shrink-0 items-center gap-2 rounded-full border-2 px-4 text-[15px] font-bold transition-all duration-300 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] ${
                  on ? "scale-105 border-blk-ink bg-blk-ink text-white" : "border-blk-ink bg-white text-blk-ink hover:-translate-y-0.5"
                }`}
              >
                <span aria-hidden className="h-3 w-3 rounded-full border border-blk-ink/30" style={{ background: tt.bg }} />
                {tab.name}
              </button>
            )
          })}
        </div>

        <div id="need-panel" role="tabpanel" aria-labelledby={`need-tab-${current.handle}`} className="mt-5 small:mt-10">
          <div key={current.handle} className="mb-4 small:mb-8 flex flex-col gap-4 small:flex-row small:items-end small:justify-between motion-safe:animate-kc-fade-up">
            <div>
              <p className="kc-shout text-[24px] small:text-[64px]">{current.name}</p>
              {current.description && <p className="mt-2 max-w-prose text-[16px] font-medium opacity-80">{current.description}</p>}
            </div>
            <LocalizedClientLink
              href={`/categories/${current.handle}`}
              className="inline-flex h-11 small:h-12 w-fit shrink-0 items-center gap-2 rounded-full bg-blk-ink px-6 text-[15px] font-bold text-white transition-transform hover:-translate-y-0.5"
            >
              Shop all {current.name} <span aria-hidden>→</span>
            </LocalizedClientLink>
          </div>
          <div key={`${current.handle}-grid`}>{current.panel}</div>
        </div>
      </div>
    </section>
  )
}
