"use client"

import { useShop } from "@modules/common/components/shop-details"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Icon } from "@modules/common/icons/kc-icons"
import BrandLogo from "@modules/layout/components/theme/brand-logo"
import LangToggle from "@modules/layout/components/theme/lang-toggle"
import { useT } from "@lib/i18n/client"
import { useParams, usePathname, useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { publicPath, relPath } from "@lib/util/country-path"
import { useBagCount } from "@lib/util/bag-store"
import dynamic from "next/dynamic"

/** Tab roots: no back button there. */
const ROOTS = ["", "/categories", "/store", "/cart", "/account"]

/** The page's own large title: the first <h1> inside <main>, else the first visible <h1>. */
const pageTitle = () =>
  document.querySelector<HTMLElement>("main h1") ||
  // pages without a <main> (the bag): the first heading that is actually shown
  Array.from(document.querySelectorAll<HTMLElement>("h1")).find((h) => h.offsetParent !== null) ||
  null

const titleNow = () => (pageTitle()?.innerText || document.title.split(" | ")[0]).replace(/\s+/g, " ").trim()

const ShareSheet = dynamic(() => import("./share-sheet"))

/**
 * Phones only. One app-style top bar that adapts to the route:
 * - home: logo row + sticky search field
 * - product: floating round buttons over the photo, solid once you scroll
 * - everything else: back chevron + a small title that fades in when the
 *   page's large title scrolls under the bar (iOS large-title behaviour)
 */
export default function MobileTopBar({ bagCount }: { bagCount: number }) {
  const pathname = usePathname()
  const { countryCode } = useParams() as { countryCode: string }
  const rel = relPath(pathname, countryCode)
  useNavStack(pathname)

  if (rel === "") return <HomeBar />
  if (rel.startsWith("/products/")) return <ProductBar bagCount={bagCount} key={pathname} />
  return <DefaultBar back={!ROOTS.includes(rel)} key={pathname} />
}

/* ------------------------------------------------------------------ */

const STACK = "kc-nav-stack"
const readStack = (): string[] => {
  try { return JSON.parse(sessionStorage.getItem(STACK) || "[]") } catch { return [] }
}

/** Remembers the in-shop path history for this tab, so Back never leaves the shop by surprise. */
function useNavStack(pathname: string) {
  useEffect(() => {
    const s = readStack()
    if (s[s.length - 2] === pathname) s.pop() // we went back
    else if (s[s.length - 1] !== pathname) s.push(pathname)
    try { sessionStorage.setItem(STACK, JSON.stringify(s.slice(-30))) } catch {}
  }, [pathname])
}

function useBack() {
  const router = useRouter()
  const { countryCode } = useParams() as { countryCode: string }
  return () => {
    navigator.vibrate?.(6)
    if (readStack().length > 1) router.back()
    else router.push(publicPath(countryCode, ""), { transitionTypes: ["nav-back"] })
  }
}

/** True once the page's large title has scrolled under the bar. */
function useTitleCollapsed(offset = 52) {
  const [state, setState] = useState<{ collapsed: boolean; title: string }>({ collapsed: false, title: "" })
  useEffect(() => {
    let io: IntersectionObserver | null = null
    // the page renders after the bar; look for its title on the next frames
    const t = setTimeout(() => {
      const h1 = pageTitle()
      if (!h1) return setState({ collapsed: false, title: document.title.split(" | ")[0] }) // no title to wait for: keep the logo
      const title = (h1.innerText || "").replace(/\s+/g, " ").trim()
      io = new IntersectionObserver(([e]) => setState({ collapsed: !e.isIntersecting, title }), {
        rootMargin: `-${offset}px 0px 0px 0px`,
      })
      io.observe(h1)
    }, 60)
    return () => {
      clearTimeout(t)
      io?.disconnect()
    }
  }, [offset])
  return state
}

const iconBtn =
  "flex h-11 w-11 items-center justify-center rounded-full text-blk-ink transition-colors active:bg-blk-ink/10"

function DefaultBar({ back }: { back: boolean }) {
  const goBack = useBack()
  const t = useT()
  const shop = useShop()
  const { collapsed, title } = useTitleCollapsed()
  return (
    <header
      className={`sticky top-0 z-50 pt-[env(safe-area-inset-top)] transition-[background-color,border-color] duration-200 small:hidden ${
        collapsed ? "border-b border-blk-ink/10 bg-blk-page/85 backdrop-blur-xl backdrop-saturate-150" : "border-b border-transparent bg-blk-page"
      }`}
    >
      <div className="grid h-[52px] grid-cols-[52px_minmax(0,1fr)_52px] items-center px-1">
        {back ? (
          <button type="button" onClick={goBack} aria-label={t("Back", "পেছনে যান")} className={iconBtn}>
            <Icon name="back" size={26} />
          </button>
        ) : (
          <span />
        )}
        {/* the logo fills the bar until the page title scrolls under it, so the bar is never an empty white strip */}
        <div className="relative flex h-full min-w-0 items-center justify-center">
          <BrandLogo className={`h-8 w-auto transition-all duration-200 ${collapsed ? "-translate-y-1 opacity-0" : "opacity-100"}`} />
          <p
            className={`absolute inset-x-0 truncate text-center text-[16px] font-semibold transition-all duration-200 ${collapsed ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0"}`}
            aria-hidden={!collapsed}
          >
            {title}
          </p>
        </div>
        <a href={`tel:${shop.phone}`} aria-label={t("Call KeenCares", "KeenCares-এ কল করুন")} className={iconBtn}>
          <Icon name="phone" size={22} />
        </a>
      </div>
    </header>
  )
}

function HomeBar() {
  const t = useT()
  const shop = useShop()
  return (
    <>
      {/* installed app / web view: keeps the page from showing through behind the phone's status bar */}
      <div aria-hidden className="fixed inset-x-0 top-0 z-[51] h-[env(safe-area-inset-top)] bg-blk-page small:hidden" />
      <div className="flex h-[calc(56px+env(safe-area-inset-top))] items-center justify-between px-4 pt-[env(safe-area-inset-top)] small:hidden">
        <BrandLogo className="h-9 w-auto" />
        <div className="flex items-center gap-1">
          <LangToggle />
          <a href={`tel:${shop.phone}`} aria-label={t("Call KeenCares", "KeenCares-এ কল করুন")} className={`${iconBtn} -mr-2`}>
            <Icon name="phone" size={22} />
          </a>
        </div>
      </div>
      <div className="sticky top-[env(safe-area-inset-top)] z-50 bg-blk-page/90 px-4 pb-2.5 pt-1.5 backdrop-blur-xl backdrop-saturate-150 small:hidden">
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event("kc:open-search"))}
          className="flex h-12 w-full items-center gap-2 rounded-full border-2 border-blk-ink bg-white pl-4 pr-1 text-left text-[16px] text-blk-ink/70 transition-colors active:bg-blk-paper"
        >
          <span className="min-w-0 flex-1 truncate">{t("Search vitamin D, sunscreen…", "ভিটামিন ডি, সানস্ক্রিন খুঁজুন…")}</span>
          <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blk-ink text-white"><Icon name="search" size={18} /></span>
        </button>
      </div>
    </>
  )
}

