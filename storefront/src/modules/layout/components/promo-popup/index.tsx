"use client"

import type { PromoPopupData } from "@lib/data/kc"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { useT } from "@lib/i18n/client"
import { usePathname } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"

const THEME: Record<PromoPopupData["theme"], { box: string; cta: string }> = {
  green: { box: "bg-blk-green text-white", cta: "bg-blk-lime text-blk-ink" },
  lime: { box: "bg-blk-lime text-blk-ink", cta: "bg-blk-ink text-white" },
  ink: { box: "kc-light bg-blk-ink text-white", cta: "bg-blk-lime text-blk-ink" },
  white: { box: "bg-white text-blk-ink", cta: "bg-blk-green text-white" },
}
const SESSION = "kc-popup-seen" // one popup per visit
const closedKey = (id: string) => `kc-popup-${id}`

/** Which kind of page this is, as the admin's "On which pages" list names them. */
function pageKind(path: string) {
  const p = path.replace(/^\/[a-z]{2}(?=\/|$)/, "") || "/"
  if (p === "/") return "home"
  if (p.startsWith("/products/")) return "product"
  if (p.startsWith("/categories") || p.startsWith("/store")) return "category"
  if (p.startsWith("/blog")) return "blog"
  return "other"
}
const read = (store: Storage | undefined, key: string) => { try { return store?.getItem(key) ?? null } catch { return null } }
const write = (store: Storage | undefined, key: string, value: string) => { try { store?.setItem(key, value) } catch {} }

/**
 * Promotional popup from Admin > Popups. Rules that keep it from being a nuisance: one popup per visit, never in the
 * bag or checkout, a closed popup stays away for its "show again after" days, and it is a bottom sheet on phones
 * (not a full-screen cover). Closes with the X, "No thanks", Esc or a tap outside; focus is held inside while open.
 */
