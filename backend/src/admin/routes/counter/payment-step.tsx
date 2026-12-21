import { Input, Label, Text } from "@medusajs/ui"
import { Key } from "../../components/kc"
import { T, useT } from "../../lib/lang"
import { taka } from "../../lib/kc"
import { type CustomerInfo, type Payment, type Summary, SALE_PAYMENTS, tap } from "./types"
import { PAY, soft, solid } from "../../lib/colors"
import { PayLogo } from "../../components/color-code"
import { CustomerFields } from "./customer-fields"
import { numberBox } from "../../lib/number-box.js"

type Props = { also: { method: Exclude<Payment, "cash">; amount: number } | null; blocked: boolean; cash: boolean; change: number; customer: { data?: CustomerInfo; isLoading: boolean }; discount: string; discountOk: boolean; leavePayment: () => void; limit: number | null; maxOff: number; off: number; onCredit: boolean; payable: number; payment: Payment; phone: string; name: string; setName: (v: string) => void; phoneOk: boolean; promo: { code: string; taka: number } | null; quick: number[]; received: string; redeem: { isPending: boolean; mutate: () => void }; rest: Exclude<Payment, "cash"> | null; sell: { isPending: boolean; mutate: (handed?: number) => void }; quickCash: (handed: number) => void; quickBlocked: boolean; setDiscount: (v: string) => void; setPayment: (p: Payment) => void; setPhone: (v: string) => void; setReceived: (v: string) => void; setRest: (m: Exclude<Payment, "cash"> | null) => void; setTrx: (v: string) => void; short: number; step: 0 | 1; tax: number; taxInfo: Summary["tax"]; total: number; touch: boolean; trx: string }

