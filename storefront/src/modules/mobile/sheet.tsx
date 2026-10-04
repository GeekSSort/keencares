"use client"

import { Icon } from "@modules/common/icons/kc-icons"
import { useT } from "@lib/i18n/client"
import React, { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"

/**
 * iOS-style bottom sheet: scrim, grabber, swipe down to close, Escape to close,
 * page scroll locked while open. Content scrolls; footer stays pinned above the home indicator.
 */
export default function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean
  onClose: () => void
  title?: React.ReactNode
  children: React.ReactNode
  footer?: React.ReactNode
}) {
  const [mounted, setMounted] = useState(false)
  const t = useT()
  const panel = useRef<HTMLDivElement>(null)
  const drag = useRef<{ y: number; dy: number } | null>(null)
  useEffect(() => setMounted(true), [])

  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = "hidden"
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose()
    window.addEventListener("keydown", onKey)
    panel.current?.focus()
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener("keydown", onKey)
    }
  }, [open, onClose])

  if (!mounted || !open) return null

  const start = (e: React.TouchEvent) => (drag.current = { y: e.touches[0].clientY, dy: 0 })
  const move = (e: React.TouchEvent) => {
    if (!drag.current || !panel.current) return
    drag.current.dy = Math.max(0, e.touches[0].clientY - drag.current.y)
    panel.current.style.transform = `translateY(${drag.current.dy}px)`
  }
  const end = () => {
    if (!drag.current || !panel.current) return
    const far = drag.current.dy > 90
    panel.current.style.transition = "transform .25s cubic-bezier(0.16,1,0.3,1)"
    panel.current.style.transform = far ? "translateY(100%)" : ""
    drag.current = null
    if (far) setTimeout(onClose, 180)
    setTimeout(() => panel.current && (panel.current.style.transition = ""), 260)
  }

  return createPortal(
    <div className="fixed inset-0 z-[90]" role="dialog" aria-modal="true" aria-label={typeof title === "string" ? title : undefined}>
      <div className="absolute inset-0 bg-[#0A110D]/45 motion-safe:animate-[kc-fade-up_.2s_ease-out]" onClick={onClose} />
      <div
        ref={panel}
        tabIndex={-1}
        className="absolute inset-x-0 bottom-0 flex max-h-[88dvh] flex-col rounded-t-[22px] bg-white outline-none motion-safe:animate-[kc-sheet-up_.38s_cubic-bezier(0.16,1,0.3,1)] small:inset-x-auto small:left-1/2 small:w-[440px] small:-translate-x-1/2"
      >
        <div onTouchStart={start} onTouchMove={move} onTouchEnd={end} className="shrink-0 touch-none">
          <div className="mx-auto mt-2 h-[5px] w-9 rounded-full bg-blk-ink/20" aria-hidden />
          <div className="flex items-center justify-between px-4 pb-2 pt-3">
            <p className="text-[20px] font-extrabold">{title}</p>
            <button type="button" onClick={onClose} aria-label={t("Close", "বন্ধ করুন")} className="-mr-1 flex h-9 w-9 items-center justify-center rounded-full bg-blk-paper text-blk-ink/70 active:bg-blk-ink/10">
              <Icon name="x" size={18} />
            </button>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4">{children}</div>
        {footer && <div className="shrink-0 border-t border-blk-ink/10 px-4 pb-[max(env(safe-area-inset-bottom),14px)] pt-3">{footer}</div>}
        {!footer && <div className="shrink-0 pb-[env(safe-area-inset-bottom)]" />}
      </div>
    </div>,
    document.body
  )
}
