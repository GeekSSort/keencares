import { Minus, Plus, ShoppingCart, Trash } from "@medusajs/icons"
import { T, useT } from "../../lib/lang"
import { Text } from "@medusajs/ui"
import { taka } from "../../lib/kc"
import { type Line, tap } from "./types"

type Props = { lines: Line[]; picking: boolean; setQty: (id: string, quantity: number) => void; step: 0 | 1 | 2 }

export function SaleLines({ lines, picking, setQty, step }: Props) {
  const tt = useT()
  return (
    <>
          {step < 2 && (
            <div className={`divide-y divide-dashed divide-ui-border-base overflow-y-auto px-5 ${picking ? "min-h-28 flex-1" : "max-h-28 flex-none"} ${step === 1 ? "max-md:hidden" : ""}`}>
              {!lines.length && (
                <div className="flex flex-col items-center gap-2 py-10 text-center">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-ui-bg-subtle text-ui-fg-muted"><ShoppingCart /></span>
                  <Text size="small" weight="plus"><T en="No items yet" bn="এখনো কোনো পণ্য নেই" /></Text>
                  <Text size="small" className="text-ui-fg-muted"><T en="Tap a product or scan a barcode." bn="পণ্যে চাপুন অথবা বারকোড স্ক্যান করুন।" /></Text>
                </div>
              )}
              {lines.map((l) => (
                <div key={l.variant_id} className="flex items-center gap-3 py-3">
                  <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-white shadow-borders-base">{l.thumbnail && <img src={l.thumbnail} alt="" className="h-full w-full object-contain" />}</div>
                  <div className="min-w-0 flex-1">
                    <p className="txt-compact-small-plus line-clamp-2 text-ui-fg-base">{l.title}{l.variant_title ? ` · ${l.variant_title}` : ""}</p>
                    <p className="txt-compact-xsmall tabular-nums text-ui-fg-muted">{picking ? `${taka(l.price)} ${tt("each", "প্রতিটি")}` : `${l.quantity} × ${taka(l.price)}`}{picking && l.available !== null && l.quantity >= l.available ? <span className="text-ui-tag-orange-text">{tt(` · all ${l.available} in stock`, ` · স্টকের সব ${l.available}টি`)}</span> : null}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className="txt-compact-small-plus tabular-nums text-ui-fg-base">{taka(l.price * l.quantity)}</span>
                    {picking && (
                      <div className="flex items-center rounded-full bg-ui-bg-subtle">
                        <button type="button" aria-label={l.quantity > 1 ? tt(`One fewer ${l.title}`, `${l.title} একটি কম`) : tt(`Remove ${l.title}`, `${l.title} বাদ দিন`)} onClick={() => setQty(l.variant_id, l.quantity - 1)} className={`flex h-8 w-8 items-center justify-center rounded-full hover:bg-ui-bg-subtle-hover ${tap}`}>{l.quantity > 1 ? <Minus /> : <Trash />}</button>
                        <span className="txt-compact-small-plus w-6 text-center tabular-nums">{l.quantity}</span>
                        <button type="button" aria-label={tt(`One more ${l.title}`, `${l.title} আরও একটি`)} disabled={l.available !== null && l.quantity >= l.available} onClick={() => setQty(l.variant_id, l.quantity + 1)} className={`flex h-8 w-8 items-center justify-center rounded-full hover:bg-ui-bg-subtle-hover disabled:opacity-40 ${tap}`}><Plus /></button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
    </>
  )
}
