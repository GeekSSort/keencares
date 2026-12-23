import { PinTack, PinTackSolid } from "@medusajs/icons"
import { taka } from "../../lib/kc"
import { useT } from "../../lib/lang"
import { Photo } from "./photo"
import { type Item, type Line, tap } from "./types"

/**
 * Quick keys (from SortPi's express lane): the products this till sells most without a barcode, or reaches for all day,
 * pinned once and then one tap away above the products, whatever category or search is open. Kept on this computer.
 */
export function QuickKeys({ items, add, lines }: { items: Item[]; add: (item: Item) => void; lines: Line[] }) {
  const tt = useT()
  if (!items.length) return null
  return (
    <div role="group" aria-label={tt("Quick keys", "দ্রুত বোতাম")} className="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
      <span className="flex shrink-0 items-center text-ui-fg-muted" title={tt("Pinned products", "পিন করা পণ্য")}><PinTackSolid /></span>
      {items.map((item) => {
        const out = item.available !== null && item.available <= 0
        const inSale = lines.find((l) => l.variant_id === item.variant_id)?.quantity
        return (
          <button key={item.variant_id} type="button" disabled={out} onClick={() => add(item)}
            aria-label={tt(`Add ${item.title}, ${taka(item.price)}`, `${item.title}, ${taka(item.price)}: যোগ করুন`)}
            className={`flex h-11 max-w-[220px] shrink-0 items-center gap-2 rounded-xl bg-ui-bg-base pl-1 pr-3 text-left ${tap} hover:bg-ui-bg-subtle-hover disabled:opacity-50 ${inSale ? "shadow-[0_0_0_2px_#00873F]" : "shadow-borders-base"}`}>
            <span className="h-9 w-9 shrink-0 overflow-hidden rounded-lg bg-white">{item.thumbnail && <Photo src={item.thumbnail} />}</span>
            <span className="min-w-0">
              <span className="txt-compact-xsmall-plus block truncate text-ui-fg-base">{item.title}{item.variant_title ? ` · ${item.variant_title}` : ""}</span>
              <span className="txt-compact-xsmall block tabular-nums text-ui-fg-subtle">{taka(item.price)}{inSale ? ` · ×${inSale}` : ""}{out ? ` · ${tt("out of stock", "স্টক শেষ")}` : ""}</span>
            </span>
          </button>
        )
      })}
    </div>
  )
}

/** The pin on a product tile: pins it as a quick key, or takes it off. Shown on hover on a computer; always on a touch screen. */
export function PinButton({ pinned, title, onToggle, className = "" }: { pinned: boolean; title: string; onToggle: () => void; className?: string }) {
  const tt = useT()
  return (
    <button type="button" aria-pressed={pinned} onClick={onToggle}
      aria-label={pinned ? tt(`Take ${title} off the quick keys`, `${title} দ্রুত বোতাম থেকে সরান`) : tt(`Pin ${title} as a quick key`, `${title} দ্রুত বোতামে পিন করুন`)}
      title={pinned ? tt("Pinned as a quick key (tap to unpin)", "দ্রুত বোতামে পিন করা (সরাতে চাপুন)") : tt("Pin as a quick key", "দ্রুত বোতামে পিন করুন")}
      className={`flex h-8 w-8 items-center justify-center rounded-full transition-opacity ${tap} ${pinned
        ? "bg-[#00873F] text-white opacity-100"
        : "bg-ui-bg-base text-ui-fg-subtle shadow-borders-base opacity-0 group-hover/tile:opacity-100 focus-visible:opacity-100 [@media(pointer:coarse)]:opacity-70"} ${className}`}>
      {pinned ? <PinTackSolid /> : <PinTack />}
    </button>
  )
}
