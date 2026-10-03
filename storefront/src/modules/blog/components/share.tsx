"use client"

import { useState } from "react"

export default function Share({ title }: { title: string }) {
  const [copied, setCopied] = useState(false)
  const url = typeof window !== "undefined" ? window.location.href : ""
  const enc = encodeURIComponent

  const btn = "inline-flex h-10 items-center gap-2 rounded-full border-2 border-blk-ink px-4 text-[14px] font-bold transition-transform hover:-translate-y-0.5"
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="mr-1 text-[14px] font-bold">Share</span>
      <a className={`${btn} kc-light bg-[#0866FF] text-white`} target="_blank" rel="noopener noreferrer" href={`https://www.facebook.com/sharer/sharer.php?u=${enc(url)}`}>
        Facebook
      </a>
      <a className={`${btn} bg-[#25D366] text-blk-ink`} target="_blank" rel="noopener noreferrer" href={`https://wa.me/?text=${enc(`${title} ${url}`)}`}>
        WhatsApp
      </a>
      <button
        type="button"
        className={`${btn} ${copied ? "bg-blk-lime" : "bg-white"}`}
        onClick={async () => {
          await navigator.clipboard.writeText(window.location.href)
          setCopied(true)
          setTimeout(() => setCopied(false), 1800)
        }}
      >
        {copied ? "Link copied" : "Copy link"}
      </button>
    </div>
  )
}
