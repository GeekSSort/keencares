import { Button, Text } from "@medusajs/ui"
import { Key } from "../../components/kc"
import { T, useT } from "../../lib/lang"
import { Trash } from "@medusajs/icons"
import { taka } from "../../lib/kc"
import { type Held, type Line, tap } from "./types"

type Props = { dropHeld: (h: Held) => unknown; held: Held[]; hold: () => void; lines: Line[]; openPayment: () => void; resume: (h: Held) => void; setLines: (v: Line[]) => void; step: 0 | 1 | 2; total: number; units: number }

export function SaleTotal({ dropHeld, held, hold, lines, openPayment, resume, setLines, step, total, units }: Props) {
  const tt = useT()
  return (
    <>
          {step === 0 && (
            <div className="space-y-3 border-t border-ui-border-base bg-ui-bg-subtle px-5 py-4">
              <div className="flex items-end justify-between">
                <Text size="small" className="tabular-nums text-ui-fg-subtle">{units ? `${units} ${tt(units === 1 ? "item" : "items", "টি পণ্য")}` : tt("Total", "মোট")}</Text>
                <p className="text-[40px] font-semibold leading-none tracking-tight tabular-nums text-ui-fg-base">{taka(total)}</p>
              </div>
              <button type="button" disabled={!lines.length} onClick={openPayment}
                className={`flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-[#00873F] text-[17px] font-semibold text-white hover:bg-[#006E33] disabled:bg-ui-bg-disabled disabled:text-ui-fg-disabled ${tap}`}>
                <T en="Take payment" bn="টাকা নিন" /> <Key>Enter</Key>
              </button>
              {!!lines.length && (
                <div className="flex gap-2">
                  <button type="button" onClick={hold} title={tt("Put this sale aside and serve the next customer", "এই বিক্রি সরিয়ে রেখে পরের ক্রেতাকে দিন")} className={`txt-compact-small flex-1 rounded-md py-1 text-ui-fg-subtle hover:text-ui-fg-base ${tap}`}><T en="Hold this sale" bn="এই বিক্রি ধরে রাখুন" /></button>
                  <button type="button" onClick={() => setLines([])} className={`txt-compact-small flex-1 rounded-md py-1 text-ui-fg-subtle hover:text-ui-fg-base ${tap}`}><T en="Cancel this sale" bn="এই বিক্রি বাতিল" /></button>
                </div>
              )}
              {held.map((h) => (
                <div key={h.id} className="flex items-center gap-2 rounded-xl bg-ui-tag-orange-bg px-3 py-2 tabular-nums">
                  <Text size="small" className="min-w-0 flex-1 truncate"><T en="On hold" bn="ধরে রাখা" /> · {new Date(h.at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })} · {h.lines.reduce((n, l) => n + l.quantity, 0)} <T en="items" bn="টি পণ্য" /> · {taka(h.lines.reduce((t, l) => t + l.price * l.quantity, 0))}</Text>
                  <Button size="small" onClick={() => resume(h)}><T en="Take back" bn="ফিরিয়ে আনুন" /></Button>
                  <Button size="small" variant="transparent" aria-label={tt("Delete this held sale", "ধরে রাখা বিক্রি মুছুন")} onClick={() => dropHeld(h)}><Trash /></Button>
                </div>
              ))}
            </div>
          )}
    </>
  )
}