export default function PromoPopup({ popups }: { popups: PromoPopupData[] }) {
  const path = usePathname()
  const [open, setOpen] = useState<PromoPopupData | null>(null)
  const [copied, setCopied] = useState(false)
  const tr = useT()
  const box = useRef<HTMLDivElement>(null)
  const back = useRef<HTMLElement | null>(null)

  // decide what to show on this page, and arm its trigger
  useEffect(() => {
    if (open || !popups.length || read(window.sessionStorage, SESSION)) return
    const kind = pageKind(path)
    if (/\/(cart|checkout|account)(\/|$)/.test(path)) return
    const thankYou = /\/order\/[^/]+\/confirmed/.test(path)
    const fresh = (p: PromoPopupData) => {
      const at = Number(read(window.localStorage, closedKey(p.id)) || 0)
      return !at || (p.frequency_days > 0 && Date.now() - at > p.frequency_days * 86_400_000) || p.frequency_days === 0
    }
    const pick = popups.find((p) => fresh(p) && (thankYou ? p.trigger === "after_order" : p.trigger !== "after_order" && (p.pages.includes("all") || p.pages.includes(kind))))
    if (!pick) return
    const show = () => {
      if (read(window.sessionStorage, SESSION)) return
      write(window.sessionStorage, SESSION, "1")
      back.current = document.activeElement as HTMLElement | null
      setOpen(pick)
    }

    if (pick.trigger === "after_order") {
      const t = setTimeout(show, 2500) // let the thank-you land first
      return () => clearTimeout(t)
    }
    if (pick.trigger === "delay") {
      const t = setTimeout(show, Math.max(0, pick.delay_seconds) * 1000)
      return () => clearTimeout(t)
    }
    // exit intent. Computer: the mouse leaves through the top of the window. Phone: no such signal, so a scroll back up
    // after reading at least half the page stands in for it.
    const onLeave = (e: MouseEvent) => { if (e.clientY <= 0 && !e.relatedTarget) show() }
    let deepest = 0
    let last = window.scrollY
    const onScroll = () => {
      const y = window.scrollY
      const max = document.documentElement.scrollHeight - window.innerHeight
      deepest = Math.max(deepest, max > 0 ? y / max : 0)
      if (window.matchMedia("(pointer: coarse)").matches && deepest > 0.5 && last - y > 60) show()
      last = y
    }
    const arm = setTimeout(() => { // not in the first seconds: someone who leaves at once was never interested
      document.addEventListener("mouseout", onLeave)
      window.addEventListener("scroll", onScroll, { passive: true })
    }, 8000)
    return () => { clearTimeout(arm); document.removeEventListener("mouseout", onLeave); window.removeEventListener("scroll", onScroll) }
  }, [path, popups, open])

  const close = () => {
    if (open) write(window.localStorage, closedKey(open.id), String(Date.now()))
    setOpen(null)
    setCopied(false)
    back.current?.focus?.()
  }

  // while open: Esc closes, Tab stays inside, and the page behind is inert (unreachable by keyboard or screen reader) and does not scroll
  useEffect(() => {
    if (!open) return
    const el = box.current
    const behind = [...document.body.children].filter((n) => !n.contains(el) && !n.hasAttribute("inert"))
    behind.forEach((n) => n.setAttribute("inert", ""))
    const scroll = document.documentElement.style.overflow
    document.documentElement.style.overflow = "hidden"
    el?.querySelector<HTMLElement>("[data-autofocus]")?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return close()
      if (e.key !== "Tab" || !el) return
      const items = [...el.querySelectorAll<HTMLElement>("a[href], button:not([disabled])")]
      const first = items[0]
      const lastItem = items[items.length - 1]
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); lastItem?.focus() }
      else if (!e.shiftKey && document.activeElement === lastItem) { e.preventDefault(); first?.focus() }
    }
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("keydown", onKey)
      behind.forEach((n) => n.removeAttribute("inert"))
      document.documentElement.style.overflow = scroll
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  if (!open) return null
  const t = THEME[open.theme] ?? THEME.green
  const href = open.cta_url || "/store"
  // design options from the admin form; popups saved before they existed have none
  const side = open.style?.picture === "side" && !!open.image
  const center = open.style?.align === "center"
  const cta = `flex h-12 items-center justify-center rounded-full border-2 px-6 text-[16px] font-black transition-transform hover:-translate-y-0.5 active:translate-y-0.5 ${open.style?.button === "outline" ? "border-current" : `border-blk-ink ${t.cta}`}`
  const copy = async () => {
    try { await navigator.clipboard.writeText(open.code!); setCopied(true) } catch {}
  }

  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-end justify-center overscroll-contain bg-[#0A110D]/50 small:items-center small:p-6" onClick={close}>
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-labelledby="kc-popup-title"
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full overflow-hidden rounded-t-[28px] border-2 border-b-0 border-blk-ink pb-[env(safe-area-inset-bottom)] motion-safe:animate-[kc-sheet-up_.35s_cubic-bezier(0.16,1,0.3,1)] small:rounded-[28px] small:border-b-2 small:pb-0 small:shadow-[6px_6px_0_rgb(var(--kc-shadow))] small:motion-safe:animate-kc-pop ${side ? "small:flex small:max-w-[720px]" : "small:max-w-[520px]"} ${t.box}`}
        data-testid="promo-popup"
      >
        <button onClick={close} aria-label={tr("Close", "বন্ধ করুন")} className="absolute right-3 top-3 z-10 flex h-11 w-11 items-center justify-center rounded-full border-2 border-blk-ink bg-white text-blk-ink transition-transform hover:rotate-90">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
        {/* eslint-disable-next-line @next/next/no-img-element -- uploaded in the admin, any host */}
        {open.image && <img src={open.image} alt="" className={`max-h-[32vh] w-full border-b-2 border-blk-ink object-cover ${side ? "small:max-h-none small:w-2/5 small:border-b-0 small:border-r-2" : "small:max-h-[240px]"}`} />}
        <div className={`min-w-0 flex-1 p-5 pt-6 small:p-8 ${center ? "text-center" : ""}`}>
          <h2 id="kc-popup-title" className={`kc-shout text-[36px] leading-[0.95] ${center ? "px-12" : "pr-12"} ${side ? "small:text-[40px]" : "small:text-[48px]"}`}>{open.headline}</h2>
          {open.body && <p className="mt-3 text-[16px] font-medium leading-relaxed small:text-[16px]">{open.body}</p>}
          {open.code && (
            <button onClick={copy} className="mt-5 flex w-full items-center justify-between gap-3 rounded-2xl border-2 border-dashed border-current px-4 py-3 text-left" aria-live="polite">
              <span>
                <span className="block text-[12px] font-bold uppercase tracking-[0.12em]">{tr("Your code", "আপনার কোড")}</span>
                <span className="block text-[24px] font-black tracking-[0.08em]">{open.code}</span>
              </span>
              <span className="shrink-0 rounded-full border-2 border-current px-3 py-1 text-[14px] font-bold">{copied ? tr("Copied", "কপি হয়েছে") : tr("Copy", "কপি করুন")}</span>
            </button>
          )}
          <div className="mt-5 grid gap-2">
            {/^https?:\/\//.test(href) ? (
              <a href={href} onClick={close} className={cta} data-autofocus>{open.cta_label || tr("Shop now", "এখনই কিনুন")}</a>
            ) : (
              <LocalizedClientLink href={href.startsWith("/") ? href : `/${href}`} onClick={close} className={cta} data-autofocus>{open.cta_label || tr("Shop now", "এখনই কিনুন")}</LocalizedClientLink>
            )}
            <button onClick={close} className="h-11 text-[16px] font-bold underline underline-offset-4">{tr("No thanks", "না, ধন্যবাদ")}</button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  )
}
