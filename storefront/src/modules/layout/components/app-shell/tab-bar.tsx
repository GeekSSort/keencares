"use client"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Icon, IconName } from "@modules/common/icons/kc-icons"
import { useParams, usePathname } from "next/navigation"

/**
 * Phones only: iOS-style tab bar. Each tab is a screen (Search opens the full-screen
 * search). Translucent material, hairline top edge, tinted active tab, bag badge.
 */
export default function TabBar({ bagCount }: { bagCount: number; categories?: unknown }) {
  const pathname = usePathname()
  const { countryCode } = useParams() as { countryCode: string }

  // product pages have their own buy bar
  if (pathname.includes("/products/")) return null
  const at = (p: string) => (p === "" ? pathname === `/${countryCode}` : pathname.startsWith(`/${countryCode}${p}`))
  const tap = () => navigator.vibrate?.(6)

  const tabs: { key: string; label: string; icon: IconName; href?: string; onClick?: () => void; active: boolean; badge?: number }[] = [
    { key: "home", label: "Home", href: "/", active: at(""), icon: "home" },
    { key: "cats", label: "Categories", href: "/categories", active: at("/categories") || at("/store") || at("/collections"), icon: "grid" },
    { key: "search", label: "Search", onClick: () => window.dispatchEvent(new Event("kc:open-search")), active: false, icon: "search" },
    { key: "bag", label: "Bag", href: "/cart", active: at("/cart"), icon: "bag", badge: bagCount },
    { key: "account", label: "Account", href: "/account", active: at("/account"), icon: "user" },
  ]

  return (
    <nav
      aria-label="App navigation"
      style={{ viewTransitionName: "kc-tabbar" }}
      className="fixed inset-x-0 bottom-0 z-[60] border-t border-blk-ink/10 bg-white/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl backdrop-saturate-150 small:hidden"
    >
      <ul className="grid h-[54px] grid-cols-5">
        {tabs.map((t) => {
          const inner = (
            <span className={`relative flex h-full flex-col items-center justify-center gap-[3px] text-[10.5px] font-semibold transition-colors ${t.active ? "text-blk-green" : "text-blk-ink/50"}`}>
              <span className="relative">
                <Icon name={t.icon} size={25} className={`transition-transform duration-300 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] ${t.active ? "scale-105 [stroke-width:2.1]" : ""}`} />
                {!!t.badge && (
                  <span key={t.badge} className="absolute -right-2.5 -top-1.5 min-w-[18px] rounded-full bg-blk-green px-1 text-center text-[11px] font-bold leading-[18px] text-white ring-2 ring-white motion-safe:animate-kc-pop">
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
                <LocalizedClientLink
                  href={t.href}
                  onClick={tap}
                  transitionTypes={["nav-tab"]}
                  className="block h-full active:opacity-60"
                  aria-current={t.active ? "page" : undefined}
                >
                  {inner}
                </LocalizedClientLink>
              ) : (
                <button type="button" onClick={() => { tap(); t.onClick?.() }} className="block h-full w-full active:opacity-60">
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
