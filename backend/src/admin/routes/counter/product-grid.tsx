import { Empty, LoadError } from "../../components/kc"
import { Plus } from "@medusajs/icons"
import { Skeleton } from "@medusajs/ui"
import { taka } from "../../lib/kc"
import { useT } from "../../lib/lang"
import { type Item, type Line, TINTS, tap } from "./types"
import { Photo, StockPill } from "./photo"

type Props = { add: (item: Item) => void; backToGrid: () => void; grid: { isError: boolean; isLoading: boolean; isPlaceholderData: boolean; refetch: () => unknown; data?: { items: Item[]; count?: number; more?: boolean } }; items: Item[]; lines: Line[]; link: { isPending: boolean; mutate: (item: Item) => void }; picking: boolean; search: string; tileKeys: (e: React.KeyboardEvent<HTMLDivElement>) => void; unknown: string; view: "grid" | "list" }

export function ProductGrid({ add, backToGrid, grid, items, lines, link, picking, search, tileKeys, unknown, view }: Props) {
  const tt = useT()
  return (
    <>
          {grid.isError ? (
            <LoadError what={tt("products", "পণ্য")} onRetry={() => grid.refetch()} />
          ) : grid.isLoading ? (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(128px,1fr))] gap-3 p-5">{Array.from({ length: 12 }, (_, i) => <Skeleton key={i} className="h-56 rounded-xl" />)}</div>
          ) : !items.length ? (
            <Empty title={search ? tt("No product found", "কোনো পণ্য পাওয়া যায়নি") : tt("No products in this category", "এই ক্যাটাগরিতে কোনো পণ্য নেই")} hint={search ? tt("Check the spelling, or try a shorter word such as the brand.", "বানান দেখুন, অথবা ছোট শব্দ দিয়ে খুঁজুন, যেমন ব্র্যান্ডের নাম।") : undefined} />
          ) : (
            <div id="kc-tiles" onKeyDown={tileKeys} className={`${view === "list" ? "flex flex-col gap-1.5" : "grid grid-cols-[repeat(auto-fill,minmax(128px,1fr))] gap-3"} p-5 ${grid.isPlaceholderData ? "opacity-60" : ""}`}>
              {items.map((item, n) => {
                const inSale = lines.find((l) => l.variant_id === item.variant_id)?.quantity
                const out = item.available !== null && item.available <= 0
                return (
                  <button key={item.variant_id} type="button" disabled={(out && !unknown) || link.isPending || !picking}
                    aria-label={tt(`${unknown ? "Use this barcode for" : "Add"} ${item.title}, ${taka(item.price)}${item.available === null ? "" : `, ${item.available} in stock`}`, `${item.title}, ${taka(item.price)}${item.available === null ? "" : `, স্টকে ${item.available}টি`}: ${unknown ? "এই বারকোড দিন" : "যোগ করুন"}`)}
                    onClick={() => { if (unknown) return link.mutate(item); add(item); if (search) backToGrid() }}
                    className={view === "list"
                      ? `flex items-center gap-3 rounded-xl bg-ui-bg-base px-3 py-2 text-left ${tap} hover:bg-ui-bg-subtle-hover ${inSale ? "shadow-[0_0_0_2px_#00873F]" : "shadow-borders-base"}`
                      : `group relative flex flex-col overflow-hidden rounded-xl bg-ui-bg-base text-left ${tap} hover:-translate-y-0.5 hover:shadow-elevation-card-hover disabled:translate-y-0 ${inSale ? "shadow-[0_0_0_2px_#00873F]" : "shadow-borders-base"}`}>
                    {view === "list" ? (<>
                      <div className={`h-10 w-10 shrink-0 overflow-hidden rounded-lg ${out ? "opacity-50" : ""}`} style={{ background: TINTS[n % TINTS.length] }}>{item.thumbnail && <Photo src={item.thumbnail} />}</div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className={`txt-compact-small-plus line-clamp-2 md:line-clamp-1 text-ui-fg-base ${out ? "opacity-50" : ""}`} title={item.title}>{item.title}{item.variant_title ? ` · ${item.variant_title}` : ""}</p>
                        <StockPill available={item.available} />
                      </div>
                      {!!inSale && <span className="txt-compact-small-plus flex h-6 min-w-6 items-center justify-center rounded-full bg-[#00873F] px-1.5 tabular-nums text-white">×{inSale}</span>}
                      <span className={`w-20 shrink-0 text-right text-[16px] font-semibold tabular-nums text-ui-fg-base ${out ? "opacity-50" : ""}`}>{taka(item.price)}</span>
                    </>) : (<>
                    {/* the photo sits in a pale well, as on the website; multiply blends its white background into the tint */}
                    <div className="relative aspect-square w-full overflow-hidden" style={{ background: TINTS[n % TINTS.length] }}>
                      {item.thumbnail && <div className={`h-full w-full ${out ? "opacity-50" : ""}`}><Photo src={item.thumbnail} /></div>}
                      {inSale
                        ? <span className="txt-compact-small-plus absolute right-2 top-2 flex h-7 min-w-7 items-center justify-center rounded-full bg-[#00873F] px-2 tabular-nums text-white">×{inSale}</span>
                        : !out && <span className="absolute bottom-2 right-2 flex h-8 w-8 items-center justify-center rounded-full bg-[#10201A] text-white opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"><Plus /></span>}
                      {item.available !== null && <span className="absolute left-2 top-2"><StockPill available={item.available} /></span>}
                    </div>
                    <div className="flex flex-1 flex-col gap-1.5 p-2.5">
                      <p className={`txt-compact-xsmall-plus line-clamp-3 min-h-[3.6em] text-ui-fg-base ${out ? "opacity-50" : ""}`} title={item.title}>{item.title}{item.variant_title ? ` · ${item.variant_title}` : ""}</p>
                      <div className="mt-auto flex items-baseline justify-between gap-2 tabular-nums">
                        <span className={`text-[16px] font-semibold leading-none text-ui-fg-base ${out ? "opacity-50" : ""}`}>{taka(item.price)}</span>
                        {item.available === null && <StockPill available={null} />}
                      </div>
                    </div>
                    </>)}
                  </button>
                )
              })}
            </div>
          )}
          {search && !grid.isError && !grid.isLoading && grid.data?.more && (
        <p className="px-5 pb-4 text-sm text-ui-fg-subtle">{tt("Showing the first 8 products. Type more of the name to narrow the list.", "প্রথম ৮টি পণ্য দেখানো হচ্ছে। তালিকা ছোট করতে নামের আরও অংশ লিখুন।")}</p>
      )}
</>
  )
}
