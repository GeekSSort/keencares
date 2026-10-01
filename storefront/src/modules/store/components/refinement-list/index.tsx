"use client"

import { usePathname, useRouter, useSearchParams } from "next/navigation"

import { SortOptions } from "./sort-products"

const SORTS: { value: SortOptions; label: string }[] = [
  { value: "created_at", label: "Newest first" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
]

export type FilterBrand = { handle: string; title: string }

type RefinementListProps = {
  sortBy: SortOptions
  /** brands (collections) that can be filtered on this page */
  brands?: FilterBrand[]
  /** handle of the brand currently selected */
  activeBrand?: string
  "data-testid"?: string
}

const group = "text-[12px] font-black uppercase tracking-[0.14em] text-blk-leaf"

/** Desktop filter panel: a sticky card in the shop's colour-block style. Phones use MobileSortBar. */
const RefinementList = ({ sortBy, brands = [], activeBrand, "data-testid": dataTestId }: RefinementListProps) => {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const update = (name: string, value?: string) => {
    const params = new URLSearchParams(searchParams)
    if (value) params.set(name, value)
    else params.delete(name)
    params.delete("page")
    router.push(`${pathname}?${params.toString()}`, { scroll: false })
  }
  const setSort = (value: SortOptions) => update("sortBy", value)
  const dirty = sortBy !== "created_at" || !!activeBrand
  const clear = () => {
    const params = new URLSearchParams(searchParams)
    ;["sortBy", "brand", "page"].forEach((k) => params.delete(k))
    router.push(`${pathname}${params.size ? `?${params}` : ""}`, { scroll: false })
  }

  return (
    <aside
      aria-label="Filter and sort"
      className="sticky top-[calc(var(--kc-head)+16px)] mb-8 max-h-[calc(100svh-var(--kc-head)-32px)] overflow-y-auto mr-8 hidden w-[264px] shrink-0 self-start rounded-[28px] border-2 border-blk-ink bg-white p-5 shadow-[4px_4px_0_rgb(var(--kc-shadow))] small:block"
      data-testid={dataTestId}
    >
      <div className="flex items-center justify-between">
        <h2 className="kc-shout text-[30px] leading-none">Filter</h2>
        {dirty && (
          <button type="button" onClick={clear} className="text-[13px] font-bold text-blk-leaf underline-offset-4 hover:underline">
            Clear
          </button>
        )}
      </div>

      <div className="mt-5">
        <p className={group}>Sort by</p>
        <div className="mt-2.5 grid gap-1.5" role="radiogroup">
          {SORTS.map((o) => {
            const on = o.value === sortBy
            return (
              <button
                key={o.value}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => !on && setSort(o.value)}
                className={`flex h-11 items-center gap-2.5 rounded-full border-2 px-3.5 text-left text-[14px] font-bold transition-colors ${
                  on ? "border-blk-ink bg-blk-ink text-white" : "border-transparent bg-blk-paper hover:border-blk-ink"
                }`}
              >
                <span aria-hidden className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 ${on ? "border-blk-lime" : "border-blk-ink/40"}`}>
                  {on && <span className="h-1.5 w-1.5 rounded-full bg-blk-lime" />}
                </span>
                {o.label}
              </button>
            )
          })}
        </div>
      </div>

      {brands.length > 1 && (
        <div className="mt-6 border-t-2 border-dashed border-blk-ink/15 pt-5">
          <p className={group}>Brand</p>
          <div className="mt-2.5 grid max-h-[280px] gap-1 overflow-y-auto pr-1" role="radiogroup">
            {[{ handle: "", title: "All brands" }, ...brands].map((b) => {
              const on = (activeBrand ?? "") === b.handle
              return (
                <button
                  key={b.handle || "all"}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => !on && update("brand", b.handle || undefined)}
                  className={`flex h-10 shrink-0 items-center rounded-full px-3.5 text-left text-[14px] font-semibold transition-colors ${on ? "bg-blk-lime text-blk-ink" : "hover:bg-blk-paper"}`}
                >
                  <span className="truncate">{b.title}</span>
                </button>
              )
            })}
          </div>
        </div>
      )}
    </aside>
  )
}

export default RefinementList
