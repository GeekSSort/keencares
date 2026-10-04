import { defineRouteConfig } from "@medusajs/admin-sdk"
import { CurrencyDollar, Trash } from "@medusajs/icons"
import { Button, Container, IconButton, Input, Label, Select, Table, Text, toast, usePrompt } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Empty, LoadError, PageHead, RowsSkeleton } from "../../components/kc"
import { taka } from "../../lib/kc"
import { sdk } from "../../lib/sdk"

// keys match EXPENSE_CATEGORIES in api/admin/kc/expenses/validators.ts
const CATEGORIES = [
  { key: "rent", label: "Rent" }, { key: "salaries", label: "Salaries" }, { key: "ads", label: "Ads and marketing" },
  { key: "courier", label: "Courier charges" }, { key: "packaging", label: "Packaging" }, { key: "utilities", label: "Electricity, internet, phone" },
  { key: "payment_fees", label: "bKash and card fees" }, { key: "stock_purchase_other", label: "Import, customs, transport" }, { key: "other", label: "Other" },
] as const
const label = (key: string) => CATEGORIES.find((c) => c.key === key)?.label || key
type Expense = { id: string; spent_on: string; category: string; amount: number; note: string | null }
type Data = { month: string; expenses: Expense[]; total: number; by_category: Record<string, number> }

