import { Minus, Plus } from "@medusajs/icons"
import { Button, Drawer, Input, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import { asciiDigits } from "../lib/digits.js"
import { taka } from "../lib/kc"
import { T, useT } from "../lib/lang"
import { sdk } from "../lib/sdk"
import { openDrawer } from "../lib/desktop"
import { readPrefs } from "../lib/print-fit"
import { MODE } from "../lib/colors"

type Payment = "cash" | "bkash" | "card" | "due"
type ReturnOrder = {
  id: string; display_id: number; created_at: string; canceled: boolean; counter: boolean; payment: Payment | null
  name: string; phone: string | null; total: number; paid: number; refunded: number; due_left: number
  items: { id: string; title: string; variant_title: string | null; thumbnail: string | null; quantity: number; returned: number; returnable: number; unit_refund: number; line_total: number; remaining: number }[]
}
const REFUND_BY: { key: Payment; label: string; bn: string }[] = [{ key: "cash", label: "Cash", bn: "নগদ" }, { key: "bkash", label: "bKash", bn: "বিকাশ" }, { key: "card", label: "Card", bn: "কার্ড" }]
// the same formula as lineRefund() in backend/src/lib/finance.ts; the server works the real amount out again
const lineRefund = (lineTotal: number, remaining: number, quantity: number) => (remaining <= 0 || quantity <= 0 ? 0 : Math.round(((lineTotal * Math.min(quantity, remaining)) / remaining) * 100) / 100)
const tap = "outline-hidden transition-[background-color,transform] duration-150 focus-visible:shadow-borders-focus active:scale-[0.97]"

/**
 * A return at the counter. It opens when a receipt's barcode or QR code is scanned (or its number typed):
 * the order appears, the cashier picks how many of each product came back, and confirms the refund.
 */
export function CounterReturn({ code: scanned, onClose }: { code: string; onClose: () => void }) {
  const qc = useQueryClient()
  const t = useT()
  // "?" opens the drawer with no receipt yet (the Return button); the cashier then scans or types one
  const [code, setCode] = useState("")
  const [typed, setTyped] = useState("")
  const [phone, setPhone] = useState("") // a customer without the receipt is found by their number
  const [damaged, setDamaged] = useState<Record<string, boolean>>({})
  useEffect(() => { setCode(scanned === "?" ? "" : scanned); setTyped(""); setPhone("") }, [scanned])
  const byPhone = useQuery({
    queryKey: ["kc-counter-return", "phone", phone],
    queryFn: () => sdk.client.fetch<{ sales: { display_id: number; created_at: string; total: number; items: string }[] }>("/admin/kc/counter/returns", { query: { phone } }),
    enabled: !!phone && !code,
    retry: false,
  })
  const find = () => {
    const text = asciiDigits(typed).trim()
    if (!text) return
    const digits = text.replace(/[\s+-]/g, "")
    if (/^(88)?01\d{9}$/.test(digits)) { setPhone(digits); setCode("") } else { setCode(text.toUpperCase()); setPhone("") }
    setTyped("")
  }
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
  useEffect(() => { setQty({}); setDamaged({}); if (o) setBy(o.due_left > 0 ? "due" : o.payment && o.payment !== "due" ? o.payment : "cash") }, [o?.id])

  const picked = (o?.items || []).filter((i) => qty[i.id] > 0).map((i) => ({ id: i.id, quantity: qty[i.id], damaged: !!damaged[i.id] }))
  const left = o ? Math.max(0, o.paid - o.refunded) : 0
  const refund = Math.min(left, (o?.items || []).reduce((s, i) => s + lineRefund(i.line_total, i.remaining, qty[i.id] || 0), 0))
  const nothingLeft = !!o && o.items.every((i) => i.returnable <= 0)

  const save = useMutation({
    mutationFn: () => sdk.client.fetch<{ refunded: number; warning?: string }>("/admin/kc/counter/returns", { method: "POST", body: { order_id: o!.id, items: picked, refund_by: by } }),
    onSuccess: (r) => {
      if (by === "cash" && r.refunded > 0 && readPrefs().drawer) openDrawer() // the cash to give back is in the drawer (desktop app)
      if (r.warning) toast.warning(t("Return saved", "ফেরত সেভ হয়েছে"), { description: r.warning })
      else toast.success(by === "due" ? t(`${taka(r.refunded)} taken off what they owe`, `বাকি থেকে ${taka(r.refunded)} বাদ গেছে`) : t(`Give back ${taka(r.refunded)}`, `${taka(r.refunded)} ফেরত দিন`), { description: picked.some((p) => p.damaged) ? t(`Return saved on KC-${o!.display_id}. Damaged pieces are not back on the shelf.`, `KC-${o!.display_id}-এ ফেরত সেভ হয়েছে। নষ্ট মাল স্টকে ওঠেনি।`) : t(`Return saved on KC-${o!.display_id}. The items are back in stock.`, `KC-${o!.display_id}-এ ফেরত সেভ হয়েছে। মাল আবার স্টকে উঠেছে।`) })
      for (const key of ["kc-counter", "kc-counter-items", "kc-stock", "kc-dashboard", "kc-counter-return"]) qc.invalidateQueries({ queryKey: [key] })
      onClose()
    },
    onError: (e: any) => toast.error(t("Return not saved", "ফেরত সেভ হয়নি"), { description: e.message }),
  })

  return (
    <Drawer open={!!scanned} onOpenChange={(open) => { if (!open) onClose() }}>
      <Drawer.Content>
        {/* a return is red in the shop's colour code (lib/colors.ts MODE) */}
        <div aria-hidden className="h-1.5 shrink-0" style={{ backgroundColor: MODE.return.color }} />
        <Drawer.Header>
          <Drawer.Title>{o ? t(`Return on KC-${o.display_id}`, `KC-${o.display_id}-এর ফেরত`) : t("Return", "ফেরত")}</Drawer.Title>
        </Drawer.Header>
        <Drawer.Body className="flex flex-col gap-4 overflow-y-auto">
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); find() }}>
            <div className="flex-1"><Input autoFocus={!code} autoComplete="off" placeholder={t("Receipt (KC-209) or mobile number", "রসিদ নম্বর (KC-209) বা মোবাইল নম্বর")} aria-label={t("Receipt number or mobile number", "রসিদ নম্বর বা মোবাইল নম্বর")} value={typed} onChange={(e) => setTyped(e.target.value)} /></div>
            <Button type="submit" variant="secondary"><T en="Find" bn="খুঁজুন" /></Button>
          </form>
          {!code && phone && (byPhone.isLoading ? (
            <Text size="small" className="text-ui-fg-muted">{t(`Looking up ${phone}`, `${phone} খোঁজা হচ্ছে`)}</Text>
          ) : !byPhone.data?.sales.length ? (
            <Text size="small" className="rounded-xl bg-ui-tag-orange-bg px-4 py-3">{(byPhone.error as any)?.message || t(`No sale was made to ${phone}.`, `${phone} নম্বরে কোনো বিক্রি নেই।`)}</Text>
          ) : (
            <div className="space-y-2">
              <Text size="small" className="text-ui-fg-subtle"><T en="Tap the sale the product came from." bn="পণ্যটি যে বিক্রির, সেটায় চাপুন।" /></Text>
              {byPhone.data.sales.map((s) => (
                <button key={s.display_id} type="button" onClick={() => setCode(`KC${s.display_id}`)} className={`block w-full rounded-xl bg-ui-bg-subtle px-4 py-3 text-left tabular-nums hover:bg-ui-bg-subtle-hover ${tap}`}>
                  <span className="txt-compact-small-plus flex justify-between gap-3"><span>KC-{s.display_id} · {new Date(s.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span><span>{taka(s.total)}</span></span>
                  <span className="txt-compact-xsmall mt-1 line-clamp-2 text-ui-fg-subtle">{s.items}</span>
                </button>
              ))}
            </div>
          ))}
          {!code ? null : order.isLoading ? (
            <Text size="small" className="text-ui-fg-muted">{t(`Looking up ${code}`, `${code} খোঁজা হচ্ছে`)}</Text>
          ) : order.isError || !o ? (
            <div className="rounded-xl bg-ui-tag-red-bg px-4 py-3">
              <Text size="small" weight="plus">{t(`No order found for ${code}`, `${code} নম্বরে কোনো অর্ডার পাওয়া যায়নি`)}</Text>
              <Text size="small">{(order.error as any)?.message || t("Scan the barcode on the receipt again, or type its number.", "রসিদের বারকোড আবার স্ক্যান করুন, অথবা নম্বর লিখুন।")}</Text>
            </div>
          ) : (
            <>
              <div className="rounded-xl bg-ui-bg-subtle px-4 py-3 tabular-nums">
                <Text size="small" weight="plus">{o.counter ? t("Counter sale", "কাউন্টার বিক্রি") : t("Website order", "ওয়েবসাইটের অর্ডার")} · {new Date(o.created_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</Text>
                <Text size="small" className="text-ui-fg-subtle">{[o.name && o.name !== "Walk-in customer" ? o.name : "", o.phone].filter(Boolean).join(" · ") || t("Walk-in customer", "দোকানে আসা ক্রেতা")}</Text>
                <Text size="small" className="text-ui-fg-subtle">{o.due_left > 0 ? t(`Sold for ${taka(o.paid)} · still owes ${taka(o.due_left)}`, `বিক্রি ${taka(o.paid)} · এখনো বাকি ${taka(o.due_left)}`) : t(`Paid ${taka(o.paid)}`, `দিয়েছে ${taka(o.paid)}`)}{o.refunded ? t(` · already refunded ${taka(o.refunded)}`, ` · আগে ফেরত দেওয়া ${taka(o.refunded)}`) : ""}</Text>
              </div>
              {o.canceled ? (
                <Text size="small" className="rounded-xl bg-ui-tag-red-bg px-4 py-3"><T en="This order was cancelled, so nothing can be returned on it." bn="এই অর্ডার বাতিল হয়েছে, তাই এতে কিছু ফেরত নেওয়া যাবে না।" /></Text>
              ) : nothingLeft ? (
                <Text size="small" className="rounded-xl bg-ui-tag-orange-bg px-4 py-3">{o.items.some((i) => i.returned) ? t("Everything on this receipt has already been returned.", "এই রসিদের সব মাল আগেই ফেরত নেওয়া হয়েছে।") : t("Nothing on this order has been handed over yet, so there is nothing to return.", "এই অর্ডারের কিছুই এখনো ক্রেতাকে দেওয়া হয়নি, তাই ফেরতের কিছু নেই।")}</Text>
              ) : (
                <Text size="small" className="text-ui-fg-subtle"><T en="Choose how many of each product the customer brought back." bn="ক্রেতা কোন পণ্য কয়টি ফেরত এনেছে, বেছে নিন।" /></Text>
              )}
              <div className="divide-y divide-dashed divide-ui-border-base">
                {o.items.map((i) => {
                  const n = qty[i.id] || 0
                  return (
                    <div key={i.id} className={`py-3 ${i.returnable <= 0 ? "opacity-50" : ""}`}>
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-white shadow-borders-base">{i.thumbnail && <img src={i.thumbnail} alt="" className="h-full w-full object-contain" />}</div>
                      <div className="min-w-0 flex-1">
                        <p className="txt-compact-small-plus line-clamp-2 text-ui-fg-base">{i.title}{i.variant_title ? ` · ${i.variant_title}` : ""}</p>
                        <p className="txt-compact-xsmall tabular-nums text-ui-fg-muted">{t(`Bought ${i.quantity}`, `কিনেছে ${i.quantity}টি`)}{i.remaining > 0 ? t(` · ${taka(i.unit_refund)} each`, ` · ${taka(i.unit_refund)} প্রতিটি`) : ""}{i.returned ? t(` · ${i.returned} already returned`, ` · ${i.returned}টি আগেই ফেরত`) : ""}</p>
                      </div>
                      {i.returnable > 0 && !o.canceled && (
                        <div className="flex shrink-0 items-center rounded-full bg-ui-bg-subtle">
                          <button type="button" aria-label={t(`One fewer ${i.title}`, `${i.title} একটি কম`)} disabled={n <= 0} onClick={() => setQty((q) => ({ ...q, [i.id]: n - 1 }))} className={`flex h-9 w-9 items-center justify-center rounded-full hover:bg-ui-bg-subtle-hover disabled:opacity-40 ${tap}`}><Minus /></button>
                          <span className="txt-compact-small-plus w-7 text-center tabular-nums" aria-label={t(`${n} of ${i.title} to return`, `${i.title} ${n}টি ফেরত`)}>{n}</span>
                          <button type="button" aria-label={t(`One more ${i.title}`, `${i.title} আরও একটি`)} disabled={n >= i.returnable} onClick={() => setQty((q) => ({ ...q, [i.id]: n + 1 }))} className={`flex h-9 w-9 items-center justify-center rounded-full hover:bg-ui-bg-subtle-hover disabled:opacity-40 ${tap}`}><Plus /></button>
                        </div>
                      )}
                    </div>
                    {n > 0 && (
                      <div role="radiogroup" aria-label={t(`Condition of ${i.title}`, `${i.title} কেমন আছে`)} className="mt-2 grid grid-cols-2 gap-2">
                        {[false, true].map((bad) => (
                          <button key={String(bad)} type="button" role="radio" aria-checked={!!damaged[i.id] === bad} onClick={() => setDamaged((d) => ({ ...d, [i.id]: bad }))}
                            className={`txt-compact-small-plus rounded-xl py-2.5 ${tap} ${!!damaged[i.id] === bad ? (bad ? "bg-ui-tag-red-bg text-ui-tag-red-text shadow-[0_0_0_2px_#B91C1C]" : "bg-ui-bg-highlight text-ui-fg-interactive shadow-[0_0_0_2px_#00873F]") : "bg-ui-bg-subtle text-ui-fg-subtle hover:bg-ui-bg-subtle-hover"}`}>{bad ? t("Damaged: do not sell", "নষ্ট: বিক্রি হবে না") : t("Good: back on the shelf", "ভালো: তাকে ফিরবে")}</button>
                        ))}
                      </div>
                    )}
                    </div>
                  )
                })}
              </div>
              {!!picked.length && (
                <div className="space-y-3">
                  <div role="radiogroup" aria-label={t("Give the money back by", "কীভাবে টাকা ফেরত দেবেন")} className={`grid gap-2 ${o.due_left > 0 ? "grid-cols-4" : "grid-cols-3"}`}>
                    {[...REFUND_BY, ...(o.due_left > 0 ? [{ key: "due" as Payment, label: "Off what they owe", bn: "বাকি থেকে বাদ" }] : [])].map((p) => (
                      <button key={p.key} type="button" role="radio" aria-checked={by === p.key} onClick={() => setBy(p.key)}
                        className={`txt-compact-small-plus rounded-xl py-3 ${tap} ${by === p.key ? "bg-ui-bg-highlight text-ui-fg-interactive shadow-[0_0_0_2px_#00873F]" : "bg-ui-bg-subtle text-ui-fg-subtle hover:bg-ui-bg-subtle-hover"}`}>{t(p.label, p.bn)}</button>
                    ))}
                  </div>
                  <div className="flex items-center justify-between rounded-xl bg-[#BDEB3B] px-4 py-3 tabular-nums text-[#10201A]">
                    <span className="txt-compact-small-plus">{by === "due" ? t("Taken off what they owe", "বাকি থেকে বাদ যাবে") : t("Money to give back", "ফেরত দিতে হবে")}</span>
                    <span className="text-[24px] font-semibold leading-none">{taka(refund)}</span>
                  </div>
                </div>
              )}
            </>
          )}
        </Drawer.Body>
        <Drawer.Footer>
          <Button variant="secondary" onClick={onClose}><T en="Close" bn="বন্ধ" /></Button>
          <Button disabled={!picked.length || save.isPending} isLoading={save.isPending} onClick={() => save.mutate()}>{t("Confirm return", "ফেরত নিশ্চিত")}{picked.length ? ` · ${taka(refund)}` : ""}</Button>
        </Drawer.Footer>
      </Drawer.Content>
    </Drawer>
  )
}
