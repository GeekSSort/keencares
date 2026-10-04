import { Minus, Plus } from "@medusajs/icons"
import { Button, Drawer, Input, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import { taka } from "../lib/kc"
import { sdk } from "../lib/sdk"

type Payment = "cash" | "bkash" | "card"
type ReturnOrder = {
  id: string; display_id: number; created_at: string; canceled: boolean; counter: boolean; payment: Payment | null
  name: string; phone: string | null; total: number; paid: number; refunded: number
  items: { id: string; title: string; variant_title: string | null; thumbnail: string | null; quantity: number; returned: number; returnable: number; unit_refund: number; line_total: number; remaining: number }[]
}
const REFUND_BY: { key: Payment; label: string }[] = [{ key: "cash", label: "Cash" }, { key: "bkash", label: "bKash" }, { key: "card", label: "Card" }]
// the same formula as lineRefund() in backend/src/lib/finance.ts; the server works the real amount out again
const lineRefund = (lineTotal: number, remaining: number, quantity: number) => (remaining <= 0 || quantity <= 0 ? 0 : Math.round(((lineTotal * Math.min(quantity, remaining)) / remaining) * 100) / 100)
const tap = "outline-none transition-[background-color,transform] duration-150 focus-visible:shadow-borders-focus active:scale-[0.97]"

/**
 * A return at the counter. It opens when a receipt's barcode or QR code is scanned (or its number typed):
 * the order appears, the cashier picks how many of each product came back, and confirms the refund.
 */
export function CounterReturn({ code: scanned, onClose }: { code: string; onClose: () => void }) {
  const qc = useQueryClient()
  // "?" opens the drawer with no receipt yet (the Return button); the cashier then scans or types one
  const [code, setCode] = useState("")
  const [typed, setTyped] = useState("")
  useEffect(() => { setCode(scanned === "?" ? "" : scanned); setTyped("") }, [scanned])
  const [qty, setQty] = useState<Record<string, number>>({})
  const [by, setBy] = useState<Payment>("cash")
  const order = useQuery({
    queryKey: ["kc-counter-return", code],
    queryFn: () => sdk.client.fetch<ReturnOrder>("/admin/kc/counter/returns", { query: { code } }),
    enabled: !!code,
    retry: false,
  })
  const o = order.data
  // start from nothing selected, and refund the way the customer paid
  useEffect(() => { setQty({}); if (o?.payment) setBy(o.payment) }, [o?.id])

  const picked = (o?.items || []).filter((i) => qty[i.id] > 0).map((i) => ({ id: i.id, quantity: qty[i.id] }))
  const left = o ? Math.max(0, o.paid - o.refunded) : 0
  const refund = Math.min(left, (o?.items || []).reduce((s, i) => s + lineRefund(i.line_total, i.remaining, qty[i.id] || 0), 0))
  const nothingLeft = !!o && o.items.every((i) => i.returnable <= 0)

  const save = useMutation({
    mutationFn: () => sdk.client.fetch<{ refunded: number; warning?: string }>("/admin/kc/counter/returns", { method: "POST", body: { order_id: o!.id, items: picked, refund_by: by } }),
    onSuccess: (r) => {
      if (r.warning) toast.warning("Return saved", { description: r.warning })
      else toast.success(`Give back ${taka(r.refunded)}`, { description: `Return saved on KC-${o!.display_id}. The items are back in stock.` })
      for (const key of ["kc-counter", "kc-counter-items", "kc-stock", "kc-dashboard", "kc-counter-return"]) qc.invalidateQueries({ queryKey: [key] })
      onClose()
    },
    onError: (e: any) => toast.error("Return not saved", { description: e.message }),
  })

  return (
    <Drawer open={!!scanned} onOpenChange={(open) => { if (!open) onClose() }}>
      <Drawer.Content>
        <Drawer.Header>
          <Drawer.Title>{o ? `Return on KC-${o.display_id}` : "Return"}</Drawer.Title>
        </Drawer.Header>
        <Drawer.Body className="flex flex-col gap-4 overflow-y-auto">
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (typed.trim()) { setCode(typed.trim().toUpperCase()); setTyped("") } }}>
            <div className="flex-1"><Input autoFocus={!code} autoComplete="off" placeholder="Scan the receipt, or type its number (KC-209)" aria-label="Receipt number" value={typed} onChange={(e) => setTyped(e.target.value)} /></div>
            <Button type="submit" variant="secondary">Find</Button>
          </form>
          {!code ? null : order.isLoading ? (
            <Text size="small" className="text-ui-fg-muted">Looking up {code}</Text>
          ) : order.isError || !o ? (
            <div className="rounded-xl bg-ui-tag-red-bg px-4 py-3">
              <Text size="small" weight="plus">No order found for {code}</Text>
              <Text size="small">{(order.error as any)?.message || "Scan the barcode on the receipt again, or type its number."}</Text>
            </div>
          ) : (
            <>
              <div className="rounded-xl bg-ui-bg-subtle px-4 py-3 tabular-nums">
                <Text size="small" weight="plus">{o.counter ? "Counter sale" : "Website order"} · {new Date(o.created_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</Text>
                <Text size="small" className="text-ui-fg-subtle">{[o.name && o.name !== "Walk-in customer" ? o.name : "", o.phone].filter(Boolean).join(" · ") || "Walk-in customer"}</Text>
                <Text size="small" className="text-ui-fg-subtle">Paid {taka(o.paid)}{o.refunded ? ` · already refunded ${taka(o.refunded)}` : ""}</Text>
              </div>
              {o.canceled ? (
                <Text size="small" className="rounded-xl bg-ui-tag-red-bg px-4 py-3">This order was cancelled, so nothing can be returned on it.</Text>
              ) : nothingLeft ? (
                <Text size="small" className="rounded-xl bg-ui-tag-orange-bg px-4 py-3">{o.items.some((i) => i.returned) ? "Everything on this receipt has already been returned." : "Nothing on this order has been handed over yet, so there is nothing to return."}</Text>
              ) : (
                <Text size="small" className="text-ui-fg-subtle">Choose how many of each product the customer brought back.</Text>
              )}
              <div className="divide-y divide-dashed divide-ui-border-base">
                {o.items.map((i) => {
                  const n = qty[i.id] || 0
                  return (
                    <div key={i.id} className={`flex items-center gap-3 py-3 ${i.returnable <= 0 ? "opacity-50" : ""}`}>
                      <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-white shadow-borders-base">{i.thumbnail && <img src={i.thumbnail} alt="" className="h-full w-full object-contain" />}</div>
                      <div className="min-w-0 flex-1">
                        <p className="txt-compact-small-plus line-clamp-2 text-ui-fg-base">{i.title}{i.variant_title ? ` · ${i.variant_title}` : ""}</p>
                        <p className="txt-compact-xsmall tabular-nums text-ui-fg-muted">Bought {i.quantity}{i.remaining > 0 ? ` · ${taka(i.unit_refund)} each` : ""}{i.returned ? ` · ${i.returned} already returned` : ""}</p>
                      </div>
                      {i.returnable > 0 && !o.canceled && (
                        <div className="flex shrink-0 items-center rounded-full bg-ui-bg-subtle">
                          <button type="button" aria-label={`One fewer ${i.title}`} disabled={n <= 0} onClick={() => setQty((q) => ({ ...q, [i.id]: n - 1 }))} className={`flex h-9 w-9 items-center justify-center rounded-full hover:bg-ui-bg-subtle-hover disabled:opacity-40 ${tap}`}><Minus /></button>
                          <span className="txt-compact-small-plus w-7 text-center tabular-nums" aria-label={`${n} of ${i.title} to return`}>{n}</span>
                          <button type="button" aria-label={`One more ${i.title}`} disabled={n >= i.returnable} onClick={() => setQty((q) => ({ ...q, [i.id]: n + 1 }))} className={`flex h-9 w-9 items-center justify-center rounded-full hover:bg-ui-bg-subtle-hover disabled:opacity-40 ${tap}`}><Plus /></button>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
              {!!picked.length && (
                <div className="space-y-3">
                  <div role="radiogroup" aria-label="Give the money back by" className="grid grid-cols-3 gap-2">
                    {REFUND_BY.map((p) => (
                      <button key={p.key} type="button" role="radio" aria-checked={by === p.key} onClick={() => setBy(p.key)}
                        className={`txt-compact-small-plus rounded-xl py-3 ${tap} ${by === p.key ? "bg-ui-bg-highlight text-ui-fg-interactive shadow-[0_0_0_2px_#00873F]" : "bg-ui-bg-subtle text-ui-fg-subtle hover:bg-ui-bg-subtle-hover"}`}>{p.label}</button>
                    ))}
                  </div>
                  <div className="flex items-center justify-between rounded-xl bg-[#BDEB3B] px-4 py-3 tabular-nums text-[#10201A]">
                    <span className="txt-compact-small-plus">Money to give back</span>
                    <span className="text-[24px] font-semibold leading-none">{taka(refund)}</span>
                  </div>
                </div>
              )}
            </>
          )}
        </Drawer.Body>
        <Drawer.Footer>
          <Button variant="secondary" onClick={onClose}>Close</Button>
          <Button disabled={!picked.length || save.isPending} isLoading={save.isPending} onClick={() => save.mutate()}>Confirm return{picked.length ? ` · ${taka(refund)}` : ""}</Button>
        </Drawer.Footer>
      </Drawer.Content>
    </Drawer>
  )
}
