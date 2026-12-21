import { Minus, Plus, ShoppingCart, Trash } from "@medusajs/icons"
import { T, useT } from "../../lib/lang"
import { Text } from "@medusajs/ui"
import { useEffect, useRef } from "react"
import { taka } from "../../lib/kc"
import { type Line, LOW, tap } from "./types"
import { StatusText } from "../../components/color-code"

/**
 * Says the product just added to a screen reader. On screen its row in the bag is lit up and scrolled into view; a big
 * "Just added" card above the bag showed the same line twice, so it was taken off (the customer screen still shows one).
 */
export function JustAdded({ line }: { line: Line | undefined }) {
  const tt = useT()
  return <p role="status" aria-live="polite" className="sr-only">{line ? tt(`${line.title}, ${line.quantity} in the bag`, `${line.title}, ব্যাগে ${line.quantity}টি`) : ""}</p>
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
const MONTHS_BN = ["জানু", "ফেব্রু", "মার্চ", "এপ্রি", "মে", "জুন", "জুলা", "আগ", "সেপ্টে", "অক্টো", "নভে", "ডিসে"]

/**
 * What the cashier should know about a line before the customer walks off with it: how many are on the shelf (counted
 * products only; orange when few are left, or when the bag takes them all) and a date that has passed or is close.
 * The date is the oldest delivery still on the shelf (the shop sells the oldest first), so it says "check the pack":
 * the one in hand may be newer. A warning, never a refusal.
 */
export function LineNotes({ line, className = "" }: { line: Line; className?: string }) {
  const tt = useT()
  const e = line.expiry
  const month = e ? (() => { const [y, m] = e.month.split("-").map(Number); return tt(`${MONTHS[m - 1]} ${y}`, `${MONTHS_BN[m - 1]} ${y}`) })() : ""
  const a = line.available
  const all = a !== null && line.quantity >= a
  if (a === null && !e) return null
  return (
    <span className={`txt-compact-xsmall-plus flex flex-wrap gap-x-2 gap-y-0.5 tabular-nums ${className}`}>
      {a !== null && <StatusText status={all || a <= LOW ? "warn" : "ok"} className={all || a <= LOW ? "text-ui-fg-base" : "text-ui-fg-muted"}>{all ? tt(`All ${a} in stock`, `স্টকের সব ${a}টি`) : tt(`${a} in stock`, `স্টকে ${a}টি`)}</StatusText>}
      {e && <StatusText status={e.state === "expired" ? "bad" : "warn"} className={e.state === "expired" ? "text-ui-fg-error" : "text-ui-fg-base"}>{e.state === "expired" ? tt(`Expired ${month}: check the pack`, `মেয়াদ শেষ ${month}: প্যাকেট দেখুন`) : tt(`Expires ${month}`, `মেয়াদ ${month} পর্যন্ত`)}</StatusText>}
    </span>
  )
}

/** − quantity + for one line (the bin instead of − on the last piece). `big` for a touch screen and the express lane. */
export function Stepper({ line, setQty, big = false }: { line: Line; setQty: (id: string, quantity: number) => void; big?: boolean }) {
  const tt = useT()
  const size = big ? "h-12 w-12" : "h-8 w-8"
  return (
    <div className="flex items-center rounded-full bg-ui-bg-subtle">
      <button type="button" aria-label={line.quantity > 1 ? tt(`One fewer ${line.title}`, `${line.title} একটি কম`) : tt(`Remove ${line.title}`, `${line.title} বাদ দিন`)} onClick={() => setQty(line.variant_id, line.quantity - 1)} className={`flex ${size} items-center justify-center rounded-full hover:bg-ui-bg-subtle-hover ${tap}`}>{line.quantity > 1 ? <Minus /> : <Trash />}</button>
      <span className={`text-center tabular-nums ${big ? "w-10 text-[20px] font-semibold" : "txt-compact-small-plus w-6"}`}>{line.quantity}</span>
      <button type="button" aria-label={tt(`One more ${line.title}`, `${line.title} আরও একটি`)} disabled={line.available !== null && line.quantity >= line.available} onClick={() => setQty(line.variant_id, line.quantity + 1)} className={`flex ${size} items-center justify-center rounded-full hover:bg-ui-bg-subtle-hover disabled:opacity-40 ${tap}`}><Plus /></button>
    </div>
  )
}

/** A long bag scrolls to the line that just changed, so nothing is ever added out of sight. */
export function useScrollToLast(last: string | null, lastAt: number) {
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => { if (last) list.current?.querySelector<HTMLElement>(`[data-line="${CSS.escape(last)}"]`)?.scrollIntoView({ block: "nearest" }) }, [last, lastAt])
  return list
}

export const NoItems = ({ scanner = false }: { scanner?: boolean }) => (
  <div className="flex flex-col items-center gap-2 py-10 text-center">
    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-ui-bg-subtle text-ui-fg-muted"><ShoppingCart /></span>
    <Text size="small" weight="plus"><T en="No items yet" bn="এখনো কোনো পণ্য নেই" /></Text>
    <Text size="small" className="text-ui-fg-muted">{scanner ? <T en="Scan the first product, or type its name." bn="প্রথম পণ্যটি স্ক্যান করুন, অথবা নাম লিখুন।" /> : <T en="Tap a product or scan a barcode." bn="পণ্যে চাপুন অথবা বারকোড স্ক্যান করুন।" />}</Text>
  </div>
)

type Props = { lines: Line[]; picking: boolean; setQty: (id: string, quantity: number) => void; step: 0 | 1; last: string | null; lastAt: number; big?: boolean }

/** The bag in the sale panel (the photos and touch layouts; express and the spreadsheet show the bag on the left instead). */
export function SaleLines({ lines, picking, setQty, step, last, lastAt, big = false }: Props) {
  const tt = useT()
  const list = useScrollToLast(last, lastAt)
  return (
    <>
          <JustAdded line={picking ? lines.find((l) => l.variant_id === last) : undefined} />
          <div ref={list} className={`divide-y divide-dashed divide-ui-border-base overflow-y-auto px-5 ${picking ? "min-h-28 flex-1" : "max-h-28 flex-none"} ${step === 1 ? "max-md:hidden" : ""}`}>
              {!lines.length && <NoItems />}
              {lines.map((l) => (
                <div key={l.variant_id} data-line={l.variant_id} className={`flex items-center gap-3 py-3 ${picking && l.variant_id === last ? "-mx-5 bg-ui-tag-green-bg/40 px-5" : ""}`}>
                  <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-white shadow-borders-base">{l.thumbnail && <img src={l.thumbnail} alt="" className="h-full w-full object-contain" />}</div>
                  <div className="min-w-0 flex-1">
                    <p className="txt-compact-small-plus line-clamp-2 text-ui-fg-base">{l.title}{l.variant_title ? ` · ${l.variant_title}` : ""}</p>
                    <p className="txt-compact-xsmall tabular-nums text-ui-fg-muted">{picking ? `${taka(l.price)} ${tt("each", "প্রতিটি")}` : `${l.quantity} × ${taka(l.price)}`}</p>
                    <LineNotes line={l} />
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className="txt-compact-small-plus tabular-nums text-ui-fg-base">{taka(l.price * l.quantity)}</span>
                    {picking && <Stepper line={l} setQty={setQty} big={big} />}
                  </div>
                </div>
              ))}
          </div>
    </>
  )
}
