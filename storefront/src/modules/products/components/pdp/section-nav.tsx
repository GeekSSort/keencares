"use client"

import { useT } from "@lib/i18n/client"
import { useEffect, useState } from "react"

/** Sticky in-page tabs so shoppers can jump between sections instead of scrolling forever. */
export default function SectionNav({ sections }: { sections: { id: string; label: string; count?: number }[] }) {
  const t = useT()
  const [active, setActive] = useState(sections[0]?.id)
  useEffect(() => {
    const els = sections.map((s) => document.getElementById(s.id)).filter(Boolean) as HTMLElement[]
    const io = new IntersectionObserver(
      (entries) => {
        const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (vis[0]) setActive(vis[0].target.id)
      },
      { rootMargin: "-140px 0px -55% 0px" }
    )
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [sections])

  return (
    <nav aria-label={t("On this page", "এই পাতায়")} className="hidden small:block sticky top-[var(--kc-head)] transition-[top] duration-300 z-20 -mx-4 border-y-2 border-blk-ink bg-white/95 px-4 backdrop-blur small:mx-0 small:rounded-full small:border-2 small:px-2">
      <ul className="flex gap-1 overflow-x-auto py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {sections.map((s) => (
          <li key={s.id}>
            <a
              href={`#${s.id}`}
              aria-current={active === s.id ? "true" : undefined}
              className={`relative inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-[16px] font-bold transition-all duration-300 ${active === s.id ? "bg-blk-ink text-white" : "text-blk-ink/70 hover:bg-blk-paper hover:text-blk-ink"}`}
            >
              {s.label}
              {s.count ? <span className={`rounded-full px-1.5 text-[12px] ${active === s.id ? "bg-blk-lime text-blk-ink" : "bg-blk-paper"}`}>{s.count}</span> : null}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}
