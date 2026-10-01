import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ChatBubbleLeftRight } from "@medusajs/icons"
import { Badge, Button, Container, Heading, Input, Text, Textarea, toast } from "@medusajs/ui"
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Link } from "react-router-dom"
import { sdk } from "../../lib/sdk"

type Ticket = {
  id: string; number: string; name: string; phone: string; email: string | null; order_number: string | null
  topic: "order" | "delivery" | "product" | "refund" | "other"; message: string; status: "open" | "resolved"
  due_at: string; resolved_at: string | null; staff_note: string | null; created_at: string
}
const TABS = ["open", "overdue", "resolved", "all"] as const
const TOPIC: Record<Ticket["topic"], string> = { order: "Order", delivery: "Delivery", product: "Product", refund: "Return / refund", other: "Other" }
const PAGE = 20

/** "due in 5h" / "3h overdue" */
const dueLabel = (t: Ticket) => {
  if (t.status === "resolved") return null
  const h = Math.round((new Date(t.due_at).getTime() - Date.now()) / 3600_000)
  return h >= 0
    ? { text: `Reply due in ${h < 1 ? "<1" : h}h`, color: (h < 12 ? "orange" : "grey") as "orange" | "grey" }
    : { text: `${-h}h overdue`, color: "red" as const }
}

const SupportPage = () => {
  const qc = useQueryClient()
  const [tab, setTab] = useState<(typeof TABS)[number]>("open")
  const [q, setQ] = useState("")
  const [page, setPage] = useState(0)
  const [noting, setNoting] = useState<string | null>(null)
  const [note, setNote] = useState("")
  const { data, isLoading } = useQuery({
    queryKey: ["kc-tickets", tab, q, page],
    queryFn: () => sdk.client.fetch<{ tickets: Ticket[]; count: number; open_count: number; overdue_count: number }>("/admin/kc/support-tickets", {
      query: { status: tab, q: q || undefined, limit: PAGE, offset: page * PAGE },
    }),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  })
  const update = useMutation({
    mutationFn: (v: { id: string; status?: Ticket["status"]; staff_note?: string | null }) =>
      sdk.client.fetch(`/admin/kc/support-tickets/${v.id}`, { method: "POST", body: { status: v.status, staff_note: v.staff_note } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["kc-tickets"] }); setNoting(null); toast.success("Saved") },
    onError: (e: any) => toast.error(e.message),
  })
  const tickets = data?.tickets ?? []
  const count = data?.count ?? 0

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between px-6 py-4">
        <div>
          <Heading level="h1">Support</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Messages from the Contact page. The customer gets an SMS with the ticket number and is promised a reply within 72 hours — call or SMS them, then mark it resolved.
          </Text>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 px-6 py-3">
        {TABS.map((t) => {
          const n = t === "open" ? data?.open_count : t === "overdue" ? data?.overdue_count : 0
          return (
            <button key={t} onClick={() => { setTab(t); setPage(0) }}
              className={`txt-compact-small-plus rounded-full px-3 py-1.5 capitalize transition-all ${tab === t ? "bg-ui-button-inverted text-white shadow" : "bg-ui-bg-subtle text-ui-fg-subtle hover:bg-ui-bg-subtle-hover"} ${t === "overdue" && n ? "ring-1 ring-ui-tag-red-border" : ""}`}>
              {t}{n ? ` · ${n}` : ""}
            </button>
          )
        })}
        <Input size="small" type="search" placeholder="Ticket, name, phone, order" className="ml-auto max-w-[260px]" value={q} onChange={(e) => { setQ(e.target.value); setPage(0) }} />
      </div>

      {!isLoading && !tickets.length && <Text size="small" className="px-6 py-10 text-center text-ui-fg-muted">Nothing here. 🎉</Text>}

      {tickets.map((t) => {
        const due = dueLabel(t)
        return (
          <div key={t.id} className="flex flex-col gap-3 px-6 py-4 md:flex-row">
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Text size="small" weight="plus" className="font-mono">{t.number}</Text>
                <Badge size="2xsmall" color="blue">{TOPIC[t.topic]}</Badge>
                {t.status === "resolved"
                  ? <Badge size="2xsmall" color="green">Resolved {t.resolved_at ? new Date(t.resolved_at).toLocaleDateString("en-GB") : ""}</Badge>
                  : due && <Badge size="2xsmall" color={due.color}>{due.text}</Badge>}
                <Text size="xsmall" className="text-ui-fg-muted">{new Date(t.created_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</Text>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <Text size="small" weight="plus">{t.name}</Text>
                <a href={`tel:${t.phone}`} className="txt-compact-small text-ui-fg-interactive">{t.phone}</a>
                {t.email && <a href={`mailto:${t.email}?subject=${encodeURIComponent(`Re: ${t.number}`)}`} className="txt-compact-small text-ui-fg-interactive">{t.email}</a>}
                {t.order_number && (
                  <Link to={`/orders?q=${encodeURIComponent(t.order_number)}`} className="txt-compact-small text-ui-fg-interactive">Order #{t.order_number}</Link>
                )}
              </div>
              <Text size="small" className="whitespace-pre-line rounded-md bg-ui-bg-subtle px-3 py-2">{t.message}</Text>
              {t.staff_note && noting !== t.id && (
                <Text size="xsmall" className="text-ui-fg-subtle"><b>Staff note:</b> {t.staff_note}</Text>
              )}
              {noting === t.id && (
                <div className="space-y-2 pt-1">
                  <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What was done (only staff see this)" autoFocus />
                  <div className="flex flex-wrap gap-2">
                    <Button size="small" isLoading={update.isPending} onClick={() => update.mutate({ id: t.id, staff_note: note, status: "resolved" })}>Save & resolve</Button>
                    <Button size="small" variant="secondary" onClick={() => update.mutate({ id: t.id, staff_note: note })}>Save note</Button>
                    <Button size="small" variant="transparent" onClick={() => setNoting(null)}>Cancel</Button>
                  </div>
                </div>
              )}
            </div>
            <div className="flex shrink-0 flex-row flex-wrap gap-2 md:flex-col">
              {t.status === "open" ? (
                <Button size="small" onClick={() => { setNoting(t.id); setNote(t.staff_note || "") }}>Resolve…</Button>
              ) : (
                <Button size="small" variant="secondary" onClick={() => update.mutate({ id: t.id, status: "open" })}>Reopen</Button>
              )}
              <Button size="small" variant="transparent" onClick={() => { setNoting(t.id); setNote(t.staff_note || "") }}>Note</Button>
            </div>
          </div>
        )
      })}

      {count > PAGE && (
        <div className="flex items-center justify-between px-6 py-3">
          <Text size="small" className="text-ui-fg-subtle">{page * PAGE + 1}–{Math.min(count, (page + 1) * PAGE)} of {count}</Text>
          <div className="flex gap-2">
            <Button size="small" variant="secondary" disabled={!page} onClick={() => setPage((p) => p - 1)}>Prev</Button>
            <Button size="small" variant="secondary" disabled={(page + 1) * PAGE >= count} onClick={() => setPage((p) => p + 1)}>Next</Button>
          </div>
        </div>
      )}
    </Container>
  )
}

export const config = defineRouteConfig({ label: "Support", icon: ChatBubbleLeftRight })
export default SupportPage
