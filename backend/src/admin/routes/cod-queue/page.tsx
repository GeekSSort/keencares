import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Phone } from "@medusajs/icons"
import { Badge, Button, Checkbox, Container, Heading, Table, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Link } from "react-router-dom"
import { getQueue, openPrint, QueueRow, syncCouriers, taka } from "../../lib/kc"

const TABS = [
  { key: "to_confirm", label: "To confirm", hint: "Call these customers (or wait for them to tap the SMS link)." },
  { key: "to_ship", label: "To ship", hint: "Confirmed — open the order and book Steadfast or Pathao." },
  { key: "in_transit", label: "With courier", hint: "Status is checked every 30 minutes." },
] as const

const CodQueuePage = () => {
  const qc = useQueryClient()
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("to_confirm")
  const [picked, setPicked] = useState<string[]>([])
  const { data, isLoading } = useQuery({ queryKey: ["kc-queue"], queryFn: getQueue, refetchInterval: 60_000 })
  const sync = useMutation({
    mutationFn: syncCouriers,
    onSuccess: (r) => { toast.success(r.changed ? `${r.changed} order(s) updated` : "No courier changes"); qc.invalidateQueries({ queryKey: ["kc-queue"] }) },
  })
  const rows: QueueRow[] = (data as any)?.[tab] ?? []
  const current = TABS.find((t) => t.key === tab)!

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between px-6 py-4">
        <div>
          <Heading level="h1">Order desk</Heading>
          <Text size="small" className="text-ui-fg-subtle">Confirm Cash-on-Delivery orders and hand them to the courier.</Text>
        </div>
        <Button size="small" variant="secondary" isLoading={sync.isPending} onClick={() => sync.mutate()}>Check courier updates</Button>
      </div>
      <div className="flex gap-2 px-6 py-3">
        {TABS.map((t) => (
          <button key={t.key} onClick={() => { setTab(t.key); setPicked([]) }}
            className={`txt-compact-small-plus rounded-full px-3 py-1.5 transition-all ${tab === t.key ? "bg-ui-button-inverted text-white shadow" : "bg-ui-bg-subtle text-ui-fg-subtle hover:bg-ui-bg-subtle-hover"}`}>
            {t.label} <span className="ml-1 opacity-70">{(data as any)?.[t.key]?.length ?? 0}</span>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-2">
        <Text size="xsmall" className="text-ui-fg-muted">{current.hint}</Text>
        <div className="flex items-center gap-2">
          <Text size="xsmall" className="text-ui-fg-subtle">{picked.length ? `${picked.length} selected` : "Select orders to print"}</Text>
          <Button size="small" variant="secondary" disabled={!picked.length} onClick={() => openPrint("label", picked)}>Print labels</Button>
          <Button size="small" variant="secondary" disabled={!picked.length} onClick={() => openPrint("slip", picked)}>Packing slips</Button>
          <Button size="small" variant="secondary" disabled={!picked.length} onClick={() => openPrint("invoice", picked)}>Invoices</Button>
        </div>
      </div>
      <Table>
        <Table.Header>
          <Table.Row>
            <Table.HeaderCell>
              <Checkbox checked={!!rows.length && rows.every((r) => picked.includes(r.id))}
                onCheckedChange={(v) => setPicked(v ? rows.map((r) => r.id) : [])} aria-label="Select all" />
            </Table.HeaderCell>
            <Table.HeaderCell>Order</Table.HeaderCell>
            <Table.HeaderCell>Customer</Table.HeaderCell>
            <Table.HeaderCell>Phone</Table.HeaderCell>
            <Table.HeaderCell>Total</Table.HeaderCell>
            <Table.HeaderCell>Payment</Table.HeaderCell>
            <Table.HeaderCell>{tab === "in_transit" ? "Courier" : "Placed"}</Table.HeaderCell>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {!isLoading && !rows.length && (
            <Table.Row><Table.Cell {...({ colSpan: 7 } as any)}><Text size="small" className="py-6 text-center text-ui-fg-muted">Nothing here — all caught up.</Text></Table.Cell></Table.Row>
          )}
          {rows.map((r) => (
            <Table.Row key={r.id}>
              <Table.Cell>
                <Checkbox checked={picked.includes(r.id)} aria-label={`Select #${r.display_id}`}
                  onCheckedChange={(v) => setPicked((p) => (v ? [...p, r.id] : p.filter((x) => x !== r.id)))} />
              </Table.Cell>
              <Table.Cell><Link className="text-ui-fg-interactive" to={`/orders/${r.id}`}>#{r.display_id}</Link></Table.Cell>
              <Table.Cell>{r.name}<div className="text-ui-fg-muted txt-compact-xsmall">{r.city}</div></Table.Cell>
              <Table.Cell><a href={`tel:${r.phone}`} className="text-ui-fg-interactive">{r.phone}</a></Table.Cell>
              <Table.Cell>{taka(r.total)}</Table.Cell>
              <Table.Cell><Badge size="2xsmall" color={r.payment === "cod" ? "orange" : "green"}>{r.payment === "cod" ? "COD" : "Paid"}</Badge></Table.Cell>
              <Table.Cell>
                {tab === "in_transit" && r.courier
                  ? `${r.courier.name} · ${r.courier.courier_status || r.courier.status}`
                  : new Date(r.created_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
              </Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </Table>
    </Container>
  )
}

export const config = defineRouteConfig({ label: "Order desk", icon: Phone })
export default CodQueuePage
