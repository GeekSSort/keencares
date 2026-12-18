import { Input, Label, Text } from "@medusajs/ui"
import { Key } from "../../components/kc"
import { T, useT } from "../../lib/lang"
import { TONE } from "../../components/visual"
import { taka } from "../../lib/kc"
import { type CustomerInfo, type Payment, type Summary, PAY_ICON, PAY_TONE, SALE_PAYMENTS, tap } from "./types"

type Props = { also: { method: Exclude<Payment, "cash">; amount: number } | null; blocked: boolean; cash: boolean; change: number; customer: { data?: CustomerInfo; isLoading: boolean }; discount: string; discountOk: boolean; leavePayment: () => void; limit: number | null; maxOff: number; off: number; onCredit: boolean; payable: number; payment: Payment; phone: string; phoneOk: boolean; promo: { code: string; taka: number } | null; quick: number[]; received: string; redeem: { isPending: boolean; mutate: () => void }; rest: Exclude<Payment, "cash"> | null; sell: { isPending: boolean; mutate: () => void }; setDiscount: (v: string) => void; setPayment: (p: Payment) => void; setPhone: (v: string) => void; setReceived: (v: string) => void; setRest: (m: Exclude<Payment, "cash"> | null) => void; setTrx: (v: string) => void; short: number; step: 0 | 1 | 2; tax: number; taxInfo: Summary["tax"]; total: number; touch: boolean; trx: string }

