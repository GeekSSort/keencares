/**
 * One CSV cell, safe to open in Excel or Google Sheets.
 *
 * Two jobs: quote the cell when it holds a comma, quote or newline, and defuse **formula injection**. A spreadsheet reads a cell that
 * begins with `= + - @` (or a leading tab / carriage return) as a formula, so a name or note someone typed as `=HYPERLINK(...)` would
 * run when staff open the file. We prefix such a value with a single quote, which the spreadsheet drops and shows as plain text.
 *
 * A real number is left alone — a figure like `-1500` must stay a number in the sheet, not become the text `'-1500` — so the prefix is
 * added only when the value does not parse as a finite number. Pure, so it is unit-tested; never write CSV quoting by hand elsewhere.
 */
export function csvCell(v: unknown): string {
  let s = String(v ?? "")
  if (/^[=+\-@\t\r]/.test(s) && !Number.isFinite(Number(s.trim()))) s = "'" + s
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}
