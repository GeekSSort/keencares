import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { dhakaDay } from "./bd"
import { isCounterOrder, listDues, movesSince, partsOf } from "./counter"
import { countsAsSale, grossProfit, netProfit, ProfitLine, taxDue, writeOffLoss } from "./finance"
import { costLookup, PROFIT_FIELDS, profitLine } from "./profit"
import { kc } from "./reviews"

const r2 = (n: number) => Math.round(n * 100) / 100
const cell = (v: unknown) => { const s = String(v ?? ""); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s }

/**
 * One Dhaka month of the shop's books as a spreadsheet (CSV) for the owner or an accountant: the summary
 * (sales, tax, cost, profit, expenses, write-offs, net profit, money by method), then the day-by-day sales,
 * every expense, every purchase and every write-off. The same rules and formulas as the dashboard.
 */
export async function monthReport(container: MedusaContainer, ym: string) {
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

  const rows: unknown[][] = [
    ["KeenCares month report", ym],
    [],
    ["SUMMARY", "Taka"],
    ["Sales (orders that count, after returns)", total(orders)],
    ["  of which website", r2(total(orders) - total(counter))],
    ["  of which shop counter", total(counter)],
    ["Number of orders", orders.length],
    ["Orders cancelled, refused or returned by courier", (data as any[]).length - orders.length],
    [],
    ["Product sales without tax (products with a cost price)", profit.sales],
    ["Cost of the products sold", profit.cost],
    ["Gross profit", profit.profit],
    ["Margin %", profit.margin],
    ["Sales of products with no cost price (left out of profit)", profit.unknown_sales],
    ["Expenses", spent],
    ["Stock written off (damaged, expired, lost)", lost],
    ["Net profit", netProfit(profit.profit, spent, lost)],
    [],
    ["Tax collected from customers", collected],
    ["Tax paid on purchases", paidTax],
    ["Tax to pay", tax.to_pay],
    ["Tax credit to carry forward", tax.credit],
    [],
    ["Counter: cash taken", r2(by.cash)],
    ["Counter: bKash taken", r2(by.bkash)],
    ["Counter: card taken", r2(by.card)],
    ["Counter: sold on credit", r2(by.due)],
    ["Credit collected from customers", sum(moves.collected)],
    ["Refunds given back", sum(moves.refunds)],
    ["Customers still owe (today)", (await listDues(container)).total],
    [],
    ["Stock bought from suppliers", purchases.reduce((s, p) => s + Number(p.total), 0)],
    ["  of which paid", purchases.reduce((s, p) => s + Number(p.paid), 0)],
    [],
    ["EXPENSES BY KIND", "Taka"],
    ...[...byCategory.entries()].map(([c, a]) => [c.replace(/_/g, " "), a]),
    [],
    ["SALES BY DAY", "Website", "Counter", "Orders"],
    ...[...perDay.entries()].map(([d, v]) => [d, r2(v.website), r2(v.counter), v.orders]),
    [],
    ["EXPENSES", "Kind", "Taka", "Note"],
    ...expenses.map((e) => [e.spent_on, e.category.replace(/_/g, " "), Number(e.amount), e.note || ""]),
    [],
    ["PURCHASES", "Supplier", "Invoice", "Total", "Paid", "Tax"],
    ...purchases.map((p) => [p.bought_on, p.supplier, p.invoice_no || "", Number(p.total), Number(p.paid), Number(p.tax || 0)]),
    [],
    ["WRITTEN OFF", "Product", "Pieces", "Reason", "Loss"],
    ...writeoffs.map((w) => [w.day, w.title, Number(w.quantity), w.reason.replace("_", " "), r2(Number(w.quantity) * Number(w.cost || 0))]),
  ]
  // the BOM makes Excel read the taka sign and Bangla names correctly
  return "\uFEFF" + rows.map((r) => r.map(cell).join(",")).join("\r\n")
}
