"use client"

import { useT } from "@lib/i18n/client"
import { Mascot } from "@modules/common/components/cartoons"
import { reportClientError } from "@lib/data/kc"
import { unstable_isUnrecognizedActionError } from "next/navigation"
import { useEffect } from "react"

/** an error is reported once per page view, however many times the screen redraws */
const reported = new Set<string>()

/**
 * What a shopper sees when a page fails to load (a dropped connection, a backend restart). Used by every `error.tsx`.
 * "Try again" asks Next to fetch and draw the page again; the other button is a plain link home, which works even when
 * the router itself is the thing that broke.
 */
export default function ErrorScreen({ error, retry, compact = false }: { error: Error & { digest?: string }; retry: () => void; compact?: boolean }) {
  const t = useT()
  useEffect(() => {
    // A page from an older deploy called a server action this build does not have (renamed or removed, or the build had no
    // fixed NEXT_SERVER_ACTIONS_ENCRYPTION_KEY). The action never ran on the server, so reloading is safe and gives the shopper
    // the current page. Once per page per minute, so a real fault still ends on this screen instead of a reload loop.
    if (unstable_isUnrecognizedActionError(error)) {
      const key = `kc-skew-reload:${window.location.pathname}`
      let last = 0
      try {
        last = Number(sessionStorage.getItem(key)) || 0
      } catch {}
      if (Date.now() - last > 60_000) {
        try {
          sessionStorage.setItem(key, String(Date.now()))
        } catch {}
        window.location.reload()
        return
      }
    }
    console.error(error)
    const key = error.digest || error.message
    if (key && !reported.has(key)) {
      reported.add(key)
      // a server error has only a digest in production (its message is hidden); a browser error carries its own message
      void reportClientError({ path: window.location.pathname, message: error.digest ? undefined : error.message, digest: error.digest })
    }
  }, [error])

  return (
    <div role="alert" className={`flex flex-col items-center justify-center px-4 py-12 text-center ${compact ? "min-h-[50dvh]" : "min-h-[100dvh]"}`}>
      <Mascot mood="confused" className="h-40 w-auto small:h-52" />
      <h1 className="kc-shout mt-4 text-[44px] leading-none text-blk-ink small:text-[72px]">{t("Something went wrong", "কিছু একটা সমস্যা হয়েছে")}</h1>
      <p className="mt-3 max-w-md text-[16px] text-blk-ink/70">
        {t("The page did not load. Check your connection and try again. Nothing was lost: your bag is still saved.", "পেজটি লোড হয়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন। কিছু হারায়নি: আপনার ব্যাগ ঠিকই আছে।")}
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <button type="button" onClick={() => retry()} className="inline-flex h-12 items-center justify-center rounded-full bg-blk-ink px-7 text-[16px] font-bold text-white transition-transform hover:-translate-y-0.5 active:translate-y-0.5">
          {t("Try again", "আবার চেষ্টা করুন")}
        </button>
        {/* a plain link on purpose: a full page load works even when the router is what broke */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" className="inline-flex h-12 items-center justify-center rounded-full bg-blk-sage px-7 text-[16px] font-bold text-blk-ink transition-colors hover:bg-blk-lime">
          {t("Go to frontpage", "হোম পেজে যান")}
        </a>
      </div>
    </div>
  )
}
