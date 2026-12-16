"use client"

import { themeFor } from "@lib/util/category-theme"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { pillClass } from "@modules/common/components/pill"
import Image from "next/image"
import { relPath } from "@lib/util/country-path"
import { useParams, usePathname } from "next/navigation"
import { useT } from "@lib/i18n/client"
import { useEffect, useLayoutEffect, useRef, useState } from "react"

export type MegaCategory = {
  name: string
  handle: string
  description?: string | null
  count: number
  /** three products: the category's best sellers, filled from its own list when fewer than three have sold */
  products: { handle: string; title: string; thumbnail: string | null; price?: string }[]
  /** true only when all of `products` really sold */
  topSelling: boolean
  brands: { title: string; handle: string }[]
  /** subcategories (child categories), the dropdown's left column */
  subs: { name: string; handle: string }[]
}

/** brand chips the dropdown shows; more than this and the column would run past a short window */
const BRANDS_SHOWN = 10

export type NavPill = { label: string; href: string }

/**
 * A promo pill (Winter, or one set up in Admin > Banners as a "menu pill"): lime, ahead of the categories. Another host opens in a new tab.
 * On its own page it carries `aria-current="page"`, so the caller's `aria-[current=page]:` classes give it that page's colour.
 */
export function PillLink({ pill, className }: { pill: NavPill; className: string }) {
  const pathname = usePathname()
  const { countryCode } = (useParams() ?? {}) as { countryCode?: string }
  if (/^https?:\/\//i.test(pill.href)) {
    return <a href={pill.href} target="_blank" rel="noreferrer" className={className}>{pill.label}</a>
  }
  const href = pill.href.startsWith("/") ? pill.href.replace(/\/$/, "") : `/${pill.href}`
  const here = relPath(pathname ?? "", countryCode ?? "") === href
  return (
    <LocalizedClientLink href={href} className={className} aria-current={here ? "page" : undefined}>
      {pill.label}
    </LocalizedClientLink>
  )
}

/** the Winter pill on the winter page: the page's own navy instead of lime */
export const PILL_HERE = "aria-[current=page]:border-[#0b2545] aria-[current=page]:bg-[#0e3a66] aria-[current=page]:text-white"

