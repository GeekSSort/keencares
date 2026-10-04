import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ArchiveBox, Check, Minus, Plus } from "@medusajs/icons"
import { Badge, Container, Input, Table, Text, toast } from "@medusajs/ui"
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { Empty, LoadError, PageHead, Pager, Pills, RowsSkeleton } from "../../components/kc"
import { sdk } from "../../lib/sdk"

type Status = "in" | "low" | "out" | "uncounted"
type Row = {
  variant_id: string; product_id: string; title: string; variant_title: string | null; sku: string | null; barcode: string | null
  thumbnail: string | null; status: Status; stocked: number | null; reserved: number; available: number | null; cost: number | null
}
type Data = { items: Row[]; count: number; counts: Record<"all" | Status, number> }
const FILTERS = [
  { key: "all", label: "All products" }, { key: "low", label: "Running low" },
  { key: "out", label: "Out of stock" }, { key: "uncounted", label: "No quantity yet" },
] as const
type Filter = (typeof FILTERS)[number]["key"]
// one word per state; the number itself is in the Quantity column, so the badge never repeats it
const STATUS: Record<Status, { color: "green" | "orange" | "red" | "grey"; label: string }> = {
  in: { color: "green", label: "In stock" },
  low: { color: "orange", label: "Running low" },
  out: { color: "red", label: "Out of stock" },
  uncounted: { color: "grey", label: "No quantity yet" },
}
const PAGE = 50
const step = "flex h-8 w-8 items-center justify-center text-ui-fg-subtle outline-none transition-colors hover:bg-ui-bg-base-hover hover:text-ui-fg-base focus-visible:shadow-borders-focus disabled:opacity-40"

/** One product. The quantity saves by itself: on Enter, on leaving the box, or on − / +. There is no Save button to find. */
function StockRow({ row, onSaved }: { row: Row; onSaved: () => void }) {
  const [value, setValue] = useState(row.stocked === null ? "" : String(row.stocked))
  const [justSaved, setJustSaved] = useState(false)
  // show the server's number again whenever it changes (a sale elsewhere, or after saving)
  useEffect(() => setValue(row.stocked === null ? "" : String(row.stocked)), [row.stocked])
  const save = useMutation({
    mutationFn: (quantity: number) => sdk.client.fetch("/admin/kc/counter/stock", { method: "POST", body: { variant_id: row.variant_id, quantity } }),
    onSuccess: () => { setJustSaved(true); setTimeout(() => setJustSaved(false), 2000); onSaved() },
    onError: (e: any) => { toast.error("Quantity not saved", { description: e.message }); setValue(row.stocked === null ? "" : String(row.stocked)) },
  })
  const commit = (text: string) => {
    const n = Number(text)
    if (text === "" || n === row.stocked) return
    // a negative or fractional count is not saved: say so and show the saved number again
    if (!Number.isInteger(n) || n < 0) { toast.error("Enter a whole number, 0 or more", { description: row.title }); return setValue(row.stocked === null ? "" : String(row.stocked)) }
    save.mutate(n)
  }
  const bump = (by: number) => { const n = Math.max(0, (Number(value) || 0) + by); setValue(String(n)); commit(String(n)) }
  // the cost price saves the same way: on Enter or on leaving the box; an empty box clears it
  const [cost, setCost] = useState(row.cost === null ? "" : String(row.cost))
  const [costSaved, setCostSaved] = useState(false)
  useEffect(() => setCost(row.cost === null ? "" : String(row.cost)), [row.cost])
  const saveCost = useMutation({
    mutationFn: (value: number | null) => sdk.client.fetch("/admin/kc/counter/cost", { method: "POST", body: { variant_id: row.variant_id, cost: value } }),
    onSuccess: () => { setCostSaved(true); setTimeout(() => setCostSaved(false), 2000); onSaved() },
    onError: (e: any) => { toast.error("Cost price not saved", { description: e.message }); setCost(row.cost === null ? "" : String(row.cost)) },
  })
  const commitCost = (text: string) => {
    const n = text === "" ? null : Number(text)
    if (n === row.cost) return
    if (n !== null && !(n >= 0)) { toast.error("The cost price cannot be below 0", { description: row.title }); return setCost(row.cost === null ? "" : String(row.cost)) }
    saveCost.mutate(n)
  }
  const s = STATUS[row.status]
  return (
    <Table.Row>
      <Table.Cell>
        <div className="flex items-center gap-3 py-2">
          {row.thumbnail ? <img src={row.thumbnail} alt="" loading="lazy" className="h-10 w-10 shrink-0 rounded-md border border-ui-border-base bg-white object-contain" /> : <div className="h-10 w-10 shrink-0 rounded-md bg-ui-bg-subtle" />}
          <Link to={`/products/${row.product_id}`} className="txt-compact-small-plus line-clamp-2 text-ui-fg-base outline-none hover:text-ui-fg-interactive focus-visible:shadow-borders-focus">{row.title}{row.variant_title ? ` · ${row.variant_title}` : ""}</Link>
        </div>
      </Table.Cell>
      <Table.Cell>
        <div className="flex items-center gap-2">
          <form noValidate className="flex items-center rounded-md shadow-borders-base" onSubmit={(e) => { e.preventDefault(); commit(value) }}>
            <button type="button" className={`${step} rounded-l-md`} aria-label={`One fewer: ${row.title}`} disabled={save.isPending || !(Number(value) > 0)} onClick={() => bump(-1)}><Minus /></button>
            <Input type="number" min={0} size="small" placeholder="–" aria-label={`Quantity in stock: ${row.title}`} value={value}
              className="w-16 rounded-none text-center tabular-nums shadow-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
              onChange={(e) => setValue(e.target.value)} onBlur={() => commit(value)} />
            <button type="button" className={`${step} rounded-r-md`} aria-label={`One more: ${row.title}`} disabled={save.isPending} onClick={() => bump(1)}><Plus /></button>
          </form>
          <span className="flex w-14 items-center gap-1 text-ui-fg-subtle" aria-live="polite">
            {save.isPending ? <Text size="xsmall">Saving</Text> : justSaved ? <><Check /><Text size="xsmall">Saved</Text></> : null}
          </span>
        </div>
      </Table.Cell>
      <Table.Cell>
        <form noValidate className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); commitCost(cost) }}>
          <Input type="number" min={0} step="any" size="small" placeholder="–" aria-label={`Cost price in taka: ${row.title}`} value={cost}
            className="w-24 tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
            onChange={(e) => setCost(e.target.value)} onBlur={() => commitCost(cost)} />
          <span className="flex w-14 items-center gap-1 text-ui-fg-subtle" aria-live="polite">
            {saveCost.isPending ? <Text size="xsmall">Saving</Text> : costSaved ? <><Check /><Text size="xsmall">Saved</Text></> : null}
          </span>
        </form>
      </Table.Cell>
      <Table.Cell>
        <Badge size="2xsmall" color={s.color}>{s.label}</Badge>
        {row.reserved > 0 && <Text size="xsmall" className="mt-0.5 tabular-nums text-ui-fg-muted">{row.reserved} of these already ordered</Text>}
      </Table.Cell>
    </Table.Row>
  )
}

