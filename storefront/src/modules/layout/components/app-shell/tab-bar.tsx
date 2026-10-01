"use client"

import { themeFor } from "@lib/util/category-theme"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { useParams, usePathname } from "next/navigation"
import { useEffect, useState } from "react"
import { createPortal } from "react-dom"

type Cat = { name: string; handle: string }

const Icon = ({ d, filled }: { d: string; filled?: boolean }) => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={d} />
  </svg>
)
const I = {
  home: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z",
  grid: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4",
  bag: "M6 8h12l-1 12H7zM9 8V6a3 3 0 0 1 6 0v2",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0",
}

/** Phones only: app-style bottom navigation + a categories sheet. */
export default function TabBar({ categories, bagCount }: { categories: Cat[]; bagCount: number }) {
  const pathname = usePathname()
  const { countryCode } = useParams() as { countryCode: string }
  const [sheet, setSheet] = useState(false)
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  useEffect(() => setSheet(false), [pathname])
  useEffect(() => {
    document.body.style.overflow = sheet ? "hidden" : ""
  }, [sheet])

  // product pages have their own sticky buy bar
  if (pathname.includes("/products/")) return null
  const at = (p: string) => (p === "" ? pathname === `/${countryCode}` : pathname.startsWith(`/${countryCode}${p}`))
  const tap = () => navigator.vibrate?.(8)

  const tabs = [
    { key: "home", label: "Home", href: "/", active: at("") && !sheet, icon: I.home },
    { key: "cats", label: "Categories", onClick: () => setSheet((s) => !s), active: sheet || at("/categories") || at("/store"), icon: I.grid },
    { key: "search", label: "Search", onClick: () => window.dispatchEvent(new Event("kc:open-search")), active: false, icon: I.search },
    { key: "bag", label: "Bag", onClick: () => window.dispatchEvent(new Event("kc:open-bag")), active: at("/cart"), icon: I.bag, badge: bagCount },
    { key: "account", label: "Account", href: "/account", active: at("/account"), icon: I.user },
  ]

  return (
    <>
      <nav
        aria-label="App navigation"
        className="fixed inset-x-0 bottom-0 z-[60] border-t-2 border-blk-ink bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md small:hidden"
      >
        <ul className="grid h-16 grid-cols-5">
          {tabs.map((t) => {
            const inner = (
              <span className={`relative flex h-full flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition-colors ${t.active ? "text-blk-ink" : "text-blk-ink/50"}`}>
                <span className={`relative flex h-8 w-14 items-center justify-center rounded-full transition-all duration-300 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] ${t.active ? "scale-100 bg-blk-lime" : "scale-90 bg-transparent"}`}>
                  <Icon d={t.icon} />
                  {!!t.badge && (
                    <span key={t.badge} className="absolute -right-0.5 -top-1 min-w-[18px] rounded-full border-2 border-white bg-blk-green px-1 text-center text-[10px] leading-[14px] text-white motion-safe:animate-kc-pop">
                      {t.badge}
                    </span>
                  )}
                </span>
                {t.label}
              </span>
            )
            return (
              <li key={t.key}>
                {t.href ? (
                  <LocalizedClientLink href={t.href} onClick={tap} className="block h-full" aria-current={t.active ? "page" : undefined}>
                    {inner}
                  </LocalizedClientLink>
                ) : (
                  <button type="button" onClick={() => { tap(); t.onClick?.() }} className="block h-full w-full" aria-expanded={t.key === "cats" ? sheet : undefined}>
                    {inner}
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      </nav>

      {mounted && sheet &&
        createPortal(
          <div className="fixed inset-0 z-[55] small:hidden" role="dialog" aria-modal="true" aria-label="Categories">
            <div className="absolute inset-0 bg-[#0A110D]/50 motion-safe:animate-[kc-fade-up_.2s_ease-out]" onClick={() => setSheet(false)} />
            <div className="absolute inset-x-0 bottom-[calc(64px+env(safe-area-inset-bottom))] max-h-[75dvh] overflow-y-auto rounded-t-[28px] border-t-2 border-blk-ink bg-white p-5 motion-safe:animate-[kc-sheet-up_.4s_cubic-bezier(.2,.9,.25,1)]">
              <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-blk-ink/20" aria-hidden />
              <p className="kc-shout mb-4 text-[34px] leading-none">Shop by category</p>
              <ul className="grid grid-cols-2 gap-3">
                {categories.map((c, i) => {
                  const th = themeFor(c.handle)
                  return (
                    <li key={c.handle} className="motion-safe:animate-kc-pop" style={{ animationDelay: `${i * 35}ms` }}>
                      <LocalizedClientLink href={`/categories/${c.handle}`} className="flex h-20 items-end rounded-2xl border-2 border-blk-ink p-3 text-[15px] font-black leading-tight active:scale-95" style={{ background: th.bg, color: th.fg }}>
                        {c.name}
                      </LocalizedClientLink>
                    </li>
                  )
                })}
                <li className="col-span-2 grid grid-cols-3 gap-2">
                  <LocalizedClientLink href="/store" className="flex h-12 items-center justify-center rounded-2xl border-2 border-blk-ink text-[14px] font-bold">All products</LocalizedClientLink>
                  <LocalizedClientLink href="/bundles" className="flex h-12 items-center justify-center rounded-2xl border-2 border-blk-ink bg-blk-lime text-[14px] font-black">Bundles</LocalizedClientLink>
                  <LocalizedClientLink href="/track" className="flex h-12 items-center justify-center rounded-2xl border-2 border-blk-ink text-[14px] font-bold">Track order</LocalizedClientLink>
                </li>
              </ul>
            </div>
          </div>,
          document.body
        )}
    </>
  )
}
