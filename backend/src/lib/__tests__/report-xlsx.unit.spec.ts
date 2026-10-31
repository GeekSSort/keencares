import ExcelJS from "exceljs"
import fs from "fs"
import { assembleBooks, Figures } from "../report-books"
import { reportWorkbook } from "../report-xlsx"

// October 2026 as the shop's own CSV showed it, so the layout is judged on real numbers
const OCT: Figures = {
  month: "2026-10", orders: 964, salesTotal: 439069.95, counterTotal: 213824.95, notCounted: 68,
  profit: { sales: 104999.65, cost: 41690.27, profit: 63309.38, margin: 60, unknown_sales: 246111.3 },
  spent: 26000, lost: 0, net: 37309.38, collected: 40432.04, paidTax: 0, taxToPay: 40432.04, taxCredit: 0,
  cash: 166696.79, bkash: 16088.5, card: 47557, onCredit: 11960.14, creditCollected: 5870.14, refunds: 22681.43, owing: 295,
  stockTotal: 5663, stockPaid: 5663,
  byKind: [{ kind: "rent", amount: 24000 }, { kind: "salaries", amount: 2000 }],
  days: [
    { day: "2026-10-01", website: 39775, counter: 0, orders: 5 }, { day: "2026-10-02", website: 38420, counter: 0, orders: 173 },
    { day: "2026-10-03", website: 1450, counter: 0, orders: 3 }, { day: "2026-10-04", website: 3510, counter: 25451, orders: 28 },
    { day: "2026-10-05", website: 1660, counter: 130109.25, orders: 84 }, { day: "2026-10-06", website: 0, counter: 209, orders: 1 },
    { day: "2026-10-07", website: 35130, counter: 5380, orders: 124 }, { day: "2026-10-25", website: 21820, counter: 6650, orders: 123 },
    { day: "2026-10-27", website: 83480, counter: 46025.7, orders: 423 },
  ],
  expenses: [
    { day: "2026-10-05", kind: "rent", amount: 12000, note: "" }, { day: "2026-10-06", kind: "salaries", amount: 2000, note: "" },
    { day: "2026-10-27", kind: "rent", amount: 12000, note: "" },
  ],
  purchases: [{ day: "2026-10-04", supplier: "Dhaka Pharma Traders", invoice: "DPT-1182", total: 5663, paid: 5663, tax: 0 }],
  writeoffs: [],
}

const load = async (figures: Figures) => {
  const buffer = await reportWorkbook(assembleBooks(figures))
  const wb = new ExcelJS.Workbook()
  await wb.xlsx.load(buffer as any)
  return { wb, buffer }
}
/** The row on a sheet whose first cell reads `label`. */
const rowOf = (ws: ExcelJS.Worksheet, label: string) => { let found: ExcelJS.Row | undefined; ws.eachRow((r) => { if (r.getCell(1).value === label) found = r }); return found! }
const argb = (c: ExcelJS.Cell) => (c.font?.color as any)?.argb

describe("the month report workbook", () => {
  it("has one plainly named sheet per table", async () => {
    const { wb } = await load(OCT)
    expect(wb.worksheets.map((w) => w.name)).toEqual(["Month at a glance", "Sales each day", "Running costs", "Stock bought", "Stock thrown away"])
    expect(wb.getWorksheet("Month at a glance")!.getCell("A1").value).toBe("KeenCares: how October 2026 went")
  })

  it("colours the lines by what they mean and writes the figures as real taka numbers", async () => {
    const ws = (await load(OCT)).wb.getWorksheet("Month at a glance")!
    const sales = rowOf(ws, "Total sales")
    expect(sales.getCell(2).value).toBe(439069.95)
    expect(sales.getCell(2).numFmt).toContain("৳")
    expect(argb(sales.getCell(2))).toBe("FF00873F") // money in: green
    expect(argb(rowOf(ws, "What those products cost you").getCell(2))).toBe("FFC62828") // money out: red
    expect(argb(rowOf(ws, "Tax to hand over").getCell(2))).toBe("FFB45309") // look at this: orange
    expect(rowOf(ws, "Profit per ৳100 sold").getCell(2).value).toBeCloseTo(0.6) // a real percentage, shown as 60%
    expect(rowOf(ws, "Profit per ৳100 sold").getCell(2).numFmt).toBe("0%")
    // a line is a plain sentence on the right, not a code
    expect(rowOf(ws, "Customers still owe you (today)").getCell(3).value).toMatch(/credit/)
  })

  it("warns when profit covers only part of the sales, and turns a loss red", async () => {
    const ws = (await load(OCT)).wb.getWorksheet("Month at a glance")!
    expect(String(ws.getCell("A4").value)).toContain("covers only 30%")
    const loss = (await load({ ...OCT, net: -1500 })).wb.getWorksheet("Month at a glance")!
    expect(argb(rowOf(loss, "Profit after all costs").getCell(2))).toBe("FFC62828")
    const clean = (await load({ ...OCT, profit: { ...OCT.profit, unknown_sales: 0 } })).wb.getWorksheet("Month at a glance")!
    expect(String(clean.getCell("A4").value)).not.toContain("Careful")
  })

  it("keeps the table header in view, filters it, totals the money and shades the best day", async () => {
    const ws = (await load(OCT)).wb.getWorksheet("Sales each day")!
    expect((ws.views[0] as any).ySplit).toBe(4)
    expect(ws.getRow(4).getCell(2).value).toBe("Website sales")
    const total = rowOf(ws, "Total")
    expect((total.getCell(4).value as any).formula).toBe("SUM(D5:D13)")
    expect((total.getCell(2).value as any).result).toBeCloseTo(225245)
    // 2026-10-05 is the best day: 1,660 + 130,109.25
    expect((ws.getRow(9).getCell(1).fill as any).fgColor.argb).toBe("FFE3F4EA")
    expect(ws.getRow(5).getCell(1).value).toBeInstanceOf(Date)
  })

  it("says so when a table is empty instead of leaving a bare header", async () => {
    const ws = (await load(OCT)).wb.getWorksheet("Stock thrown away")!
    expect(ws.getCell("A5").value).toBe("Nothing this month.")
  })

  it("can write a sample to look at (REPORT_SAMPLE=/path/file.xlsx)", async () => {
    if (!process.env.REPORT_SAMPLE) return
    fs.writeFileSync(process.env.REPORT_SAMPLE, (await load(OCT)).buffer)
  })
})