/**
 * Inventory made simple: a product, a quantity, a status. Change the number and it saves. Medusa's own inventory
 * screens (locations, reservations) are still there under "Advanced settings" for the rare case they are needed.
 */
const StockPage = () => {
  const qc = useQueryClient()
  const [filter, setFilter] = useState<Filter>("all")
  const [q, setQ] = useState("")
  const [page, setPage] = useState(0)
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["kc-stock", filter, q, page],
    queryFn: () => sdk.client.fetch<Data>("/admin/kc/stock", { query: { status: filter === "all" ? undefined : filter, q: q || undefined, offset: page * PAGE, limit: PAGE } }),
    placeholderData: keepPreviousData,
  })
  const refresh = () => { qc.invalidateQueries({ queryKey: ["kc-stock"] }); qc.invalidateQueries({ queryKey: ["kc-counter-items"] }); qc.invalidateQueries({ queryKey: ["kc-dashboard"] }) }
  const items = data?.items ?? []
  const c = data?.counts

  return (
    <Container className="divide-y p-0">
      <PageHead title="Inventory" hint="How many of each product you have. Change a number and it saves by itself. Every sale, on the website or at the counter, lowers it, and a product stops selling at zero. The cost price is what one unit cost you to buy; the dashboard works out profit from it.">
        <Link to="/inventory" className="txt-compact-small text-ui-fg-subtle outline-none hover:text-ui-fg-base focus-visible:shadow-borders-focus">Advanced settings</Link>
      </PageHead>
      <div className="flex flex-wrap items-center gap-3 px-6 py-3">
        <Pills label="Show" value={filter} onChange={(f) => { setFilter(f); setPage(0) }}
          tabs={FILTERS.map((f) => ({ key: f.key, label: f.label, count: c?.[f.key], alert: f.key === "out" }))} />
        <div className="ml-auto w-full max-w-[280px]"><Input size="small" type="search" placeholder="Search by name or barcode" aria-label="Search products" value={q} onChange={(e) => { setQ(e.target.value); setPage(0) }} /></div>
      </div>

      {isError ? (
        <LoadError what="the inventory" onRetry={() => refetch()} />
      ) : isLoading ? (
        <RowsSkeleton rows={6} />
      ) : !items.length ? (
        <Empty title={q ? "No product matches that search" : filter === "uncounted" ? "Every product has a quantity" : filter === "out" ? "Nothing is out of stock" : filter === "low" ? "Nothing is running low" : "No products yet"} />
      ) : (
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Product</Table.HeaderCell>
              <Table.HeaderCell className="w-56">Quantity in stock</Table.HeaderCell>
              <Table.HeaderCell className="w-48">Cost price (৳ each)</Table.HeaderCell>
              <Table.HeaderCell className="w-48">Status</Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>{items.map((row) => <StockRow key={row.variant_id} row={row} onSaved={refresh} />)}</Table.Body>
        </Table>
      )}
      <Pager page={page} pageSize={PAGE} count={data?.count ?? 0} onPage={setPage} />
    </Container>
  )
}

export const config = defineRouteConfig({ label: "Inventory", icon: ArchiveBox })
export default StockPage
