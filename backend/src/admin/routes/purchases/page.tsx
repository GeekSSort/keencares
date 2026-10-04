import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ShoppingBag, Trash } from "@medusajs/icons"
import { Badge, Button, Container, IconButton, Input, Label, Table, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Empty, LoadError, PageHead, RowsSkeleton } from "../../components/kc"
import { taka } from "../../lib/kc"
import { sdk } from "../../lib/sdk"

type Found = { variant_id: string; title: string; variant_title: string | null; thumbnail: string | null }
type Line = Found & { quantity: string; cost: string }
type Purchase = { id: string; supplier: string; bought_on: string; invoice_no: string | null; items: { title: string; quantity: number; cost: number }[]; total: number; paid: number; note: string | null }
type Data = { month: string; purchases: Purchase[]; total: number; suppliers: string[]; dues: { supplier: string; due: number }[] }

const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" })
const day = (iso: string) => new Date(iso + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })
const whole = (text: string) => { const n = Number(text); return text !== "" && Number.isInteger(n) && n >= 0 ? n : null }

/** One purchase in the list: what was bought, what is still owed, and a box to record a payment to the supplier. */
function PurchaseRow({ p, onPaid }: { p: Purchase; onPaid: () => void }) {
  const due = p.total - p.paid
  const [amount, setAmount] = useState("")
  const pay = useMutation({
    mutationFn: (n: number) => sdk.client.fetch(`/admin/kc/purchases/${p.id}/pay`, { method: "POST", body: { amount: n } }),
    onSuccess: (_r, n) => { toast.success(`Payment of ${taka(n)} recorded`, { description: p.supplier }); setAmount(""); onPaid() },
    onError: (e: any) => toast.error("Payment not saved", { description: e.message }),
  })
  const n = whole(amount)
  return (
    <Table.Row>
      <Table.Cell className="tabular-nums">{day(p.bought_on)}</Table.Cell>
      <Table.Cell><span className="txt-compact-small-plus">{p.supplier}</span>{p.invoice_no && <div className="txt-compact-xsmall text-ui-fg-muted">Invoice {p.invoice_no}</div>}</Table.Cell>
      <Table.Cell><div className="max-w-[44ch] py-2 text-ui-fg-subtle">{p.items.map((i) => `${i.quantity} × ${i.title}`).join(", ")}</div></Table.Cell>
      <Table.Cell className="text-right tabular-nums">{taka(p.total)}</Table.Cell>
      <Table.Cell>
        {due <= 0 ? <Badge size="2xsmall" color="green">Paid</Badge> : (
          <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (n && n <= due) pay.mutate(n) }}>
            <Badge size="2xsmall" color="orange" className="tabular-nums">Owe {taka(due)}</Badge>
            <Input size="small" type="number" min={1} max={due} step={1} placeholder="Pay" aria-label={`Amount paid to ${p.supplier}`} className="w-24 tabular-nums" value={amount} onChange={(e) => setAmount(e.target.value)} />
            <Button size="small" variant="secondary" type="submit" disabled={!n || n > due} isLoading={pay.isPending}>Save</Button>
          </form>
        )}
      </Table.Cell>
    </Table.Row>
  )
}

/**
 * Stock bought from suppliers. Saving a purchase does three things at once: it adds the quantities to the shelf
 * counts, sets each product's cost price (averaged with what is already on the shelf), and keeps track of what
 * is still owed to the supplier. A saved purchase cannot be deleted, because the stock has already been added;
 * correct a mistake on the Inventory page.
 */
