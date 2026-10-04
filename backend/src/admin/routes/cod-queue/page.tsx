import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Phone } from "@medusajs/icons"
import { Badge, Button, Checkbox, Container, Table, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Link } from "react-router-dom"
import { Empty, LoadError, PageHead, Pills, RowsSkeleton } from "../../components/kc"
import { getQueue, openPrint, QueueRow, syncCouriers, taka } from "../../lib/kc"

const TABS = [
  { key: "to_confirm", label: "To confirm", hint: "Call these customers, or wait for them to tap the SMS link.", empty: "No orders are waiting for a call." },
  { key: "to_ship", label: "To ship", hint: "Confirmed. Open the order and book Steadfast or Pathao.", empty: "Every confirmed order has a courier." },
  { key: "in_transit", label: "With courier", hint: "Status is checked every 30 minutes.", empty: "No parcels are on the way." },
] as const
type Tab = (typeof TABS)[number]["key"]

const CodQueuePage = () => {
  const qc = useQueryClient()
  const [tab, setTab] = useState<Tab>("to_confirm")
  const [picked, setPicked] = useState<string[]>([])
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ["kc-queue"], queryFn: getQueue, refetchInterval: 60_000 })
  const sync = useMutation({
    mutationFn: syncCouriers,
    onSuccess: (r) => { toast.success(r.changed ? `${r.changed} order(s) updated` : "No courier changes"); qc.invalidateQueries({ queryKey: ["kc-queue"] }) },
    onError: (e: any) => toast.error("Could not reach the courier", { description: e?.message }),
  })
  const rows: QueueRow[] = data?.[tab] ?? []
  const current = TABS.find((t) => t.key === tab)!

  return (
    <Container className="divide-y p-0">
      <PageHead title="Order desk" hint="Confirm Cash-on-Delivery orders and hand them to the courier.">
        <Button size="small" variant="secondary" isLoading={sync.isPending} onClick={() => sync.mutate()}>Check courier updates</Button>
      </PageHead>
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3">
        <Pills label="Order stage" value={tab} onChange={(k) => { setTab(k); setPicked([]) }}
          tabs={TABS.map((t) => ({ key: t.key, label: t.label, count: data?.[t.key]?.length }))} />
        <div className="flex items-center gap-2">
          <Text size="xsmall" className="tabular-nums text-ui-fg-subtle">{picked.length ? `${picked.length} selected` : "Select orders to print"}</Text>
          <Button size="small" variant="secondary" disabled={!picked.length} onClick={() => openPrint("label", picked)}>Labels</Button>
          <Button size="small" variant="secondary" disabled={!picked.length} onClick={() => openPrint("slip", picked)}>Packing slips</Button>
          <Button size="small" variant="secondary" disabled={!picked.length} onClick={() => openPrint("invoice", picked)}>Invoices</Button>
        </div>
      </div>

      {isError ? (
        <LoadError what="the order desk" onRetry={() => refetch()} />
      ) : isLoading ? (
        <RowsSkeleton rows={6} />
      ) : !rows.length ? (
        <Empty title="All caught up" hint={current.empty} />
      ) : (
        <>
          <Text size="xsmall" className="px-6 py-2 text-ui-fg-muted">{current.hint}</Text>
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.HeaderCell>
                  <Checkbox checked={rows.every((r) => picked.includes(r.id))}
                    onCheckedChange={(v) => setPicked(v ? rows.map((r) => r.id) : [])} aria-label="Select all" />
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
                    <Checkbox checked={picked.includes(r.id)} aria-label={`Select #${r.display_id}`}
                      onCheckedChange={(v) => setPicked((p) => (v ? [...p, r.id] : p.filter((x) => x !== r.id)))} />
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
        </>
      )}
    </Container>
  )
}

export const config = defineRouteConfig({ label: "Order desk", icon: Phone })
export default CodQueuePage
