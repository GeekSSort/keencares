"use client"

import { useT } from "@lib/i18n/client"
import { activeCount, counts as countAll, matches, NO_FILTER, priceCeiling, sortItems, taka, type CatalogFilter, type CatalogItem, type CatalogSort, type Kind } from "@lib/util/catalog"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Sheet from "@modules/mobile/sheet"
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react"
import { CatalogCard, CatalogRow, CatalogStub } from "./card"
import { SheetBody, Sidebar } from "./filters"
import { Icon } from "@modules/common/icons/kc-icons"

/** phones add this many products each time "Show more" is tapped; computers show every product (no page numbers anywhere) */
const PHONE_STEP = 24
/** computers draw this many cards with the page, and this many more each time the shopper comes near the ones not drawn yet (`CatalogStub`) */
const DRAW_STEP = 24

const X = ({ size = 14 }: { size?: number }) => (
  <Icon name="x" size={size} />
)

/**
 * `kc-light` on the wrapper: the `--cat-*` colours are fixed (a dark ink on pale soft/white surfaces), so the catalogue is a light
 * island in dark mode like the colour blocks are (with its own pale page colour behind it); without it `bg-white` turned dark and left dark text on it.
 *
 * The product catalogue every category-style page shares (Figma "Product catalog", first drawn for the Winter page): on computers the
 * Filter Products card beside the results, with grid or list, sort, the filters in use as chips and every matching product in one
 * list (no page numbers); on phones a sticky bar with the count, Filter and Sort, a three-across grid and the filters in a bottom
 * sheet. Everything works on the products the page loaded, so it is instant.
 *
 * What a page decides: its `theme` (the `--cat-*` colours: Winter is blue, a category takes its own colour), its `kinds` (a "Product
 * type" filter, or none), the words in `text` (already translated by the page), and an optional `backdrop` drawn behind the cards.
 */
export type CatalogText = {
  /** the heading above the results, and the first chip */
  title: string
  /** where the first chip goes (it takes the title filter off, i.e. shows everything) and its hint */
  crumbHref: string
  crumbHint: string
  /** shown when no product matches */
  empty: string
  /** the end of a phone's list; {n} is the count */
  done: string
}