// today and this month as Dhaka calendar days, the same days the backend uses
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" })
const day = (iso: string) => new Date(iso + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", weekday: "short", timeZone: "UTC" })

/**
 * The shop's running costs: rent, salaries, ads and so on. One line per payment. The dashboard takes the last
 * 30 days of these off the profit on products to show net profit. The cost of the products themselves is not
 * entered here; that is the cost price on the Inventory page.
 */
const ExpensesPage = () => {
  const qc = useQueryClient()
  const prompt = usePrompt()
  const [month, setMonth] = useState(today().slice(0, 7))
  const [form, setForm] = useState({ spent_on: today(), category: "", amount: "", note: "" })
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ["kc-expenses", month], queryFn: () => sdk.client.fetch<Data>("/admin/kc/expenses", { query: { month } }) })
  const refresh = () => { qc.invalidateQueries({ queryKey: ["kc-expenses"] }); qc.invalidateQueries({ queryKey: ["kc-dashboard"] }) }

  const amount = Number(form.amount)
  const ready = !!form.spent_on && !!form.category && Number.isInteger(amount) && amount > 0
  const add = useMutation({
    mutationFn: () => sdk.client.fetch("/admin/kc/expenses", { method: "POST", body: { spent_on: form.spent_on, category: form.category, amount, note: form.note.trim() || null } }),
    onSuccess: () => {
      toast.success("Expense added", { description: `${label(form.category)} · ${taka(amount)}` })
      // show the month the expense went into, and keep the date for entering several bills from one day
      setMonth(form.spent_on.slice(0, 7))
      setForm((f) => ({ ...f, category: "", amount: "", note: "" }))
      refresh()
    },
    onError: (e: any) => toast.error("Expense not saved", { description: e.message }),
  })
  const remove = useMutation({
    mutationFn: (id: string) => sdk.client.fetch(`/admin/kc/expenses/${id}`, { method: "DELETE" }),
    onSuccess: () => { toast.success("Expense deleted"); refresh() },
    onError: (e: any) => toast.error("Could not delete", { description: e.message }),
  })
  const confirmRemove = async (e: Expense) => {
    if (await prompt({ title: "Delete this expense?", description: `${label(e.category)} · ${taka(e.amount)} on ${day(e.spent_on)}. This cannot be undone.`, confirmText: "Delete", cancelText: "Keep" })) remove.mutate(e.id)
  }
  const groups = Object.entries(data?.by_category || {}).sort((a, b) => b[1] - a[1])

  return (
    <div className="flex flex-col gap-3">
      <Container className="divide-y p-0">
        <PageHead title="Expenses" hint="What the shop spends to run: rent, salaries, ads, courier bills. The dashboard takes these off your profit to show what is really left. Do not enter what you paid for products here; that is the cost price on the Inventory page." />
        <form className="grid items-end gap-3 px-6 py-4 sm:grid-cols-2 lg:grid-cols-[150px_220px_140px_minmax(0,1fr)_auto]" onSubmit={(e) => { e.preventDefault(); if (ready) add.mutate() }}>
          <div className="space-y-1"><Label htmlFor="x-date" size="small">Date</Label><Input id="x-date" type="date" max={today()} value={form.spent_on} onChange={(e) => setForm({ ...form, spent_on: e.target.value })} /></div>
          <div className="space-y-1">
            <Label htmlFor="x-cat" size="small">What for</Label>
            <Select value={form.category} onValueChange={(category) => setForm({ ...form, category })}>
              <Select.Trigger id="x-cat"><Select.Value placeholder="Choose" /></Select.Trigger>
              <Select.Content>{CATEGORIES.map((c) => <Select.Item key={c.key} value={c.key}>{c.label}</Select.Item>)}</Select.Content>
            </Select>
          </div>
          <div className="space-y-1"><Label htmlFor="x-amount" size="small">Amount (৳)</Label><Input id="x-amount" type="number" min={1} step={1} inputMode="numeric" placeholder="0" className="tabular-nums" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></div>
          <div className="space-y-1"><Label htmlFor="x-note" size="small">Note (optional)</Label><Input id="x-note" maxLength={200} placeholder="October shop rent" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></div>
          <Button type="submit" disabled={!ready} isLoading={add.isPending}>Add expense</Button>
        </form>
      </Container>

      <Container className="divide-y p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3">
          <div className="flex items-center gap-2"><Label htmlFor="x-month" size="small">Month</Label><Input id="x-month" type="month" size="small" max={today().slice(0, 7)} value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} /></div>
          <Text weight="plus" className="tabular-nums">{data ? `${taka(data.total)} spent` : ""}</Text>
        </div>
        {!!groups.length && (
          <dl className="flex flex-wrap gap-1.5 px-6 py-3 tabular-nums">
            {groups.map(([key, sum]) => (
              <div key={key} className="flex items-baseline gap-1.5 rounded-full bg-ui-bg-subtle px-3 py-1">
                <dt className="txt-compact-xsmall text-ui-fg-subtle">{label(key)}</dt><dd className="txt-compact-small-plus">{taka(sum)}</dd>
              </div>
            ))}
          </dl>
        )}
        {isError ? (
          <LoadError what="the expenses" onRetry={() => refetch()} />
        ) : isLoading ? (
          <RowsSkeleton rows={4} />
        ) : !data?.expenses.length ? (
          <Empty title="No expenses in this month" hint="Add the first one above. Start with the big regular ones: rent, salaries and ads." />
        ) : (
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.HeaderCell className="w-36">Date</Table.HeaderCell>
                <Table.HeaderCell className="w-56">What for</Table.HeaderCell>
                <Table.HeaderCell>Note</Table.HeaderCell>
                <Table.HeaderCell className="w-32 text-right">Amount</Table.HeaderCell>
                <Table.HeaderCell className="w-12"><span className="sr-only">Delete</span></Table.HeaderCell>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {data.expenses.map((e) => (
                <Table.Row key={e.id}>
                  <Table.Cell className="tabular-nums">{day(e.spent_on)}</Table.Cell>
                  <Table.Cell>{label(e.category)}</Table.Cell>
                  <Table.Cell className="text-ui-fg-subtle">{e.note}</Table.Cell>
                  <Table.Cell className="text-right tabular-nums">{taka(e.amount)}</Table.Cell>
                  <Table.Cell><IconButton size="small" variant="transparent" aria-label={`Delete ${label(e.category)} ${taka(e.amount)}`} onClick={() => confirmRemove(e)}><Trash /></IconButton></Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        )}
      </Container>
    </div>
  )
}

export const config = defineRouteConfig({ label: "Expenses", icon: CurrencyDollar })
export default ExpensesPage
