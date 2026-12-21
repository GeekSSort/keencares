import { Button, Text } from "@medusajs/ui"
import { Key } from "../../components/kc"
import { T, useT } from "../../lib/lang"
import { Trash, User } from "@medusajs/icons"
import { useState, type ReactNode } from "react"
import { taka } from "../../lib/kc"
import { MODE, PAY, soft, solid } from "../../lib/colors"
import { PayChip, PayIcon, PayLogo } from "../../components/color-code"
import { type CustomerInfo, type Held, type Line, type Payment, tap } from "./types"

// the other ways of paying, each opening the payment step already set to it; "Other" opens it as it is
const OTHER = [
  { key: "bkash", en: "bKash", bn: "বিকাশ", f: "F8" },
  { key: "card", en: "Card", bn: "কার্ড", f: "F9" },
  { key: "due", en: "Credit", bn: "বাকি", f: "" },
  { key: "other", en: "Other", bn: "অন্যভাবে", f: "Enter" },
] as const

type Props = {
  dropHeld: (h: Held) => unknown; held: Held[]; hold: () => void; lines: Line[]; openPayment: (method?: Payment) => void; resume: (h: Held) => void
  setLines: (v: Line[]) => void; step: 0 | 1; total: number; units: number
  /** what the customer pays now (after a discount or points, with tax added on top when it is) */
  payable: number
  /** round notes above the amount a customer may hand over (each one makes the sale and shows the change) */
  notes: number[]
  /** a cash sale in one tap: the customer handed over this much */
  quickCash: (handed: number) => void; quickBlocked: boolean; selling: boolean
  /** the mobile number and name boxes (folded under the customer card) and who is set */
  customer: ReactNode; who: Who
  /** why the one-tap payments are greyed out, in words (null when they are not, or only because a sale is saving) */
  blockedWhy: string | null
}
export type Who = { phone: string; name: string; phoneOk: boolean; info?: CustomerInfo; loading: boolean; promoUsed: boolean }

/**
 * Who is buying, at a glance: "Walk-in customer", or the name and number with what they owe and their points, so the
 * cashier sees a debt before selling on credit again and can offer the points. A tap opens the number and name boxes.
 */
