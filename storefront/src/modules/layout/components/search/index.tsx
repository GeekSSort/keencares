"use client"

import { searchProducts, SearchHit } from "@lib/data/search"
import Image from "next/image"
import { useParams, useRouter } from "next/navigation"
import { useEffect, useId, useRef, useState, useTransition } from "react"
import { createPortal } from "react-dom"

const SearchGlyph = ({ className = "" }: { className?: string }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden className={className}>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </svg>
)

const PLACEHOLDERS = ["Search vitamin D3", "Search collagen", "Search baby lotion", "Search BP monitor", "Search The Ordinary"]

export function SearchBox({ autoFocus = false, onDone }: { autoFocus?: boolean; onDone?: () => void }) {
  const { countryCode } = useParams() as { countryCode: string }
  const router = useRouter()
  const listId = useId()
  const [q, setQ] = useState("")
  const [hits, setHits] = useState<SearchHit[]>([])
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [pending, startTransition] = useTransition()
  const [ph, setPh] = useState(0)
  const reqId = useRef(0)

  // Rotating example searches in the placeholder
  useEffect(() => {
    const t = setInterval(() => setPh((n) => (n + 1) % PLACEHOLDERS.length), 2800)
    return () => clearInterval(t)
  }, [])

  const onChange = (value: string) => {
    setQ(value)
    setActive(-1)
    const id = ++reqId.current
    if (value.trim().length < 2) {
      setHits([])
      return
    }
    // small debounce so we don't search on every keystroke
    setTimeout(() => {
      if (id !== reqId.current) return
      startTransition(async () => {
        const res = await searchProducts(value, countryCode)
        if (id === reqId.current) {
          setHits(res)
          setOpen(true)
        }
      })
    }, 220)
  }

  const go = (href: string) => {
    setOpen(false)
    onDone?.()
    router.push(`/${countryCode}${href}`)
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (active >= 0 && hits[active]) return go(`/products/${hits[active].handle}`)
    if (q.trim()) go(`/store?q=${encodeURIComponent(q.trim())}`)
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open || !hits.length) return
    if (e.key === "ArrowDown") {
      e.preventDefault()
      setActive((a) => (a + 1) % hits.length)
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      setActive((a) => (a - 1 + hits.length) % hits.length)
    } else if (e.key === "Escape") {
      setOpen(false)
    }
  }

  const showPanel = open && q.trim().length >= 2

  return (
    <form role="search" onSubmit={submit} className="relative w-full" onBlur={(e) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false)
    }}>
      <label className="group flex h-12 items-center gap-2.5 rounded-full border-2 border-blk-ink bg-white px-5 transition-shadow focus-within:shadow-[4px_4px_0_rgb(var(--kc-shadow))]">
        <SearchGlyph className="shrink-0 text-blk-ink" />
        <span className="sr-only">Search products</span>
        <input
          type="search"
          value={q}
          autoFocus={autoFocus}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => hits.length && setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder={PLACEHOLDERS[ph]}
          role="combobox"
          aria-expanded={showPanel}
          aria-controls={listId}
          aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
          autoComplete="off"
          className="w-full min-w-0 bg-transparent text-[15px] text-kc-ink placeholder:text-kc-muted/80 outline-none focus-visible:outline-none [&::-webkit-search-cancel-button]:hidden"
        />
        {pending && <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-kc-line border-t-kc-green" />}
      </label>

      {showPanel && (
        <div className="absolute left-0 right-0 top-[calc(100%+10px)] z-[70] overflow-hidden rounded-3xl border-2 border-blk-ink bg-white shadow-[6px_6px_0_rgb(var(--kc-shadow))] motion-safe:animate-kc-fade-up [animation-duration:0.25s]">
          {hits.length ? (
            <ul id={listId} role="listbox" className="max-h-[60vh] overflow-y-auto p-2">
              {hits.map((h, i) => (
                <li key={h.id} id={`${listId}-${i}`} role="option" aria-selected={i === active}>
                  <button
                    type="button"
                    onMouseEnter={() => setActive(i)}
                    onClick={() => go(`/products/${h.handle}`)}
                    className={`flex w-full items-center gap-3 rounded-2xl p-2 text-left transition-colors ${i === active ? "bg-blk-lime" : ""}`}
                  >
                    <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-kc-mint">
                      {h.thumbnail && <Image src={h.thumbnail} alt="" fill sizes="56px" className="object-contain p-1.5 mix-blend-multiply" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      {h.brand && <span className="block text-[12px] font-medium text-kc-green">{h.brand}</span>}
                      <span className="block truncate text-[14px] text-kc-ink">{h.title}</span>
                    </span>
                    {h.price && <span className="shrink-0 text-[14px] font-semibold text-kc-forest">{h.price}</span>}
                  </button>
                </li>
              ))}
              <li>
                <button type="submit" className="mt-1 w-full rounded-2xl px-3 py-2.5 text-left text-[14px] font-semibold text-kc-forest hover:bg-kc-mist">
                  See all results for “{q.trim()}”
                </button>
              </li>
            </ul>
          ) : (
            !pending && <p className="p-5 text-[14px] text-kc-muted">No products match “{q.trim()}”. Try a brand or ingredient.</p>
          )}
        </div>
      )}
    </form>
  )
}

/** Phone header: a search icon that opens a full-screen search sheet. */
export function MobileSearch() {
  const [open, setOpen] = useState(false)
  // the bottom tab bar's "Search" tab opens this sheet
  useEffect(() => {
    const on = () => setOpen(true)
    window.addEventListener("kc:open-search", on)
    return () => window.removeEventListener("kc:open-search", on)
  }, [])
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : ""
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false)
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open])

  return (
    <>
      <button onClick={() => setOpen(true)} aria-label="Search products" className="text-blk-ink">
        <SearchGlyph className="h-[22px] w-[22px]" />
      </button>
      {open && createPortal(
        <div className="fixed inset-0 z-[80] bg-white motion-safe:animate-kc-fade-up [animation-duration:0.25s]" role="dialog" aria-label="Search">
          <div className="flex items-center gap-3 border-b border-kc-line p-4">
            <SearchBox autoFocus onDone={() => setOpen(false)} />
            <button onClick={() => setOpen(false)} className="shrink-0 text-[15px] font-semibold text-blk-ink">
              Close
            </button>
          </div>
        </div>,
        document.body
      )}
    </>
  )
}
