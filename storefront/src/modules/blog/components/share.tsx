"use client"

import { useT } from "@lib/i18n/client"
import { useState } from "react"

const FB = "M13.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.6-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H7.9v3h2.6V21h3Z"
const WA = "M12 3.5a8.4 8.4 0 0 0-7.2 12.7L3.5 20.5l4.4-1.2A8.5 8.5 0 1 0 12 3.5Zm4.9 11.9c-.2.6-1.2 1.2-1.7 1.2-.4.1-1 .1-3.2-.7-2.7-1.1-4.4-3.8-4.6-4-.1-.2-1.1-1.4-1.1-2.7s.7-1.9.9-2.2c.2-.2.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .5l-.3.5-.4.4c-.1.2-.3.3-.1.6.2.3.7 1.2 1.5 1.9 1 .9 1.9 1.2 2.2 1.3.3.1.4.1.6-.1l.8-1c.2-.2.4-.2.6-.1l1.9.9c.2.1.4.2.5.3.1.3.1.8-.1 1.4Z"

const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden>
    <path d={d} />
  </svg>
)

/** `layout="rail"`: a stack of round icon buttons for the side of the reader; `"row"`: labelled buttons for the end of the article. */
export default function Share({ title, url, layout = "row" }: { title: string; url: string; layout?: "row" | "rail" }) {
  const t = useT()
  const [copied, setCopied] = useState(false)
  const enc = encodeURIComponent
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
    } catch {
      window.prompt(t("Copy link", "লিংক কপি করুন"), url) // copying is not allowed here: show the link to copy by hand
      return
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }
  const fb = `https://www.facebook.com/sharer/sharer.php?u=${enc(url)}`
  const wa = `https://wa.me/?text=${enc(`${title} ${url}`)}`
  const linkIcon = "M10.6 13.4a3.5 3.5 0 0 0 5 0l3-3a3.5 3.5 0 0 0-5-5l-.9.9M13.4 10.6a3.5 3.5 0 0 0-5 0l-3 3a3.5 3.5 0 0 0 5 5l.9-.9"

  if (layout === "rail") {
    const round = "flex h-12 w-12 items-center justify-center rounded-full border-2 border-blk-ink transition-transform hover:-translate-y-0.5"
    return (
      <div className="flex flex-col items-center gap-3">
        <p className="text-[12px] font-bold uppercase tracking-wide text-blk-ink/70">{t("Share", "শেয়ার")}</p>
        <a className={`${round} kc-light bg-[#0866FF] text-white`} target="_blank" rel="noopener noreferrer" href={fb} aria-label="Facebook">
          <Icon d={FB} />
        </a>
        <a className={`${round} kc-light bg-[#25D366] text-blk-ink`} target="_blank" rel="noopener noreferrer" href={wa} aria-label="WhatsApp">
          <Icon d={WA} />
        </a>
        <button type="button" onClick={copy} aria-label={t("Copy link", "লিংক কপি করুন")} className={`${round} ${copied ? "bg-blk-lime" : "bg-white"}`}>
          {copied ? (
            <span className="text-[14px] font-bold">✓</span>
          ) : (
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d={linkIcon} />
            </svg>
          )}
        </button>
      </div>
    )
  }

  const btn = "inline-flex h-10 items-center gap-2 rounded-full border-2 border-blk-ink px-4 text-[14px] font-bold transition-transform hover:-translate-y-0.5"
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="mr-1 text-[14px] font-bold">{t("Share", "শেয়ার করুন")}</span>
      <a className={`${btn} kc-light bg-[#0866FF] text-white`} target="_blank" rel="noopener noreferrer" href={fb}>
        Facebook
      </a>
      <a className={`${btn} bg-[#25D366] text-blk-ink`} target="_blank" rel="noopener noreferrer" href={wa}>
        WhatsApp
      </a>
      <button type="button" className={`${btn} ${copied ? "bg-blk-lime" : "bg-white"}`} onClick={copy}>
        {copied ? t("Link copied", "লিংক কপি হয়েছে") : t("Copy link", "লিংক কপি করুন")}
      </button>
    </div>
  )
}
