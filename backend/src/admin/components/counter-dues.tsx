import { Button, Drawer, Input, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import { taka } from "../lib/kc"
import { useT } from "../lib/lang"
import { sdk } from "../lib/sdk"
import { numberBox } from "../lib/number-box.js"
import { asciiDigits } from "../lib/digits.js"
import { useRequestKey } from "../lib/request-key.js"
import { PAY, solid } from "../lib/colors"
import { PayChip, PayIcon } from "./color-code"

type Customer = { phone: string; name: string; owed: number; sales: { order_id: string; display_id: number; created_at: string; due: number; left: number }[] }
const BY = [{ key: "cash", en: "Cash", bn: "নগদ" }, { key: "bkash", en: "bKash", bn: "বিকাশ" }, { key: "card", en: "Card", bn: "কার্ড" }] as const

/**
 * Who owes the shop (sales on credit), and taking their money. Search the number, type the amount, Enter.
 * The payment goes against the customer's oldest credit sale first; cash goes into the drawer.
 */
export function CounterDues({ open, onClose }: { open: boolean; onClose: () => void }) {
  const qc = useQueryClient()
  const t = useT()
  const [q, setQ] = useState("")
  const [paying, setPaying] = useState<string | null>(null) // the phone being paid for
  const [amount, setAmount] = useState("")
  const [by, setBy] = useState<(typeof BY)[number]["key"]>("cash")
  useEffect(() => { if (open) { setQ(""); setPaying(null) } }, [open])
  const requestKey = useRequestKey(paying, amount, by)
  const dues = useQuery({ queryKey: ["kc-counter-dues"], queryFn: () => sdk.client.fetch<{ customers: Customer[]; total: number }>("/admin/kc/counter/dues"), enabled: open })
  const pay = useMutation({
    mutationFn: (phone: string) => sdk.client.fetch<{ collected: number; still_owed: number }>("/admin/kc/counter/dues", { method: "POST", body: { phone, amount: Number(amount), by, request_key: requestKey } }),
    onSuccess: (r) => {
      toast.success(`${taka(r.collected)} ${t("received", "পাওয়া গেছে")}`, { description: r.still_owed ? `${t("Still owes", "এখনও বাকি")} ${taka(r.still_owed)}` : t("Nothing more is owed.", "আর কোনো বাকি নেই।") })
      setPaying(null); setAmount("")
      for (const k of ["kc-counter-dues", "kc-counter", "kc-cash-closing", "kc-counter-customer", "kc-dashboard"]) qc.invalidateQueries({ queryKey: [k] })
    },
    onError: (e: any) => toast.error(t("Not saved", "সেভ হয়নি"), { description: e.message }),
  })
  const word = q.trim().toLowerCase()
  const list = (dues.data?.customers || []).filter((c) => !word || c.phone.includes(word) || c.name.toLowerCase().includes(word))
  return (
    <Drawer open={open} onOpenChange={(o) => { if (!o) onClose() }}>
      <Drawer.Content>
        <Drawer.Header><Drawer.Title>{t("Customers who owe", "যাদের কাছে বাকি")}{dues.data ? ` · ${taka(dues.data.total)}` : ""}</Drawer.Title></Drawer.Header>
        <Drawer.Body className="flex flex-col gap-3 overflow-y-auto">
          <Input autoFocus type="search" inputMode="numeric" autoComplete="off" placeholder={t("Mobile number or name", "মোবাইল নম্বর বা নাম")} aria-label={t("Find a customer", "ক্রেতা খুঁজুন")} value={q} onChange={(e) => setQ(asciiDigits(e.target.value))} />
          {dues.isLoading ? <Text size="small" className="text-ui-fg-muted">{t("Adding up", "হিসাব করা হচ্ছে")}</Text>
            : dues.isError ? <Text size="small" className="text-ui-fg-error">{t("Could not load. Close this and try again.", "লোড হয়নি। বন্ধ করে আবার চেষ্টা করুন।")}</Text>
            : !list.length ? <Text size="small" className="rounded-xl bg-ui-bg-subtle px-4 py-3 text-ui-fg-subtle">{word ? t("Nobody with that number or name owes anything.", "এই নম্বর বা নামে কোনো বাকি নেই।") : t("Nobody owes the shop anything.", "কারও কাছে কোনো বাকি নেই।")}</Text>
            : list.map((c) => {
              const n = Number(amount)
              const ok = paying === c.phone && n > 0 && n <= c.owed
              return (
                <div key={c.phone} className="rounded-xl bg-ui-bg-subtle px-4 py-3">
                  <div className="flex items-center justify-between gap-3 tabular-nums">
                    <div className="min-w-0">
                      <Text size="small" weight="plus" className="truncate">{c.name || t("Customer", "ক্রেতা")} · {c.phone}</Text>
                      <Text size="xsmall" className="text-ui-fg-muted">{c.sales.map((s) => `KC-${s.display_id} ${taka(s.left)}`).join(" · ")}</Text>
                    </div>
                    <PayChip pay="due" className="shrink-0 text-[18px] font-semibold tabular-nums text-ui-fg-base">{taka(c.owed)}</PayChip>
                    {paying !== c.phone && <Button size="small" onClick={() => { setPaying(c.phone); setAmount(String(c.owed)); setBy("cash") }}>{t("Take payment", "টাকা নিন")}</Button>}
                  </div>
                  {paying === c.phone && (
                    <form className="mt-3 flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (ok) pay.mutate(c.phone) }} onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); setPaying(null) } }}>
                      <Input autoFocus min={1} max={c.owed} step="any" aria-label={t("Amount received", "কত টাকা পেলেন")} className="w-28 tabular-nums" value={amount} {...numberBox((e) => setAmount(e.target.value), { decimal: true })} onFocus={(e) => e.target.select()} />
                      <div role="radiogroup" aria-label={t("Paid by", "কীভাবে দিল")} className="inline-flex gap-1 rounded-lg bg-ui-bg-base p-1">
                        {BY.map((p) => <button key={p.key} type="button" role="radio" aria-checked={by === p.key} onClick={() => setBy(p.key)} style={by === p.key ? solid(PAY[p.key]) : undefined}
                          className={`txt-compact-small-plus inline-flex items-center gap-1.5 rounded-md px-3 py-1 outline-hidden focus-visible:shadow-borders-focus ${by === p.key ? "" : "text-ui-fg-subtle hover:text-ui-fg-base"}`}><PayIcon pay={p.key} size={15} color={by === p.key && p.key !== "bkash" ? "#fff" : undefined} className={by === p.key && p.key === "bkash" ? "rounded-sm bg-[#fff]" : ""} />{t(p.en, p.bn)}</button>)}
                      </div>
                      <Button size="small" type="submit" disabled={!ok} isLoading={pay.isPending}>{t("Save", "সেভ")}</Button>
                      <Button size="small" type="button" variant="secondary" onClick={() => setPaying(null)}>{t("Cancel", "বাতিল")}</Button>
                      {!!amount && !ok && <Text size="xsmall" className="w-full text-ui-fg-error">{t(`Between ৳1 and ${taka(c.owed)}`, `৳1 থেকে ${taka(c.owed)}`)}</Text>}
                    </form>
                  )}
                </div>
              )
            })}
        </Drawer.Body>
        <Drawer.Footer><Button variant="secondary" onClick={onClose}>{t("Close", "বন্ধ")}</Button></Drawer.Footer>
      </Drawer.Content>
    </Drawer>
  )
}
