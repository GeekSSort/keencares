import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Phone } from "@medusajs/icons"
import { Badge, Button, Checkbox, Container, Input, Table, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Link } from "react-router-dom"
import { Empty, LoadError, PageHead, Pager, Pills, RowsSkeleton } from "../../components/kc"
import { getQueue, openPrint, QueueRow, syncCouriers, taka } from "../../lib/kc"

const TABS = [
  { key: "to_confirm", label: "To confirm", hint: "Call these customers, or wait for them to tap the SMS link.", empty: "No orders are waiting for a call." },
  { key: "to_ship", label: "To ship", hint: "Confirmed. Open the order and book Steadfast or Pathao.", empty: "Every confirmed order has a courier." },
  { key: "in_transit", label: "With courier", hint: "Status is checked every 30 minutes.", empty: "No parcels are on the way." },
] as const
type Tab = (typeof TABS)[number]["key"]
const PAGE = 25

const CodQueuePage = () => {
  const qc = useQueryClient()
  const [tab, setTab] = useState<Tab>("to_confirm")
  const [picked, setPicked] = useState<string[]>([])
  const [q, setQ] = useState("")
  const [page, setPage] = useState(0)
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ["kc-queue"], queryFn: getQueue, refetchInterval: 60_000 })
  const sync = useMutation({
    mutationFn: syncCouriers,
    onSuccess: (r) => { toast.success(r.changed ? `${r.changed} order(s) updated` : "No courier changes"); qc.invalidateQueries({ queryKey: ["kc-queue"] }) },
    onError: (e: any) => toast.error("Could not reach the courier", { description: e?.message }),
  })
  const all: QueueRow[] = data?.[tab] ?? []
  // find one customer without scrolling: order number, name, phone or city
  const word = q.trim().toLowerCase()
  const found = word ? all.filter((r) => [`#${r.display_id}`, r.name, r.phone, r.city].some((t) => String(t || "").toLowerCase().includes(word))) : all
  const rows = found.slice(page * PAGE, page * PAGE + PAGE)
  const current = TABS.find((t) => t.key === tab)!

  return (
    <Container className="divide-y p-0">
      <PageHead title="Order desk" hint="Confirm Cash-on-Delivery orders and hand them to the courier.">
        <Button size="small" variant="secondary" isLoading={sync.isPending} onClick={() => sync.mutate()}>Check courier updates</Button>
      </PageHead>
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3">
        <Pills label="Order stage" value={tab} onChange={(k) => { setTab(k); setPicked([]); setPage(0) }}
          tabs={TABS.map((t) => ({ key: t.key, label: t.label, count: data?.[t.key]?.length }))} />
        <div className="flex items-center gap-2">
          <Text size="xsmall" className="tabular-nums text-ui-fg-subtle">{picked.length ? `${picked.length} selected` : "Select orders to print"}</Text>
          <Button size="small" variant="secondary" disabled={!picked.length} onClick={() => openPrint("label", picked)}>Labels</Button>
          <Button size="small" variant="secondary" disabled={!picked.length} onClick={() => openPrint("slip", picked)}>Packing slips</Button>
          <Button size="small" variant="secondary" disabled={!picked.length} onClick={() => openPrint("invoice", picked)}>Invoices</Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3">
        <div className="w-full max-w-[320px]"><Input size="small" type="search" placeholder="Order number, name, phone or city" aria-label="Search orders" value={q} onChange={(e) => { setQ(e.target.value); setPage(0) }} /></div>
        <Text size="xsmall" className="text-ui-fg-muted">{current.hint}</Text>
      </div>

      {isError ? (
        <LoadError what="the order desk" onRetry={() => refetch()} />
      ) : isLoading ? (
        <RowsSkeleton rows={6} />
      ) : !rows.length ? (
        <Empty title={word ? "No order matches that search" : "All caught up"} hint={word ? "Check the number or try part of the name." : current.empty} />
      ) : (
        <>
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.HeaderCell>
                  {/* the label widens the tap area around the small box */}
                  <label className="flex h-9 w-9 cursor-pointer items-center justify-center">
                    <Checkbox checked={rows.every((r) => picked.includes(r.id))} aria-label="Select all on this page"
                      onCheckedChange={(v) => setPicked((p) => (v ? [...new Set([...p, ...rows.map((r) => r.id)])] : p.filter((id) => !rows.some((r) => r.id === id))))} />
                  </label>
                </Table.HeaderCell>
                <Table.HeaderCell>Order</Table.HeaderCell>
                <Table.HeaderCell>Customer</Table.HeaderCell>
                <Table.HeaderCell>Phone</Table.HeaderCell>
                <Table.HeaderCell className="text-right">Total</Table.HeaderCell>
                <Table.HeaderCell>Payment</Table.HeaderCell>
                <Table.HeaderCell>{tab === "in_transit" ? "Courier" : "Placed"}</Table.HeaderCell>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {rows.map((r) => (
                <Table.Row key={r.id}>
                  <Table.Cell>
                    <label className="flex h-9 w-9 cursor-pointer items-center justify-center">
                      <Checkbox checked={picked.includes(r.id)} aria-label={`Select #${r.display_id}`}
                        onCheckedChange={(v) => setPicked((p) => (v ? [...p, r.id] : p.filter((x) => x !== r.id)))} />
                    </label>
                  </Table.Cell>
                  <Table.Cell><Link className="txt-compact-small-plus tabular-nums text-ui-fg-interactive hover:text-ui-fg-interactive-hover" to={`/orders/${r.id}`}>#{r.display_id}</Link></Table.Cell>
                  <Table.Cell>{r.name}<div className="txt-compact-xsmall text-ui-fg-muted">{r.city}</div></Table.Cell>
                  <Table.Cell><a href={`tel:${r.phone}`} className="tabular-nums text-ui-fg-interactive hover:text-ui-fg-interactive-hover">{r.phone}</a></Table.Cell>
                  <Table.Cell className="text-right tabular-nums">{taka(r.total)}</Table.Cell>
                  <Table.Cell><Badge size="2xsmall" color={r.payment === "cod" ? "orange" : "green"}>{r.payment === "cod" ? "COD" : "Paid"}</Badge></Table.Cell>
                  <Table.Cell className="tabular-nums">
                    {tab === "in_transit" && r.courier
                      ? <><span className="capitalize">{r.courier.name}</span> · {r.courier.courier_status || r.courier.status}</>
                      : new Date(r.created_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
          <Pager page={page} pageSize={PAGE} count={found.length} onPage={setPage} />
        </>
      )}
    </Container>
  )
}

export const config = defineRouteConfig({ label: "Order desk", icon: Phone })
export default CodQueuePage
