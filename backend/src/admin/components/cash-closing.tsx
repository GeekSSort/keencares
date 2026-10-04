import { Button, Drawer, Input, Label, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import { taka } from "../lib/kc"
import { sdk } from "../lib/sdk"

type Closing = { id: string; day: string; created_at: string; opening: number; cash_sales: number; cash_refunds: number; expected: number; counted: number; difference: number; carried: number; note: string | null }
type State = { since: string; opening: number; cash_sales: number; sales: number; cash_refunds: number; expected: number; last_closed_at: string | null; history: Closing[] }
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
  const [counted, setCounted] = useState("")
  const [carried, setCarried] = useState("")
  const [note, setNote] = useState("")
  const state = useQuery({ queryKey: ["kc-cash-closing"], queryFn: () => sdk.client.fetch<State>("/admin/kc/counter/closing"), enabled: open })
  useEffect(() => { if (open) { setCounted(""); setCarried(""); setNote("") } }, [open])
  const s = state.data
  const c = whole(counted)
  const keep = carried === "" ? 0 : whole(carried)
  const diff = s && c !== null ? c - s.expected : null
  const save = useMutation({
    mutationFn: () => sdk.client.fetch("/admin/kc/counter/closing", { method: "POST", body: { counted: c, carried: keep, note: note.trim() || null } }),
    onSuccess: () => {
      toast.success("Day closed", { description: diff === 0 ? "The drawer matches." : `The drawer is ${taka(Math.abs(diff!))} ${diff! < 0 ? "short" : "over"}.` })
      qc.invalidateQueries({ queryKey: ["kc-cash-closing"] }); onClose()
    },
    onError: (e: any) => toast.error("Closing not saved", { description: e.message }),
  })

  return (
    <Drawer open={open} onOpenChange={(o) => { if (!o) onClose() }}>
      <Drawer.Content>
        <Drawer.Header><Drawer.Title>Close the day</Drawer.Title></Drawer.Header>
        <Drawer.Body className="flex flex-col gap-4 overflow-y-auto">
          {state.isLoading || !s ? <Text size="small" className="text-ui-fg-muted">{state.isError ? "Could not load the drawer figures. Close this and try again." : "Adding up the cash"}</Text> : (
            <>
              <div className="space-y-2 rounded-xl bg-ui-bg-subtle px-4 py-3">
                <Text size="xsmall" className="text-ui-fg-muted">Since {s.last_closed_at ? `the last closing, ${new Date(s.last_closed_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}` : "this morning (no closing has been done before)"}</Text>
                <Row label="Left in the drawer last time" value={taka(s.opening)} />
                <Row label={`Cash sales (${s.sales})`} value={`+ ${taka(s.cash_sales)}`} />
                <Row label="Cash refunds given" value={`− ${taka(s.cash_refunds)}`} />
                <Row strong label="Should be in the drawer" value={taka(s.expected)} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="cc-counted" size="small">Cash you counted (৳)</Label>
                <input id="cc-counted" type="number" min={0} step={1} inputMode="numeric" autoFocus value={counted} onChange={(e) => setCounted(e.target.value)}
                  className="h-14 w-full rounded-xl bg-ui-bg-field px-4 text-[24px] font-semibold tabular-nums text-ui-fg-base shadow-borders-base outline-none transition-shadow [appearance:textfield] focus:shadow-borders-interactive-with-active [&::-webkit-inner-spin-button]:appearance-none" />
              </div>
              {diff !== null && (
                <div className={`flex items-center justify-between rounded-xl px-4 py-3 tabular-nums ${diff === 0 ? "bg-[#BDEB3B] text-[#10201A]" : diff < 0 ? "bg-ui-tag-red-bg text-ui-tag-red-text" : "bg-ui-tag-orange-bg text-ui-tag-orange-text"}`}>
                  <span className="txt-compact-small-plus">{diff === 0 ? "The drawer matches" : diff < 0 ? "Short by" : "Over by"}</span>
                  {diff !== 0 && <span className="text-[24px] font-semibold leading-none">{taka(Math.abs(diff))}</span>}
                </div>
              )}
              <div className="space-y-1">
                <Label htmlFor="cc-keep" size="small">Leave in the drawer for tomorrow (৳)</Label>
                <Input id="cc-keep" type="number" min={0} step={1} placeholder="0" className="tabular-nums" value={carried} onChange={(e) => setCarried(e.target.value)} />
                <Text size="xsmall" className={`tabular-nums ${c !== null && keep !== null && keep > c ? "text-ui-fg-error" : "text-ui-fg-muted"}`}>
                  {c !== null && keep !== null ? (keep > c ? "That is more than the cash you counted." : `${taka(c - keep)} is taken out of the drawer.`) : "The rest is taken out (to the bank or the owner)."}
                </Text>
              </div>
              <div className="space-y-1"><Label htmlFor="cc-note" size="small">Note (optional)</Label><Input id="cc-note" maxLength={200} placeholder="Why the drawer is short or over" value={note} onChange={(e) => setNote(e.target.value)} /></div>
              {!!s.history.length && (
                <div className="space-y-1.5">
                  <Text size="small" weight="plus">Earlier closings</Text>
                  {s.history.map((h) => (
                    <div key={h.id} className="txt-compact-xsmall flex items-baseline justify-between gap-3 tabular-nums text-ui-fg-subtle">
                      <span>{new Date(h.created_at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} · counted {taka(h.counted)}</span>
                      <span className={h.difference < 0 ? "text-ui-fg-error" : ""}>{h.difference === 0 ? "matched" : `${taka(Math.abs(h.difference))} ${h.difference < 0 ? "short" : "over"}`}</span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </Drawer.Body>
        <Drawer.Footer>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button disabled={c === null || keep === null || keep > c || save.isPending} isLoading={save.isPending} onClick={() => save.mutate()}>Close the day</Button>
        </Drawer.Footer>
      </Drawer.Content>
    </Drawer>
  )
}
