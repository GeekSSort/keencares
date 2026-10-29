import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { dhakaDay } from "./bd"
import { isCounterOrder, listDues, movesSince, partsOf } from "./counter"
import { countsAsSale, grossProfit, netProfit, ProfitLine, taxDue, writeOffLoss } from "./finance"
import { costLookup, PROFIT_FIELDS, profitLine } from "./profit"
import { Books, assembleBooks } from "./report-books"
import { kc } from "./reviews"

const r2 = (n: number) => Math.round(n * 100) / 100
const cell = (v: unknown) => { const s = String(v ?? ""); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s }

/**
 * One Dhaka month of the shop's books for the owner or an accountant: the summary (sales, tax, cost, profit, expenses,
 * write-offs, net profit, money by method), then the day-by-day sales, every expense, every purchase and every write-off.
 * The same rules and formulas as the dashboard. `monthReport` (CSV) and `lib/report-xlsx.ts` (Excel) only lay it out.
 */
export async function monthBooks(container: MedusaContainer, ym: string): Promise<Books> {
  const from = new Date(`${ym}-01T00:00:00+06:00`)
  const [y, m] = ym.split("-").map(Number)
  const to = new Date(`${m === 12 ? y + 1 : y}-${String(m === 12 ? 1 : m + 1).padStart(2, "0")}-01T00:00:00+06:00`)
  const days = { $gte: `${ym}-01`, $lte: `${ym}-31` }
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "order",
    fields: ["id", "created_at", "total", "tax_total", "status", "metadata", "payment_collections.payments.amount", "payment_collections.payments.captured_at", ...PROFIT_FIELDS],
    filters: { created_at: { $gte: from, $lt: to } } as any,
    // ponytail: a month of orders added up in memory; fine to a few thousand
    pagination: { take: 10000, order: { created_at: "ASC" } },
  })
  const orders = (data as any[]).filter(countsAsSale)
  const counter = orders.filter(isCounterOrder)
  const total = (list: any[]) => r2(list.reduce((s, o) => s + Number(o.total), 0))
  const { unitCost } = await costLookup(container, from)
  const profit = grossProfit(orders.flatMap((o) => ((o.items || []) as any[]).map((i) => profitLine(i, unitCost)).filter(Boolean) as ProfitLine[]))

  const service = kc(container)
  const expenses = await service.listExpenses({ spent_on: days } as any, { order: { spent_on: "ASC" }, take: 5000 })
  const purchases = await service.listPurchases({ bought_on: days } as any, { order: { bought_on: "ASC" }, take: 5000 })
  const writeoffs = await service.listWriteOffs({ day: days } as any, { order: { day: "ASC" }, take: 5000 })
  const spent = expenses.reduce((s, e) => s + Number(e.amount), 0)
  const lost = writeOffLoss(writeoffs.map((w) => ({ quantity: Number(w.quantity), cost: w.cost === null ? null : Number(w.cost) })))
  const collected = r2(orders.reduce((s, o) => s + Number(o.tax_total || 0), 0))
  const paidTax = r2(purchases.reduce((s, p) => s + Number(p.tax || 0), 0))
  const tax = taxDue(collected, paidTax)

  // money at the counter by method: the parts of each sale, plus credit collected, less refunds
  const paidOn = (o: any) => ((o.payment_collections || []) as any[]).flatMap((pc) => pc.payments || []).filter((p) => p.captured_at).reduce((s, p) => s + Number(p.amount), 0)
  const by: Record<string, number> = { cash: 0, bkash: 0, card: 0, due: 0 }
  for (const o of counter) for (const [method, amount] of Object.entries(partsOf(o, paidOn(o)))) by[method] = (by[method] || 0) + Number(amount)
  const moves = await movesSince(container, from, to)
  const sum = (r: Record<string, number>) => r2((r.cash || 0) + (r.bkash || 0) + (r.card || 0))

  const byCategory = new Map<string, number>()
  for (const e of expenses) byCategory.set(e.category, (byCategory.get(e.category) || 0) + Number(e.amount))
  const perDay = new Map<string, { website: number; counter: number; orders: number }>()
  for (const o of orders) {
    const d = perDay.get(dhakaDay(o.created_at)) || { website: 0, counter: 0, orders: 0 }
    if (isCounterOrder(o)) d.counter += Number(o.total); else d.website += Number(o.total)
    d.orders++
    perDay.set(dhakaDay(o.created_at), d)
  }

  return assembleBooks({
    month: ym,
    orders: orders.length, salesTotal: total(orders), counterTotal: total(counter), notCounted: (data as any[]).length - orders.length,
    profit: { sales: profit.sales, cost: profit.cost, profit: profit.profit, margin: profit.margin, unknown_sales: profit.unknown_sales },
    spent, lost, net: netProfit(profit.profit, spent, lost), collected, paidTax, taxToPay: tax.to_pay, taxCredit: tax.credit,
    cash: r2(by.cash), bkash: r2(by.bkash), card: r2(by.card), onCredit: r2(by.due),
    creditCollected: sum(moves.collected), refunds: sum(moves.refunds), owing: (await listDues(container)).total,
    stockTotal: purchases.reduce((s, p) => s + Number(p.total), 0), stockPaid: purchases.reduce((s, p) => s + Number(p.paid), 0),
    byKind: [...byCategory.entries()].map(([kind, amount]) => ({ kind: kind.replace(/_/g, " "), amount })),
    days: [...perDay.entries()].map(([day, v]) => ({ day, website: r2(v.website), counter: r2(v.counter), orders: v.orders })),
    expenses: expenses.map((e) => ({ day: e.spent_on, kind: e.category.replace(/_/g, " "), amount: Number(e.amount), note: e.note || "" })),
    purchases: purchases.map((p) => ({ day: p.bought_on, supplier: p.supplier, invoice: p.invoice_no || "", total: Number(p.total), paid: Number(p.paid), tax: Number(p.tax || 0) })),
    writeoffs: writeoffs.map((w) => ({ day: w.day, product: w.title, pieces: Number(w.quantity), reason: w.reason.replace("_", " "), loss: r2(Number(w.quantity) * Number(w.cost || 0)) })),
  })
}

