import { Button, Drawer, Input, Label, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import { taka } from "../lib/kc"
import { T, useT } from "../lib/lang"
import { sdk } from "../lib/sdk"
import { numberBox } from "../lib/number-box.js"
import { STATUS, dot, soft } from "../lib/colors"

type Closing = { id: string; day: string; created_at: string; opening: number; cash_sales: number; cash_refunds: number; expected: number; counted: number; difference: number; carried: number; note: string | null }
type State = { since: string; opening: number; cash_sales: number; sales: number; cash_collected?: number; cash_refunds: number; paid_out?: number; expected: number; last_closed_at: string | null; history: Closing[] }
const whole = (text: string) => { const n = Number(text); return text !== "" && Number.isInteger(n) && n >= 0 ? n : null }
const Row = ({ label, value, strong }: { label: string; value: string; strong?: boolean }) => (
  <div className={`flex items-baseline justify-between gap-3 tabular-nums ${strong ? "txt-compact-medium-plus border-t border-dashed border-ui-border-base pt-2" : "txt-compact-small text-ui-fg-subtle"}`}><span>{label}</span><span>{value}</span></div>
)

/**
 * Close the day: the till says how much cash the drawer should hold, the cashier counts it and types the number,
 * and the difference is recorded. What is left in the drawer becomes the next day's opening amount.
 */
export function CashClosing({ open, onClose }: { open: boolean; onClose: () => void }) {
  const qc = useQueryClient()
  const t = useT()
  const [counted, setCounted] = useState("")
  const [carried, setCarried] = useState("")
  const [note, setNote] = useState("")
  const state = useQuery({ queryKey: ["kc-cash-closing"], queryFn: () => sdk.client.fetch<State>("/admin/kc/counter/closing"), enabled: open })
  useEffect(() => { if (open) { setCounted(""); setCarried(""); setNote("") } }, [open])
  // the most recent closing can be corrected (a miscount); older ones are history
  const [fixing, setFixing] = useState<{ id: string; counted: string; carried: string; note: string } | null>(null)
  const owner = !document.documentElement.classList.contains("kc-cashier")
  const fix = useMutation({
    mutationFn: () => sdk.client.fetch(`/admin/kc/counter/closing/${fixing!.id}`, { method: "POST", body: { counted: Number(fixing!.counted), carried: Number(fixing!.carried) || 0, note: fixing!.note.trim() || null } }),
    onSuccess: () => { toast.success(t("Closing corrected", "হিসাব ঠিক করা হয়েছে")); setFixing(null); qc.invalidateQueries({ queryKey: ["kc-cash-closing"] }) },
    onError: (e: any) => toast.error(t("Not saved", "সেভ হয়নি"), { description: e.message }),
  })
  const s = state.data
  const c = whole(counted)
  const keep = carried === "" ? 0 : whole(carried)
  const diff = s && c !== null ? c - s.expected : null
  const save = useMutation({
    mutationFn: () => sdk.client.fetch("/admin/kc/counter/closing", { method: "POST", body: { counted: c, carried: keep, note: note.trim() || null } }),
    onSuccess: () => {
      toast.success(t("Day closed", "দিন শেষ করা হয়েছে"), { description: diff === 0 ? t("The drawer matches.", "ড্রয়ার মিলেছে।") : t(`The drawer is ${taka(Math.abs(diff!))} ${diff! < 0 ? "short" : "over"}.`, `ড্রয়ারে ${taka(Math.abs(diff!))} ${diff! < 0 ? "কম" : "বেশি"}।`) })
      qc.invalidateQueries({ queryKey: ["kc-cash-closing"] }); onClose()
    },
    onError: (e: any) => toast.error(t("Closing not saved", "দিন শেষ সেভ হয়নি"), { description: e.message }),
  })

  return (
    <Drawer open={open} onOpenChange={(o) => { if (!o) onClose() }}>
      <Drawer.Content>
        <Drawer.Header><Drawer.Title><T en="Close the day" bn="দিন শেষ" /></Drawer.Title></Drawer.Header>
        <Drawer.Body className="flex flex-col gap-4 overflow-y-auto">
          {state.isLoading || !s ? <Text size="small" className="text-ui-fg-muted">{state.isError ? t("Could not load the drawer figures. Close this and try again.", "ড্রয়ারের হিসাব আনা যায়নি। বন্ধ করে আবার চেষ্টা করুন।") : t("Adding up the cash", "নগদ হিসাব করা হচ্ছে")}</Text> : (
            <>
              <div className="space-y-2 rounded-xl bg-ui-bg-subtle px-4 py-3">
                <Text size="xsmall" className="text-ui-fg-muted">{s.last_closed_at ? t(`Since the last closing, ${new Date(s.last_closed_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}`, `শেষবার দিন শেষ করার পর থেকে, ${new Date(s.last_closed_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}`) : t("Since this morning (no closing has been done before)", "আজ সকাল থেকে (আগে কখনো দিন শেষ করা হয়নি)")}</Text>
                <Row label={t("Left in the drawer last time", "আগের বার ড্রয়ারে রাখা")} value={taka(s.opening)} />
                <Row label={t(`Cash sales (${s.sales})`, `নগদ বিক্রি (${s.sales})`)} value={`+ ${taka(s.cash_sales)}`} />
                {!!s.cash_collected && <Row label={t("Cash from customers who owed", "বাকির টাকা নগদে পাওয়া")} value={`+ ${taka(s.cash_collected)}`} />}
                <Row label={t("Cash refunds given", "নগদ ফেরত দেওয়া")} value={`− ${taka(s.cash_refunds)}`} />
                {!!s.paid_out && <Row label={t("Paid out of the drawer (suppliers, expenses)", "ড্রয়ার থেকে দেওয়া (সাপ্লায়ার, খরচ)")} value={`− ${taka(s.paid_out)}`} />}
                <Row strong label={t("Should be in the drawer", "ড্রয়ারে থাকার কথা")} value={taka(s.expected)} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="cc-counted" size="small"><T en="Cash you counted (৳)" bn="গুনে পাওয়া নগদ (৳)" /></Label>
                <input id="cc-counted" min={0} step={1} autoFocus value={counted} {...numberBox((e) => setCounted(e.target.value))}
                  className="h-14 w-full rounded-xl bg-ui-bg-field px-4 text-[24px] font-semibold tabular-nums text-ui-fg-base shadow-borders-base outline-hidden transition-shadow [appearance:textfield] focus:shadow-borders-interactive-with-active [&::-webkit-inner-spin-button]:appearance-none" />
              </div>
              {diff !== null && (
                <div style={soft(STATUS[diff === 0 ? "ok" : diff < 0 ? "bad" : "warn"], 14)} className={`flex items-center justify-between rounded-xl border px-4 py-3 tabular-nums ${diff < 0 ? "text-ui-fg-error" : "text-ui-fg-base"}`}>
                  <span className="txt-compact-small-plus inline-flex items-center gap-2"><span aria-hidden style={dot(STATUS[diff === 0 ? "ok" : diff < 0 ? "bad" : "warn"], 10)} />{diff === 0 ? t("The drawer matches", "ড্রয়ার মিলেছে") : diff < 0 ? t("Short by", "কম") : t("Over by", "বেশি")}</span>
                  {diff !== 0 && <span className="text-[24px] font-semibold leading-none">{taka(Math.abs(diff))}</span>}
                </div>
              )}
              <div className="space-y-1">
                <Label htmlFor="cc-keep" size="small"><T en="Leave in the drawer for tomorrow (৳)" bn="কালকের জন্য ড্রয়ারে রাখুন (৳)" /></Label>
                <Input id="cc-keep" min={0} step={1} placeholder="0" className="tabular-nums" value={carried} {...numberBox((e) => setCarried(e.target.value))} />
                <Text size="xsmall" className={`tabular-nums ${c !== null && keep !== null && keep > c ? "text-ui-fg-error" : "text-ui-fg-muted"}`}>
                  {c !== null && keep !== null ? (keep > c ? t("That is more than the cash you counted.", "এটা গুনে পাওয়া নগদের চেয়ে বেশি।") : t(`${taka(c - keep)} is taken out of the drawer.`, `ড্রয়ার থেকে ${taka(c - keep)} তুলে নেওয়া হবে।`)) : t("The rest is taken out (to the bank or the owner).", "বাকি টাকা তুলে নেওয়া হয় (ব্যাংকে বা মালিকের কাছে)।")}
                </Text>
              </div>
              <div className="space-y-1"><Label htmlFor="cc-note" size="small"><T en="Note (optional)" bn="নোট (চাইলে)" /></Label><Input id="cc-note" maxLength={200} placeholder={t("Why the drawer is short or over", "ড্রয়ারে কেন কম বা বেশি")} value={note} onChange={(e) => setNote(e.target.value)} /></div>
              {!!s.history.length && (
                <div className="space-y-1.5">
                  <Text size="small" weight="plus"><T en="Earlier closings" bn="আগের দিন শেষের হিসাব" /></Text>
                  {s.history.map((h, i) => fixing?.id === h.id ? (
                    <form key={h.id} className="space-y-2 rounded-xl bg-ui-bg-subtle p-3" onSubmit={(e) => { e.preventDefault(); if (whole(fixing.counted) !== null) fix.mutate() }}>
                      <Text size="small" weight="plus">{t(`Correct this closing (it expected ${taka(h.expected)})`, `এই হিসাব ঠিক করুন (থাকার কথা ছিল ${taka(h.expected)})`)}</Text>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="space-y-1"><Label size="xsmall"><T en="Cash counted (৳)" bn="গুনে পাওয়া নগদ (৳)" /></Label><Input autoFocus size="small" min={0} step={1} className="tabular-nums" value={fixing.counted} {...numberBox((e) => setFixing({ ...fixing, counted: e.target.value }))} /></div>
                        <div className="space-y-1"><Label size="xsmall"><T en="Left in the drawer (৳)" bn="ড্রয়ারে রাখা (৳)" /></Label><Input size="small" min={0} step={1} className="tabular-nums" value={fixing.carried} {...numberBox((e) => setFixing({ ...fixing, carried: e.target.value }))} /></div>
                      </div>
                      <Input size="small" maxLength={200} placeholder={t("Note", "নোট")} aria-label={t("Note", "নোট")} value={fixing.note} onChange={(e) => setFixing({ ...fixing, note: e.target.value })} />
                      <div className="flex gap-2"><Button size="small" type="submit" disabled={whole(fixing.counted) === null} isLoading={fix.isPending}><T en="Save" bn="সেভ" /></Button><Button size="small" type="button" variant="secondary" onClick={() => setFixing(null)}><T en="Cancel" bn="বাতিল" /></Button></div>
                    </form>
                  ) : (
                    <div key={h.id} className="txt-compact-xsmall flex items-baseline justify-between gap-3 tabular-nums text-ui-fg-subtle">
                      <span>{new Date(h.created_at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} · {t(`counted ${taka(h.counted)}`, `গুনে ${taka(h.counted)}`)}</span>
                      <span className="flex items-baseline gap-2">
                        <span className={h.difference < 0 ? "text-ui-fg-error" : ""}>{h.difference === 0 ? t("matched", "মিলেছে") : t(`${taka(Math.abs(h.difference))} ${h.difference < 0 ? "short" : "over"}`, `${taka(Math.abs(h.difference))} ${h.difference < 0 ? "কম" : "বেশি"}`)}</span>
                        {i === 0 && owner && <button type="button" className="text-ui-fg-interactive outline-hidden hover:underline focus-visible:underline" onClick={() => setFixing({ id: h.id, counted: String(h.counted), carried: String(h.carried), note: h.note || "" })}><T en="Correct" bn="ঠিক করুন" /></button>}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </Drawer.Body>
        <Drawer.Footer>
          <Button variant="secondary" onClick={onClose}><T en="Cancel" bn="বাতিল" /></Button>
          <Button disabled={c === null || keep === null || keep > c || save.isPending} isLoading={save.isPending} onClick={() => save.mutate()}><T en="Close the day" bn="দিন শেষ" /></Button>
        </Drawer.Footer>
      </Drawer.Content>
    </Drawer>
  )
}
