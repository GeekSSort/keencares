"use client"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Icon, IconName } from "@modules/common/icons/kc-icons"
import { useParams, usePathname } from "next/navigation"
import { useT } from "@lib/i18n/client"
import { publicPath, relPath } from "@lib/util/country-path"
import { useBagCount } from "@lib/util/bag-store"
import { useEffect, useState } from "react"

/**
 * Phones only: the app tab bar. Each tab is a screen (Search opens the full-screen search).
 * A floating dock (inset from the edges, 64px tall, rounded, a soft shadow) in both themes; the active tab is a lime pill holding its icon
 * and name. `--kc-tab` (globals.css) is the space it takes: change the dock's size and change that too.
 *
 * A tapped tab lights up at once (`pending`), before its page has come: the next page takes 0.7 to 0.8 s to arrive on a phone (measured
 * on the live shop, 16 Dec 2026), and until then the old tab stayed lit and nothing on screen said the tap had worked. It follows the
 * address again as soon as that changes (or after 10 s, if the page never came). `aria-current` still says the page really open.
 *
 * Home and Categories, the two tabs people tap to browse, are prefetched in full 2.5 s after a page opens (`warm`): the browser keeps them
 * for 5 minutes, so tapping them needs no trip to the server, for one extra request per visitor per 5 minutes. The Bag and Account show
 * a person's own data, so they keep the normal prefetch on touch.
 */
export default function TabBar({ bagCount: serverCount }: { bagCount: number; categories?: unknown }) {
  const bagCount = useBagCount(serverCount)
  const pathname = usePathname()
  const tr = useT()
  const { countryCode } = useParams() as { countryCode: string }
  const [pending, setPending] = useState<string | null>(null)
  const [warm, setWarm] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setWarm(true), 2500)
    return () => clearTimeout(t)
  }, [])
  useEffect(() => {
    setPending(null)
  }, [pathname])
  useEffect(() => {
    if (!pending) return
    const t = setTimeout(() => setPending(null), 10000)
    return () => clearTimeout(t)
  }, [pending])

  // product pages have their own buy bar
  if (pathname.includes("/products/")) return null
  const rel = relPath(pathname, countryCode)
  const at = (p: string) => (p === "" ? rel === "" : rel.startsWith(p))
  const tap = () => navigator.vibrate?.(6)

  const tabs: { key: string; label: string; icon: IconName; href?: string; onClick?: () => void; active: boolean; badge?: number }[] = [
    { key: "home", label: tr("Home", "হোম"), href: "/", active: at(""), icon: "home" },
    { key: "cats", label: tr("Categories", "ক্যাটাগরি"), href: "/categories", active: at("/categories") || at("/store") || at("/collections"), icon: "grid" },
    { key: "search", label: tr("Search", "খুঁজুন"), onClick: () => window.dispatchEvent(new Event("kc:open-search")), active: false, icon: "search" },
    { key: "bag", label: tr("Bag", "ব্যাগ"), href: "/cart", active: at("/cart"), icon: "bag", badge: bagCount },
    { key: "account", label: tr("Account", "অ্যাকাউন্ট"), href: "/account", active: at("/account"), icon: "user" },
  ]

  return (
    <nav
      aria-label={tr("App navigation", "অ্যাপ মেনু")}
      style={{ viewTransitionName: "kc-tabbar" }}
      className="kc-light fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+12px)] z-[60] short:bottom-[calc(env(safe-area-inset-bottom)+6px)] small:hidden"
    >
      <ul className="grid h-16 grid-cols-5 gap-1 rounded-[32px] bg-blk-ink p-1.5 short:h-[52px] short:rounded-[26px] short:p-1 shadow-[0_14px_34px_rgb(14_40_26/0.38)] ring-1 ring-white/10">
        {tabs.map((t) => {
          // what is drawn lit: the tab just tapped while its page is on its way, else the page open now
          const lit = pending ? pending === t.key : t.active
          const inner = (
            <span className={`relative flex h-full flex-col items-center justify-center gap-0.5 rounded-[26px] text-[12px] leading-none transition-colors duration-300 ${lit ? "bg-blk-lime font-extrabold text-blk-ink" : "font-semibold text-white/75"}`}>
              <span className="relative">
                <Icon name={t.icon} size={24} className={lit ? "[stroke-width:2.2]" : ""} />
                {!!t.badge && (
                  <span key={t.badge} className={`absolute -right-2.5 -top-2 min-w-[18px] rounded-full px-1 text-center text-[12px] font-bold leading-[18px] ring-2 motion-safe:animate-kc-pop ${lit ? "bg-blk-ink text-blk-lime ring-blk-lime" : "bg-blk-lime text-blk-ink ring-blk-ink"}`}>
                    {t.badge}
                  </span>
                )}
              </span>
              <span className="short:sr-only">{t.label}</span>
            </span>
          )
          return (
            <li key={t.key} className="min-w-0">
              {t.href ? (
                <LocalizedClientLink
                  href={t.href}
                  onClick={() => {
                    tap()
                    if (!t.active) setPending(t.key)
                  }}
                  transitionTypes={["nav-tab"]}
                  // undefined = the link's own choice (light prefetch on touch); true = the whole page, kept 5 minutes
                  prefetch={(t.key === "home" || t.key === "cats") && warm && !t.active ? true : undefined}
                  className="block h-full active:scale-95 motion-safe:transition-transform"
                  aria-current={t.active ? "page" : undefined}
                  {...(t.key === "bag" ? { "data-cart-target": true } : {})} // a picture added to the bag flies here (lib/util/fly-to-cart.ts)
                >
                  {inner}
                </LocalizedClientLink>
              ) : (
                <button type="button" onClick={() => { tap(); t.onClick?.() }} className="block h-full w-full active:scale-95 motion-safe:transition-transform">
                  {inner}
                </button>
              )}
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
