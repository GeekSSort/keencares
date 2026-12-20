import { Trash } from "@medusajs/icons"
import { useEffect, useState } from "react"
import { digitsOnly } from "../../lib/digits"
import { taka } from "../../lib/kc"
import { T, useT } from "../../lib/lang"
import { JustAdded, LineNotes, NoItems, Stepper, useScrollToLast } from "./sale-lines"
import { type Line, tap } from "./types"

type Props = { lines: Line[]; setQty: (id: string, quantity: number) => void; last: string | null; lastAt: number; done: () => void }

/** Express layout: the bag as big rows a queue can read from across the counter; the product just added is lit up. */
export function BagRows({ lines, setQty, last, lastAt }: Props) {
  const tt = useT()
  const list = useScrollToLast(last, lastAt)
  return (
    <div className="flex flex-col gap-3 p-5">
      <JustAdded line={lines.find((l) => l.variant_id === last)} />
      <div ref={list} className="divide-y divide-ui-border-base rounded-xl shadow-borders-base">
        {!lines.length && <NoItems scanner />}
        {lines.map((l, n) => (
          <div key={l.variant_id} data-line={l.variant_id} className={`flex items-center gap-4 px-4 py-3 ${l.variant_id === last ? "bg-ui-tag-green-bg/40" : ""}`}>
            <span className="w-6 shrink-0 text-right tabular-nums text-ui-fg-muted">{n + 1}</span>
            <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-white shadow-borders-base">{l.thumbnail && <img src={l.thumbnail} alt="" className="h-full w-full object-contain" />}</div>
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-[17px] font-medium leading-snug text-ui-fg-base">{l.title}{l.variant_title ? ` · ${l.variant_title}` : ""}</p>
              <p className="txt-compact-small tabular-nums text-ui-fg-muted">{taka(l.price)} {tt("each", "প্রতিটি")}</p>
              <LineNotes line={l} />
            </div>
            <Stepper line={l} setQty={setQty} big />
            <span className="w-28 shrink-0 text-right text-[20px] font-semibold tabular-nums text-ui-fg-base">{taka(l.price * l.quantity)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

/** A quantity typed into the spreadsheet: kept as text while typed (an emptied box is not 0 yet), saved on Enter or on leaving the box. */
function QtyCell({ line, setQty, done }: { line: Line; setQty: Props["setQty"]; done: () => void }) {
  const tt = useT()
  const [text, setText] = useState(String(line.quantity))
  useEffect(() => setText(String(line.quantity)), [line.quantity])
  const commit = () => {
    const n = Number(text)
    if (text === "" || !Number.isInteger(n)) return setText(String(line.quantity))
    if (n !== line.quantity) setQty(line.variant_id, n) // 0 takes the line out; more than the shelf is capped by setQty
  }
  return (
    <input value={text} inputMode="numeric" aria-label={tt(`Quantity of ${line.title}`, `${line.title} কয়টি`)} onFocus={(e) => e.target.select()}
      onChange={(e) => setText(digitsOnly(e.target.value).slice(0, 3))} onBlur={commit}
      onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); commit(); done() } else if (e.key === "Escape") { setText(String(line.quantity)); done() } }}
      className="h-9 w-16 rounded-md bg-ui-bg-field text-center tabular-nums shadow-borders-base outline-hidden focus:shadow-borders-interactive-with-active" />
  )
}

/** Spreadsheet layout: the bag as a numbered table, the quantity typed straight into its row (Enter goes back to the scan box). */
export function BagSheet({ lines, setQty, last, lastAt, done }: Props) {
  const tt = useT()
  const list = useScrollToLast(last, lastAt)
  const th = "txt-compact-xsmall-plus px-3 py-2 text-left uppercase tracking-wide text-ui-fg-muted"
  return (
    <div ref={list} className="p-5">
      <table className="w-full table-fixed border-collapse overflow-hidden rounded-xl text-[15px] shadow-borders-base">
        <colgroup><col className="w-10" /><col className="w-36" /><col /><col className="w-24" /><col className="w-28" /><col className="w-28" /><col className="w-12" /></colgroup>
        <thead className="bg-ui-bg-subtle">
          <tr><th className={th}>#</th><th className={th}><T en="Code" bn="কোড" /></th><th className={th}><T en="Product" bn="পণ্য" /></th><th className={`${th} text-center`}><T en="Qty" bn="সংখ্যা" /></th><th className={`${th} text-right`}><T en="Price" bn="দাম" /></th><th className={`${th} text-right`}><T en="Total" bn="মোট" /></th><th className={th}><span className="sr-only"><T en="Remove" bn="বাদ" /></span></th></tr>
        </thead>
        <tbody>
          {!lines.length && <tr><td colSpan={7}><NoItems scanner /></td></tr>}
          {lines.map((l, n) => (
            <tr key={l.variant_id} data-line={l.variant_id} className={`border-t border-ui-border-base ${l.variant_id === last ? "bg-ui-tag-green-bg/50" : n % 2 ? "bg-ui-bg-subtle/40" : ""}`}>
              <td className="px-3 py-2 tabular-nums text-ui-fg-muted">{n + 1}</td>
              <td className="truncate px-3 py-2 font-mono text-[13px] text-ui-fg-subtle" title={l.sku || l.barcode || ""}>{l.sku || l.barcode || "—"}</td>
              <td className="px-3 py-2 text-ui-fg-base" title={l.title}><span className="block truncate">{l.title}{l.variant_title ? ` · ${l.variant_title}` : ""}</span><LineNotes line={l} /></td>
              <td className="px-3 py-1.5 text-center"><QtyCell line={l} setQty={setQty} done={done} /></td>
              <td className="px-3 py-2 text-right tabular-nums">{taka(l.price)}</td>
              <td className="px-3 py-2 text-right font-semibold tabular-nums">{taka(l.price * l.quantity)}</td>
              <td className="px-1 py-1.5 text-center"><button type="button" aria-label={tt(`Remove ${l.title}`, `${l.title} বাদ দিন`)} onClick={() => setQty(l.variant_id, 0)} className={`inline-flex h-9 w-9 items-center justify-center rounded-md text-ui-fg-muted hover:bg-ui-bg-subtle-hover hover:text-ui-fg-base ${tap}`}><Trash /></button></td>
            </tr>
          ))}
        </tbody>
        {!!lines.length && (
          <tfoot><tr className="border-t border-ui-border-base bg-ui-bg-subtle"><td colSpan={3} className="txt-compact-small px-3 py-2 text-ui-fg-subtle">{tt(`${lines.length} lines · + and − change the last line`, `${lines.length}টি সারি · + আর − শেষ সারি বদলায়`)}</td><td colSpan={4} /></tr></tfoot>
        )}
      </table>
    </div>
  )
}