export default function Catalog({
  items,
  kinds = [],
  initialTypes = [],
  initialBrands = [],
  initialSort = "new",
  text,
  theme,
  backdrop,
  testId,
  listId,
  mark = false,
}: {
  items: CatalogItem[]
  kinds?: Kind[]
  initialTypes?: string[]
  initialBrands?: string[]
  initialSort?: CatalogSort
  text: CatalogText
  theme: CSSProperties
  backdrop?: ReactNode
  testId?: string
  /** the list's id in the analytics (plan 8.6): cat_<handle>, offer_<handle>, winter */
  listId?: string
  /** the KeenCares logo in a corner of each card's photo (admin Shop settings; `getDisplay().photo_mark` on the server page) */
  mark?: boolean
}) {
  const t = useT()
  const start: CatalogFilter = initialTypes.length || initialBrands.length ? { ...NO_FILTER, types: initialTypes, brands: initialBrands } : NO_FILTER
  const [applied, setApplied] = useState<CatalogFilter>(start)
  const [draft, setDraft] = useState<CatalogFilter>(start)
  const [sort, setSort] = useState<CatalogSort>(initialSort)
  const [view, setView] = useState<"grid" | "list">("grid")
  const [shown, setShown] = useState(PHONE_STEP)
  const [drawn, setDrawn] = useState(DRAW_STEP)
  const grid = useRef<HTMLUListElement>(null)
  const [sheet, setSheet] = useState<"filter" | "sort" | null>(null)

  const counts = useMemo(() => countAll(items, kinds), [items, kinds])
  const ceiling = useMemo(() => priceCeiling(items), [items])
  const list = useMemo(() => sortItems(items.filter((i) => matches(i, applied)), sort), [items, applied, sort])
  const draftTotal = useMemo(() => items.filter((i) => matches(i, draft)).length, [items, draft])

  // turn the plain links into cards two screens before they are reached; on a phone they are hidden, so nothing happens there
  useEffect(() => {
    const far = grid.current?.querySelectorAll<HTMLElement>("[data-far]")
    if (!far?.length) return
    const io = new IntersectionObserver(
      (entries) => {
        const last = Math.max(-1, ...entries.filter((e) => e.isIntersecting).map((e) => Number((e.target as HTMLElement).dataset.far)))
        if (last >= 0) setDrawn((d) => Math.max(d, last + DRAW_STEP))
      },
      { rootMargin: "1600px 0px" }
    )
    far.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [drawn, shown, list, view])

  const apply = (f: CatalogFilter) => {
    setApplied(f)
    setDraft(f)
    setShown(PHONE_STEP)
  }
  const SORTS: { v: CatalogSort; label: string }[] = [
    // the page's own order is offered only by a page that has one (an offer page)
    ...(initialSort === "picked" ? [{ v: "picked" as const, label: t("Featured", "বাছাই করা") }] : []),
    { v: "new", label: t("Newest First", "নতুন আগে") },
    { v: "price_asc", label: t("Price: Low to High", "দাম: কম থেকে বেশি") },
    { v: "price_desc", label: t("Price: High to Low", "দাম: বেশি থেকে কম") },
  ]

  // the filters in use, each with a way to take it off
  const chips: { key: string; label: string; off: () => void }[] = [
    ...applied.types.map((k) => {
      const x = kinds.find((w) => w.key === k) ?? { key: k, en: k, bn: k }
      return { key: k, label: t(x.en, x.bn), off: () => apply({ ...applied, types: applied.types.filter((v) => v !== k) }) }
    }),
    ...applied.brands.map((h) => ({ key: h, label: counts.brands.find((b) => b.handle === h)?.title ?? h, off: () => apply({ ...applied, brands: applied.brands.filter((v) => v !== h) }) })),
    ...(applied.min > 0 || applied.max != null ? [{ key: "price", label: `${taka(applied.min)} – ${taka(applied.max ?? ceiling)}`, off: () => apply({ ...applied, min: 0, max: null }) }] : []),
    ...(applied.inStock ? [{ key: "stock", label: t("In stock", "স্টকে আছে"), off: () => apply({ ...applied, inStock: false }) }] : []),
  ]
  const n = activeCount(applied)

  const empty = (
    <div className="col-span-full rounded-2xl bg-white p-8 text-center text-[16px] text-[color:var(--cat-ink)] small:border small:border-[color:var(--cat-line)]">
      {text.empty}{" "}
      <button type="button" onClick={() => apply(NO_FILTER)} className="font-semibold text-[color:var(--cat-link)] underline underline-offset-2">
        {t("Clear filters", "ফিল্টার মুছুন")}
      </button>
    </div>
  )

  return (
    <div id="catalog" data-testid={testId} data-track-list={listId} data-track-list-name={listId} style={theme} className="kc-light relative scroll-mt-32 max-small:bg-[color:var(--cat-page)] dark:bg-[color:var(--cat-page)]">
      {/* a page's own picture behind the cards (Winter: snow falling through the whole product area) */}
      {backdrop && (
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          {backdrop}
        </div>
      )}
      {/* phones: the sticky bar (Figma "Filter & sort bar") */}
      <div className="sticky landshort:static top-[var(--kc-head,0px)] z-30 flex items-center gap-2 border-b border-[color:var(--cat-line)] bg-white px-2.5 py-1.5 small:hidden">
        <p className="mr-auto text-[14px] font-bold text-[color:var(--cat-ink)]">{t(`${list.length} products`, `${list.length}টি পণ্য`)}</p>
        <button type="button" onClick={() => setSheet("filter")} className="inline-flex h-11 items-center gap-1.5 rounded-full border-[1.5px] border-[color:var(--cat-ink)] bg-white pl-3 pr-2 text-[14px] font-semibold text-[color:var(--cat-ink)]">
          <Icon name="sliders" size={18} />
          {t("Filter", "ফিল্টার")}
          {n > 0 ? <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[color:var(--cat-accent)] px-1 text-[12px] font-bold text-[color:var(--cat-on-accent,var(--cat-ink))]">{n}</span> : <span className="w-1" />}
        </button>
        <button type="button" onClick={() => setSheet("sort")} className="inline-flex h-11 items-center gap-1.5 rounded-full border-[1.5px] border-[color:var(--cat-ink)] bg-white px-3 text-[14px] font-semibold text-[color:var(--cat-ink)]">
          <Icon name="sort" size={18} />
          {t("Sort", "সাজান")}
        </button>
      </div>

      <div className="relative max-small:px-1.5 max-small:pb-8 max-small:pt-1.5 small:content-container small:grid small:grid-cols-[288px_minmax(0,1fr)] small:items-start small:gap-6 small:pb-16 small:pt-9">
        <div className="hidden small:block">
          <Sidebar draft={draft} set={setDraft} counts={counts} ceiling={ceiling} onApply={() => apply(draft)} onClear={() => apply(NO_FILTER)} />
        </div>

        <div className="min-w-0">
          {/* computers: title, count, grid / list and sort */}
          <div className="hidden items-center justify-between gap-4 border-b border-[color:var(--cat-line)] pb-3 small:flex">
            <div>
              <h2 className="text-[28px] font-bold leading-9 text-[color:var(--cat-ink)]">{text.title}</h2>
              <p className="text-[16px] text-[color:var(--cat-ink)]">
                {list.length
                  ? t(`Showing ${list.length} ${list.length === 1 ? "product" : "products"}`, `${list.length}টি পণ্য`)
                  : t("No products", "কোনো পণ্য নেই")}
              </p>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex gap-3" role="group" aria-label={t("View", "দেখার ধরন")}>
                {(["grid", "list"] as const).map((v) => (
                  <button key={v} type="button" aria-pressed={view === v} aria-label={v === "grid" ? t("Grid view", "গ্রিড") : t("List view", "তালিকা")} onClick={() => setView(v)} className={`flex h-[42px] w-14 items-center justify-center rounded-[9px] ${view === v ? "bg-[color:var(--cat-accent)] text-[color:var(--cat-on-accent,var(--cat-ink))]" : "border border-[color:var(--cat-line)] bg-white text-[color:var(--cat-ink)] hover:bg-[color:var(--cat-hover)]"}`}>
                    {v === "grid" ? (
                      <Icon name="grid" size={24} />
                    ) : (
                      <Icon name="list" size={24} />
                    )}
                  </button>
                ))}
              </div>
              <label className="flex items-center gap-3 text-[16px] text-[color:var(--cat-ink)]">
                {t("Sort by:", "সাজান:")}
                <span className="relative">
                  <select value={sort} onChange={(e) => setSort(e.target.value as CatalogSort)} className="h-[42px] w-[200px] cursor-pointer appearance-none rounded-lg border border-[color:var(--cat-frame)] bg-white pl-4 pr-10 text-[16px] font-medium text-[color:var(--cat-ink)] outline-none focus:ring-2 focus:ring-[color:var(--cat-accent)]">
                    {SORTS.map((s) => (
                      <option key={s.v} value={s.v}>{s.label}</option>
                    ))}
                  </select>
                  <Icon name="down" size={20} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
                </span>
              </label>
            </div>
          </div>

          {/* computers: the filters in use */}
          <div className="hidden flex-wrap gap-2.5 pt-4 small:flex">
            <LocalizedClientLink href={text.crumbHref} className="inline-flex h-[37px] items-center gap-2 rounded-full bg-[color:var(--cat-soft)] px-[18px] text-[16px] font-semibold text-[color:var(--cat-ink)] hover:bg-[color:var(--cat-soft-hover)]" title={text.crumbHint}>
              {text.title} <X />
            </LocalizedClientLink>
            {chips.map((c) => (
              <button key={c.key} type="button" onClick={c.off} className="inline-flex h-[37px] items-center gap-2 rounded-full bg-[color:var(--cat-soft)] px-[18px] text-[16px] font-semibold text-[color:var(--cat-ink)] hover:bg-[color:var(--cat-soft-hover)]">
                {c.label} <X />
              </button>
            ))}
          </div>

          {/* the products: one list; computers show all of it, phones the first `shown` */}
          {view === "list" ? (
            <>
              <ul className="hidden flex-col gap-3 pt-4 small:flex">
                {list.length ? list.map((i) => <li key={i.id}><CatalogRow item={i} /></li>) : empty}
              </ul>
              <ul className="grid grid-cols-3 gap-1.5 small:hidden">
                {list.slice(0, shown).map((i, k) => <li key={i.id}><CatalogCard item={i} eager={k < 6} first={k < 2} mark={mark} /></li>)}
              </ul>
            </>
          ) : (
            <ul ref={grid} className="grid grid-cols-3 gap-1.5 small:gap-x-[18px] small:gap-y-7 small:pt-4 medium:grid-cols-4">
              {list.length
                ? list.map((i, k) => {
                    const near = k < Math.max(drawn, shown)
                    return (
                      <li key={i.id} className={k < shown ? "" : "max-small:hidden"} data-far={near ? undefined : k}>
                        {near ? <CatalogCard item={i} eager={k < 6} first={k < 2} mark={mark} /> : <CatalogStub item={i} />}
                      </li>
                    )
                  })
                : empty}
            </ul>
          )}

          {/* phones: more, or the end of the list */}
          <div className="pt-6 text-center small:hidden">
            {list.length > shown ? (
              <button type="button" onClick={() => setShown((s) => s + PHONE_STEP)} className="h-11 rounded-full border-[1.5px] border-[color:var(--cat-ink)] bg-white px-6 text-[14px] font-semibold text-[color:var(--cat-ink)]">
                {t("Show more", "আরও দেখুন")}
              </button>
            ) : list.length ? (
              <p className="text-[12px] text-[color:var(--cat-muted)]">{text.done.replace("{n}", String(list.length))}</p>
            ) : null}
          </div>

        </div>
      </div>

      {/* the sheets are drawn in <body>, outside #catalog: they get the page's colours themselves (`kc-cat` for dark mode) */}
      <Sheet
        open={sheet === "filter"}
        style={theme}
        className="kc-cat"
        onClose={() => { setDraft(applied); setSheet(null) }}
        title={t("Filters", "ফিল্টার")}
        footer={
          <div className="flex gap-2.5">
            <button type="button" onClick={() => setDraft(NO_FILTER)} className="h-[52px] w-24 shrink-0 rounded-xl border-[1.5px] border-[color:var(--cat-ink)] text-[16px] font-semibold text-[color:var(--cat-ink)]">
              {t("Clear all", "সব মুছুন")}
            </button>
            <button type="button" onClick={() => { apply(draft); setSheet(null) }} className="h-[52px] flex-1 rounded-xl bg-[color:var(--cat-ink)] text-[16px] font-semibold text-[color:var(--cat-on-ink,#fff)]">
              {t(`Show ${draftTotal} products`, `${draftTotal}টি পণ্য দেখুন`)}
            </button>
          </div>
        }
      >
        <SheetBody draft={draft} set={setDraft} counts={counts} ceiling={ceiling} />
      </Sheet>

      <Sheet open={sheet === "sort"} onClose={() => setSheet(null)} title={t("Sort", "সাজান")} style={theme} className="kc-cat">
        <ul className="pb-2">
          {SORTS.map((s) => (
            <li key={s.v}>
              <button type="button" onClick={() => { setSort(s.v); setSheet(null) }} aria-pressed={sort === s.v} className="flex min-h-[52px] w-full items-center justify-between border-b border-[color:var(--cat-line)] text-left text-[16px] font-semibold text-[color:var(--cat-ink)]">
                {s.label}
                {sort === s.v && (
                  <Icon name="check" size={20} />
                )}
              </button>
            </li>
          ))}
        </ul>
      </Sheet>
    </div>
  )
}