export function PaymentStep({ also, blocked, cash, change, customer, discount, discountOk, leavePayment, limit, maxOff, off, onCredit, payable, payment, phone, name, setName, phoneOk, promo, quick, quickCash, quickBlocked, received, redeem, rest, sell, setDiscount, setPayment, setPhone, setReceived, setRest, setTrx, short, step, tax, taxInfo, total, touch, trx }: Props) {
  const tt = useT()
  return (
    <>
          {step === 1 && (
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto border-t border-ui-border-base px-5 py-4"
              onKeyDown={(e) => { if (e.key === "Enter" && e.target instanceof HTMLInputElement && !blocked) { e.preventDefault(); sell.mutate(undefined) } }}>
              <div className="flex items-end justify-between">
                <Text size="small" className="tabular-nums text-ui-fg-subtle"><T en="To pay" bn="দিতে হবে" />{off ? <> · <s>{taka(total)}</s> − {taka(off)}</> : null}{tax > 0 ? <> · {taxInfo!.included ? tt(`includes ${taxInfo!.name} ${taka(tax)}`, `${taxInfo!.name} ${taka(tax)} সহ`) : `+ ${taxInfo!.name} ${taka(tax)}`}</> : null}</Text>
                <p className="text-[40px] font-semibold leading-none tracking-tight tabular-nums text-ui-fg-base">{taka(payable)}</p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="c-discount" size="small"><T en="Discount (৳, optional)" bn="ছাড় (৳, চাইলে)" /></Label>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Input id="c-discount" min={0} max={total} step={1} placeholder="0" className="w-28 tabular-nums" value={discount} {...numberBox((e) => setDiscount(e.target.value))} />
                  {[5, 10].filter((pct) => limit === null || pct <= limit).map((pct) => <button key={pct} type="button" onClick={() => setDiscount(String(Math.round((total * pct) / 100)))} className={`txt-compact-small-plus h-8 rounded-full bg-ui-bg-subtle px-3 tabular-nums text-ui-fg-base hover:bg-ui-bg-subtle-hover ${tap}`}>{pct}%</button>)}
                  {!!discount && <button type="button" onClick={() => setDiscount("")} className={`txt-compact-small h-8 rounded-full px-2 text-ui-fg-subtle hover:text-ui-fg-base ${tap}`}><T en="Remove" bn="বাদ দিন" /></button>}
                </div>
                {!discountOk && <Text size="xsmall" className="text-ui-fg-error">{limit !== null && Number(discount) > maxOff && Number(discount) <= total ? tt(`This login can give up to ${limit}% (${taka(maxOff)}). Ask the owner for more.`, `এই লগইন ${limit}% (${taka(maxOff)}) পর্যন্ত ছাড় দিতে পারে। বেশি লাগলে মালিককে বলুন।`) : tt(`Whole taka, and not more than ${taka(total)}.`, `পুরো টাকায় লিখুন, ${taka(total)}-এর বেশি নয়।`)}</Text>}
              </div>
              {promo ? (
                <Text size="xsmall" className="txt-compact-xsmall-plus tabular-nums text-ui-fg-subtle">
                  <T en="Points" bn="পয়েন্ট" /> −{taka(promo.taka)} · {promo.code} · <T en="spent, cannot be undone here" bn="খরচ হয়ে গেছে, এখানে ফেরানো যাবে না" />
                </Text>
              ) : phoneOk && !!customer.data?.loyalty && customer.data.loyalty.value ? (
                <button type="button" disabled={redeem.isPending} onClick={() => redeem.mutate()}
                  style={solid(PAY.points)} className={`txt-compact-small-plus h-8 rounded-full px-3 tabular-nums hover:brightness-95 disabled:opacity-50 ${tap}`}>
                  {redeem.isPending ? tt("Using points", "পয়েন্ট ব্যবহার হচ্ছে") : tt(`Use ${customer.data.loyalty.points} points: ৳${customer.data.loyalty.value} off`, `${customer.data.loyalty.points} পয়েন্ট ব্যবহার করুন: ৳${customer.data.loyalty.value} ছাড়`)}
                </button>
              ) : null}
              <div role="radiogroup" aria-label={tt("How are they paying?", "কীভাবে টাকা দেবে?")} className="grid grid-cols-4 gap-2">
                {SALE_PAYMENTS.map((p) => {
                  const on = payment === p.key
                  return (
                    <button key={p.key} type="button" role="radio" aria-checked={on} onClick={() => { setPayment(p.key); setRest(null) }}
                      style={{ ...soft(PAY[p.key], on ? 20 : 10), boxShadow: on ? `0 0 0 3px ${PAY[p.key]}` : `inset 0 -4px 0 ${PAY[p.key]}` }}
                      className={`flex flex-col items-center gap-1.5 rounded-xl border py-3 ${tap} ${on ? "text-ui-fg-base" : "text-ui-fg-subtle hover:-translate-y-0.5 hover:text-ui-fg-base"}`}>
                      <span className="flex h-7 items-center"><PayLogo pay={p.key} height={p.key === "bkash" ? 20 : 15} /></span>
                      <span className="txt-compact-small-plus"><T en={p.label} bn={p.bn} /></span>
                      {p.key !== "due" && <Key>{{ cash: "F7", bkash: "F8", card: "F9" }[p.key]}</Key>}
                    </button>
                  )
                })}
              </div>
              {cash ? (
                <div className="space-y-2">
                  {/* phones: the usual case in one tap. The exact amount is paid and the sale is done */}
                  {!received && (
                    <button type="button" disabled={blocked} onClick={() => sell.mutate(undefined)}
                      className={`flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-[#00873F] text-[17px] font-semibold tabular-nums text-white hover:bg-[#006E33] disabled:bg-ui-bg-disabled disabled:text-ui-fg-disabled max-md:mb-2 md:hidden ${tap}`}>
                      <T en="Exact" bn="ঠিক টাকা" /> {taka(payable)} · <T en="done" bn="সম্পন্ন" />
                    </button>
                  )}
                  <Label htmlFor="c-received" size="small"><T en="Cash received" bn="নগদ পেলাম" /></Label>
                  <input id="c-received" min={0} autoFocus={!touch} value={received} {...numberBox((e) => setReceived(e.target.value))} placeholder={String(payable)}
                    className="h-14 w-full rounded-xl bg-ui-bg-field px-4 text-[24px] font-semibold tabular-nums text-ui-fg-base shadow-borders-base outline-hidden transition-shadow [appearance:textfield] placeholder:font-normal placeholder:text-ui-fg-disabled focus:shadow-borders-interactive-with-active [&::-webkit-inner-spin-button]:appearance-none" />
                  <div className="flex flex-wrap gap-1.5">
                    {/* a tap on the note the customer handed over makes the sale; the change shows after. Typing another amount still needs Enter */}
                    {quick.map((n) => <button key={n} type="button" disabled={quickBlocked} onClick={() => quickCash(n)} className={`txt-compact-small-plus h-9 rounded-full bg-ui-bg-subtle px-3.5 tabular-nums text-ui-fg-base hover:bg-ui-bg-subtle-hover ${tap} ${n === payable && !received ? "max-md:hidden" : ""}`}>{n === payable ? tt("Exact", "ঠিক ঠিক") : <>{taka(n)} <span className="text-ui-fg-subtle">· {tt("change", "ফেরত")} {taka(n - payable)}</span></>}</button>)}
                  </div>
                  {!!received && (
                    <div className={`flex items-center justify-between rounded-xl px-4 py-3 tabular-nums ${change < 0 ? (rest ? "bg-ui-bg-subtle" : "bg-ui-tag-red-bg") : "bg-[#BDEB3B] text-[#10201A]"}`}>
                      <span className="txt-compact-small-plus">{change < 0 ? <><T en="Still to pay" bn="আরও দিতে হবে" /></> : <><T en="Change to give" bn="ফেরত দিন" /></>}</span>
                      <span className="text-[24px] font-semibold leading-none">{taka(Math.abs(change))}</span>
                    </div>
                  )}
                  {/* the cash does not cover it: the rest by another way, so one sale can be paid in two parts */}
                  {short > 0 && (
                    <div role="radiogroup" aria-label={tt("How is the rest paid?", "বাকিটা কীভাবে দেবে?")} className="flex flex-wrap items-center gap-1.5">
                      <Text size="small" className="text-ui-fg-subtle"><T en="The rest by" bn="বাকিটা" /></Text>
                      {SALE_PAYMENTS.filter((m) => m.key !== "cash").map((m) => (
                        <button key={m.key} type="button" role="radio" aria-checked={rest === m.key} onClick={() => setRest(rest === m.key ? null : (m.key as Exclude<Payment, "cash">))}
                          className={`txt-compact-small-plus h-9 rounded-full px-3.5 ${tap} ${rest === m.key ? "bg-[#10201A] text-white" : "bg-ui-bg-subtle text-ui-fg-base hover:bg-ui-bg-subtle-hover"}`}><T en={m.label} bn={m.bn} /></button>
                      ))}
                    </div>
                  )}
                  {also?.method === "bkash" && (
                    <input autoComplete="off" spellCheck={false} placeholder={tt("bKash TrxID", "বিকাশ TrxID")} aria-label={tt("bKash transaction ID", "বিকাশ ট্রানজেকশন আইডি")} maxLength={12} value={trx} onChange={(e) => setTrx(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
                      className="h-11 w-full rounded-xl bg-ui-bg-field px-4 font-mono text-[16px] font-semibold uppercase tracking-[0.12em] text-ui-fg-base shadow-borders-base outline-hidden placeholder:font-normal placeholder:text-ui-fg-disabled focus:shadow-borders-interactive-with-active" />
                  )}
                </div>
              ) : payment === "bkash" ? (
                <div className="space-y-2">
                  <Label htmlFor="c-trx" size="small"><T en="bKash transaction ID" bn="বিকাশ ট্রানজেকশন আইডি" /></Label>
                  {/* typed in capitals with no spaces, the way bKash prints it */}
                  <input id="c-trx" autoFocus={!touch} autoComplete="off" spellCheck={false} placeholder="AGK7X2L9QP" maxLength={12}
                    value={trx} onChange={(e) => setTrx(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
                    className="h-14 w-full rounded-xl bg-ui-bg-field px-4 font-mono text-[20px] font-semibold uppercase tracking-[0.12em] text-ui-fg-base shadow-borders-base outline-hidden transition-shadow placeholder:font-normal placeholder:text-ui-fg-disabled focus:shadow-borders-interactive-with-active" />
                  <Text size="xsmall" className="text-ui-fg-muted"><T en="The TrxID in the customer's bKash message for" bn="ক্রেতার বিকাশ মেসেজের TrxID লিখুন, টাকা" /> <span className="txt-compact-xsmall-plus tabular-nums text-ui-fg-base">{taka(payable)}</span><T en=". Each ID can pay for one sale only." bn="। একটি আইডি দিয়ে একটি বিক্রিই হবে।" /></Text>
                </div>
              ) : payment === "due" ? (
                <Text size="small" className="rounded-xl bg-ui-tag-orange-bg px-4 py-3"><T en="No money now: the whole" bn="এখন টাকা নয়: পুরো" /> <span className="txt-compact-small-plus tabular-nums">{taka(payable)}</span> <T en="goes on credit under the customer's number below. Collect it later from Dues." bn="নিচের নম্বরে বাকি থাকবে। পরে “বাকি” থেকে নিন।" /></Text>
              ) : (
                <Text size="small" className="rounded-xl border border-ui-tag-blue-border bg-ui-tag-blue-bg px-4 py-3"><T en="Check the card payment of" bn="নিশ্চিত করার আগে দেখুন কার্ড থেকে" /> <span className="txt-compact-small-plus tabular-nums">{taka(payable)}</span> <T en="has gone through before you confirm." bn="কাটা হয়েছে কি না।" /></Text>
              )}
              <CustomerFields phone={phone} setPhone={setPhone} name={name} setName={setName} phoneOk={phoneOk} customer={customer} onCredit={onCredit} promoUsed={!!promo} />
              <div className="flex gap-2">
                <button type="button" disabled={sell.isPending} onClick={leavePayment} className={`txt-compact-medium-plus h-14 rounded-xl bg-ui-bg-subtle px-5 text-ui-fg-base hover:bg-ui-bg-subtle-hover ${tap}`}><T en="Back" bn="পেছনে" /> <Key>Esc</Key></button>
                {/* in the colour of the way chosen: pink confirms a bKash sale, blue a card, orange credit */}
                <button type="button" disabled={blocked} onClick={() => sell.mutate(undefined)} style={blocked ? undefined : solid(PAY[payment])}
                  className={`flex h-14 flex-1 items-center justify-center gap-2 rounded-xl text-[17px] font-semibold hover:brightness-95 disabled:bg-ui-bg-disabled disabled:text-ui-fg-disabled ${tap}`}>
                  {sell.isPending ? tt("Saving the sale", "বিক্রি সেভ হচ্ছে") : <><T en="Confirm payment" bn="নিশ্চিত" /> <Key>Enter</Key></>}
                </button>
              </div>
            </div>
          )}
    </>
  )
}
