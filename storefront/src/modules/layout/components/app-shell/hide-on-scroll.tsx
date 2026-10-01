"use client"

import { useEffect, useRef, useState } from "react"

/**
 * Phones: the header slides away while you scroll down and comes back when you scroll up
 * (like a native app). Publishes the visible header height as --kc-head for other sticky bars.
 */
export default function HideOnScroll({ children }: { children: React.ReactNode }) {
  const [hidden, setHidden] = useState(false)
  const last = useRef(0)
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 1023px)")
    let ticking = false
    const onScroll = () => {
      if (ticking) return
      ticking = true
      requestAnimationFrame(() => {
        const y = window.scrollY
        const dy = y - last.current
        if (!mq.matches || y < 120) setHidden(false)
        else if (dy > 8) setHidden(true)
        else if (dy < -8) setHidden(false)
        last.current = y
        ticking = false
      })
    }
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])
  useEffect(() => {
    document.documentElement.classList.toggle("kc-head-hidden", hidden)
  }, [hidden])
  return (
    <div className={`sticky top-0 inset-x-0 z-50 transition-transform duration-300 ease-out ${hidden ? "-translate-y-full" : "translate-y-0"}`}>
      {children}
    </div>
  )
}