export function PaymentStep({ also, blocked, cash, change, customer, discount, discountOk, leavePayment, limit, maxOff, off, onCredit, payable, payment, phone, phoneOk, promo, quick, received, redeem, rest, sell, setDiscount, setPayment, setPhone, setReceived, setRest, setTrx, short, step, tax, taxInfo, total, touch, trx }: Props) {
  const tt = useT()
  return (
    <>
          {step === 1 && (
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto border-t border-ui-border-base px-5 py-4"
              onKeyDown={(e) => { if (e.key === "Enter" && e.target instanceof HTMLInputElement && !blocked) { e.preventDefault(); sell.mutate() } }}>
              <div className="flex items-end justify-between">
                <Text size="small" className="tabular-nums text-ui-fg-subtle"><T en="To pay" bn="দিতে হবে" />{off ? <> · <s>{taka(total)}</s> − {taka(off)}</> : null}{tax > 0 ? <> · {taxInfo!.included ? tt(`includes ${taxInfo!.name} ${taka(tax)}`, `${taxInfo!.name} ${taka(tax)} সহ`) : `+ ${taxInfo!.name} ${taka(tax)}`}</> : null}</Text>
                <p className="text-[40px] font-semibold leading-none tracking-tight tabular-nums text-ui-fg-base">{taka(payable)}</p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="c-discount" size="small"><T en="Discount (৳, optional)" bn="ছাড় (৳, চাইলে)" /></Label>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Input id="c-discount" type="number" min={0} max={total} step={1} inputMode="numeric" placeholder="0" className="w-28 tabular-nums" value={discount} onChange={(e) => setDiscount(e.target.value)} />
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
                  className={`txt-compact-small-plus h-8 rounded-full bg-[#BDEB3B] px-3 tabular-nums text-[#10201A] hover:bg-[#A8D62F] disabled:opacity-50 ${tap}`}>
                  {redeem.isPending ? tt("Using points", "পয়েন্ট ব্যবহার হচ্ছে") : tt(`Use ${customer.data.loyalty.points} points: ৳${customer.data.loyalty.value} off`, `${customer.data.loyalty.points} পয়েন্ট ব্যবহার করুন: ৳${customer.data.loyalty.value} ছাড়`)}
                </button>
              ) : null}
              <div role="radiogroup" aria-label={tt("How are they paying?", "কীভাবে টাকা দেবে?")} className="grid grid-cols-4 gap-2">
                {SALE_PAYMENTS.map((p) => {
                  const on = payment === p.key
                  const Icon = PAY_ICON[p.key]
                  return (
                    <button key={p.key} type="button" role="radio" aria-checked={on} onClick={() => { setPayment(p.key); setRest(null) }}
                      className={`flex flex-col items-center gap-1.5 rounded-xl border py-3 ${tap} ${TONE[PAY_TONE[p.key]].box} ${on ? "text-ui-fg-base shadow-[0_0_0_2px_#00873F]" : "text-ui-fg-subtle hover:-translate-y-0.5 hover:text-ui-fg-base"}`}>
                      <span className={TONE[PAY_TONE[p.key]].icon}><Icon /></span>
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
                    <button type="button" disabled={blocked} onClick={() => sell.mutate()}
                      className={`flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-[#00873F] text-[17px] font-semibold tabular-nums text-white hover:bg-[#006E33] disabled:bg-ui-bg-disabled disabled:text-ui-fg-disabled max-md:mb-2 md:hidden ${tap}`}>
                      <T en="Exact" bn="ঠিক টাকা" /> {taka(payable)} · <T en="done" bn="সম্পন্ন" />
                    </button>
                  )}
                  <Label htmlFor="c-received" size="small"><T en="Cash received" bn="নগদ পেলাম" /></Label>
                  <input id="c-received" type="number" min={0} inputMode="numeric" autoFocus={!touch} value={received} onChange={(e) => setReceived(e.target.value)} placeholder={String(payable)}
                    className="h-14 w-full rounded-xl bg-ui-bg-field px-4 text-[24px] font-semibold tabular-nums text-ui-fg-base shadow-borders-base outline-hidden transition-shadow [appearance:textfield] placeholder:font-normal placeholder:text-ui-fg-disabled focus:shadow-borders-interactive-with-active [&::-webkit-inner-spin-button]:appearance-none" />
                  <div className="flex flex-wrap gap-1.5">
                    {quick.map((n) => <button key={n} type="button" onClick={() => setReceived(String(n))} className={`txt-compact-small-plus h-9 rounded-full bg-ui-bg-subtle px-3.5 tabular-nums text-ui-fg-base hover:bg-ui-bg-subtle-hover ${tap} ${n === payable && !received ? "max-md:hidden" : ""}`}>{n === payable ? tt("Exact", "ঠিক ঠিক") : taka(n)}</button>)}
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
              <div className="space-y-1">
                <Label htmlFor="c-phone" size="small">{onCredit ? <T en="Customer's mobile number (needed for credit)" bn="ক্রেতার মোবাইল নম্বর (বাকির জন্য লাগবে)" /> : <T en="Customer's mobile number (optional)" bn="ক্রেতার মোবাইল নম্বর (চাইলে)" />}</Label>
                <Input id="c-phone" inputMode="numeric" autoComplete="off" maxLength={11} placeholder="01XXXXXXXXX" className="tabular-nums"
                  value={phone} onChange={(e) => setPhone(e.target.value.replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d))).replace(/\D/g, ""))} />
                <Text size="xsmall" className={`tabular-nums ${phone && !phoneOk ? "text-ui-fg-error" : "text-ui-fg-muted"}`}>
                  {!phone ? tt("The number is the customer's ID. Leave it empty for a walk-in sale.", "নম্বরটাই ক্রেতার আইডি। নম্বর না দিলে খালি রাখুন।")
                    : !phoneOk ? tt("A mobile number has 11 digits and starts with 01.", "মোবাইল নম্বর 11 সংখ্যার, শুরু হয় 01 দিয়ে।")
                    : customer.isLoading ? tt("Looking up this number", "নম্বরটি খোঁজা হচ্ছে")
                    : customer.data?.orders ? tt(`Returning customer${customer.data.name ? `: ${customer.data.name}` : ""} · ${customer.data.orders} earlier order${customer.data.orders === 1 ? "" : "s"}`, `পুরনো ক্রেতা${customer.data.name ? `: ${customer.data.name}` : ""} · আগে ${customer.data.orders}টি অর্ডার`)
                    : customer.data?.name ? tt(`Has an account: ${customer.data.name} · first order`, `অ্যাকাউন্ট আছে: ${customer.data.name} · প্রথম অর্ডার`)
                    : tt("New customer. This sale will be saved under this number.", "নতুন ক্রেতা। এই বিক্রি এই নম্বরে সেভ হবে।")}
                </Text>
                {phoneOk && !!customer.data?.due && <Text size="xsmall" className="txt-compact-xsmall-plus tabular-nums text-ui-tag-orange-text"><T en="Already owes" bn="আগের বাকি" /> {taka(customer.data.due)}</Text>}
                {phoneOk && !!customer.data?.loyalty?.points && !promo && <Text size="xsmall" className="txt-compact-xsmall-plus tabular-nums text-ui-fg-subtle"><T en="Loyalty points" bn="লয়ালটি পয়েন্ট" /> {customer.data.loyalty.points}{customer.data.loyalty.value ? ` ≈ ৳${customer.data.loyalty.value}` : ""}{!customer.data.loyalty.value ? tt(` (a voucher starts at ${customer.data.loyalty.min_redeem} points)`, ` (${customer.data.loyalty.min_redeem} পয়েন্টে ভাউচার)`) : ""}</Text>}
              </div>
              <div className="flex gap-2">
                <button type="button" disabled={sell.isPending} onClick={leavePayment} className={`txt-compact-medium-plus h-14 rounded-xl bg-ui-bg-subtle px-5 text-ui-fg-base hover:bg-ui-bg-subtle-hover ${tap}`}><T en="Back" bn="পেছনে" /> <Key>Esc</Key></button>
                <button type="button" disabled={blocked} onClick={() => sell.mutate()}
                  className={`flex h-14 flex-1 items-center justify-center gap-2 rounded-xl bg-[#00873F] text-[17px] font-semibold text-white hover:bg-[#006E33] disabled:bg-ui-bg-disabled disabled:text-ui-fg-disabled ${tap}`}>
                  {sell.isPending ? tt("Saving the sale", "বিক্রি সেভ হচ্ছে") : <><T en="Confirm payment" bn="নিশ্চিত" /> <Key>Enter</Key></>}
                </button>
              </div>
            </div>
          )}
    </>
  )
}
