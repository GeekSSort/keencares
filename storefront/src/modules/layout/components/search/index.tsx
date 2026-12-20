"use client"

import { useShop } from "@modules/common/components/shop-details"
import { answerMemory, searchable, searchUrl, SEARCH_DELAY_MS, type SearchHit } from "@lib/util/search-hits"
import { statSearch } from "@lib/util/stats"
import Image from "next/image"
import { useParams, useRouter, usePathname } from "next/navigation"
import { useCallback, useEffect, useId, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { Icon } from "@modules/common/icons/kc-icons"
import { useT } from "@lib/i18n/client"
import { publicPath } from "@lib/util/country-path"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { pillClass } from "@modules/common/components/pill"
import { trackSearch } from "@lib/tracking/track"

const SearchGlyph = ({ className = "" }: { className?: string }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden className={className}>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </svg>
)

// answers already had in this visit, shared by the box and the phone screen
const answers = answerMemory<SearchHit[]>()

/**
 * Asks `GET /api/search` for a word. An answer already had (going back over letters) comes from memory at once. A new word calls off the one before it (a server action could not be called off, and Next ran them one
 * at a time, so a fast typist waited for every half-typed word in turn). `done` is called only with the answer to the latest word; a failure
 * counts as no rows, as before.
 */
function useSearchRequest(countryCode: string) {
  const ctrl = useRef<AbortController | null>(null)
  const [pending, setPending] = useState(false)
  const cancel = useCallback(() => {
    ctrl.current?.abort()
    ctrl.current = null
    setPending(false)
  }, [])
  const ask = useCallback(
    (value: string, done: (hits: SearchHit[]) => void) => {
      ctrl.current?.abort()
      const known = answers.get(value)
      if (known) {
        ctrl.current = null
        setPending(false)
        statSearch(value, known.length)
        trackSearch(value, known)
        done(known)
        return
      }
      const mine = new AbortController()
      ctrl.current = mine
      setPending(true)
      fetch(searchUrl(value, countryCode), { signal: mine.signal })
        .then((r) => (r.ok ? r.json() : { hits: [], error: true }))
        .catch(() => (mine.signal.aborted ? null : { hits: [], error: true }))
        .then((body: { hits?: SearchHit[]; error?: boolean } | null) => {
          if (!body || ctrl.current !== mine) return // called off, or a newer word is on its way
          ctrl.current = null
          setPending(false)
          const hits = Array.isArray(body.hits) ? body.hits : []
          if (!body.error) {
            answers.set(value, hits)
            statSearch(value, hits.length)
            trackSearch(value, hits)
          }
          done(hits)
        })
    },
    [countryCode]
  )
  useEffect(() => () => ctrl.current?.abort(), [])
  return { ask, cancel, pending }
}

// what shoppers type is in the catalogue's language (product names are English), so the examples stay as they are
const EXAMPLES = ["vitamin D3", "collagen", "baby lotion", "BP monitor", "The Ordinary"]

export function SearchBox({ autoFocus = false, onDone }: { autoFocus?: boolean; onDone?: () => void }) {
  const t = useT()
  const { countryCode } = useParams() as { countryCode: string }
  const router = useRouter()
  const listId = useId()
  const [q, setQ] = useState("")
  const [hits, setHits] = useState<SearchHit[]>([])
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const { ask, cancel, pending } = useSearchRequest(countryCode)
  const [ph, setPh] = useState(0)
  const reqId = useRef(0)
  // an IME (Bangla phonetic, Chinese...) is still composing a word: searching each half-typed letter would waste calls and flicker
  const composing = useRef(false)

  // Rotating example searches in the placeholder
  useEffect(() => {
    const t = setInterval(() => setPh((n) => (n + 1) % EXAMPLES.length), 2800)
    return () => clearInterval(t)
  }, [])

  const onChange = (value: string) => {
    setQ(value)
    setActive(-1)
    if (composing.current) return
    const id = ++reqId.current
    if (!searchable(value)) {
      cancel()
      setHits([])
      return
    }
    // small debounce so we don't search on every keystroke
    setTimeout(() => {
      if (id !== reqId.current) return
      ask(value, (res) => {
        if (id !== reqId.current) return // the shopper typed on while it was coming
        setHits(res)
        setOpen(true)
      })
    }, SEARCH_DELAY_MS)
  }

  const go = (href: string) => {
    setOpen(false)
    onDone?.()
    router.push(publicPath(String(countryCode), href))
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

  const showPanel = open && searchable(q)

  return (
    <form role="search" onSubmit={submit} className="relative w-full" onBlur={(e) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false)
    }}>
      <label className="group flex h-12 items-center gap-2.5 rounded-full border-2 border-blk-ink bg-white px-5 transition-shadow focus-within:shadow-[4px_4px_0_rgb(var(--kc-shadow))]">
        <SearchGlyph className="shrink-0 text-blk-ink" />
        <span className="sr-only">{t("Search products", "পণ্য খুঁজুন")}</span>
        <input
          type="search"
          value={q}
          autoFocus={autoFocus}
          onChange={(e) => onChange(e.target.value)}
          onCompositionStart={() => (composing.current = true)}
          onCompositionEnd={(e) => { composing.current = false; onChange(e.currentTarget.value) }}
          onFocus={() => hits.length && setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder={t(`Search ${EXAMPLES[ph]}`, `${EXAMPLES[ph]} খুঁজুন`)}
          role="combobox"
          aria-expanded={showPanel}
          aria-controls={listId}
          aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
          autoComplete="off"
          className="w-full min-w-0 bg-transparent text-[16px] text-kc-ink placeholder:text-kc-muted/80 outline-none focus-visible:outline-none [&::-webkit-search-cancel-button]:hidden"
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
                    <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-blk-photo">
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
                  {t(`See all results for “${q.trim()}”`, `“${q.trim()}” এর সব ফলাফল দেখুন`)}
                </button>
              </li>
            </ul>
          ) : (
            !pending && <p className="p-5 text-[14px] text-kc-muted">{t(`No products match “${q.trim()}”. Try a brand or ingredient.`, `“${q.trim()}” নামে কিছু পাওয়া যায়নি। ব্র্যান্ড বা উপাদানের নাম দিয়ে খুঁজুন।`)}</p>
          )}
        </div>
      )}
    </form>
  )
}

