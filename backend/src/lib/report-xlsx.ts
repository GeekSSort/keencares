import ExcelJS from "exceljs"
import type { BookRow, Books, Tone } from "./report-books"

/**
 * The month's books as an Excel workbook that anyone can read, not only an accountant: plain words, a sentence saying
 * what each figure means, and colour that means something (green money in or profit, red money out or loss, orange
 * look at this, black just a number). The figures come from `monthBooks` in `lib/report.ts`; this only lays them out.
 */

const C = {
  green: "FF00873F", greenSoft: "FFE3F4EA", red: "FFC62828", redSoft: "FFFDE8E8", amber: "FFB45309", amberSoft: "FFFFF1D6",
  blue: "FF2563EB", slate: "FF475569", ink: "FF10201A", grey: "FF6B7280", greySoft: "FFF4F6F5", line: "FFE2E8E4", white: "FFFFFFFF",
}
const TONE: Record<Tone, { font: string; fill?: string }> = {
  good: { font: C.green, fill: C.greenSoft }, bad: { font: C.red, fill: C.redSoft }, warn: { font: C.amber, fill: C.amberSoft }, info: { font: C.ink },
}
// each summary section gets its own bar colour: sales and profit green, tax amber (not the shop's money), counter blue, stock grey
const SECTION = [C.green, C.green, C.amber, C.blue, C.slate]
const TAKA = '"৳"#,##0.00;-"৳"#,##0.00'
const fill = (argb: string) => ({ type: "pattern" as const, pattern: "solid" as const, fgColor: { argb } })
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const monthName = (ym: string) => new Date(`${ym}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" })
const num = (row: BookRow) => (row.kind === "percent" ? row.value / 100 : row.value)
const FORMAT = { taka: TAKA, count: "#,##0", percent: "0%" }

function bar(ws: ExcelJS.Worksheet, row: number, last: string, text: string, argb: string, size = 12, height = 26) {
  ws.mergeCells(`A${row}:${last}${row}`)
  const c = ws.getCell(`A${row}`)
  c.value = text
  c.font = { bold: true, size, color: { argb: C.white } }
  c.fill = fill(argb)
  c.alignment = { vertical: "middle", indent: 1 }
  ws.getRow(row).height = height
}

/** One summary line: label and figure coloured by tone, and the plain-words note beside it. */
function line(ws: ExcelJS.Worksheet, r: number, row: BookRow, big = false) {
  const tone = TONE[row.tone]
  const label = ws.getCell(`A${r}`), value = ws.getCell(`B${r}`), note = ws.getCell(`C${r}`)
  label.value = row.label
  label.alignment = { vertical: "middle", indent: row.sub ? 3 : 1, wrapText: true }
  value.value = num(row)
  value.numFmt = FORMAT[row.kind]
  value.alignment = { horizontal: "right", vertical: "middle" }
  note.value = row.note
  note.alignment = { vertical: "middle", wrapText: true, indent: 1 }
  note.font = { size: 10, color: { argb: C.grey } }
  label.font = { bold: row.tone !== "info" && !row.sub, size: big ? 13 : 11, color: { argb: row.tone === "info" ? C.ink : tone.font } }
  value.font = { bold: row.tone !== "info" && !row.sub, size: big ? 14 : 11, color: { argb: tone.font } }
  for (const c of [label, value, note]) {
    if (tone.fill) c.fill = fill(tone.fill)
    c.border = { bottom: { style: "thin", color: { argb: C.line } } }
  }
  ws.getRow(r).height = Math.max(big ? 28 : 20, 15 * Math.ceil(row.note.length / 84))
}

function summarySheet(wb: ExcelJS.Workbook, b: Books) {
  const ws = wb.addWorksheet("Month at a glance", { properties: { tabColor: { argb: C.green } }, views: [{ showGridLines: false }] })
  ws.columns = [{ width: 46 }, { width: 20 }, { width: 84 }]
  bar(ws, 1, "C", `KeenCares: how ${monthName(b.month)} went`, C.green, 18, 38)
  ws.mergeCells("A2:C2")
  const legend = ws.getCell("A2")
  const chip = (text: string, argb: string) => ({ text: `■ ${text}      `, font: { bold: true, color: { argb } } })
  legend.value = { richText: [{ text: "Amounts are in taka (৳).      ", font: { color: { argb: C.grey } } }, chip("Green: money in, profit", C.green), chip("Red: money out, loss, you owe", C.red), chip("Orange: look at this", C.amber), { text: "■ Black: just a number", font: { bold: true, color: { argb: C.ink } } }] }
  legend.alignment = { vertical: "middle", indent: 1 }
  ws.getRow(2).height = 26
  let r = 4

  if (b.profit_coverage !== null && b.profit_coverage < 100) {
    ws.mergeCells(`A${r}:C${r}`)
    const c = ws.getCell(`A${r}`)
    c.value = `Careful: the profit below covers only ${b.profit_coverage}% of product sales. ৳${b.unknown_sales.toLocaleString("en-IN", { maximumFractionDigits: 2 })} of sales has no cost price entered, so the real profit is different. Add cost prices on the Inventory page.`
    c.font = { bold: true, color: { argb: C.amber } }
    c.fill = fill(C.amberSoft)
    c.alignment = { wrapText: true, vertical: "middle", indent: 1 }
    ws.getRow(r).height = 36
    r += 2
  }

  bar(ws, r++, "C", "The month in one look", C.ink)
  for (const row of b.headline) line(ws, r++, row, true)
  r++
  b.summary.forEach((g, i) => {
    bar(ws, r++, "C", g.title, SECTION[i] || C.slate)
    for (const row of g.rows) line(ws, r++, row)
    r++
  })
  bar(ws, r++, "C", "Running costs by kind", C.red)
  if (!b.by_kind.length) { ws.getCell(`A${r}`).value = "No expenses were entered this month."; ws.getCell(`A${r}`).font = { color: { argb: C.grey } } }
  for (const k of b.by_kind) line(ws, r++, { label: cap(k.kind), value: k.amount, kind: "taka", tone: "bad", note: "" })
}

type Col = { header: string; width: number; format?: string; align?: "left" | "right" }
type Cell = string | number | Date | { formula: string; result: number }

/**
 * One table on its own sheet: a title bar, a line saying what the table is, a coloured header that stays put while
 * scrolling (with filters), light stripes, and a totals row under the money columns. `tone` colours the money columns.
 */
function tableSheet(wb: ExcelJS.Workbook, o: { name: string; title: string; hint: string; color: string; cols: Col[]; rows: Cell[][]; totals: number[]; tone?: Tone; shade?: (i: number) => boolean }) {
  const ws = wb.addWorksheet(o.name, { properties: { tabColor: { argb: o.color } }, views: [{ state: "frozen", ySplit: 4, showGridLines: false }] })
  ws.columns = o.cols.map((c) => ({ width: c.width }))
  const last = String.fromCharCode(64 + o.cols.length)
  bar(ws, 1, last, o.title, o.color, 16, 34)
  ws.mergeCells(`A2:${last}2`)
  ws.getCell("A2").value = o.hint
  ws.getCell("A2").font = { italic: true, color: { argb: C.grey } }
  ws.getCell("A2").alignment = { wrapText: true, vertical: "middle", indent: 1 }
  ws.getRow(2).height = 30

  const head = ws.getRow(4)
  o.cols.forEach((c, i) => {
    const cell = head.getCell(i + 1)
    cell.value = c.header
    cell.font = { bold: true, color: { argb: C.white } }
    cell.fill = fill(o.color)
    cell.alignment = { vertical: "middle", horizontal: c.align || (c.format ? "right" : "left"), indent: 1 }
  })
  head.height = 24
  if (!o.rows.length) {
    ws.getCell("A5").value = "Nothing this month."
    ws.getCell("A5").font = { color: { argb: C.grey }, italic: true }
    return ws
  }
  const money = TONE[o.tone || "info"]
  o.rows.forEach((values, i) => {
    const row = ws.getRow(5 + i)
    values.forEach((v, j) => {
      const cell = row.getCell(j + 1), col = o.cols[j]
      cell.value = v as ExcelJS.CellValue
      if (col.format) { cell.numFmt = col.format; cell.alignment = { horizontal: "right", vertical: "middle", indent: 1 } } else cell.alignment = { vertical: "middle", indent: 1, wrapText: true }
      cell.border = { bottom: { style: "thin", color: { argb: C.line } } }
      if (i % 2) cell.fill = fill(C.greySoft)
      if (col.format === TAKA && o.totals.includes(j)) cell.font = { color: { argb: money.font } }
    })
    if (o.shade?.(i)) row.eachCell((c) => { c.fill = fill(C.greenSoft); c.font = { ...c.font, bold: true } })
    row.height = 20
  })
  const first = 5, end = 4 + o.rows.length, t = ws.getRow(end + 1)
  t.getCell(1).value = "Total"
  t.getCell(1).alignment = { indent: 1 }
  for (const j of o.totals) {
    const letter = String.fromCharCode(65 + j)
    t.getCell(j + 1).value = { formula: `SUM(${letter}${first}:${letter}${end})`, result: o.rows.reduce((s, r) => s + Number((r[j] as any)?.result ?? r[j]), 0) }
    t.getCell(j + 1).numFmt = o.cols[j].format || "#,##0"
    t.getCell(j + 1).alignment = { horizontal: "right", indent: 1 }
  }
  t.height = 24
  for (let j = 1; j <= o.cols.length; j++) {
    const c = t.getCell(j)
    c.font = { bold: true, color: { argb: o.totals.includes(j - 1) ? money.font : C.ink } }
    c.fill = fill(money.fill || C.greenSoft)
    c.border = { top: { style: "medium", color: { argb: o.color } } }
  }
  ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: end, column: o.cols.length } }
  return ws
}

export async function reportWorkbook(b: Books): Promise<Buffer> {
  const wb = new ExcelJS.Workbook()
  wb.creator = "KeenCares"
  wb.title = `KeenCares ${monthName(b.month)}`
  wb.calcProperties = { fullCalcOnLoad: true } // totals and "still owed" are formulas: have Excel work them out when the file opens
  summarySheet(wb, b)

  const date = (d: string) => new Date(`${d}T00:00:00Z`)
  const DATE = "ddd d mmm yyyy"
  const best = b.days.length ? Math.max(...b.days.map((d) => d.website + d.counter)) : 0
  tableSheet(wb, {
    name: "Sales each day", title: "Sales each day", color: C.green, tone: "good",
    hint: "One row for every day that had orders. Website = orders from the website, Counter = sales at the shop till. Your best day is shaded green. Cancelled orders are not counted.",
    cols: [{ header: "Day", width: 20, format: DATE, align: "left" }, { header: "Website sales", width: 18, format: TAKA }, { header: "Counter sales", width: 18, format: TAKA }, { header: "Total sales", width: 18, format: TAKA }, { header: "Orders", width: 12, format: "#,##0" }],
    rows: b.days.map((d, i) => [date(d.day), d.website, d.counter, { formula: `B${5 + i}+C${5 + i}`, result: d.website + d.counter }, d.orders]),
    totals: [1, 2, 3, 4], shade: (i) => best > 0 && b.days[i].website + b.days[i].counter === best,
  })
  tableSheet(wb, {
    name: "Running costs", title: "Running costs (expenses)", color: C.red, tone: "bad",
    hint: "Everything you spent to run the shop this month: rent, salaries, ads and the rest. Buying stock is not in here; see the Stock bought sheet.",
    cols: [{ header: "Day", width: 20, format: DATE, align: "left" }, { header: "What it was for", width: 26 }, { header: "Amount", width: 18, format: TAKA }, { header: "Note", width: 50 }],
    rows: b.expenses.map((e) => [date(e.day), cap(e.kind), e.amount, e.note]), totals: [2],
  })
  tableSheet(wb, {
    name: "Stock bought", title: "Stock bought from suppliers", color: C.slate, tone: "info",
    hint: "Each delivery you recorded this month. 'Still owed' is what you have not paid the supplier yet.",
    cols: [{ header: "Day", width: 20, format: DATE, align: "left" }, { header: "Supplier", width: 28 }, { header: "Invoice no.", width: 16 }, { header: "Total", width: 16, format: TAKA }, { header: "Paid", width: 16, format: TAKA }, { header: "Still owed", width: 16, format: TAKA }, { header: "Tax in it", width: 14, format: TAKA }],
    rows: b.purchases.map((p, i) => [date(p.day), p.supplier, p.invoice, p.total, p.paid, { formula: `D${5 + i}-E${5 + i}`, result: p.total - p.paid }, p.tax]), totals: [3, 4, 5, 6],
  })
  tableSheet(wb, {
    name: "Stock thrown away", title: "Stock thrown away", color: C.amber, tone: "bad",
    hint: "Products that were damaged, expired or lost. The value lost comes off your profit.",
    cols: [{ header: "Day", width: 20, format: DATE, align: "left" }, { header: "Product", width: 50 }, { header: "Pieces", width: 12, format: "#,##0" }, { header: "Why", width: 18 }, { header: "Value lost", width: 16, format: TAKA }],
    rows: b.writeoffs.map((w) => [date(w.day), w.product, w.pieces, cap(w.reason), w.loss]), totals: [2, 4],
  })
  return Buffer.from(await wb.xlsx.writeBuffer())
}
