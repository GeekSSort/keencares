"use client"

import { useT } from "@lib/i18n/client"
import { publicPath } from "@lib/util/country-path"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { useParams, useRouter } from "next/navigation"
import { useMemo, useState } from "react"
import { ArrowRight, CardData, chip, H2, HomeCard, OUTLINE, SECTION, WRAP } from "../home-ui"

type Sort = "popular" | "new" | "price_asc" | "price_desc"
const PAGE = 10

/**
 * "All products" (Figma frame of that name): a search box and a sort menu beside the heading, category chips, then the products
 * ten at a time. It works on the products the page already loaded (the newest ones, in best-seller order for "Popular"), so
 * filtering is instant; Enter in the search box, or running out of products, goes on to the full shop.
 */
export default function AllProducts({ cards, categories, total }: { cards: CardData[]; categories: { handle: string; name: string }[]; total: number }) {
  // a chip may be a design group (Figma: Skin & Beauty, Hair...) rather than a shop category: it then filters here and the shop link stays /store
  const t = useT()
  const router = useRouter()
  const { countryCode } = useParams() as { countryCode: string }
  const [q, setQ] = useState("")
  const [cat, setCat] = useState<string | null>(null)
  const [sort, setSort] = useState<Sort>("popular")
  const [shown, setShown] = useState(PAGE)

  const list = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean)
    const hit = cards.filter((c) => (!cat || c.categories.includes(cat)) && words.every((w) => c.title.toLowerCase().includes(w)))
    const by: Record<Sort, (a: CardData, z: CardData) => number> = {
      popular: () => 0,
      new: (a, z) => z.created - a.created,
      price_asc: (a, z) => a.priceNumber - z.priceNumber,
      price_desc: (a, z) => z.priceNumber - a.priceNumber,
    }
    return sort === "popular" ? hit : [...hit].sort(by[sort])
  }, [cards, q, cat, sort])

  const reset = () => setShown(PAGE)
  const SORTS: { v: Sort; label: string }[] = [
    { v: "popular", label: t("Sort: Popular", "সাজান: জনপ্রিয়") },
    { v: "new", label: t("Sort: Newest", "সাজান: নতুন") },
    { v: "price_asc", label: t("Sort: Price, low to high", "সাজান: দাম কম থেকে বেশি") },
    { v: "price_desc", label: t("Sort: Price, high to low", "সাজান: দাম বেশি থেকে কম") },
  ]
  const SHORT: Record<Sort, string> = { popular: t("Popular", "জনপ্রিয়"), new: t("Newest", "নতুন"), price_asc: t("Price ↑", "দাম ↑"), price_desc: t("Price ↓", "দাম ↓") }
  // the shop page's own sort names, for "see everything"
  const storeSort: Record<Sort, string> = { popular: "", new: "created_at", price_asc: "price_asc", price_desc: "price_desc" }
  const storeHref = (() => {
    const params = new URLSearchParams()
    if (q.trim()) params.set("q", q.trim())
    if (storeSort[sort]) params.set("sortBy", storeSort[sort])
    const qs = params.toString()
    return `/store${qs ? `?${qs}` : ""}`
  })()
  const more = list.length > shown
  // the page holds the newest products only; with nothing left to show here, the rest are in the shop
  const rest = !more && (cards.length <= total || q.trim() !== "")

  return (
    <section className={SECTION} aria-label={t("All products", "সব পণ্য")}>
      <div className={WRAP}>
        <div className="flex flex-col gap-4 small:flex-row small:items-center small:justify-between">
          <h2 className={H2}>{t("All products", "সব পণ্য")}</h2>
          {/* one row everywhere; on phones the sort is a short pill ("Popular") so the search box keeps most of the width */}
          <div className="flex gap-2 small:gap-3">
            <form
              role="search"
              className="flex h-11 min-w-0 flex-1 items-center gap-2.5 rounded-full border-[1.5px] border-[#1a2b21] bg-white px-4 small:h-[51px] small:px-[18px] focus-within:ring-2 focus-within:ring-[#0f3a22]/30 small:w-[249px] small:flex-none"
              onSubmit={(e) => {
                e.preventDefault()
                if (q.trim()) router.push(publicPath(countryCode, `/store?q=${encodeURIComponent(q.trim())}`))
              }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden className="shrink-0">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
              <input
                type="search"
                value={q}
                onChange={(e) => { setQ(e.target.value); reset() }}
                placeholder={t("Search products", "পণ্য খুঁজুন")}
                aria-label={t("Search products", "পণ্য খুঁজুন")}
                className="w-full min-w-0 bg-transparent text-[16px] leading-6 small:text-[17px] text-[#10261a] outline-none placeholder:text-[#8a938d] [&::-webkit-search-cancel-button]:hidden"
              />
            </form>
            <label className="relative flex h-11 shrink-0 items-center rounded-full max-small:gap-1.5 max-small:px-3.5 small:h-[51px] border-[1.5px] border-[#1a2b21] bg-white focus-within:ring-2 focus-within:ring-[#0f3a22]/30">
              <span className="sr-only">{t("Sort products", "পণ্য সাজান")}</span>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden className="shrink-0 small:hidden">
                <path d="M4 7h16M7 12h10M10 17h4" />
              </svg>
              <span aria-hidden className="text-[14px] font-semibold leading-6 text-[#10261a] small:hidden">{SHORT[sort]}</span>
              <select
                value={sort}
                onChange={(e) => { setSort(e.target.value as Sort); reset() }}
                className="h-full w-full cursor-pointer appearance-none rounded-full bg-transparent max-small:absolute max-small:inset-0 max-small:opacity-0 pl-4 pr-11 text-[15px] font-semibold leading-6 text-[#10261a] outline-none small:pl-5 small:pr-12 small:text-[17px]"
              >
                {SORTS.map((s) => (
                  <option key={s.v} value={s.v}>{s.label}</option>
                ))}
              </select>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="pointer-events-none shrink-0 small:absolute small:right-4">
                <path d="m6 9 6 6 6-6" />
              </svg>
            </label>
          </div>
        </div>

        <div role="group" aria-label={t("Categories", "ক্যাটাগরি")} className="no-scrollbar mt-4 flex flex-wrap gap-2 small:mt-6 small:gap-2.5 small:overflow-x-auto">
          {[{ handle: null as string | null, name: t("All", "সব") }, ...categories].map((c) => (
            <button key={c.handle ?? "all"} type="button" aria-pressed={cat === c.handle} onClick={() => { setCat(c.handle); reset() }} className={`${chip(cat === c.handle)} max-small:h-9 max-small:grow max-small:justify-center max-small:px-3.5`}>
              {c.name}
            </button>
          ))}
        </div>

        {list.length ? (
          <ul className="mt-4 grid grid-cols-2 gap-3 xsmall:grid-cols-3 small:mt-6 small:grid-cols-5 small:gap-6" aria-live="polite">
            {list.slice(0, shown).map((c) => (
              <li key={c.id} className="flex">
                <HomeCard card={c} soldOutLabel={t("Sold out", "স্টক শেষ")} addLabel={t("Add to bag", "ব্যাগে যোগ করুন")} viewLabel={t("View", "দেখুন")} offLabel={t("OFF", "ছাড়")} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-6 rounded-3xl bg-[#f3f6f1] p-8 text-center text-[17px]" aria-live="polite">
            {t("No products match here.", "এখানে মিলছে না।")}{" "}
            <LocalizedClientLink href={storeHref} className="font-semibold underline underline-offset-4">{t("Search the whole shop", "পুরো শপে খুঁজুন")}</LocalizedClientLink>
          </p>
        )}

        {(more || (rest && list.length > 0)) && (
          <div className="mt-6 flex justify-center">
            {more ? (
              <button type="button" onClick={() => setShown((n) => n + PAGE)} className={OUTLINE}>
                {t("Load more products", "আরও পণ্য দেখুন")} <ArrowRight />
              </button>
            ) : (
              <LocalizedClientLink href={storeHref} className={OUTLINE}>
                {t("Load more products", "আরও পণ্য দেখুন")} <ArrowRight />
              </LocalizedClientLink>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
