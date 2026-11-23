"use client"

import { Icon } from "@modules/common/icons/kc-icons"
import { useT } from "@lib/i18n/client"
import Image from "next/image"
import { usePathname } from "next/navigation"
import { useEffect, useRef, useState } from "react"

const DISMISSED = "kc-install-dismissed"
const QUIET_DAYS = 30
const WAIT_MS = 20_000

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> }

const standalone = () => window.matchMedia("(display-mode: standalone)").matches || (navigator as any).standalone === true
// iPhones and iPads have no install prompt: Safari users add the app from the Share menu
const iosSafari = () => /iphone|ipad|ipod/i.test(navigator.userAgent) && !/crios|fxios|edgios/i.test(navigator.userAgent)
// inside an app's web view (Android marks it "; wv)", our own wrapper adds "KeenCaresApp") there is nothing to install
const inApp = () => /KeenCaresApp|; wv\)/.test(navigator.userAgent)
const dismissedLately = () => {
  try {
    return Date.now() - Number(localStorage.getItem(DISMISSED) || 0) < QUIET_DAYS * 864e5
  } catch {
    return false
  }
}

/**
 * Makes the shop work as an app: registers the service worker (production only, so development stays uncached)
 * and, on phones, offers to install it. The offer waits a little, never shows on the bag, checkout or a product
 * page (their own bars sit at the bottom), and stays away for 30 days once closed.
 */
export default function Pwa() {
  const t = useT()
  const pathname = usePathname()
  const prompt = useRef<InstallEvent | null>(null)
  const [mode, setMode] = useState<"android" | "ios" | null>(null)

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return
    const register = () => navigator.serviceWorker.register("/sw.js").catch(() => {})
    if (document.readyState === "complete") register()
    else window.addEventListener("load", register, { once: true })
  }, [])

  // in our Android app: a light haptic tick on every tap of something tappable, as native apps give
  useEffect(() => {
    if (!/KeenCaresApp/.test(navigator.userAgent) || !navigator.vibrate) return
    const onTap = (e: MouseEvent) => {
      if ((e.target as Element | null)?.closest?.("a, button, [role=button], summary, label, select, input[type=checkbox], input[type=radio]")) navigator.vibrate(8)
    }
    document.addEventListener("click", onTap, { capture: true, passive: true })
    return () => document.removeEventListener("click", onTap, { capture: true })
  }, [])

  useEffect(() => {
    if (standalone() || inApp() || dismissedLately()) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const offer = (m: "android" | "ios") => (timer = setTimeout(() => setMode(m), WAIT_MS))
    const onPrompt = (e: Event) => {
      e.preventDefault() // keep the browser's own mini bar away; ours appears when the visitor has settled in
      prompt.current = e as InstallEvent
      offer("android")
    }
    const onInstalled = () => setMode(null)
    window.addEventListener("beforeinstallprompt", onPrompt)
    window.addEventListener("appinstalled", onInstalled)
    if (iosSafari()) offer("ios")
    return () => {
      clearTimeout(timer)
      window.removeEventListener("beforeinstallprompt", onPrompt)
      window.removeEventListener("appinstalled", onInstalled)
    }
  }, [])

  const close = () => {
    setMode(null)
    try {
      localStorage.setItem(DISMISSED, String(Date.now()))
    } catch {}
  }
  const install = async () => {
    const e = prompt.current
    if (!e) return
    await e.prompt()
    await e.userChoice.catch(() => null)
    prompt.current = null
    close()
  }

  if (!mode || /\/(cart|checkout|products)(\/|$)/.test(pathname)) return null
  return (
    <aside
      aria-label={t("Install the KeenCares app", "KeenCares অ্যাপ ইনস্টল করুন")}
      className="fixed inset-x-3 bottom-[calc(var(--kc-tab)+env(safe-area-inset-bottom)+12px)] z-[55] flex items-center gap-3 rounded-[20px] border-2 border-blk-ink bg-white p-3 shadow-[4px_4px_0_rgb(var(--kc-shadow))] motion-safe:animate-kc-fade-up small:hidden"
      data-testid="install-app"
    >
      <Image src="/icon-192.png" alt="" width={44} height={44} className="shrink-0 rounded-xl border-2 border-blk-ink" />
      <div className="min-w-0 flex-1">
        <p className="text-[16px] font-black leading-tight">{t("Get the KeenCares app", "KeenCares অ্যাপ নিন")}</p>
        {mode === "ios" ? (
          <p className="mt-0.5 flex flex-wrap items-center gap-x-1 text-[14px] leading-snug text-blk-ink/80">
            {t("Tap", "চাপুন")} <Icon name="share" size={16} className="shrink-0" /> {t("then “Add to Home Screen”", "তারপর “Add to Home Screen”")}
          </p>
        ) : (
          <p className="mt-0.5 text-[14px] leading-snug text-blk-ink/80">{t("Opens faster, right from your home screen.", "হোম স্ক্রিন থেকেই দ্রুত খুলবে।")}</p>
        )}
      </div>
      {mode === "android" && (
        <button type="button" onClick={install} className="h-11 shrink-0 rounded-full border-2 border-blk-ink bg-blk-green px-4 text-[14px] font-bold text-white active:translate-y-0.5">
          {t("Install", "ইনস্টল")}
        </button>
      )}
      <button type="button" onClick={close} aria-label={t("Not now", "এখন না")} className="-mr-1 flex h-11 w-9 shrink-0 items-center justify-center rounded-full text-blk-ink/70 active:bg-blk-paper">
        <Icon name="x" size={18} />
      </button>
    </aside>
  )
}