const PurchasesPage = () => {
  const qc = useQueryClient()
  const [month, setMonth] = useState(today().slice(0, 7))
  const [head, setHead] = useState({ supplier: "", bought_on: today(), invoice_no: "", paid: "", note: "" })
  const [lines, setLines] = useState<Line[]>([])
  const [q, setQ] = useState("")
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ["kc-purchases", month], queryFn: () => sdk.client.fetch<Data>("/admin/kc/purchases", { query: { month } }) })
  const search = useQuery({ queryKey: ["kc-purchase-find", q], queryFn: () => sdk.client.fetch<{ items: Found[] }>("/admin/kc/counter/items", { query: { q } }), enabled: q.trim().length >= 2 })
  const refresh = () => { for (const key of ["kc-purchases", "kc-stock", "kc-counter-items", "kc-dashboard"]) qc.invalidateQueries({ queryKey: [key] }) }

  const total = Math.round(lines.reduce((s, l) => s + (Number(l.quantity) || 0) * (Number(l.cost) || 0), 0))
  const paid = head.paid === "" ? 0 : whole(head.paid)
  const linesOk = lines.length > 0 && lines.every((l) => (whole(l.quantity) || 0) > 0 && l.cost !== "" && Number(l.cost) >= 0)
  const ready = !!head.supplier.trim() && !!head.bought_on && linesOk && paid !== null && paid <= total
  const save = useMutation({
    mutationFn: () => sdk.client.fetch("/admin/kc/purchases", { method: "POST", body: {
      supplier: head.supplier.trim(), bought_on: head.bought_on, invoice_no: head.invoice_no.trim() || null, paid, note: head.note.trim() || null,
      items: lines.map((l) => ({ variant_id: l.variant_id, quantity: Number(l.quantity), cost: Number(l.cost) })),
    } }),
    onSuccess: () => {
      toast.success("Purchase saved", { description: `${lines.reduce((n, l) => n + Number(l.quantity), 0)} units added to stock and cost prices updated.` })
      setMonth(head.bought_on.slice(0, 7)); setLines([]); setHead((h) => ({ ...h, invoice_no: "", paid: "", note: "" })); refresh()
    },
    onError: (e: any) => toast.error("Purchase not saved", { description: e.message }),
  })
  const pick = (f: Found) => { setLines((ls) => (ls.some((l) => l.variant_id === f.variant_id) ? ls : [...ls, { ...f, quantity: "", cost: "" }])); setQ("") }
  const edit = (id: string, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.variant_id === id ? { ...l, ...patch } : l)))

  return (
    <div className="flex flex-col gap-3">
      <Container className="divide-y p-0">
        <PageHead title="Purchases" hint="Record what you buy from a supplier. Saving adds the quantities to your stock, sets the cost price of each product, and remembers what you still owe." />
        <div className="grid gap-3 px-6 py-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_150px_180px]">
          <div className="space-y-1">
            <Label htmlFor="p-supplier" size="small">Supplier</Label>
            <Input id="p-supplier" list="p-suppliers" autoComplete="off" maxLength={120} placeholder="Supplier's name" value={head.supplier} onChange={(e) => setHead({ ...head, supplier: e.target.value })} />
            <datalist id="p-suppliers">{(data?.suppliers || []).map((s) => <option key={s} value={s} />)}</datalist>
          </div>
          <div className="space-y-1"><Label htmlFor="p-date" size="small">Date</Label><Input id="p-date" type="date" max={today()} value={head.bought_on} onChange={(e) => setHead({ ...head, bought_on: e.target.value })} /></div>
          <div className="space-y-1"><Label htmlFor="p-inv" size="small">Their invoice no. (optional)</Label><Input id="p-inv" maxLength={60} value={head.invoice_no} onChange={(e) => setHead({ ...head, invoice_no: e.target.value })} /></div>
        </div>

        <div className="space-y-3 px-6 py-4">
          <div className="relative max-w-[480px] space-y-1">
            <Label htmlFor="p-find" size="small">Add a product</Label>
            <Input id="p-find" type="search" autoComplete="off" placeholder="Type a name, or scan the barcode" value={q} onChange={(e) => setQ(e.target.value)} />
            {q.trim().length >= 2 && (
              <div className="absolute z-10 mt-1 max-h-72 w-full overflow-y-auto rounded-lg bg-ui-bg-base shadow-elevation-flyout">
                {search.isLoading ? <Text size="small" className="px-3 py-2 text-ui-fg-muted">Searching</Text>
                  : !search.data?.items.length ? <Text size="small" className="px-3 py-2 text-ui-fg-muted">No product found</Text>
                  : search.data.items.slice(0, 12).map((f) => (
                    <button key={f.variant_id} type="button" onClick={() => pick(f)} className="flex w-full items-center gap-3 px-3 py-2 text-left outline-none hover:bg-ui-bg-base-hover focus-visible:bg-ui-bg-base-hover">
                      {f.thumbnail ? <img src={f.thumbnail} alt="" className="h-8 w-8 shrink-0 rounded-md bg-white object-contain" /> : <span className="h-8 w-8 shrink-0 rounded-md bg-ui-bg-subtle" />}
                      <span className="txt-compact-small line-clamp-2">{f.title}{f.variant_title ? ` · ${f.variant_title}` : ""}</span>
                    </button>
                  ))}
              </div>
            )}
          </div>
          {!lines.length ? (
            <Text size="small" className="text-ui-fg-muted">No products on this purchase yet.</Text>
          ) : (
            <div className="divide-y divide-dashed divide-ui-border-base">
              {lines.map((l) => (
                <div key={l.variant_id} className="flex flex-wrap items-center gap-3 py-2.5">
                  {l.thumbnail ? <img src={l.thumbnail} alt="" className="h-10 w-10 shrink-0 rounded-md border border-ui-border-base bg-white object-contain" /> : <span className="h-10 w-10 shrink-0 rounded-md bg-ui-bg-subtle" />}
                  <Text size="small" weight="plus" className="line-clamp-2 min-w-[12rem] flex-1">{l.title}{l.variant_title ? ` · ${l.variant_title}` : ""}</Text>
                  <Input type="number" min={1} step={1} size="small" placeholder="Quantity" aria-label={`Quantity bought: ${l.title}`} className="w-24 tabular-nums" value={l.quantity} onChange={(e) => edit(l.variant_id, { quantity: e.target.value })} />
                  <span className="txt-compact-small text-ui-fg-muted">×</span>
                  <Input type="number" min={0} step="any" size="small" placeholder="Cost each ৳" aria-label={`Cost of one unit in taka: ${l.title}`} className="w-28 tabular-nums" value={l.cost} onChange={(e) => edit(l.variant_id, { cost: e.target.value })} />
                  <Text size="small" className="w-24 text-right tabular-nums">{taka((Number(l.quantity) || 0) * (Number(l.cost) || 0))}</Text>
                  <IconButton size="small" variant="transparent" aria-label={`Remove ${l.title}`} onClick={() => setLines((ls) => ls.filter((x) => x.variant_id !== l.variant_id))}><Trash /></IconButton>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-end gap-3 px-6 py-4">
          <div className="space-y-1"><Label htmlFor="p-paid" size="small">Paid now (৳)</Label><Input id="p-paid" type="number" min={0} step={1} placeholder="0" className="w-36 tabular-nums" value={head.paid} onChange={(e) => setHead({ ...head, paid: e.target.value })} /></div>
          <div className="min-w-[12rem] flex-1 space-y-1"><Label htmlFor="p-note" size="small">Note (optional)</Label><Input id="p-note" maxLength={200} value={head.note} onChange={(e) => setHead({ ...head, note: e.target.value })} /></div>
          <div className="ml-auto text-right tabular-nums">
            <Text size="small" className="text-ui-fg-subtle">Total {taka(total)}{paid !== null && total - paid > 0 ? ` · ${taka(total - paid)} still to pay` : ""}</Text>
            {paid !== null && paid > total && <Text size="xsmall" className="text-ui-fg-error">Paid is more than the total</Text>}
          </div>
          <Button disabled={!ready} isLoading={save.isPending} onClick={() => save.mutate()}>Save purchase</Button>
        </div>
      </Container>

      {!!data?.dues.length && (
        <Container className="px-6 py-4">
          <Text weight="plus">You owe suppliers {taka(data.dues.reduce((s, d) => s + d.due, 0))}</Text>
          <dl className="mt-2 flex flex-wrap gap-1.5 tabular-nums">
            {data.dues.map((d) => (
              <div key={d.supplier} className="flex items-baseline gap-1.5 rounded-full bg-ui-tag-orange-bg px-3 py-1 text-ui-tag-orange-text">
                <dt className="txt-compact-xsmall">{d.supplier}</dt><dd className="txt-compact-small-plus">{taka(d.due)}</dd>
              </div>
            ))}
          </dl>
        </Container>
      )}

      <Container className="divide-y p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3">
          <div className="flex items-center gap-2"><Label htmlFor="p-month" size="small">Month</Label><Input id="p-month" type="month" size="small" max={today().slice(0, 7)} value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} /></div>
          <Text weight="plus" className="tabular-nums">{data ? `${taka(data.total)} bought` : ""}</Text>
        </div>
        {isError ? (
          <LoadError what="the purchases" onRetry={() => refetch()} />
        ) : isLoading ? (
          <RowsSkeleton rows={4} />
        ) : !data?.purchases.length ? (
          <Empty title="No purchases in this month" hint="Record your next delivery above and its stock and cost prices fill in by themselves." />
        ) : (
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.HeaderCell className="w-24">Date</Table.HeaderCell>
                <Table.HeaderCell className="w-56">Supplier</Table.HeaderCell>
                <Table.HeaderCell>Products</Table.HeaderCell>
                <Table.HeaderCell className="w-28 text-right">Total</Table.HeaderCell>
                <Table.HeaderCell className="w-80">Payment</Table.HeaderCell>
              </Table.Row>
            </Table.Header>
            <Table.Body>{data.purchases.map((p) => <PurchaseRow key={p.id} p={p} onPaid={refresh} />)}</Table.Body>
          </Table>
        )}
      </Container>
    </div>
  )
}

export const config = defineRouteConfig({ label: "Purchases", icon: ShoppingBag })
export default PurchasesPage