export default function MegaMenu({ categories, pills = [] }: { categories: MegaCategory[]; pills?: NavPill[] }) {
  const [open, setOpen] = useState<number | null>(null)
  const [pill, setPill] = useState<{ left: number; width: number } | null>(null)
  const items = useRef<(HTMLAnchorElement | null)[]>([])
  const panel = useRef<HTMLDivElement>(null)
  const track = useRef<HTMLUListElement>(null)
  // which ends of the bar have more categories out of sight (the bar scrolls sideways when they do not all fit)
  const [edges, setEdges] = useState({ start: false, end: false })
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const openTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pathname = usePathname()
  const tr = useT()
  const { countryCode } = (useParams() ?? {}) as { countryCode?: string }
  const atHome = ["", "/"].includes(relPath(pathname ?? "", countryCode ?? ""))

  useEffect(() => setOpen(null), [pathname])

  useEffect(() => {
    const el = track.current
    if (!el) return
    const update = () => setEdges({ start: el.scrollLeft > 8, end: el.scrollLeft + el.clientWidth < el.scrollWidth - 8 })
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [categories.length, pills.length])

  // the names fade out before an arrow, so the arrow sits on empty space and never over a word (the list itself keeps its full width)
  const edgeFade = (side: "left" | "right") => `linear-gradient(to ${side}, #000 calc(100% - 3.5rem), transparent calc(100% - 2.5rem))`
  const mask = edges.start && edges.end
    ? "linear-gradient(to right, transparent 2.5rem, #000 3.5rem, #000 calc(100% - 3.5rem), transparent calc(100% - 2.5rem))"
    : edges.end ? edgeFade("right") : edges.start ? edgeFade("left") : undefined
  const fade = mask ? { maskImage: mask, WebkitMaskImage: mask } : undefined

  const slide = (dir: 1 | -1) => {
    const el = track.current
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.7, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })
  }

  useLayoutEffect(() => {
    if (open === null) return
    const el = items.current[open]
    if (el) setPill({ left: el.offsetLeft, width: el.offsetWidth })
  }, [open])

  const clearTimers = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current)
    if (openTimer.current) clearTimeout(openTimer.current)
  }
  // Hover intent: don't flash the menu when the mouse only passes over
  const show = (i: number, immediate = false) => {
    clearTimers()
    if (open !== null || immediate) setOpen(i)
    else openTimer.current = setTimeout(() => setOpen(i), 110)
  }
  const hide = () => {
    clearTimers()
    closeTimer.current = setTimeout(() => setOpen(null), 160)
  }

  // The panel comes after the whole bar in the page, so Tab alone would only reach the last category's links. Arrow Down steps from a
  // category into its panel; Shift+Tab off the first link and Tab off the last go back to the bar where the shopper left it.
  const panelLinks = () => Array.from(panel.current?.querySelectorAll("a") ?? [])
  const enterPanel = (i: number) => {
    show(i, true)
    requestAnimationFrame(() => panelLinks()[0]?.focus())
  }
  const onPanelKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== "Tab" || open === null) return
    const links = panelLinks()
    const to = e.shiftKey
      ? document.activeElement === links[0] ? items.current[open] : null
      : document.activeElement === links[links.length - 1] ? items.current[open + 1] : null
    if (to) {
      e.preventDefault()
      to.focus()
    }
  }
  const close = () => {
    clearTimers()
    if (open !== null && panel.current?.contains(document.activeElement)) items.current[open]?.focus()
    setOpen(null)
  }

  const current = open !== null ? categories[open] : null
  const theme = themeFor(current?.handle)

  return (
    <div
      className="relative hidden small:block"
      onMouseLeave={hide}
      onKeyDown={(e) => e.key === "Escape" && close()}
      // focus moved somewhere else on the page (a click that focuses nothing leaves it open for the mouse to close)
      onBlur={(e) => e.relatedTarget && !e.currentTarget.contains(e.relatedTarget) && setOpen(null)}
    >
      <nav aria-label={tr("Categories", "ক্যাটাগরি")} className="content-wide flex">
        <div className="relative w-full min-w-0">
        <ul ref={track} onScroll={(e) => { const el = e.currentTarget; setEdges({ start: el.scrollLeft > 8, end: el.scrollLeft + el.clientWidth < el.scrollWidth - 8 }) }} style={fade} className="no-scrollbar relative flex w-full items-center justify-between gap-1 overflow-x-auto uh-[64]">
          {/* Pill slides to the hovered category and takes its colour */}
          <span
            aria-hidden
            className="absolute top-1/2 h-10 -translate-y-1/2 rounded-full transition-all duration-300 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)]"
            style={{
              left: pill?.left ?? 0,
              width: pill?.width ?? 0,
              opacity: open !== null ? 1 : 0,
              background: theme.bg,
            }}
          />
          {/* Home first, as plain text like the categories (how arogga.com does it): no icon, no circle. On the home page it is green with a
              bar under it, as arogga marks the page you are on. The logo also goes home; phones have Home in the tab bar. */}
          <li className="relative z-10">
            <LocalizedClientLink
              href="/"
              onMouseEnter={hide}
              onFocus={() => setOpen(null)}
              aria-current={atHome ? "page" : undefined}
              className="relative flex h-10 items-center whitespace-nowrap rounded-full px-2.5 text-[14px] font-semibold text-blk-ink transition-colors duration-200 after:absolute after:inset-x-2.5 after:bottom-0 after:h-[3px] after:rounded-full after:bg-blk-leaf after:opacity-0 after:transition-opacity hover:text-blk-leaf aria-[current=page]:text-blk-leaf aria-[current=page]:after:opacity-100 medium:px-3 medium:text-[16px] medium:after:inset-x-3 large:px-2.5 large:after:inset-x-2.5"
            >
              {tr("Home", "হোম")}
            </LocalizedClientLink>
          </li>
          {pills.map((p) => (
            <li key={p.href} className="relative z-10">
              <PillLink
                pill={p}
                className={pillClass({ variant: "lime", size: "sm", className: `border-2 border-blk-ink transition-transform hover:-translate-y-0.5 ${PILL_HERE}` })}
              />
            </li>
          ))}
          {categories.map((c, i) => {
            const t = themeFor(c.handle)
            const on = open === i
            return (
              <li key={c.handle}>
                <LocalizedClientLink
                  ref={(el: HTMLAnchorElement | null) => {
                    items.current[i] = el
                  }}
                  href={`/categories/${c.handle}`}
                  onMouseEnter={() => show(i)}
                  onFocus={() => show(i, true)}
                  onKeyDown={(e: React.KeyboardEvent) => {
                    if (e.key !== "ArrowDown") return
                    e.preventDefault()
                    enterPanel(i)
                  }}
                  aria-expanded={on}
                  aria-haspopup="true"
                  className="relative z-10 flex h-10 items-center gap-2 whitespace-nowrap rounded-full px-2.5 text-[14px] font-semibold transition-colors duration-200 medium:px-3 medium:text-[16px] large:px-2.5"
                  style={{ color: on ? t.fg : "rgb(var(--kc-ink))" }}
                >
                  <span
                    aria-hidden
                    className="hidden h-2.5 w-2.5 rounded-full ring-2 ring-white/60 transition-transform duration-300 medium:block"
                    style={{ background: on ? t.fg : t.bg, transform: on ? "scale(0.8)" : "scale(1)" }}
                  />
                  {c.name}
                </LocalizedClientLink>
              </li>
            )
          })}
        </ul>
        {/* arrows at the ends of the bar when more categories are out of sight (arogga.com has one at the right); the names fade out before them */}
        {([-1, 1] as const).map((dir) =>
          (dir === -1 ? edges.start : edges.end) ? (
            <div
              key={dir}
              className={`pointer-events-none absolute inset-y-0 flex items-center ${dir === -1 ? "left-0" : "right-0"}`}
            >
              <button
                type="button"
                onClick={() => slide(dir)}
                onMouseEnter={hide}
                aria-label={dir === -1 ? tr("Previous categories", "আগের ক্যাটাগরি") : tr("More categories", "আরও ক্যাটাগরি")}
                className="pointer-events-auto flex h-8 w-8 items-center justify-center rounded-full border border-blk-ink/20 bg-white text-blk-ink transition-colors hover:bg-blk-ink hover:text-white"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden className={dir === -1 ? "rotate-180" : ""}>
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </button>
            </div>
          ) : null
        )}
        </div>
      </nav>

      {/* Colour-block panel: subcategories, three products, brands */}
      <div
        ref={panel}
        onMouseEnter={clearTimers}
        onKeyDown={onPanelKeyDown}
        className={`absolute inset-x-0 top-full z-40 transition-[opacity,transform,background-color] duration-300 ease-out ${
          current ? "visible translate-y-0 opacity-100" : "invisible -translate-y-3 opacity-0 pointer-events-none"
        }`}
        style={{ background: theme.bg, color: theme.fg }}
      >
        {current && (
          <div key={current.handle} className="content-container grid grid-cols-12 gap-10 py-10">
            <div className="col-span-4 flex min-w-0 flex-col motion-safe:animate-kc-fade-up [animation-duration:0.35s]">
              <p className={`kc-shout ${current.subs.length ? "text-[48px] leading-[0.9]" : "text-[72px] leading-[0.85]"}`}>{current.name}</p>
              {current.subs.length ? (
                <>
                  <p className="mt-5 text-[14px] font-semibold opacity-80">{tr("Subcategories", "সাব-ক্যাটাগরি")}</p>
                  <ul className={`mt-2 grid gap-x-4 ${current.subs.length > 6 ? "grid-cols-2" : "grid-cols-1"}`}>
                    {current.subs.map((s) => (
                      <li key={s.handle} className="min-w-0">
                        <LocalizedClientLink
                          href={`/categories/${s.handle}`}
                          className="-mx-3 flex min-h-9 items-center rounded-2xl px-3 py-1 text-[16px] font-bold leading-snug transition-colors [overflow-wrap:anywhere] hover:bg-white hover:text-blk-ink focus-visible:bg-white focus-visible:text-blk-ink"
                        >
                          {s.name}
                        </LocalizedClientLink>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                current.description && <p className="mt-4 max-w-sm text-[16px] leading-relaxed opacity-80">{current.description}</p>
              )}
              <LocalizedClientLink
                href={`/categories/${current.handle}`}
                className="mt-6 inline-flex h-12 w-fit items-center gap-2 rounded-full bg-blk-ink px-6 text-[16px] font-semibold text-white transition-transform hover:-translate-y-0.5"
              >
                {current.count > 0 ? tr(`Shop all ${current.count} products`, `${current.count}টি পণ্য সব দেখুন`) : tr("Shop all products", "সব পণ্য দেখুন")}
                <span aria-hidden>→</span>
              </LocalizedClientLink>
            </div>

            <div className="col-span-5 min-w-0">
              {current.products.length > 0 && (
                <>
                  <p className="text-[14px] font-semibold opacity-80">
                    {current.topSelling ? tr("Top selling", "বেশি বিক্রি হচ্ছে") : tr("Products", "পণ্য")}
                  </p>
                  <ul className="mt-3 grid grid-cols-3 gap-3">
                    {current.products.map((p, i) => (
                      <li key={p.handle} className="min-w-0 motion-safe:animate-kc-pop" style={{ animationDelay: `${0.05 * i}s` }}>
                        <LocalizedClientLink href={`/products/${p.handle}`} className="group block h-full rounded-3xl bg-white p-2.5 text-blk-ink transition-transform duration-300 hover:-rotate-2 hover:-translate-y-1">
                          <span className="relative block aspect-square overflow-hidden rounded-2xl bg-blk-photo">
                            {p.thumbnail && (
                              <Image src={p.thumbnail} alt="" fill sizes="190px" className="object-contain p-3 mix-blend-multiply" />
                            )}
                          </span>
                          <span className="mt-2 px-1 text-[12px] leading-snug line-clamp-2">{p.title}</span>
                          {p.price && <span className="mt-0.5 block px-1 text-[14px] font-bold">{p.price}</span>}
                        </LocalizedClientLink>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>

            <div className="col-span-3 min-w-0">
              {current.brands.length > 0 && (
                <>
                  <p className="text-[14px] font-semibold opacity-80">{tr("Brands", "ব্র্যান্ড")}</p>
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {current.brands.slice(0, BRANDS_SHOWN).map((b) => (
                      <li key={b.handle} className="max-w-full">
                        <LocalizedClientLink
                          href={`/collections/${b.handle}`}
                          className="inline-flex min-h-9 items-center rounded-full border-2 px-3.5 py-1 text-[14px] font-bold transition-colors [overflow-wrap:anywhere] hover:bg-white hover:text-blk-ink"
                          style={{ borderColor: theme.fg }}
                        >
                          {b.title}
                        </LocalizedClientLink>
                      </li>
                    ))}
                  </ul>
                  {current.brands.length > BRANDS_SHOWN && (
                    // the category page lists every brand in its filter
                    <LocalizedClientLink href={`/categories/${current.handle}`} className="mt-3 inline-flex min-h-9 items-center text-[14px] font-bold underline underline-offset-4">
                      {tr(`${current.brands.length - BRANDS_SHOWN} more brands`, `আরও ${current.brands.length - BRANDS_SHOWN}টি ব্র্যান্ড`)}
                    </LocalizedClientLink>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
