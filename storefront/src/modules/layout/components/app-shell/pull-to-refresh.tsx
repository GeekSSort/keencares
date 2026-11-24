"use client"

import { useT } from "@lib/i18n/client"
import { Icon } from "@modules/common/icons/kc-icons"
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState } from "react"

const THRESHOLD = 72 // how far the indicator must come down (px) before letting go refreshes
const MAX = 110

/** True when the touch started on something that scrolls sideways (a product row, a chip bar): that swipe is not a pull. */
const inSideScroller = (el: EventTarget | null) => {
  let n = el instanceof HTMLElement ? el : null
  while (n && n !== document.body) {
    if (n.scrollWidth > n.clientWidth + 1 && /(auto|scroll)/.test(getComputedStyle(n).overflowX)) return true
    n = n.parentElement
  }
  return false
}

/**
 * Pull down at the top of a page to refresh it, like a native app. Phones and tablets only (a touch screen). The browser's own
 * pull-to-refresh is switched off by `overscroll-behavior-y: none` on body (so the page does not bounce away from the app bar),
 * which also leaves an installed shop with no way to reload; this puts it back, in the shop's style. It runs `router.refresh()`
 * (the page's server data again, the page keeps its place), not a full reload.
 */
export default function PullToRefresh() {
  const router = useRouter()
  const t = useT()
  const [pull, setPull] = useState(0)
  const [dragging, setDragging] = useState(false)
  const [busy, setBusy] = useState(false)
  const g = useRef({ x: 0, y: 0, on: false, pull: 0 })

  useEffect(() => {
    if (!window.matchMedia("(pointer: coarse)").matches) return
    const reset = () => { g.current.on = false; g.current.pull = 0; setDragging(false); setPull(0) }
    const start = (e: TouchEvent) => {
      // not while a dialog is open, a second finger is down, or the page is not at its very top
      if (e.touches.length !== 1 || window.scrollY > 0 || document.querySelector("dialog[open]") || inSideScroller(e.target)) return
      g.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, on: true, pull: 0 }
    }
    const move = (e: TouchEvent) => {
      const s = g.current
      if (!s.on) return
      const dy = e.touches[0].clientY - s.y
      const dx = e.touches[0].clientX - s.x
      if (window.scrollY > 0 || dy <= 0 || Math.abs(dx) > Math.abs(dy)) return reset()
      s.pull = Math.min(MAX, dy * 0.5) // resistance: the indicator moves half as far as the finger
      setDragging(true)
      setPull(s.pull)
    }
    const end = () => {
      const s = g.current
      if (!s.on) return
      const go = s.pull >= THRESHOLD
      reset()
      if (!go) return
      navigator.vibrate?.(12)
      setBusy(true)
      router.refresh()
      setTimeout(() => setBusy(false), 900)
    }
    window.addEventListener("touchstart", start, { passive: true })
    window.addEventListener("touchmove", move, { passive: true })
    window.addEventListener("touchend", end)
    window.addEventListener("touchcancel", reset)
    return () => {
      window.removeEventListener("touchstart", start)
      window.removeEventListener("touchmove", move)
      window.removeEventListener("touchend", end)
      window.removeEventListener("touchcancel", reset)
    }
  }, [router])

  const shown = busy ? THRESHOLD : pull
  if (!shown && !busy) return null
  const ready = pull >= THRESHOLD
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+8px)] z-[65] flex justify-center small:hidden"
      style={{ transform: `translateY(${shown - 44}px)`, opacity: Math.min(1, shown / 40), transition: dragging ? "none" : "transform .3s cubic-bezier(0.16,1,0.3,1), opacity .2s" }}
    >
      <span className="sr-only">{busy ? t("Refreshing…", "রিফ্রেশ হচ্ছে…") : ready ? t("Release to refresh", "ছাড়লে রিফ্রেশ হবে") : t("Pull to refresh", "রিফ্রেশ করতে টানুন")}</span>
      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-blk-ink shadow-[0_8px_24px_rgb(14_40_26/0.22)] ring-1 ring-blk-ink/10">
        {busy ? (
          <span className="h-5 w-5 animate-spin rounded-full border-[3px] border-blk-ink/20 border-t-blk-ink" aria-hidden />
        ) : (
          <span style={{ transform: `rotate(${ready ? 180 : Math.min(180, (pull / THRESHOLD) * 180)}deg)`, transition: "transform .2s" }} aria-hidden>
            <Icon name="down" size={22} />
          </span>
        )}
      </span>
    </div>
  )
}
