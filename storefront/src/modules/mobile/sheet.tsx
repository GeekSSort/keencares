"use client"

import { Icon } from "@modules/common/icons/kc-icons"
import NativeDialog from "@modules/common/components/native-dialog"
import { useT } from "@lib/i18n/client"
import React, { useEffect, useId, useRef, useState } from "react"

/**
 * The part of the screen the shopper can see: a phone's keyboard covers the bottom of the page without making it any
 * shorter, so a sheet at the bottom goes under it. `visualViewport` is what is left above the keyboard.
 */
function useVisibleArea(on: boolean) {
  const [area, setArea] = useState<{ top: number; height: number } | null>(null)
  useEffect(() => {
    const vv = window.visualViewport
    if (!on || !vv) return
    const read = () => setArea({ top: vv.offsetTop, height: vv.height })
    read()
    vv.addEventListener("resize", read)
    vv.addEventListener("scroll", read)
    return () => {
      vv.removeEventListener("resize", read)
      vv.removeEventListener("scroll", read)
      setArea(null)
    }
  }, [on])
  return area
}

/**
 * iOS-style bottom sheet on a native modal `<dialog>` (see `NativeDialog`): scrim, grabber, swipe down to close, Esc and the back
 * gesture to close, the page behind inert and not scrolling. Content scrolls; footer stays pinned above the home indicator.
 */
export default function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
  typing = false,
  style,
  className = "",
}: {
  open: boolean
  onClose: () => void
  title?: React.ReactNode
  children: React.ReactNode
  footer?: React.ReactNode
  /** A sheet you type in (a search box, a code): one tall height, so nothing jumps, and it stays above the phone's keyboard. */
  typing?: boolean
  /**
   * The sheet is drawn in `<body>`, not where it is opened, so CSS variables set on a wrapper of the page (the catalogue's `--cat-*`
   * colours) do not reach it: pass them here. `className` is added to the dialog (e.g. `kc-cat` for the catalogue's dark colours).
   */
  style?: React.CSSProperties
  className?: string
}) {
  const t = useT()
  const titleId = useId()
  const drag = useRef<{ y: number; dy: number; el: HTMLDialogElement } | null>(null)
  const area = useVisibleArea(open && typing)

  if (!open) return null
  // the top 8% of what can be seen stays as scrim (a tap there closes it); the rest is the sheet
  const gap = area ? Math.round(area.height * 0.08) : 0
  const fit = area ? { marginTop: area.top + gap, marginBottom: "auto", height: area.height - gap, maxHeight: area.height - gap } : undefined

  const start = (e: React.TouchEvent) => {
    const el = (e.currentTarget as HTMLElement).closest("dialog")
    if (el) drag.current = { y: e.touches[0].clientY, dy: 0, el }
  }
  const move = (e: React.TouchEvent) => {
    const d = drag.current
    if (!d) return
    d.dy = Math.max(0, e.touches[0].clientY - d.y)
    d.el.style.transform = `translateY(${d.dy}px)`
  }
  const end = () => {
    const d = drag.current
    if (!d) return
    const far = d.dy > 90
    d.el.style.transition = "transform .25s cubic-bezier(0.16,1,0.3,1)"
    d.el.style.transform = far ? "translateY(100%)" : ""
    drag.current = null
    if (far) setTimeout(() => d.el.close(), 180)
    setTimeout(() => { d.el.style.transition = "" }, 260)
  }

  return (
    <NativeDialog
      onClose={onClose}
      aria-labelledby={title ? titleId : undefined}
      aria-label={title ? undefined : t("Options", "অপশন")}
      style={style || fit ? { ...style, ...fit } : undefined}
      className={`mt-auto max-h-[88dvh] w-full flex-col rounded-t-[22px] bg-white text-blk-ink outline-none backdrop:bg-[#0A110D]/45 open:flex motion-safe:animate-[kc-sheet-up_.38s_cubic-bezier(0.16,1,0.3,1)] small:mx-auto small:w-[440px] ${className}`}
    >
      <div onTouchStart={start} onTouchMove={move} onTouchEnd={end} className="shrink-0 touch-none">
        <div className="mx-auto mt-2 h-[5px] w-9 rounded-full bg-blk-ink/20" aria-hidden />
        <div className="flex items-center justify-between px-4 pb-2 pt-3">
          <p id={titleId} className="text-[20px] font-extrabold">{title}</p>
          <button type="button" onClick={(e) => e.currentTarget.closest("dialog")?.close()} aria-label={t("Close", "বন্ধ করুন")} className="-mr-1 flex h-9 w-9 items-center justify-center rounded-full bg-blk-paper text-blk-ink/70 active:bg-blk-ink/10">
            <Icon name="x" size={18} />
          </button>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4">{children}</div>
      {footer && <div className="shrink-0 border-t border-blk-ink/10 px-4 pb-[max(env(safe-area-inset-bottom),14px)] pt-3">{footer}</div>}
      {!footer && <div className="shrink-0 pb-[env(safe-area-inset-bottom)]" />}
    </NativeDialog>
  )
}
