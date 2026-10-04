"use client"

import { getReviews, markHelpful, Review, ReviewPage, ReviewPhoto } from "@lib/data/pdp"
import { useFocusTrap } from "@lib/hooks/use-focus-trap"
import { T } from "@lib/i18n"
import { useT } from "@lib/i18n/client"
import { useEffect, useRef, useState, useTransition } from "react"
import ReviewForm from "./review-form"
import Stars from "./stars"
import { Icon } from "@modules/common/icons/kc-icons"
import Sheet from "@modules/mobile/sheet"

type Filter = { rating?: number; with_photos?: boolean; sort: string }
const PAGE = 5

const ago = (iso: string, t: T) => {
  const d = (Date.now() - new Date(iso).getTime()) / 86400000
  if (d < 1) return t("Today", "আজ")
  if (d < 2) return t("Yesterday", "গতকাল")
  if (d < 30) return t(`${Math.floor(d)} days ago`, `${Math.floor(d)} দিন আগে`)
  return new Date(iso).toLocaleDateString(t("en-GB", "bn-BD-u-nu-latn"), { day: "numeric", month: "short", year: "numeric" })
}

export default function Reviews({ productId, productTitle, initial }: { productId: string; productTitle: string; initial: ReviewPage }) {
  const t = useT()
  const [data, setData] = useState(initial)
  const [filter, setFilter] = useState<Filter>({ sort: "recent" })
  const [pending, start] = useTransition()
  const [writing, setWriting] = useState(false)
  const [lightbox, setLightbox] = useState<{ photos: ReviewPhoto[]; index: number } | null>(null)
  const { summary } = initial

  const load = (f: Filter, append = false) =>
    start(async () => {
      const next = await getReviews(productId, { ...f, limit: PAGE, offset: append ? data.reviews.length : 0 }, true)
      setData((d) => (append ? { ...next, reviews: [...d.reviews, ...next.reviews] } : next))
    })
  const apply = (f: Filter) => {
    setFilter(f)
    load(f)
  }

  const max = Math.max(1, ...Object.values(summary.histogram))
  const photos = initial.photos

  return (
    <div className="grid gap-8 medium:grid-cols-[340px_1fr]">
      {/* ---- summary ---- */}
      <aside className="self-start medium:sticky medium:top-[220px]">
        <div className="rounded-[28px] border-2 border-blk-ink bg-blk-lime p-6 shadow-[5px_5px_0_rgb(var(--kc-shadow))]">
          <div className="flex items-end gap-3">
            <span className="kc-shout text-[80px] leading-[0.8]">{summary.count ? summary.average.toFixed(1) : "-"}</span>
            <div className="pb-1">
              <Stars value={summary.average} size={20} fill="#10201A" />
              <p className="mt-1 text-[14px] font-bold">{t(`${summary.count} review${summary.count === 1 ? "" : "s"}`, `${summary.count}টি রিভিউ`)}</p>
            </div>
          </div>
          <ul className="mt-5 grid gap-1.5">
            {[5, 4, 3, 2, 1].map((r) => {
              const n = summary.histogram[String(r) as "5"] || 0
              const on = filter.rating === r
              return (
                <li key={r}>
                  <button
                    onClick={() => apply({ ...filter, rating: on ? undefined : r, with_photos: false })}
                    disabled={!n}
                    className={`group flex w-full items-center gap-2 rounded-full px-2 py-1 text-[14px] font-bold transition-colors disabled:opacity-40 ${on ? "bg-blk-ink text-white" : "hover:bg-white/60"}`}
                    aria-pressed={on}
                  >
                    <span className="w-6">{r}★</span>
                    <span className="relative h-3 flex-1 overflow-hidden rounded-full border-2 border-blk-ink bg-white">
                      <span className="absolute inset-y-0 left-0 origin-left rounded-full bg-blk-green motion-safe:animate-[kc-bar_1s_cubic-bezier(.2,.8,.2,1)_both]" style={{ width: `${(n / max) * 100}%`, animationDelay: `${(5 - r) * 90}ms` }} />
                    </span>
                    <span className="w-7 text-right tabular-nums">{n}</span>
                  </button>
                </li>
              )
            })}
          </ul>
          <button onClick={() => setWriting(true)} className="mt-6 inline-flex h-[52px] w-full items-center justify-center gap-2 rounded-full border-2 border-blk-ink bg-blk-ink py-3.5 text-[16px] font-black text-white transition-all hover:-translate-y-0.5 hover:bg-blk-green">
            <Icon name="pencil" size={18} />
            {t("Write a review", "রিভিউ লিখুন")}
          </button>
          <p className="mt-3 text-center text-[12px] font-semibold text-blk-ink/70">{t("Reviews from customers who ordered are marked “Verified buyer”.", "যাঁরা অর্ডার করে রিভিউ দিয়েছেন, তাঁদের পাশে “ভেরিফাইড ক্রেতা” লেখা থাকে।")}</p>
        </div>
      </aside>

      <div className="min-w-0">
        {/* ---- customer photos ---- */}
        {photos.length > 0 && (
          <div className="mb-7">
            <p className="mb-3 text-[16px] font-black">{t("Customer photos", "ক্রেতাদের ছবি")} <span className="text-blk-ink/70">({photos.length})</span></p>
            <ul className="flex gap-3 overflow-x-auto pb-2 [scrollbar-width:thin]">
              {photos.map((p, i) => (
                <li key={p.url} className="shrink-0">
                  <button onClick={() => setLightbox({ photos, index: i })} className="group relative block h-28 w-28 overflow-hidden rounded-2xl border-2 border-blk-ink motion-safe:animate-kc-pop" style={{ animationDelay: `${i * 50}ms` }} aria-label={t(`Photo from ${p.name}`, `${p.name}-এর ছবি`)}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.url} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110" />
                    <span className="absolute bottom-1 left-1 rounded-full bg-white/90 px-1.5 text-[12px] font-black">{p.rating}★</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* ---- filters ---- */}
        <div className="flex flex-wrap items-center gap-2">
          {[
            { label: t("All", "সব"), photo: false, on: !filter.rating && !filter.with_photos, f: { sort: filter.sort } },
            ...(summary.photos ? [{ label: t(`With photos (${summary.photos})`, `ছবিসহ (${summary.photos})`), photo: true, on: !!filter.with_photos, f: { sort: filter.sort, with_photos: true } }] : []),
          ].map((c) => (
            <button key={c.label} onClick={() => apply(c.f)} className={`inline-flex h-10 items-center gap-1.5 rounded-full border-2 border-blk-ink px-4 text-[14px] font-bold transition-all ${c.on ? "bg-blk-ink text-white" : "bg-white hover:-translate-y-0.5"}`}>
              {c.photo && <Icon name="camera" size={16} className="shrink-0" />}
              {c.label}
            </button>
          ))}
          {filter.rating && (
            <button onClick={() => apply({ sort: filter.sort })} className="inline-flex h-10 items-center gap-1.5 rounded-full border-2 border-blk-ink bg-blk-lime px-4 text-[14px] font-bold" aria-label={t(`Clear ${filter.rating}-star filter`, `${filter.rating} স্টার ফিল্টার সরান`)}>
              {t(`${filter.rating}★ only`, `শুধু ${filter.rating}★`)} <Icon name="x" size={14} className="shrink-0" />
            </button>
          )}
          <label className="ml-auto flex items-center gap-2 text-[14px] font-bold">
            {t("Sort", "সাজান")}
            <select value={filter.sort} onChange={(e) => apply({ ...filter, sort: e.target.value })} className="h-10 rounded-full border-2 border-blk-ink bg-white px-3 font-bold">
              <option value="recent">{t("Newest", "নতুন আগে")}</option>
              <option value="helpful">{t("Most helpful", "সবচেয়ে কাজের")}</option>
              <option value="high">{t("Highest rated", "বেশি রেটিং আগে")}</option>
              <option value="low">{t("Lowest rated", "কম রেটিং আগে")}</option>
            </select>
          </label>
        </div>

        {/* ---- list ---- */}
        <ul className={`mt-5 grid gap-4 transition-opacity duration-300 ${pending ? "opacity-50" : ""}`} aria-busy={pending}>
          {data.reviews.map((r, i) => (
            <ReviewCard key={r.id} r={r} index={i} onPhoto={(idx) => setLightbox({ photos: r.images.map((url) => ({ url, review_id: r.id, rating: r.rating, name: r.name })), index: idx })} />
          ))}
          {!data.reviews.length && !pending && (
            <li className="rounded-[28px] border-2 border-dashed border-blk-ink/30 p-10 text-center">
              <Icon name="chat" size={40} className="mx-auto text-blk-ink/70" />
              <p className="mt-2 text-[18px] font-black">{summary.count ? t("No reviews match this filter", "এই ফিল্টারে কোনো রিভিউ নেই") : t("No reviews yet", "এখনো কোনো রিভিউ নেই")}</p>
              <p className="text-[16px] text-blk-ink/70">{summary.count ? t("Try another filter.", "অন্য ফিল্টার দেখুন।") : t(`Bought ${productTitle}? Tell others what you think.`, `${productTitle} কিনেছেন? কেমন লাগল জানান।`)}</p>
            </li>
          )}
        </ul>
        {data.reviews.length < data.count && (
          <button onClick={() => load(filter, true)} disabled={pending} className="mt-5 h-12 w-full rounded-full border-2 border-blk-ink bg-white text-[16px] font-bold transition-all hover:-translate-y-0.5 hover:bg-blk-paper">
            {pending ? t("Loading…", "লোড হচ্ছে…") : t(`Show more reviews (${data.count - data.reviews.length})`, `আরও রিভিউ দেখুন (${data.count - data.reviews.length})`)}
          </button>
        )}
      </div>

      {writing && <ReviewForm productId={productId} productTitle={productTitle} onClose={() => setWriting(false)} />}
      {lightbox && <Lightbox {...lightbox} onClose={() => setLightbox(null)} onIndex={(index) => setLightbox({ ...lightbox, index })} />}
    </div>
  )
}

function ReviewCard({ r, index, onPhoto }: { r: Review; index: number; onPhoto: (i: number) => void }) {
  const t = useT()
  const [helpful, setHelpful] = useState(r.helpful)
  const [voted, setVoted] = useState(false)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    try { setVoted(JSON.parse(localStorage.getItem("kc_helpful") || "[]").includes(r.id)) } catch {}
  }, [r.id])
  const vote = async () => {
    if (voted) return
    setVoted(true)
    setHelpful((h) => h + 1)
    try { localStorage.setItem("kc_helpful", JSON.stringify([...JSON.parse(localStorage.getItem("kc_helpful") || "[]"), r.id].slice(-200))) } catch {}
    const n = await markHelpful(r.id)
    if (n !== null) setHelpful(n)
  }
  const long = (r.body || "").length > 280
  const initials = r.name.split(/\s+/).map((s) => s[0]).join("").slice(0, 2).toUpperCase()
  const colour = ["bg-blk-lime", "bg-blk-paper", "bg-blk-green text-white"][r.name.length % 3]

  return (
    <li className="rounded-[28px] border-2 border-blk-ink bg-white p-5 small:p-6 motion-safe:animate-kc-fade-up" style={{ animationDelay: `${index * 70}ms` }}>
      <div className="flex items-start gap-3">
        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-blk-ink ${colour} text-[16px] font-black`}>{initials}</span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-[16px] font-black">{r.name}</span>
            {r.verified && (
              <span className="inline-flex items-center gap-1 rounded-full bg-blk-green px-2 py-0.5 text-[12px] font-black uppercase tracking-wide text-white">
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" aria-hidden><path d="m5 12 5 5 9-10" /></svg>
                {t("Verified buyer", "ভেরিফাইড ক্রেতা")}
              </span>
            )}
            <span className="text-[14px] text-blk-ink/70">{ago(r.created_at, t)}</span>
          </div>
          <Stars value={r.rating} size={15} className="mt-1" />
        </div>
      </div>
      {r.title && <p className="mt-3 text-[16px] font-black">{r.title}</p>}
      {r.body && (
        <p className={`mt-1.5 whitespace-pre-line text-[16px] leading-relaxed text-blk-ink/85 ${long && !open ? "line-clamp-4" : ""}`}>{r.body}</p>
      )}
      {long && (
        <button onClick={() => setOpen((o) => !o)} className="mt-1 text-[14px] font-bold underline underline-offset-4">{open ? t("Show less", "কম দেখুন") : t("Read more", "আরও পড়ুন")}</button>
      )}
      {r.images.length > 0 && (
        <div className="mt-3 flex gap-2">
          {r.images.map((u, i) => (
            <button key={u} onClick={() => onPhoto(i)} className="h-20 w-20 overflow-hidden rounded-2xl border-2 border-blk-ink transition-transform hover:-rotate-2 hover:scale-105" aria-label={t(`Open photo ${i + 1}`, `ছবি ${i + 1} খুলুন`)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={u} alt="" loading="lazy" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
      {r.reply && (
        <div className="mt-4 rounded-2xl bg-blk-paper px-4 py-3">
          <p className="text-[14px] font-black text-blk-leaf">{t("Reply from KeenCares", "KeenCares-এর উত্তর")}</p>
          <p className="text-[16px]">{r.reply}</p>
        </div>
      )}
      <button onClick={vote} disabled={voted} className={`mt-4 inline-flex h-9 items-center gap-2 rounded-full border-2 px-3 text-[14px] font-bold transition-all ${voted ? "border-blk-green bg-blk-green/10 text-blk-leaf" : "border-blk-ink/20 hover:border-blk-ink"}`}>
        <span key={String(voted)} className={`inline-flex ${voted ? "motion-safe:animate-[kc-heart_.5s_ease-out]" : ""}`}><Icon name="thumb" size={16} filled={false} /></span>
        {t("Helpful", "কাজে লেগেছে")}{helpful ? ` (${helpful})` : ""}
      </button>
    </li>
  )
}

function Lightbox({ photos, index, onClose, onIndex }: { photos: ReviewPhoto[]; index: number; onClose: () => void; onIndex: (i: number) => void }) {
  const t = useT()
  const p = photos[index]
  const trap = useRef<HTMLDivElement>(null)
  useFocusTrap(trap)
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
      if (e.key === "ArrowRight") onIndex((index + 1) % photos.length)
      if (e.key === "ArrowLeft") onIndex((index - 1 + photos.length) % photos.length)
    }
    document.addEventListener("keydown", k)
    document.body.style.overflow = "hidden"
    return () => { document.removeEventListener("keydown", k); document.body.style.overflow = "" }
  }, [index, photos.length, onClose, onIndex])
  return (
    <div ref={trap} tabIndex={-1} role="dialog" aria-modal="true" aria-label={t("Customer photo", "ক্রেতার ছবি")} className="fixed inset-0 z-[80] flex flex-col items-center justify-center gap-4 bg-[#0A110D]/90 p-4 backdrop-blur-sm" onClick={onClose}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img key={p.url} src={p.url} alt={t(`Photo from ${p.name}`, `${p.name}-এর ছবি`)} className="max-h-[75vh] max-w-full rounded-[24px] border-2 border-white object-contain motion-safe:animate-kc-pop" onClick={(e) => e.stopPropagation()} />
      <p className="rounded-full bg-white px-4 py-1.5 text-[14px] font-bold">{p.rating}★ · {p.name} · {index + 1}/{photos.length}</p>
      <button onClick={onClose} className="absolute right-4 top-4 flex h-12 w-12 items-center justify-center rounded-full bg-white text-[24px] font-black" aria-label={t("Close", "বন্ধ করুন")}><Icon name="x" size={22} /></button>
      {photos.length > 1 && (
        <>
          <button onClick={(e) => { e.stopPropagation(); onIndex((index - 1 + photos.length) % photos.length) }} className="absolute left-3 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white text-[24px] font-black" aria-label={t("Previous photo", "আগের ছবি")}>‹</button>
          <button onClick={(e) => { e.stopPropagation(); onIndex((index + 1) % photos.length) }} className="absolute right-3 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white text-[24px] font-black" aria-label={t("Next photo", "পরের ছবি")}>›</button>
        </>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Phones: App Store-style summary, a short card scroller and a sheet. */

export function MobileReviews({ productId, productTitle, initial }: { productId: string; productTitle: string; initial: ReviewPage }) {
  const t = useT()
  const { summary } = initial
  const [data, setData] = useState(initial)
  const [pending, start] = useTransition()
  const [writing, setWriting] = useState(false)
  const [all, setAll] = useState(false)
  const [lightbox, setLightbox] = useState<{ photos: ReviewPhoto[]; index: number } | null>(null)
  const max = Math.max(1, ...Object.values(summary.histogram))
  const more = () =>
    start(async () => {
      const next = await getReviews(productId, { sort: "recent", limit: PAGE, offset: data.reviews.length }, true)
      setData((d) => ({ ...next, reviews: [...d.reviews, ...next.reviews] }))
    })
  const photoOf = (r: Review, idx: number) =>
    setLightbox({ photos: r.images.map((url) => ({ url, review_id: r.id, rating: r.rating, name: r.name })), index: idx })
  const write = () => {
    setAll(false)
    setWriting(true)
  }

  const summaryCard = (
    <div className="flex items-center gap-5 rounded-2xl bg-blk-paper px-4 py-3.5">
      <div className="shrink-0 text-center">
        <p className="kc-shout text-[44px] leading-none">{summary.count ? summary.average.toFixed(1) : "-"}</p>
        <p className="mt-1 text-[12px] text-blk-ink/70">{t("out of 5", "৫-এর মধ্যে")}</p>
      </div>
      <div className="min-w-0 flex-1">
        <ul className="grid gap-[3px]" aria-label={t("Rating breakdown", "রেটিংয়ের হিসাব")}>
          {[5, 4, 3, 2, 1].map((r) => {
            const n = summary.histogram[String(r) as "5"] || 0
            return (
              <li key={r} className="flex items-center gap-2 text-[12px] leading-none text-blk-ink/70">
                <span className="w-2 text-right tabular-nums">{r}</span>
                <span className="relative h-[5px] flex-1 overflow-hidden rounded-full bg-blk-ink/10">
                  <span className="absolute inset-y-0 left-0 rounded-full bg-blk-ink/70" style={{ width: `${(n / max) * 100}%` }} />
                </span>
              </li>
            )
          })}
        </ul>
        <p className="mt-1.5 text-right text-[12px] text-blk-ink/70">
          {t(`${summary.count} rating${summary.count === 1 ? "" : "s"}`, `${summary.count}টি রেটিং`)}
        </p>
      </div>
    </div>
  )

  return (
    <div>
      <div className="relative mb-3 text-center small:flex small:items-end small:justify-between small:gap-3 small:text-left">
        <h2 className={`kc-shout text-[32px] leading-[0.95] ${summary.count > 0 ? "px-16 small:px-0" : ""}`}>{t("Ratings & reviews", "রেটিং ও রিভিউ")}</h2>
        {summary.count > 0 && (
          <button type="button" onClick={() => setAll(true)} className="absolute -right-2 bottom-0 shrink-0 small:static small:-mr-2 rounded-lg px-2 py-1 text-[16px] font-semibold text-blk-leaf active:bg-blk-green/10">
            {t("See all", "সব দেখুন")}
          </button>
        )}
      </div>

      {summary.count > 0 ? (
        <>
          {summaryCard}
          <ul className="-mx-4 mt-3 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 no-scrollbar xsmall:-mx-6 xsmall:px-6">
            {initial.reviews.slice(0, 6).map((r) => (
              <li key={r.id} className="w-[85%] max-w-[340px] shrink-0 snap-start">
                <MobileReviewCard r={r} clamp onOpen={() => setAll(true)} onPhoto={(i) => photoOf(r, i)} />
              </li>
            ))}
          </ul>
        </>
      ) : (
        <div className="rounded-2xl bg-blk-paper px-4 py-6 text-center">
          <Stars value={0} size={20} className="mx-auto" />
          <p className="mt-2 text-[16px] font-bold">{t("No reviews yet", "এখনো কোনো রিভিউ নেই")}</p>
          <p className="text-[14px] text-blk-ink/70">{t(`Bought ${productTitle}? Tell others what you think.`, `${productTitle} কিনেছেন? কেমন লাগল জানান।`)}</p>
        </div>
      )}

      <button
        type="button"
        onClick={write}
        className="mt-3 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-blk-green/10 text-[16px] font-semibold text-blk-leaf transition-transform active:scale-[0.98]"
      >
        <Icon name="pencil" size={18} />
        {t("Write a review", "রিভিউ লিখুন")}
      </button>

      <Sheet
        open={all}
        onClose={() => setAll(false)}
        title={t("Reviews", "রিভিউ")}
        footer={
          <button type="button" onClick={write} className="flex h-[50px] w-full items-center justify-center gap-2 rounded-full bg-blk-green text-[16px] font-bold text-white active:scale-[0.98]">
            <Icon name="pencil" size={18} />
            {t("Write a review", "রিভিউ লিখুন")}
          </button>
        }
      >
        {summaryCard}
        <ul className={`mt-3 grid gap-3 transition-opacity ${pending ? "opacity-60" : ""}`} aria-busy={pending}>
          {data.reviews.map((r) => (
            <li key={r.id}>
              <MobileReviewCard r={r} onPhoto={(i) => photoOf(r, i)} />
            </li>
          ))}
        </ul>
        {data.reviews.length < data.count && (
          <button type="button" onClick={more} disabled={pending} className="mt-3 h-11 w-full rounded-full bg-blk-paper text-[16px] font-semibold active:bg-blk-ink/10">
            {pending ? t("Loading…", "লোড হচ্ছে…") : t(`Show more (${data.count - data.reviews.length})`, `আরও দেখুন (${data.count - data.reviews.length})`)}
          </button>
        )}
      </Sheet>

      {writing && <ReviewForm productId={productId} productTitle={productTitle} onClose={() => setWriting(false)} />}
      {lightbox && (
        <div className="relative z-[95]">
          <Lightbox {...lightbox} onClose={() => setLightbox(null)} onIndex={(index) => setLightbox({ ...lightbox, index })} />
        </div>
      )}
    </div>
  )
}

function MobileReviewCard({ r, clamp, onOpen, onPhoto }: { r: Review; clamp?: boolean; onOpen?: () => void; onPhoto: (i: number) => void }) {
  const t = useT()
  return (
    <article className="flex h-full flex-col rounded-2xl bg-blk-paper p-4">
      <button type="button" onClick={onOpen} disabled={!onOpen} className="block text-left disabled:cursor-auto">
        <div className="flex items-start justify-between gap-3">
          <p className="min-w-0 text-[16px] font-bold leading-snug line-clamp-1">{r.title || r.name}</p>
          <span className="shrink-0 pt-0.5 text-[12px] text-blk-ink/70">{ago(r.created_at, t)}</span>
        </div>
        <div className="mt-1 flex items-center gap-2 text-[14px] text-blk-ink/70">
          <Stars value={r.rating} size={13} />
          <span className="truncate">{r.name}</span>
          {r.verified && (
            <span className="inline-flex shrink-0 items-center gap-0.5 font-semibold text-blk-leaf">
              <Icon name="check" size={13} className="shrink-0" />
              {t("Verified", "ভেরিফাইড")}
            </span>
          )}
        </div>
        {r.body && <p className={`mt-2 whitespace-pre-line text-[16px] leading-snug text-blk-ink/85 ${clamp ? "line-clamp-4" : ""}`}>{r.body}</p>}
      </button>
      {r.images.length > 0 && (
        <div className="mt-3 flex gap-2">
          {r.images.slice(0, clamp ? 3 : 6).map((u, i) => (
            <button key={u} type="button" onClick={() => onPhoto(i)} className="h-14 w-14 overflow-hidden rounded-xl active:opacity-70" aria-label={t(`Open photo ${i + 1}`, `ছবি ${i + 1} খুলুন`)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={u} alt="" loading="lazy" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
      {r.reply && (
        <div className={`mt-3 border-l-2 border-blk-green pl-3 ${clamp ? "line-clamp-2" : ""}`}>
          <p className="text-[12px] font-semibold text-blk-leaf">{t("Reply from KeenCares", "KeenCares-এর উত্তর")}</p>
          <p className="text-[14px] text-blk-ink/80">{r.reply}</p>
        </div>
      )}
    </article>
  )
}
