"use client"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Icon, IconName } from "@modules/common/icons/kc-icons"
import { useParams, usePathname } from "next/navigation"
import { useT } from "@lib/i18n/client"
import { publicPath, relPath } from "@lib/util/country-path"

/**
 * Phones only: the app tab bar. Each tab is a screen (Search opens the full-screen search).
 * A solid ink bar in both themes; the active tab sits on a lime pill, like the shop's buttons.
 */
export default function TabBar({ bagCount }: { bagCount: number; categories?: unknown }) {
  const pathname = usePathname()
  const tr = useT()
  const { countryCode } = useParams() as { countryCode: string }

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
      className="kc-light fixed inset-x-0 bottom-0 z-[60] rounded-t-[20px] bg-blk-ink pb-[env(safe-area-inset-bottom)] shadow-[0_-1px_0_rgba(255,255,255,0.14)] small:hidden"
    >
      <ul className="grid h-[54px] grid-cols-5">
        {tabs.map((t) => {
          const inner = (
            <span className={`relative flex h-full flex-col items-center justify-center gap-[2px] text-[12px] transition-colors ${t.active ? "font-bold text-[#BDEB3B]" : "font-semibold text-[#FFFFFF]/75"}`}>
              <span className={`relative flex h-7 w-12 items-center justify-center rounded-full transition-colors duration-300 ${t.active ? "bg-[#BDEB3B] text-[#10201A]" : ""}`}>
                <Icon name={t.icon} size={22} className={t.active ? "[stroke-width:2.1]" : ""} />
                {!!t.badge && (
                  <span key={t.badge} className="absolute -top-1.5 right-0 min-w-[18px] rounded-full bg-[#BDEB3B] px-1 text-center text-[12px] font-bold leading-[18px] text-[#10201A] ring-2 ring-[#10201A] motion-safe:animate-kc-pop">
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
