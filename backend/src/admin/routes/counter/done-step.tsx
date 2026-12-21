import { Check, XMark } from "@medusajs/icons"
import { Key } from "../../components/kc"
import { T, useT } from "../../lib/lang"
import { Text } from "@medusajs/ui"
import { taka } from "../../lib/kc"
import { type Done, SALE_PAYMENTS, tap } from "./types"

type Props = { done: Done; printReceipt: (orderId: string) => void; undo: (code: string) => void; dismiss: () => void; touch: boolean }

/**
 * The sale just made. There is no "Done" screen to press through any more: the till is ready for the next customer at once,
 * and this card stays until the next product goes into the bag or its receipt is printed, so the cashier can read the change, print the receipt or undo.
 * `LastSale` sits in the sale panel (computers); `LastSaleBar` is the same at the bottom of a phone or tablet.
 */
export function LastSale({ done, printReceipt, undo, dismiss, touch }: Props) {
  const tt = useT()
  return (
    <div className="space-y-4 px-5 py-6 text-center" role="status">
      <div className="flex items-center justify-center gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#BDEB3B] text-[#10201A]"><Check /></span>
        <p className="text-[20px] font-semibold leading-none tracking-tight text-ui-fg-base"><T en="Sale complete" bn="বিক্রি সম্পন্ন" /></p>
      </div>
      <Text size="small" className="tabular-nums text-ui-fg-subtle">{line(done, tt)}</Text>
      {!!done.trx && <Text size="small" className="font-mono text-ui-fg-subtle">TrxID {done.trx}</Text>}
      {done.change !== null && done.change > 0 && (
        <div className="rounded-xl bg-[#10201A] px-4 py-4 tabular-nums text-white">
          <p className="txt-compact-small text-white/70"><T en="Change to give" bn="ফেরত দিন" /></p>
          <p className="text-[40px] font-semibold leading-tight text-[#BDEB3B]">{taka(done.change)}</p>
        </div>
      )}
      {done.warning && <Text size="small" className="rounded-xl bg-ui-tag-orange-bg px-4 py-3 text-left">{done.warning}</Text>}
      {/* focused after the sale (not on a touch screen): Enter prints; typing or scanning goes to the scan box and starts the next sale */}
      <button type="button" autoFocus={!touch && window.matchMedia("(min-width: 1024px)").matches} onClick={() => printReceipt(done.order_id)} className={`flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-ui-bg-subtle txt-compact-medium-plus text-ui-fg-base hover:bg-ui-bg-subtle-hover ${tap}`}><T en="Print receipt" bn="রসিদ ছাপুন" /> <Key>Enter</Key></button>
      <Text size="xsmall" className="text-ui-fg-muted"><T en="Scan or tap the next product to start the next sale." bn="পরের বিক্রি শুরু করতে পরের পণ্য স্ক্যান করুন বা চাপুন।" /></Text>
      <div className="flex justify-center gap-4">
        {!!done.display_id && <button type="button" onClick={() => undo(`KC${done.display_id}`)} className={`txt-compact-small rounded-md py-1 text-ui-fg-subtle hover:text-ui-fg-base ${tap}`}><T en="Made a mistake? Undo this sale" bn="ভুল হয়েছে? এই বিক্রি ফেরত নিন" /></button>}
        <button type="button" onClick={dismiss} className={`txt-compact-small rounded-md py-1 text-ui-fg-subtle hover:text-ui-fg-base ${tap}`}><T en="Hide" bn="লুকান" /> <Key>Esc</Key></button>
      </div>
    </div>
  )
}

export function LastSaleBar({ done, printReceipt, dismiss }: Props) {
  const tt = useT()
  const change = done.change !== null && done.change > 0 ? done.change : 0
  return (
    <div className="kc-pay-bar fixed inset-x-0 bottom-0 z-20 border-t border-ui-border-base bg-ui-bg-base px-3 pb-3 pt-2 lg:hidden" role="status">
      <div className="flex h-14 items-stretch overflow-hidden rounded-xl bg-[#10201A] text-white shadow-elevation-flyout">
        <div className="flex min-w-0 flex-1 flex-col justify-center px-4 tabular-nums">
          {change ? (
            <><span className="text-[12px] opacity-70"><T en="Change to give" bn="ফেরত দিন" /></span><span className="text-[20px] font-semibold leading-none text-[#BDEB3B]">{taka(change)}</span></>
          ) : (
            <><span className="flex items-center gap-1.5 text-[15px] font-semibold leading-none"><Check /> <T en="Sale complete" bn="বিক্রি সম্পন্ন" /></span><span className="mt-1 truncate text-[12px] opacity-70">{line(done, tt)}</span></>
          )}
        </div>
        <button type="button" onClick={() => printReceipt(done.order_id)} className={`txt-compact-medium-plus px-4 hover:bg-white/10 ${tap}`}><T en="Receipt" bn="রসিদ" /></button>
        <button type="button" onClick={dismiss} aria-label={tt("Hide", "লুকান")} className={`flex w-12 items-center justify-center hover:bg-white/10 ${tap}`}><XMark /></button>
      </div>
    </div>
  )
}

/** "Receipt KC-12 · ৳450 · Cash", the way the sale was paid. */
function line(done: Done, tt: (en: string, bn: string) => string) {
  const how = Object.entries(done.parts || { [done.payment]: done.total }).map(([m, a], _, all) => { const p = SALE_PAYMENTS.find((x) => x.key === m); return `${p ? tt(p.label, p.bn) : m}${all.length > 1 ? ` ${taka(a)}` : ""}` }).join(" + ")
  return `${done.display_id ? `${tt("Receipt", "রসিদ")} KC-${done.display_id} · ` : ""}${taka(done.total)} · ${how}${done.name ? ` · ${done.name}` : ""}${done.discount ? ` · ${taka(done.discount)} ${tt("discount", "ছাড়")}` : ""}`
}
