import { Check } from "@medusajs/icons"
import { Key } from "../../components/kc"
import { T, useT } from "../../lib/lang"
import { Text } from "@medusajs/ui"
import { taka } from "../../lib/kc"
import { type Done, SALE_PAYMENTS, tap } from "./types"
import { useRef } from "react"

type Props = { done: Done | null; printReceipt: (orderId: string) => void; nextCustomer: () => void; setReturning: (code: string) => void; step: 0 | 1 | 2 }

export function DoneStep({ done, printReceipt, nextCustomer, setReturning, step }: Props) {
  const tt = useT()
  const next = useRef<HTMLButtonElement>(null) // after printing, Enter must start the next customer, not print again
  return (
    <>
          {step === 2 && done && (
            <div className="space-y-5 px-5 py-8 text-center">
              <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#BDEB3B] text-[#10201A] [&_svg]:h-7 [&_svg]:w-7"><Check /></span>
              <div className="space-y-1">
                <p className="text-[24px] font-semibold leading-none tracking-tight text-ui-fg-base"><T en="Sale complete" bn="বিক্রি সম্পন্ন" /></p>
                <Text size="small" className="tabular-nums text-ui-fg-subtle">{done.display_id ? `${tt("Receipt", "রসিদ")} KC-${done.display_id} · ` : ""}{taka(done.total)} · {Object.entries(done.parts || { [done.payment]: done.total }).map(([m, a], _, all) => { const p = SALE_PAYMENTS.find((x) => x.key === m); return `${p ? tt(p.label, p.bn) : m}${all.length > 1 ? ` ${taka(a)}` : ""}` }).join(" + ")}{done.discount ? ` · ${taka(done.discount)} ${tt("discount", "ছাড়")}` : ""}</Text>
                {!!done.trx && <Text size="small" className="font-mono text-ui-fg-subtle">TrxID {done.trx}</Text>}
              </div>
              {done.change !== null && done.change > 0 && (
                <div className="rounded-xl bg-[#10201A] px-4 py-4 tabular-nums text-white">
                  <p className="txt-compact-small text-white/70"><T en="Change to give" bn="ফেরত দিন" /></p>
                  <p className="text-[40px] font-semibold leading-tight text-[#BDEB3B]">{taka(done.change)}</p>
                </div>
              )}
              {done.warning && <Text size="small" className="rounded-xl bg-ui-tag-orange-bg px-4 py-3 text-left">{done.warning}</Text>}
              <div className="space-y-2">
                <button ref={next} type="button" autoFocus onClick={nextCustomer} className={`flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-[#00873F] text-[17px] font-semibold text-white hover:bg-[#006E33] ${tap}`}><T en="Next customer" bn="পরের ক্রেতা" /> <Key>Enter</Key></button>
                <button type="button" onClick={() => { next.current?.focus(); printReceipt(done.order_id) }} className={`txt-compact-medium-plus h-12 w-full rounded-xl bg-ui-bg-subtle text-ui-fg-base hover:bg-ui-bg-subtle-hover ${tap}`}><T en="Print receipt" bn="রসিদ ছাপুন" /> <Key>P</Key></button>
                {!!done.display_id && <button type="button" onClick={() => setReturning(`KC${done.display_id}`)} className={`txt-compact-small w-full rounded-md py-1 text-ui-fg-subtle hover:text-ui-fg-base ${tap}`}><T en="Made a mistake? Undo this sale" bn="ভুল হয়েছে? এই বিক্রি ফেরত নিন" /></button>}
              </div>
            </div>
          )}
    </>
  )
}
