/**
 * The month's books as plain data, laid out for people who are not accountants: the lines in reading order, a tone for
 * each (for colour) and a sentence saying what it means. No database in here: `monthBooks` (lib/report.ts) gathers the
 * figures, `assembleBooks` arranges them, and the CSV and `report-xlsx.ts` only draw them. Checked by report-xlsx.unit.spec.ts.
 */

/** `tone` colours a line in the workbook: good (money in), bad (money out or lost), warn (look at this), info (just a number). */
export type Tone = "good" | "bad" | "warn" | "info"
export type BookRow = { label: string; value: number; kind: "taka" | "count" | "percent"; tone: Tone; note: string; sub?: boolean }
export type Books = {
  month: string
  /** the five lines to read first: sales, profit, tax to pay, what customers owe, what is owed to suppliers */
  headline: BookRow[]
  /** the summary in the order the owner reads it: sales, profit, tax, counter money, stock bought */
  summary: { title: string; rows: BookRow[] }[]
  by_kind: { kind: string; amount: number }[]
  days: { day: string; website: number; counter: number; orders: number }[]
  expenses: { day: string; kind: string; amount: number; note: string }[]
  purchases: { day: string; supplier: string; invoice: string; total: number; paid: number; tax: number }[]
  writeoffs: { day: string; product: string; pieces: number; reason: string; loss: number }[]
  /** how much of the product sales have a cost price, in whole percent: the profit lines only cover that share; null when nothing sold */
  profit_coverage: number | null
  /** product sales that have no cost price, so profit cannot be worked out for them */
  unknown_sales: number
}

/** Every figure the books need, already worked out by the shop's own formulas (lib/finance.ts). */
export type Figures = {
  month: string; orders: number; salesTotal: number; counterTotal: number; notCounted: number
  profit: { sales: number; cost: number; profit: number; margin: number; unknown_sales: number }
  spent: number; lost: number; net: number; collected: number; paidTax: number; taxToPay: number; taxCredit: number
  cash: number; bkash: number; card: number; onCredit: number; creditCollected: number; refunds: number; owing: number
  stockTotal: number; stockPaid: number
  byKind: Books["by_kind"]; days: Books["days"]; expenses: Books["expenses"]; purchases: Books["purchases"]; writeoffs: Books["writeoffs"]
}

const r2 = (n: number) => Math.round(n * 100) / 100
const t = (label: string, value: number, tone: Tone, note: string, sub = false): BookRow => ({ label, value, kind: "taka", tone, note, sub })
const count = (label: string, value: number, note: string): BookRow => ({ label, value, kind: "count", tone: "info", note })

export function assembleBooks(f: Figures): Books {
  const p = f.profit
  const known = p.sales + p.unknown_sales
  const owedToSuppliers = r2(f.stockTotal - f.stockPaid)
  const summary: Books["summary"] = [
    { title: "Sales: what customers ordered", rows: [
      t("Total sales", f.salesTotal, "good", "The value of all orders this month. Cancelled, refused and returned orders are not counted."),
      t("from the website", r2(f.salesTotal - f.counterTotal), "good", "Orders customers placed on the website.", true),
      t("from the shop counter", f.counterTotal, "good", "Sales rung up at the shop till.", true),
      count("Number of orders", f.orders, "How many orders are in the total above."),
      count("Orders that did not count", f.notCounted, "Cancelled, refused at the door, or sent back by the courier."),
    ] },
    { title: "Profit: what is really left", rows: [
      t("Sales of products with a cost price", p.sales, "info", "What these products sold for, with tax left out. Only products you entered a cost price for."),
      t("What those products cost you", p.cost, "bad", "The price you paid to buy them."),
      t("Profit on the products", p.profit, p.profit >= 0 ? "good" : "bad", "Sales minus what the products cost. Rent, salaries and other expenses are not taken off yet."),
      { label: "Profit per ৳100 sold", value: p.margin, kind: "percent", tone: "info", note: "Out of every ৳100 of sales, this much is profit." },
      t("Sales we cannot work profit out for", p.unknown_sales, p.unknown_sales > 0 ? "warn" : "info", "No cost price was entered for these products, so they are left out of the profit. Add cost prices on the Inventory page."),
      t("Running costs (expenses)", f.spent, "bad", "Rent, salaries, ads and other costs entered this month."),
      t("Stock thrown away", f.lost, "bad", "The value of stock that was damaged, expired or lost."),
      t("Profit after all costs", f.net, f.net >= 0 ? "good" : "bad", "What is left: profit on the products, minus running costs, minus stock thrown away."),
    ] },
    { title: "Tax: money that belongs to the government", rows: [
      t("Tax collected from customers", f.collected, "info", "Tax that was part of this month's sales. It is not your money."),
      t("Tax you paid when buying stock", f.paidTax, "info", "This is taken off what you have to pay."),
      t("Tax to hand over", f.taxToPay, f.taxToPay > 0 ? "warn" : "info", "Collected minus paid. This is what you need to pay."),
      t("Tax credit for next month", f.taxCredit, "info", "If you paid more than you collected, the difference carries over."),
    ] },
    { title: "Money at the shop counter", rows: [
      t("Cash taken", f.cash, "good", "Notes and coins received at the till."),
      t("bKash taken", f.bkash, "good", "Received by bKash at the till."),
      t("Card taken", f.card, "good", "Received by card at the till."),
      t("Sold on credit (pay later)", f.onCredit, "warn", "Counter sales where the customer will pay later."),
      t("Credit paid back by customers", f.creditCollected, "good", "Money customers paid this month for earlier credit sales."),
      t("Refunds given back", f.refunds, "bad", "Money handed back to customers for returned products."),
      t("Customers still owe you (today)", f.owing, f.owing > 0 ? "warn" : "info", "All credit that customers have not paid yet."),
    ] },
    { title: "Stock bought from suppliers", rows: [
      t("Total bought", f.stockTotal, "info", "The value of everything you bought this month."),
      t("already paid", f.stockPaid, "info", "The part you have paid the suppliers.", true),
      t("You still owe suppliers", owedToSuppliers, owedToSuppliers > 0 ? "bad" : "info", "This month's purchases that are not paid for yet."),
    ] },
  ]
  const pick = (label: string) => summary.flatMap((g) => g.rows).find((r) => r.label === label)!
  return {
    month: f.month,
    headline: ["Total sales", "Profit after all costs", "Tax to hand over", "Customers still owe you (today)", "You still owe suppliers"].map(pick),
    summary,
    by_kind: f.byKind, days: f.days, expenses: f.expenses, purchases: f.purchases, writeoffs: f.writeoffs,
    profit_coverage: known > 0 ? Math.round((p.sales / known) * 100) : null,
    unknown_sales: p.unknown_sales,
  }
}
