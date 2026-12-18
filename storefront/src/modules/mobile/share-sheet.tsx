"use client"

import Sheet from "@modules/mobile/sheet"
import { useT } from "@lib/i18n/client"
import { useRef, useState } from "react"

/** Sharing where the phone has no share menu of its own (the browser inside Facebook or Instagram, some Android phones). */
export default function ShareSheet({ title, url, onClose }: { title: string; url: string; onClose: () => void }) {
  const t = useT()
  const [copied, setCopied] = useState<boolean | null>(null)
  const box = useRef<HTMLInputElement>(null)
  const enc = encodeURIComponent
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
    } catch {
      box.current?.select() // not allowed to copy for them: the link is left marked, ready to copy by hand
      setCopied(false)
    }
  }
  const row = "flex h-12 w-full items-center justify-center rounded-full text-[16px] font-bold"
  return (
    <Sheet open onClose={onClose} title={t("Share this product", "পণ্যটি শেয়ার করুন")}>
      <div className="grid gap-3 pb-2">
        <a className={`${row} kc-light bg-[#25D366] text-blk-ink`} href={`https://wa.me/?text=${enc(`${title} ${url}`)}`} target="_blank" rel="noopener noreferrer">
          WhatsApp
        </a>
        <a className={`${row} kc-light bg-[#0866FF] text-white`} href={`https://www.facebook.com/sharer/sharer.php?u=${enc(url)}`} target="_blank" rel="noopener noreferrer">
          Facebook
        </a>
        <button type="button" onClick={copy} className={`${row} border-2 border-blk-ink ${copied ? "bg-blk-lime" : "bg-white"}`}>
          {copied ? t("Link copied", "লিংক কপি হয়েছে") : t("Copy link", "লিংক কপি করুন")}
        </button>
        <input ref={box} readOnly value={url} aria-label={t("Link to this product", "পণ্যের লিংক")} onFocus={(e) => e.target.select()} className="h-11 w-full min-w-0 rounded-full border border-blk-ink/20 bg-blk-paper px-4 text-[16px] text-blk-ink/70" />
        <p role="status" className="text-center text-[14px] text-blk-ink/70">
          {copied === false ? t("Press and hold the link to copy it.", "লিংকটি চেপে ধরে কপি করুন।") : copied ? t("Now paste it in your message.", "এবার মেসেজে পেস্ট করুন।") : ""}
        </p>
      </div>
    </Sheet>
  )
}
