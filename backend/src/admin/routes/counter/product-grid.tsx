import { Empty, LoadError } from "../../components/kc"
import { Skeleton } from "@medusajs/ui"
import { taka } from "../../lib/kc"
import { useT } from "../../lib/lang"
import { type Item, type Line, TINTS, tap } from "./types"
import { Photo, StockPill } from "./photo"
import { PinButton } from "./quick-keys"
import { Stepper } from "./sale-lines"

type Props = { add: (item: Item) => void; backToGrid: () => void; grid: { isError: boolean; isLoading: boolean; isPlaceholderData: boolean; refetch: () => unknown; data?: { items: Item[]; count?: number; more?: boolean } }; items: Item[]; lines: Line[]; link: { isPending: boolean; mutate: (item: Item) => void }; picking: boolean; search: string; tileKeys: (e: React.KeyboardEvent<HTMLDivElement>) => void; unknown: string; view: "grid" | "list"; pins: string[]; togglePin: (item: Item) => void; touch?: boolean; setQty?: (id: string, quantity: number) => void }

export function ProductGrid({ add, backToGrid, grid, items, lines, link, search, tileKeys, unknown, view, pins, togglePin, touch = false, setQty }: Props) {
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
            <div id="kc-tiles" onKeyDown={tileKeys} className={`${view === "list" ? "flex flex-col gap-1.5" : touch ? "grid grid-cols-[repeat(auto-fill,minmax(168px,1fr))] gap-4" : "grid grid-cols-[repeat(auto-fill,minmax(128px,1fr))] gap-3"} p-5 ${grid.isPlaceholderData ? "opacity-60" : ""}`}>
              {items.map((item, n) => {
                const line = lines.find((l) => l.variant_id === item.variant_id)
                const inSale = line?.quantity
                const out = item.available !== null && item.available <= 0
                const stepOn = touch && view === "grid" && !!line && !!setQty
                const pin = <PinButton pinned={pins.includes(item.variant_id)} title={item.title} onToggle={() => togglePin(item)} />
                return (
                  <div key={item.variant_id} className={view === "list" ? "group/tile flex items-center gap-1.5" : "group/tile relative flex flex-col"}>
                  <button type="button" data-tile disabled={(out && !unknown) || link.isPending}
                    aria-label={tt(`${unknown ? "Use this barcode for" : "Add"} ${item.title}, ${taka(item.price)}${item.available === null ? "" : `, ${item.available} in stock`}`, `${item.title}, ${taka(item.price)}${item.available === null ? "" : `, স্টকে ${item.available}টি`}: ${unknown ? "এই বারকোড দিন" : "যোগ করুন"}`)}
                    onClick={() => { if (unknown) return link.mutate(item); add(item); if (search) backToGrid() }}
                    className={view === "list"
                      ? `flex min-w-0 flex-1 items-center gap-3 rounded-xl bg-ui-bg-base px-3 py-2 text-left ${tap} hover:bg-ui-bg-subtle-hover ${inSale ? "shadow-[0_0_0_2px_#00873F]" : "shadow-borders-base"}`
                      : `group relative flex w-full flex-1 flex-col overflow-hidden rounded-xl bg-ui-bg-base text-left ${tap} hover:-translate-y-0.5 hover:shadow-elevation-card-hover disabled:translate-y-0 ${inSale ? "shadow-[0_0_0_2px_#00873F]" : "shadow-borders-base"}`}>
                    {view === "list" ? (<>
                      <div className={`h-10 w-10 shrink-0 overflow-hidden rounded-lg ${out ? "opacity-50" : ""}`} style={{ background: TINTS[n % TINTS.length] }}>{item.thumbnail && <Photo src={item.thumbnail} />}</div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className={`txt-compact-small-plus line-clamp-2 md:line-clamp-1 text-ui-fg-base ${out ? "opacity-50" : ""}`} title={item.title}>{item.title}{item.variant_title ? ` · ${item.variant_title}` : ""}</p>
                        {item.available !== null && <StockPill available={item.available} />}
                      </div>
                      {!!inSale && <span className="txt-compact-small-plus flex h-6 min-w-6 items-center justify-center rounded-full bg-[#00873F] px-1.5 tabular-nums text-white">×{inSale}</span>}
                      <span className={`w-20 shrink-0 text-right text-[16px] font-semibold tabular-nums text-ui-fg-base ${out ? "opacity-50" : ""}`}>{taka(item.price)}</span>
                    </>) : (<>
                    {/* the photo sits in a pale well, as on the website; multiply blends its white background into the tint */}
                    <div className="relative aspect-square w-full overflow-hidden" style={{ background: TINTS[n % TINTS.length] }}>
                      {item.thumbnail && <div className={`h-full w-full ${out ? "opacity-50" : ""}`}><Photo src={item.thumbnail} /></div>}
                      {inSale && !stepOn && <span className="txt-compact-small-plus absolute right-2 top-2 flex h-7 min-w-7 items-center justify-center rounded-full bg-[#00873F] px-2 tabular-nums text-white">×{inSale}</span>}
                      {item.available !== null && <span className="absolute left-2 top-2"><StockPill available={item.available} /></span>}
                    </div>
                    <div className="flex flex-1 flex-col gap-1.5 p-2.5">
                      <p className={`txt-compact-xsmall-plus line-clamp-3 min-h-[3lh] text-ui-fg-base ${out ? "opacity-50" : ""}`} title={item.title}>{item.title}{item.variant_title ? ` · ${item.variant_title}` : ""}</p>
                      <div className="mt-auto flex items-baseline justify-between gap-2 tabular-nums">
                        <span className={`text-[16px] font-semibold leading-none text-ui-fg-base ${out ? "opacity-50" : ""}`}>{taka(item.price)}</span>
                      </div>
                    </div>
                    </>)}
                  </button>
                  {/* the pin sits beside the tile (a button cannot hold another): at the end of a list row, on the photo's lower left in the grid */}
                  {view === "list" ? pin : !stepOn && <div className="pointer-events-none absolute inset-x-0 top-0 aspect-square"><span className="pointer-events-auto absolute bottom-2 left-2">{pin}</span></div>}
                  {/* a tablet: once the product is in the bag, a big − / + sits on its photo (tapping the tile itself adds one) */}
                  {stepOn && <div className="pointer-events-none absolute inset-x-0 top-0 flex aspect-square items-end justify-center pb-2"><div className="pointer-events-auto rounded-full bg-ui-bg-base shadow-elevation-card-rest"><Stepper line={line!} setQty={setQty!} big /></div></div>}
                  </div>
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
