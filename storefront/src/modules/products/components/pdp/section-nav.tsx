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
    <nav aria-label={t("On this page", "এই পাতায়")} className="sticky top-[var(--kc-head)] z-20 hidden border-y border-blk-ink/15 bg-blk-page/95 backdrop-blur transition-[top] duration-300 small:block">
      <ul className="flex gap-2 overflow-x-auto py-2.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {sections.map((s) => (
          <li key={s.id}>
            <a
              href={`#${s.id}`}
              aria-current={active === s.id ? "true" : undefined}
              className={`relative inline-flex h-11 items-center gap-1.5 whitespace-nowrap rounded-full border px-[18px] text-[15px] font-bold transition-colors duration-300 ${active === s.id ? "border-blk-ink bg-blk-ink text-white" : "border-blk-ink/15 text-blk-ink hover:bg-blk-paper"}`}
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
