"use client"

import { useT } from "@lib/i18n/client"
import { activeCount, counts as countAll, matches, NO_FILTER, priceCeiling, sortItems, WINTER_TYPES, type WinterFilter, type WinterItem, type WinterSort, type WinterType } from "@lib/util/winter"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Sheet from "@modules/mobile/sheet"
import { useMemo, useState } from "react"
import { WinterCard, WinterRow } from "./card"
import { CATALOG_GLYPHS, FallingGlyph } from "./glyph"
import { SheetBody, Sidebar, taka } from "./filters"

const PER_PAGE = 8
const PHONE_STEP = 24

const X = ({ size = 14 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden>
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
)

/**
 * The winter products (Figma "Product catalog"): on computers the Filter Products card beside the results, with grid or list,
 * sort, the filters in use as chips and eight products a page; on phones a sticky bar with the count, Filter and Sort, a
 * three-across grid and the filters in a bottom sheet. Everything works on the products the page loaded, so it is instant.
 */
export default function WinterCatalog({ items, initialType }: { items: WinterItem[]; initialType?: WinterType }) {
  const t = useT()
  const start: WinterFilter = initialType ? { ...NO_FILTER, types: [initialType] } : NO_FILTER
  const [applied, setApplied] = useState<WinterFilter>(start)
  const [draft, setDraft] = useState<WinterFilter>(start)
  const [sort, setSort] = useState<WinterSort>("new")
  const [view, setView] = useState<"grid" | "list">("grid")
  const [page, setPage] = useState(0)
  const [shown, setShown] = useState(PHONE_STEP)
  const [sheet, setSheet] = useState<"filter" | "sort" | null>(null)

  const counts = useMemo(() => countAll(items), [items])
  const ceiling = useMemo(() => priceCeiling(items), [items])
  const list = useMemo(() => sortItems(items.filter((i) => matches(i, applied)), sort), [items, applied, sort])
  const draftTotal = useMemo(() => items.filter((i) => matches(i, draft)).length, [items, draft])

  const apply = (f: WinterFilter) => {
    setApplied(f)
    setDraft(f)
    setPage(0)
    setShown(PHONE_STEP)
  }
  const pages = Math.max(1, Math.ceil(list.length / PER_PAGE))
  const from = page * PER_PAGE
  const SORTS: { v: WinterSort; label: string }[] = [
    { v: "new", label: t("Newest First", "নতুন আগে") },
    { v: "price_asc", label: t("Price: Low to High", "দাম: কম থেকে বেশি") },
    { v: "price_desc", label: t("Price: High to Low", "দাম: বেশি থেকে কম") },
  ]

  // the filters in use, each with a way to take it off
  const chips: { key: string; label: string; off: () => void }[] = [
    ...applied.types.map((k) => {
      const x = WINTER_TYPES.find((w) => w.key === k)!
      return { key: k, label: t(x.en, x.bn), off: () => apply({ ...applied, types: applied.types.filter((v) => v !== k) }) }
    }),
    ...applied.brands.map((h) => ({ key: h, label: counts.brands.find((b) => b.handle === h)?.title ?? h, off: () => apply({ ...applied, brands: applied.brands.filter((v) => v !== h) }) })),
    ...(applied.min > 0 || applied.max != null ? [{ key: "price", label: `${taka(applied.min)} – ${taka(applied.max ?? ceiling)}`, off: () => apply({ ...applied, min: 0, max: null }) }] : []),
    ...(applied.inStock ? [{ key: "stock", label: t("In stock", "স্টকে আছে"), off: () => apply({ ...applied, inStock: false }) }] : []),
  ]
  const n = activeCount(applied)

  const empty = (
    <div className="col-span-full rounded-2xl bg-white p-8 text-center text-[16px] text-[#0b2545] small:border small:border-[#d6e7f2]">
      {t("No winter products match these filters.", "এই ফিল্টারে কোনো শীতের পণ্য নেই।")}{" "}
      <button type="button" onClick={() => apply(NO_FILTER)} className="font-semibold text-[#2b86cf] underline underline-offset-2">
        {t("Clear filters", "ফিল্টার মুছুন")}
      </button>
    </div>
  )

  return (
    <div id="catalog" className="relative scroll-mt-32 max-small:bg-[#edf3f8]">
      {/* snow falling through the whole product area, behind the cards */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        {CATALOG_GLYPHS.map((g, i) => (
          <FallingGlyph key={i} g={g} i={i} />
        ))}
      </div>
      {/* phones: the sticky bar (Figma "Filter & sort bar") */}
      <div className="sticky top-[var(--kc-head,0px)] z-30 flex items-center gap-2 border-b border-[#d6e7f2] bg-white px-2.5 py-1.5 small:hidden">
        <p className="mr-auto text-[14px] font-bold text-[#0b2545]">{t(`${list.length} products`, `${list.length}টি পণ্য`)}</p>
        <button type="button" onClick={() => setSheet("filter")} className="inline-flex h-9 items-center gap-1.5 rounded-full border-[1.5px] border-[#0b2545] bg-white pl-3 pr-2 text-[14px] font-semibold text-[#0b2545]">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" />
            <circle cx="16" cy="6" r="2" />
            <circle cx="10" cy="12" r="2" />
            <circle cx="18" cy="18" r="2" />
          </svg>
          {t("Filter", "ফিল্টার")}
          {n > 0 ? <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#9fdcff] px-1 text-[12px] font-bold">{n}</span> : <span className="w-1" />}
        </button>
        <button type="button" onClick={() => setSheet("sort")} className="inline-flex h-9 items-center gap-1.5 rounded-full border-[1.5px] border-[#0b2545] bg-white px-3 text-[14px] font-semibold text-[#0b2545]">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4" />
          </svg>
          {t("Sort", "সাজান")}
        </button>
      </div>

      <div className="relative max-small:px-1.5 max-small:pb-8 max-small:pt-1.5 small:content-container small:grid small:grid-cols-[288px_minmax(0,1fr)] small:items-start small:gap-6 small:pb-16 small:pt-9">
        <div className="hidden small:block">
          <Sidebar draft={draft} set={setDraft} counts={counts} ceiling={ceiling} onApply={() => apply(draft)} onClear={() => apply(NO_FILTER)} />
        </div>

        <div className="min-w-0">
          {/* computers: title, count, grid / list and sort */}
          <div className="hidden items-center justify-between gap-4 border-b border-[#d6e7f2] pb-3 small:flex">
            <div>
              <h2 className="text-[28px] font-bold leading-9 text-[#0b2545]">{t("Winter Care", "শীতের যত্ন")}</h2>
              <p className="text-[16px] text-[#0b2545]">
                {list.length
                  ? t(`Showing ${from + 1}–${Math.min(from + PER_PAGE, list.length)} of ${list.length} products`, `${list.length}টির মধ্যে ${from + 1}–${Math.min(from + PER_PAGE, list.length)}`)
                  : t("No products", "কোনো পণ্য নেই")}
              </p>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex gap-3" role="group" aria-label={t("View", "দেখার ধরন")}>
                {(["grid", "list"] as const).map((v) => (
                  <button key={v} type="button" aria-pressed={view === v} aria-label={v === "grid" ? t("Grid view", "গ্রিড") : t("List view", "তালিকা")} onClick={() => setView(v)} className={`flex h-[42px] w-14 items-center justify-center rounded-[9px] text-[#0b2545] ${view === v ? "bg-[#9fdcff]" : "border border-[#d6e7f2] bg-white hover:bg-[#f4faff]"}`}>
                    {v === "grid" ? (
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><rect x="4" y="4" width="6.5" height="6.5" rx="1.5" /><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" /><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" /><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" /></svg>
                    ) : (
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" /></svg>
                    )}
                  </button>
                ))}
              </div>
              <label className="flex items-center gap-3 text-[16px] text-[#0b2545]">
                {t("Sort by:", "সাজান:")}
                <span className="relative">
                  <select value={sort} onChange={(e) => { setSort(e.target.value as WinterSort); setPage(0) }} className="h-[42px] w-[200px] cursor-pointer appearance-none rounded-lg border border-[#c7c7c7] bg-white pl-4 pr-10 text-[16px] font-medium text-[#0b2545] outline-none focus:ring-2 focus:ring-[#9fdcff]">
                    {SORTS.map((s) => (
                      <option key={s.v} value={s.v}>{s.label}</option>
                    ))}
                  </select>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"><path d="m6 9 6 6 6-6" /></svg>
                </span>
              </label>
            </div>
          </div>

          {/* computers: the filters in use */}
          <div className="hidden flex-wrap gap-2.5 pt-4 small:flex">
            <LocalizedClientLink href="/store" className="inline-flex h-[37px] items-center gap-2 rounded-full bg-[#e1f2fd] px-[18px] text-[16px] font-semibold text-[#0b2545] hover:bg-[#cfe9fb]" title={t("See every product", "সব পণ্য দেখুন")}>
              {t("Winter Care", "শীতের যত্ন")} <X />
            </LocalizedClientLink>
            {chips.map((c) => (
              <button key={c.key} type="button" onClick={c.off} className="inline-flex h-[37px] items-center gap-2 rounded-full bg-[#e1f2fd] px-[18px] text-[16px] font-semibold text-[#0b2545] hover:bg-[#cfe9fb]">
                {c.label} <X />
              </button>
            ))}
          </div>

          {/* the products: one list, each item shown on the computer's page and/or within the phone's first `shown` */}
          {view === "list" ? (
            <>
              <ul className="hidden flex-col gap-3 pt-4 small:flex">
                {list.length ? list.slice(from, from + PER_PAGE).map((i) => <li key={i.id}><WinterRow item={i} /></li>) : empty}
              </ul>
              <ul className="grid grid-cols-3 gap-1.5 small:hidden">
                {list.slice(0, shown).map((i, k) => <li key={i.id}><WinterCard item={i} eager={k < 6} /></li>)}
              </ul>
            </>
          ) : (
            <ul className="grid grid-cols-3 gap-1.5 small:gap-x-[18px] small:gap-y-7 small:pt-4 medium:grid-cols-4">
              {list.length
                ? list.map((i, k) => (
                    <li key={i.id} className={`${k >= from && k < from + PER_PAGE ? "" : "small:hidden"} ${k < shown ? "" : "max-small:hidden"}`}>
                      <WinterCard item={i} eager={k < 6} />
                    </li>
                  ))
                : empty}
            </ul>
          )}

          {/* phones: more, or the end of the list */}
          <div className="pt-6 text-center small:hidden">
            {list.length > shown ? (
              <button type="button" onClick={() => setShown((s) => s + PHONE_STEP)} className="h-11 rounded-full border-[1.5px] border-[#0b2545] bg-white px-6 text-[14px] font-semibold text-[#0b2545]">
                {t("Show more", "আরও দেখুন")}
              </button>
            ) : list.length ? (
              <p className="text-[12px] text-[#4d6680]">{t(`That's all ${list.length} winter products`, `এই ${list.length}টিই শীতের পণ্য`)}</p>
            ) : null}
          </div>

          {/* computers: pages */}
          {pages > 1 && (
            <nav aria-label={t("Pages", "পাতা")} className="hidden items-center justify-center gap-3.5 pt-8 small:flex">
              <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)} aria-label={t("Previous page", "আগের পাতা")} className="flex h-11 w-11 items-center justify-center rounded-full border border-[#b8b8b8] text-[#0b2545] disabled:opacity-40">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="m15 18-6-6 6-6" /></svg>
              </button>
              {Array.from({ length: pages }, (_, p) => (
                <button key={p} type="button" onClick={() => setPage(p)} aria-current={p === page ? "page" : undefined} className={`flex h-11 w-11 items-center justify-center rounded-full text-[18px] font-semibold ${p === page ? "bg-[#0e3a66] text-white" : "text-[#0b2545] hover:bg-[#e1f2fd]"}`}>
                  {p + 1}
                </button>
              ))}
              <button type="button" disabled={page === pages - 1} onClick={() => setPage(page + 1)} aria-label={t("Next page", "পরের পাতা")} className="flex h-11 w-11 items-center justify-center rounded-full border border-[#10251a] text-[#0b2545] disabled:opacity-40">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="m9 18 6-6-6-6" /></svg>
              </button>
            </nav>
          )}
        </div>
      </div>

      <Sheet
        open={sheet === "filter"}
        onClose={() => { setDraft(applied); setSheet(null) }}
        title={t("Filters", "ফিল্টার")}
        footer={
          <div className="flex gap-2.5">
            <button type="button" onClick={() => setDraft(NO_FILTER)} className="h-[52px] w-24 shrink-0 rounded-xl border-[1.5px] border-[#0b2545] text-[16px] font-semibold text-[#0b2545]">
              {t("Clear all", "সব মুছুন")}
            </button>
            <button type="button" onClick={() => { apply(draft); setSheet(null) }} className="h-[52px] flex-1 rounded-xl bg-[#0b2545] text-[16px] font-semibold text-white">
              {t(`Show ${draftTotal} products`, `${draftTotal}টি পণ্য দেখুন`)}
            </button>
          </div>
        }
      >
        <SheetBody draft={draft} set={setDraft} counts={counts} ceiling={ceiling} />
      </Sheet>

      <Sheet open={sheet === "sort"} onClose={() => setSheet(null)} title={t("Sort", "সাজান")}>
        <ul className="pb-2">
          {SORTS.map((s) => (
            <li key={s.v}>
              <button type="button" onClick={() => { setSort(s.v); setSheet(null) }} aria-pressed={sort === s.v} className="flex min-h-[52px] w-full items-center justify-between border-b border-[#d6e7f2] text-left text-[16px] font-semibold text-[#0b2545]">
                {s.label}
                {sort === s.v && (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m5 12 5 5 9-10" /></svg>
                )}
              </button>
            </li>
          ))}
        </ul>
      </Sheet>
    </div>
  )
}