function CustomerCard({ who, open, toggle }: { who: Who; open: boolean; toggle: () => void }) {
  const tt = useT()
  const { phone, name, phoneOk, info, loading, promoUsed } = who
  const title = name.trim() || (phoneOk && info?.name) || (!phone ? tt("Walk-in customer", "সাধারণ ক্রেতা") : phoneOk && info?.orders ? tt("Returning customer", "পুরনো ক্রেতা") : tt("New customer", "নতুন ক্রেতা"))
  const sub = !phone ? tt("Tap to add a mobile number (optional)", "মোবাইল নম্বর দিতে চাপুন (চাইলে)")
    : !phoneOk ? tt(`${phone} · number not finished`, `${phone} · নম্বর পুরো হয়নি`)
    : loading ? tt(`${phone} · looking up`, `${phone} · খোঁজা হচ্ছে`)
    : info?.orders ? tt(`${phone} · ${info.orders} order${info.orders === 1 ? "" : "s"}`, `${phone} · ${info.orders}টি অর্ডার`)
    : phone
  const points = phoneOk && !promoUsed ? info?.loyalty?.points || 0 : 0
  const due = phoneOk ? info?.due || 0 : 0
  return (
    <button type="button" aria-expanded={open} onClick={toggle}
      className={`flex w-full items-center gap-3 rounded-xl bg-ui-bg-base px-3 py-2 text-left shadow-borders-base hover:bg-ui-bg-base-hover ${tap}`}>
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${phoneOk ? "bg-ui-tag-green-bg text-ui-tag-green-text" : "bg-ui-bg-subtle text-ui-fg-muted"}`}><User /></span>
      <span className="min-w-0 flex-1">
        <span className="txt-compact-small-plus block truncate text-ui-fg-base">{title}</span>
        <span className={`txt-compact-xsmall block truncate tabular-nums ${phone && !phoneOk ? "text-ui-fg-error" : "text-ui-fg-muted"}`}>{sub}</span>
      </span>
      {(!!due || !!points) && (
        <span className="flex shrink-0 flex-col items-end gap-1">
          {!!due && <PayChip pay="due" className="txt-compact-xsmall-plus tabular-nums text-ui-fg-base"><T en="Owes" bn="বাকি" /> {taka(due)}</PayChip>}
          {!!points && <PayChip pay="points" className="txt-compact-xsmall-plus tabular-nums text-ui-fg-base">{points} <T en="pts" bn="পয়েন্ট" />{info?.loyalty?.value ? ` ≈ ${taka(info.loyalty.value)}` : ""}</PayChip>}
        </span>
      )}
      <span aria-hidden className="text-ui-fg-muted">{open ? "−" : "+"}</span>
    </button>
  )
}

export function SaleTotal({ dropHeld, held, hold, lines, openPayment, resume, setLines, step, total, units, payable, notes, quickCash, quickBlocked, selling, customer, who: buyer, blockedWhy }: Props) {
  const tt = useT()
  const [who, setWho] = useState(false) // the customer boxes are folded until asked for
  return (
    <>
          {step === 0 && (
            <div className="space-y-3 border-t border-ui-border-base bg-ui-bg-subtle px-5 py-4">
              <div className="flex items-end justify-between">
                <Text size="small" className="tabular-nums text-ui-fg-subtle">{units ? `${units} ${tt(units === 1 ? "item" : "items", "টি পণ্য")}` : tt("Total", "মোট")}{payable !== total && lines.length ? <> · <T en="to pay" bn="দিতে হবে" /> {taka(payable)}</> : null}</Text>
                <p className="text-[40px] font-semibold leading-none tracking-tight tabular-nums text-ui-fg-base">{taka(total)}</p>
              </div>
              {!!lines.length && (
                <div>
                  <CustomerCard who={buyer} open={who} toggle={() => setWho(!who)} />
                  {(who || (!!buyer.phone && !buyer.phoneOk)) && <div className="pt-2">{customer}</div>}
                </div>
              )}
              {/* Paying, like a till app: one tap on what the customer hands over makes the sale (the change shows after).
                  bKash, card and credit open the payment step already set to that way; "Other" is everything else (a typed amount,
                  part cash and part another way, a discount). */}
              {!!lines.length && <>
              {quickBlocked && !selling && blockedWhy && <p role="alert" className="txt-compact-small-plus rounded-lg bg-ui-tag-red-bg px-3 py-2 text-ui-tag-red-text">{blockedWhy}</p>}
              <div className="grid grid-cols-3 gap-2">
                <button type="button" disabled={quickBlocked} onClick={() => quickCash(payable)} style={quickBlocked ? undefined : solid(PAY.cash)}
                  className={`col-span-3 flex h-14 items-center justify-center gap-2 rounded-xl text-[17px] font-semibold tabular-nums hover:brightness-95 disabled:bg-ui-bg-disabled disabled:text-ui-fg-disabled ${tap}`}>
                  {selling ? tt("Saving the sale", "বিক্রি সেভ হচ্ছে") : <><PayIcon pay="cash" size={22} color={quickBlocked ? undefined : "#fff"} /><T en="Cash, exact" bn="নগদ, ঠিক টাকা" /> {taka(payable)} <Key>F7</Key></>}
                </button>
                {notes.slice(0, 3).map((n) => (
                  <button key={n} type="button" disabled={quickBlocked} onClick={() => quickCash(n)} title={tt(`Cash ${taka(n)} received: change ${taka(n - payable)}`, `নগদ ${taka(n)} পেলাম: ফেরত ${taka(n - payable)}`)}
                    style={{ ...soft(PAY.cash, 10), boxShadow: `inset 0 -3px 0 ${PAY.cash}` }}
                    className={`flex h-12 flex-col items-center justify-center rounded-xl border tabular-nums text-ui-fg-base hover:brightness-95 disabled:opacity-50 ${tap}`}>
                    <span className="txt-compact-medium-plus leading-none">{taka(n)}</span>
                    <span className="txt-compact-xsmall mt-1 leading-none text-ui-fg-subtle"><T en="change" bn="ফেরত" /> {taka(n - payable)}</span>
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-4 gap-2">
                {OTHER.map((o) => (
                  <button key={o.key} type="button" disabled={selling} onClick={() => openPayment(o.key === "other" ? undefined : o.key)}
                    style={o.key === "other" ? undefined : { ...soft(PAY[o.key], 12), boxShadow: `inset 0 -4px 0 ${PAY[o.key]}` }}
                    className={`txt-compact-small-plus flex h-[72px] flex-col items-center justify-center gap-1 rounded-xl ${tap} ${o.key === "other" ? "bg-[#10201A] text-white hover:bg-[#1C3328]" : "border text-ui-fg-base hover:-translate-y-0.5"}`}>
                    {/* the real logos (bKash, Visa and Mastercard) so a cashier finds the way by sight */}
                    <span className="flex h-6 items-center" aria-hidden>{o.key === "other" ? <span className="text-[18px] leading-none">…</span> : <PayLogo pay={o.key} height={o.key === "bkash" ? 17 : o.key === "card" ? 12 : 16} />}</span>
                    <span className="leading-none"><T en={o.en} bn={o.bn} /></span>{o.f ? <Key>{o.f}</Key> : <span className="h-4" aria-hidden />}
                  </button>
                ))}
              </div>
              </>}
              {!!lines.length && (
                <div className="flex gap-2">
                  <button type="button" onClick={hold} title={tt("Put this sale aside and serve the next customer", "এই বিক্রি সরিয়ে রেখে পরের ক্রেতাকে দিন")} className={`txt-compact-small flex-1 rounded-md py-1 text-ui-fg-subtle hover:text-ui-fg-base ${tap}`}><T en="Hold this sale" bn="এই বিক্রি ধরে রাখুন" /></button>
                  <button type="button" onClick={() => setLines([])} className={`txt-compact-small flex-1 rounded-md py-1 text-ui-fg-subtle hover:text-ui-fg-base ${tap}`}><T en="Cancel this sale" bn="এই বিক্রি বাতিল" /></button>
                </div>
              )}
              {held.map((h) => (
                <div key={h.id} className="flex items-center gap-2 rounded-xl border px-3 py-2 tabular-nums" style={{ ...soft(MODE.held.color, 12), boxShadow: `inset 4px 0 0 ${MODE.held.color}` }}>
                  <Text size="small" className="min-w-0 flex-1 truncate"><T en="On hold" bn="ধরে রাখা" /> · {new Date(h.at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}{h.name ? ` · ${h.name}` : ""} · {h.lines.reduce((n, l) => n + l.quantity, 0)} <T en="items" bn="টি পণ্য" /> · {taka(h.lines.reduce((t, l) => t + l.price * l.quantity, 0))}</Text>
                  <Button size="small" onClick={() => resume(h)}><T en="Take back" bn="ফিরিয়ে আনুন" /></Button>
                  <Button size="small" variant="transparent" aria-label={tt("Delete this held sale", "ধরে রাখা বিক্রি মুছুন")} onClick={() => dropHeld(h)}><Trash /></Button>
                </div>
              ))}
            </div>
          )}
    </>
  )
}