const RECENT_KEY = "kc:recent-searches"
const POPULAR = ["Vitamin D3", "Collagen", "Omega 3", "Melatonin", "Baby lotion", "BP monitor", "The Ordinary", "Biotin"]

const readRecent = (): string[] => {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]")
    return Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, 8) : []
  } catch {
    return []
  }
}
const writeRecent = (list: string[]) => {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, 8)))
  } catch {
    /* private mode / blocked storage: recent searches just aren't kept */
  }
}

/** Full-screen iOS search screen (phones): field + Cancel, recent & popular, result rows. */
function SearchScreen({ onClose }: { onClose: () => void }) {
  const t = useT()
  const shop = useShop()
  const { countryCode } = useParams() as { countryCode: string }
  const router = useRouter()
  const [q, setQ] = useState("")
  const [hits, setHits] = useState<SearchHit[]>([])
  const [searched, setSearched] = useState("")
  const [recent, setRecent] = useState<string[]>([])
  const { ask, cancel, pending } = useSearchRequest(countryCode)
  const reqId = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setRecent(readRecent())
    input.current?.focus()
    return () => {
      if (timer.current) clearTimeout(timer.current)
    }
  }, [])

  const run = (value: string, delay = SEARCH_DELAY_MS) => {
    const id = ++reqId.current
    if (timer.current) clearTimeout(timer.current)
    if (!searchable(value)) {
      cancel()
      setHits([])
      setSearched("")
      return
    }
    timer.current = setTimeout(() => {
      if (id !== reqId.current) return
      ask(value, (res) => {
        if (id !== reqId.current) return // the shopper typed on while it was coming
        setHits(res)
        setSearched(value.trim())
      })
    }, delay)
  }

  const composing = useRef(false) // see SearchBox: no search while an IME is mid-word
  const onChange = (value: string) => {
    setQ(value)
    if (composing.current) return
    run(value)
  }

  const remember = (term: string) => {
    const t = term.trim()
    if (!t) return
    const next = [t, ...recent.filter((r) => r.toLowerCase() !== t.toLowerCase())].slice(0, 8)
    setRecent(next)
    writeRecent(next)
  }

  const go = (href: string) => {
    onClose()
    router.push(publicPath(String(countryCode), href))
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const t = q.trim()
    if (!t) return
    remember(t)
    input.current?.blur()
    go(`/store?q=${encodeURIComponent(t)}`)
  }

  const pick = (term: string) => {
    setQ(term)
    run(term, 0)
  }

  const clearRecent = () => {
    setRecent([])
    writeRecent([])
  }

  const typing = searchable(q)
  const chip =
    "inline-flex h-9 items-center rounded-full bg-blk-paper px-3.5 text-[16px] text-blk-ink transition active:scale-[0.97] active:bg-blk-ink/10"

  return (
    <div
      className="kc-search-screen fixed inset-0 z-[85] flex flex-col bg-white pb-[calc(var(--kc-tab)+env(safe-area-inset-bottom))] pt-[env(safe-area-inset-top)] motion-safe:animate-[kc-sheet_.25s_cubic-bezier(0.16,1,0.3,1)]"
      role="dialog"
      // not aria-modal: the bottom tab bar stays usable above this screen on purpose, and aria-modal tells a screen reader everything else is gone
      aria-label={t("Search", "খুঁজুন")}
    >
      <form role="search" onSubmit={submit} className="flex shrink-0 items-center gap-2 border-b border-blk-ink/10 py-2 pl-4 pr-2">
        <label className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-xl bg-blk-paper pl-3 pr-1">
          <Icon name="search" size={18} className="shrink-0 text-blk-ink/70" />
          <span className="sr-only">{t("Search products", "পণ্য খুঁজুন")}</span>
          <input
            ref={input}
            type="search"
            value={q}
            autoFocus
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            onChange={(e) => onChange(e.target.value)}
            onCompositionStart={() => (composing.current = true)}
            onCompositionEnd={(e) => { composing.current = false; onChange(e.currentTarget.value) }}
            placeholder={t("Search products, brands", "পণ্য বা ব্র্যান্ড খুঁজুন")}
            className="h-full w-full min-w-0 bg-transparent text-[16px] text-blk-ink outline-none placeholder:text-blk-ink/70 focus-visible:outline-none [&::-webkit-search-cancel-button]:hidden"
            data-testid="search-screen-input"
          />
          {pending && <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-blk-ink/15 border-t-blk-green" aria-hidden />}
          {q && (
            <button
              type="button"
              aria-label={t("Clear search", "লেখা মুছুন")}
              onClick={() => {
                onChange("")
                input.current?.focus()
              }}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-blk-ink/70 active:opacity-60"
            >
              <span className="flex h-[18px] w-[18px] items-center justify-center rounded-full bg-blk-ink/35 text-white">
                <Icon name="x" size={12} />
              </span>
            </button>
          )}
        </label>
        <button type="button" onClick={onClose} className="h-11 shrink-0 px-2 text-[16px] font-medium text-blk-leaf active:opacity-60">
          {t("Cancel", "বাতিল")}
        </button>
      </form>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[max(env(safe-area-inset-bottom),16px)]">
        {!typing && (
          <div className="px-4 pt-5">
            {recent.length > 0 && (
              <section className="mb-7">
                <div className="mb-1 flex items-center justify-between">
                  <h2 className="text-[20px] font-extrabold tracking-[-0.01em]">{t("Recent", "সম্প্রতি খুঁজেছেন")}</h2>
                  <button type="button" onClick={clearRecent} className="-mr-2 rounded-lg px-2 py-1 text-[16px] font-semibold text-blk-leaf active:bg-blk-green/10">
                    {t("Clear", "মুছুন")}
                  </button>
                </div>
                <ul className="[&>*+*]:border-t [&>*+*]:border-blk-ink/10">
                  {recent.map((r) => (
                    <li key={r}>
                      <button type="button" onClick={() => pick(r)} className="flex min-h-[48px] w-full items-center gap-3 text-left text-[16px] active:opacity-60">
                        <Icon name="clock" size={18} className="shrink-0 text-blk-ink/70" />
                        <span className="min-w-0 flex-1 truncate">{r}</span>
                        <Icon name="forward" size={16} className="shrink-0 text-blk-ink/25" />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <section>
              <h2 className="mb-3 text-[20px] font-extrabold tracking-[-0.01em]">{t("Popular", "জনপ্রিয়")}</h2>
              <div className="flex flex-wrap gap-2">
                {POPULAR.map((t) => (
                  <button key={t} type="button" onClick={() => pick(t)} className={chip}>
                    {t}
                  </button>
                ))}
              </div>
            </section>
          </div>
        )}

        {typing && hits.length > 0 && (
          <ul className="pt-1" data-testid="search-screen-results">
            {hits.map((h) => (
              <li key={h.id}>
                <button
                  type="button"
                  onClick={() => {
                    remember(q)
                    go(`/products/${h.handle}`)
                  }}
                  className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors active:bg-blk-paper"
                >
                  <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-blk-photo ring-1 ring-blk-ink/10">
                    {h.thumbnail && <Image src={h.thumbnail} alt="" fill sizes="48px" className="object-contain p-1 mix-blend-multiply" />}
                  </span>
                  <span className="min-w-0 flex-1 border-b border-blk-ink/10 pb-2.5 pt-0.5">
                    {h.brand && <span className="block truncate text-[12px] font-semibold uppercase tracking-wide text-blk-ink/70">{h.brand}</span>}
                    <span className="line-clamp-2 text-[16px] leading-snug text-blk-ink">{h.title}</span>
                    {h.price && <span className="mt-0.5 block text-[16px] font-bold text-blk-ink">{h.price}</span>}
                  </span>
                </button>
              </li>
            ))}
            <li className="px-4 pt-3">
              <button
                type="button"
                onClick={() => {
                  remember(q)
                  go(`/store?q=${encodeURIComponent(q.trim())}`)
                }}
                className="flex h-12 w-full items-center justify-center gap-1.5 rounded-xl bg-blk-paper text-[16px] font-semibold text-blk-leaf active:opacity-60"
              >
                {t(`See all results for “${q.trim()}”`, `“${q.trim()}” এর সব ফলাফল দেখুন`)}
                <Icon name="forward" size={16} />
              </button>
            </li>
          </ul>
        )}

        {typing && !hits.length && !pending && searched && (
          <div className="px-8 pt-16 text-center">
            <Icon name="search" size={34} className="mx-auto text-blk-ink/25" />
            <p className="mt-3 text-[20px] font-bold">{t(`No results for “${searched}”`, `“${searched}” নামে কিছু পাওয়া যায়নি`)}</p>
            <p className="mt-1 text-[16px] text-blk-ink/70">{t("Check the spelling, or try a brand or ingredient.", "বানান দেখে নিন, অথবা ব্র্যান্ড বা উপাদানের নাম দিয়ে খুঁজুন।")}</p>
            {/* an empty result used to end here: ways to go on, including asking the shop for the product */}
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              <LocalizedClientLink href="/store" className={pillClass({ variant: "ink", size: "btn-sm" })}>{t("See all products", "সব পণ্য দেখুন")}</LocalizedClientLink>
              <LocalizedClientLink href="/bundles" className={pillClass({ variant: "white", size: "btn-sm" })}>{t("Bundles", "কম্বো অফার")}</LocalizedClientLink>
              {shop.whatsapp ? (
                <a href={`https://wa.me/${shop.whatsapp}?text=${encodeURIComponent(`Hi KeenCares, do you have: ${searched}?`)}`} target="_blank" rel="noreferrer" className={pillClass({ variant: "white", size: "btn-sm" })}>
                  {t("Ask us on WhatsApp", "WhatsApp-এ জিজ্ঞেস করুন")}
                </a>
              ) : (
                <a href={`tel:${shop.phone}`} className={pillClass({ variant: "white", size: "btn-sm" })}>{t("Call us", "কল করুন")}</a>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

/** Phone header: a search icon that opens a full-screen search screen. */
export function MobileSearch() {
  const t = useT()
  const [open, setOpen] = useState(false)
  // the bottom tab bar's "Search" tab opens this screen
  useEffect(() => {
    const on = () => setOpen(true)
    window.addEventListener("kc:open-search", on)
    return () => window.removeEventListener("kc:open-search", on)
  }, [])
  // the tab bar stays usable above the search screen: going to another tab closes the search
  const pathname = usePathname()
  useEffect(() => setOpen(false), [pathname])
  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = "hidden"
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false)
    window.addEventListener("keydown", onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener("keydown", onKey)
    }
  }, [open])

  return (
    <>
      <button onClick={() => setOpen(true)} aria-label={t("Search products", "পণ্য খুঁজুন")} className="text-blk-ink">
        <SearchGlyph className="h-[22px] w-[22px]" />
      </button>
      {open && createPortal(<SearchScreen onClose={() => setOpen(false)} />, document.body)}
    </>
  )
}
