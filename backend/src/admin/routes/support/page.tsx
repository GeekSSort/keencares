import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ChatBubbleLeftRight, CheckCircle, Clock, ExclamationCircle, PencilSquare } from "@medusajs/icons"
import { Badge, Button, Container, Input, Text, Textarea, toast } from "@medusajs/ui"
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Link } from "react-router-dom"
import { Empty, LoadError, Pager, RowsSkeleton } from "../../components/kc"
import { Avatar, Callout, Hero, StatCard, type Tone } from "../../components/visual"
import { sdk } from "../../lib/sdk"

type Ticket = {
  id: string; number: string; name: string; phone: string; email: string | null; order_number: string | null
  topic: "order" | "delivery" | "product" | "refund" | "other"; message: string; status: "open" | "resolved"
  due_at: string; resolved_at: string | null; staff_note: string | null; created_at: string
}
const TABS = ["open", "overdue", "resolved", "all"] as const
const LABEL = { open: "Open", overdue: "Overdue", resolved: "Resolved", all: "All" } as const
const TOPIC: Record<Ticket["topic"], string> = { order: "Order", delivery: "Delivery", product: "Product", refund: "Return / refund", other: "Other" }
const PAGE = 20
const LOOK: Record<(typeof TABS)[number], { tone: Tone; icon: JSX.Element; hint: string }> = {
  open: { tone: "blue", icon: <ChatBubbleLeftRight />, hint: "waiting for a reply" },
  overdue: { tone: "red", icon: <ExclamationCircle />, hint: "past the promised time" },
  resolved: { tone: "green", icon: <CheckCircle />, hint: "answered" },
  all: { tone: "purple", icon: <Clock />, hint: "every ticket" },
}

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
  const { data, isLoading, isError, refetch } = useQuery({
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
      <Hero icon={<ChatBubbleLeftRight />} title="Support" hint="Messages from the Contact page. The customer gets an SMS with the ticket number and is promised a reply within 72 hours. Call or SMS them, then mark it resolved.">
        <div className="w-full sm:w-[260px]"><Input size="small" type="search" className="!bg-white !text-[#10201A] placeholder:!text-[#5b6b64]" placeholder="Ticket, name, phone, order" aria-label="Search tickets" value={q} onChange={(e) => { setQ(e.target.value); setPage(0) }} /></div>
      </Hero>
      <div className="px-6 pb-3 max-md:px-4">
        <div role="tablist" aria-label="Ticket status" className="grid grid-cols-4 gap-3 max-md:flex max-md:snap-x max-md:overflow-x-auto max-md:pb-1 max-md:[scrollbar-width:none]">
          {TABS.map((t) => <StatCard key={t} className="max-md:min-w-[150px] max-md:snap-start" tone={LOOK[t].tone} icon={LOOK[t].icon} label={LABEL[t]} hint={LOOK[t].hint}
            value={t === "open" ? data?.open_count ?? "–" : t === "overdue" ? data?.overdue_count ?? "–" : tab === t ? count : "–"} active={tab === t} onClick={() => { setTab(t); setPage(0) }} />)}
        </div>
      </div>

      {isError && <LoadError what="tickets" onRetry={() => refetch()} />}
      {isLoading && <RowsSkeleton />}
      {!isLoading && !isError && !tickets.length && (
        <Empty title={q ? "No tickets match that search" : tab === "open" || tab === "overdue" ? "No tickets need a reply" : "No tickets here"}
          hint={!q && tab === "open" ? "Messages sent from the shop's Contact page land here." : undefined} />
      )}

      {tickets.map((t) => {
        const due = dueLabel(t)
        return (
          <div key={t.id} className={`flex flex-col gap-3 border-l-4 px-6 py-4 md:flex-row ${t.status === "resolved" ? "border-l-ui-tag-green-icon" : due?.color === "red" ? "border-l-ui-tag-red-icon" : due?.color === "orange" ? "border-l-ui-tag-orange-icon" : "border-l-ui-tag-blue-icon"}`}>
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Text size="small" weight="plus" className="font-mono tabular-nums">{t.number}</Text>
                <Badge size="2xsmall" color="blue">{TOPIC[t.topic]}</Badge>
                {t.status === "resolved"
                  ? <Badge size="2xsmall" color="green">Resolved {t.resolved_at ? new Date(t.resolved_at).toLocaleDateString("en-GB") : ""}</Badge>
                  : due && <Badge size="2xsmall" color={due.color}>{due.text}</Badge>}
                <Text size="xsmall" className="text-ui-fg-muted">{new Date(t.created_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</Text>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="flex items-center gap-2"><Avatar name={t.name} /><Text size="small" weight="plus">{t.name}</Text></span>
                <a href={`tel:${t.phone}`} className="txt-compact-small tabular-nums text-ui-fg-interactive hover:text-ui-fg-interactive-hover">{t.phone}</a>
                {t.email && <a href={`mailto:${t.email}?subject=${encodeURIComponent(`Re: ${t.number}`)}`} className="txt-compact-small text-ui-fg-interactive">{t.email}</a>}
                {t.order_number && (
                  <Link to={`/orders?q=${encodeURIComponent(t.order_number)}`} className="txt-compact-small text-ui-fg-interactive">Order #{t.order_number}</Link>
                )}
              </div>
              <Text size="small" className="max-w-[75ch] whitespace-pre-line rounded-xl border border-ui-tag-blue-border bg-ui-tag-blue-bg px-3 py-2">{t.message}</Text>
              {t.staff_note && noting !== t.id && (
                <Callout tone="orange" icon={<PencilSquare />} title="Staff note" className="max-w-[75ch] !p-3">{t.staff_note}</Callout>
              )}
              {noting === t.id && (
                <div className="space-y-2 pt-1">
                  <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What was done (only staff see this)" aria-label="Staff note" autoFocus />
                  <div className="flex flex-wrap gap-2">
                    <Button size="small" isLoading={update.isPending} onClick={() => update.mutate({ id: t.id, staff_note: note, status: "resolved" })}>Save and resolve</Button>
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

      <Pager page={page} pageSize={PAGE} count={count} onPage={setPage} />
    </Container>
  )
}

export const config = defineRouteConfig({ label: "Support", icon: ChatBubbleLeftRight })
export default SupportPage
