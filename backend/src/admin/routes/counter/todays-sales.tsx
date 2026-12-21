import { Badge, Button, Container, Input, Text } from "@medusajs/ui"
import { Link } from "react-router-dom"
import { T, useT } from "../../lib/lang"
import { taka } from "../../lib/kc"
import { type Fixable, type Fixing, type Summary, type SummaryOrder, PAYMENTS } from "./types"
import { dot, payColor } from "../../lib/colors"

type Props = { printReceipt: (orderId: string) => void; fix: { isPending: boolean; mutate: () => void }; fixing: Fixing | null; owner: boolean; paidLabel: (o: SummaryOrder) => string; paidOneWay: (o: SummaryOrder) => boolean; review: boolean; s: Summary | undefined; setFixing: (f: Fixing | null) => void; setReturning: (code: string) => void }

export function TodaysSales({ printReceipt, fix, fixing, owner, paidLabel, paidOneWay, review, s, setFixing, setReturning }: Props) {
  const tt = useT()
  return (
    <>
      {!!s?.recent.length && (
        <Container className={`divide-y p-0 ${review ? "max-md:hidden" : ""}`}>
          <div className="px-5 py-3"><Text size="small" weight="plus"><T en="Today's counter sales" bn="আজকের কাউন্টার বিক্রি" /></Text></div>
          {s.recent.map((o) => fixing?.id === o.id ? (
            <form key={o.id} className="flex flex-wrap items-center gap-2 bg-ui-bg-subtle px-5 py-2.5" onSubmit={(e) => { e.preventDefault(); fix.mutate() }} onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); setFixing(null) } }}>
              <Text size="small" weight="plus" className="w-16">#{o.display_id}</Text>
              <div role="radiogroup" aria-label={tt("Paid by", "কীভাবে দিয়েছে")} className="inline-flex gap-1 rounded-lg bg-ui-bg-base p-1">
                {PAYMENTS.map((p) => <button key={p.key} type="button" role="radio" aria-checked={fixing.payment === p.key} onClick={() => setFixing({ ...fixing, payment: p.key })}
                  className={`txt-compact-small-plus rounded-md px-3 py-1 outline-hidden focus-visible:shadow-borders-focus ${fixing.payment === p.key ? "bg-[#10201A] text-white" : "text-ui-fg-subtle hover:text-ui-fg-base"}`}><T en={p.label} bn={p.bn} /></button>)}
              </div>
              {fixing.payment === "bkash" && <Input autoFocus size="small" maxLength={12} placeholder="TrxID" aria-label={tt("bKash transaction ID", "বিকাশ ট্রানজেকশন আইডি")} className="w-36 font-mono uppercase" value={fixing.trx} onChange={(e) => setFixing({ ...fixing, trx: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "") })} />}
              <Button size="small" type="submit" isLoading={fix.isPending} disabled={fixing.payment === "bkash" && !/^[A-Z0-9]{8,12}$/.test(fixing.trx)}><T en="Save" bn="সেভ" /></Button>
              <Button size="small" type="button" variant="secondary" onClick={() => setFixing(null)}><T en="Cancel" bn="বাতিল" /></Button>
            </form>
          ) : (
            <div key={o.id} className="flex items-center gap-3 px-5 py-2.5 tabular-nums">
              <Link to={`/orders/${o.id}`} className="txt-compact-small-plus w-16 text-ui-fg-interactive hover:text-ui-fg-interactive-hover">#{o.display_id}</Link>
              <Text size="small" className="w-16 text-ui-fg-muted">{new Date(o.created_at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</Text>
              {/* owner: tap the payment badge to correct a sale rung up under the wrong method */}
              {/* a sale paid in two parts or on credit shows each part and cannot be changed here */}
              {/* the way it was paid, in its colour: one dot per part (cash and bKash, or credit) */}
              <span aria-hidden className="flex w-4 shrink-0 gap-0.5">{(o.parts && Object.keys(o.parts).length ? Object.keys(o.parts) : [o.payment]).slice(0, 2).map((k) => <span key={k} style={dot(payColor(k), 8)} />)}</span>
              {owner && paidOneWay(o)
                ? <button type="button" title={tt("Change how this sale was paid", "কীভাবে দিয়েছে তা বদলান")} onClick={() => setFixing({ id: o.id, display_id: o.display_id, payment: o.payment as Fixable, trx: o.transaction_id || "" })} className="rounded-md outline-hidden focus-visible:shadow-borders-focus"><Badge size="2xsmall">{paidLabel(o)} ✎</Badge></button>
                : <Badge size="2xsmall" color={o.parts?.due ? "orange" : "grey"}>{paidLabel(o)}</Badge>}
              <Text size="small" className="flex-1 truncate text-ui-fg-muted">{[o.transaction_id && `TrxID ${o.transaction_id}`, o.phone].filter(Boolean).join(" · ")}</Text>
              <Text size="small" weight="plus">{taka(o.total)}</Text>
              <Button size="small" variant="transparent" onClick={() => setReturning(`KC${o.display_id}`)}><T en="Return" bn="ফেরত" /></Button>
              <Button size="small" variant="transparent" onClick={() => printReceipt(o.id)}><T en="Receipt" bn="রসিদ" /></Button>
            </div>
          ))}
        </Container>
      )}
    </>
  )
}