/** The same books as one CSV, every table stacked under the last: for people who want raw rows (the Excel workbook is the readable one). */
export async function monthReport(container: MedusaContainer, ym: string) {
  const b = await monthBooks(container, ym)
  const rows: unknown[][] = [
    ["KeenCares month report", ym],
    [],
    ["SUMMARY", "Taka"],
    ...b.summary.flatMap((g, i) => [...(i ? [[]] : []), ...g.rows.map((r) => [(r.sub ? "  " : "") + r.label, r.value])]),
    [],
    ["EXPENSES BY KIND", "Taka"],
    ...b.by_kind.map((k) => [k.kind, k.amount]),
    [],
    ["SALES BY DAY", "Website", "Counter", "Orders"],
    ...b.days.map((d) => [d.day, d.website, d.counter, d.orders]),
    [],
    ["EXPENSES", "Kind", "Taka", "Note"],
    ...b.expenses.map((e) => [e.day, e.kind, e.amount, e.note]),
    [],
    ["PURCHASES", "Supplier", "Invoice", "Total", "Paid", "Tax"],
    ...b.purchases.map((p) => [p.day, p.supplier, p.invoice, p.total, p.paid, p.tax]),
    [],
    ["WRITTEN OFF", "Product", "Pieces", "Reason", "Loss"],
    ...b.writeoffs.map((w) => [w.day, w.product, w.pieces, w.reason, w.loss]),
  ]
  // the BOM makes Excel read the taka sign and Bangla names correctly
  return "\uFEFF" + rows.map((r) => r.map(cell).join(",")).join("\r\n")
}
