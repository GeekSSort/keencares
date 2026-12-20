"use client"

import { LANG_COOKIE } from "@lib/i18n"
import { useLang } from "@lib/i18n/client"
import { useRouter } from "next/navigation"
import { useTransition } from "react"
import { track } from "@lib/tracking/track"

/** Writes the choice (kept for a year) and asks the server to render the page again in it. */
export function useSwitchLang() {
  const lang = useLang()
  const router = useRouter()
  const [pending, start] = useTransition()
  const switchLang = () => {
    const next = lang === "bn" ? "en" : "bn"
    document.cookie = `${LANG_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`
    track("language_switch", { from: lang === "bn" ? "bn" : "en", to: next })
    start(() => router.refresh())
  }
  return { lang, pending, switchLang }
}

/** Round button beside the theme toggle. It shows the language you would switch TO, in that language. */
export default function LangToggle({ className = "" }: { className?: string }) {
  const { lang, pending, switchLang } = useSwitchLang()
  const toBn = lang === "en"
  return (
    <button
      type="button"
      onClick={switchLang}
      aria-busy={pending}
      lang={toBn ? "bn" : "en"}
      aria-label={toBn ? "বাংলায় দেখুন" : "Switch to English"}
      title={toBn ? "বাংলা" : "English"}
      data-testid="lang-toggle"
      className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-blk-ink/15 text-[14px] font-bold leading-none text-blk-ink transition-colors hover:border-blk-ink active:scale-95 ${pending ? "opacity-60" : ""} ${className}`}
    >
      {toBn ? "বাং" : "EN"}
    </button>
  )
}