function ProductBar({ bagCount: serverCount }: { bagCount: number }) {
  const bagCount = useBagCount(serverCount)
  const goBack = useBack()
  const t = useT()
  const [solid, setSolid] = useState(false)
  const [title, setTitle] = useState("")
  const [sheet, setSheet] = useState<{ title: string; url: string } | null>(null)
  // read when the bar turns solid, not when it is mounted: after a tap from a list the page is not there yet
  useEffect(() => {
    if (solid) setTitle(titleNow())
  }, [solid])
  useEffect(() => {
    const onScroll = () => setSolid(window.scrollY > window.innerWidth * 0.85)
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])
  const share = async () => {
    const data = { title: titleNow(), url: window.location.href }
    if (navigator.share) {
      try {
        return await navigator.share(data)
      } catch (e) {
        if ((e as Error).name === "AbortError") return // the shopper closed the phone's share menu
      }
    }
    setSheet(data)
  }
  // over the photo the buttons are fixed white discs with ink icons: the photo well stays white in dark mode too
  const round = `flex h-11 w-11 items-center justify-center rounded-full transition-colors ${
    solid ? "text-blk-ink active:bg-blk-ink/10" : "bg-[#FFFFFF]/90 text-[#0E281A] shadow-[0_1px_6px_rgba(0,0,0,0.12)] backdrop-blur active:bg-[#FFFFFF]"
  }`
  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 pt-[env(safe-area-inset-top)] transition-[background-color,border-color] duration-200 small:hidden ${
        solid ? "border-b border-blk-ink/10 bg-blk-page/85 backdrop-blur-xl backdrop-saturate-150" : "border-b border-transparent bg-transparent"
      }`}
    >
      <div className="flex h-[52px] items-center gap-2 px-3">
        <button type="button" onClick={goBack} aria-label={t("Back", "পেছনে যান")} className={round}>
          <Icon name="back" size={22} />
        </button>
        <p className={`min-w-0 flex-1 truncate text-center text-[16px] font-semibold transition-opacity duration-200 ${solid ? "opacity-100" : "opacity-0"}`} aria-hidden={!solid}>
          {title}
        </p>
        <button type="button" onClick={share} aria-label={t("Share this product", "পণ্যটি শেয়ার করুন")} className={round}>
          <Icon name="share" size={20} />
        </button>
        <LocalizedClientLink href="/cart" aria-label={t(`Bag ${bagCount} ${bagCount === 1 ? "item" : "items"}`, `ব্যাগ ${bagCount}টি পণ্য`)} className={`${round} relative`} data-cart-target>
          <Icon name="bag" size={21} />
          {bagCount > 0 && (
            <span key={bagCount} className="absolute -right-0.5 -top-0.5 min-w-[18px] rounded-full bg-blk-green px-1 text-center text-[12px] font-bold leading-[18px] text-white motion-safe:animate-kc-pop">
              {bagCount}
            </span>
          )}
        </LocalizedClientLink>
      </div>
      {sheet && <ShareSheet {...sheet} onClose={() => setSheet(null)} />}
    </header>
  )
}
