#!/usr/bin/env python3
"""Builds bugs/bug-log.xlsx from bugs/bugs.json (the source of truth). Run after changing a status."""
import json
from pathlib import Path
from openpyxl import Workbook
from openpyxl.formatting.rule import CellIsRule
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.worksheet.table import Table, TableStyleInfo

here = Path(__file__).parent
data = json.loads((here / "bugs.json").read_text(encoding="utf-8"))
bugs, statuses = data["bugs"], data["statuses"]
severities = ["Critical", "High", "Medium", "Low"]

FONT = "Arial"
base = Font(name=FONT, size=10)
bold = Font(name=FONT, size=10, bold=True)
head = Font(name=FONT, size=10, bold=True, color="FFFFFF")
wrap = Alignment(wrap_text=True, vertical="top")
thin = Side(style="thin", color="D9D9D9")
border = Border(left=thin, right=thin, top=thin, bottom=thin)
fill = lambda hex_: PatternFill("solid", start_color=hex_, end_color=hex_)

wb = Workbook()

# ---------------------------------------------------------------- Bugs
ws = wb.active
ws.title = "Bugs"
columns = [
    ("ID", "id", 10), ("Title", "title", 44), ("Area", "area", 22), ("Severity", "severity", 11), ("Status", "status", 15),
    ("Found", "found", 12), ("Fixed", "fixed", 12), ("Found by", "found_by", 26), ("Steps to reproduce", "steps", 46),
    ("Expected", "expected", 36), ("Actual", "actual", 52), ("Evidence", "evidence", 36), ("Covered by test", "test", 38), ("Notes", "notes", 46),
]
for c, (title, _, width) in enumerate(columns, 1):
    cell = ws.cell(row=1, column=c, value=title)
    cell.font, cell.fill, cell.alignment, cell.border = head, fill("1F4E3D"), Alignment(vertical="center", wrap_text=True), border
    ws.column_dimensions[get_column_letter(c)].width = width
for r, bug in enumerate(bugs, 2):
    for c, (_, key, _) in enumerate(columns, 1):
        cell = ws.cell(row=r, column=c, value=bug.get(key, "") or None)
        cell.font, cell.alignment, cell.border = base, wrap, border
    ws.cell(row=r, column=1).font = bold
last = len(bugs) + 1
ws.freeze_panes = "C2"
ws.row_dimensions[1].height = 24
table = Table(displayName="BugLog", ref=f"A1:{get_column_letter(len(columns))}{last}")
table.tableStyleInfo = TableStyleInfo(name="TableStyleLight1", showRowStripes=False)
ws.add_table(table)

status_col, severity_col = "E", "D"
dv_status = DataValidation(type="list", formula1='"' + ",".join(statuses) + '"', allow_blank=False)
dv_sev = DataValidation(type="list", formula1='"' + ",".join(severities) + '"', allow_blank=False)
ws.add_data_validation(dv_status)
ws.add_data_validation(dv_sev)
dv_status.add(f"{status_col}2:{status_col}{last + 200}")
dv_sev.add(f"{severity_col}2:{severity_col}{last + 200}")

colours = {"Open": "F8CBAD", "In progress": "FFE699", "Needs decision": "BDD7EE", "Fixed": "C6E0B4", "Won't fix": "D9D9D9",
           "Critical": "FF7C80", "High": "F8CBAD", "Medium": "FFE699", "Low": "E2EFDA"}
for value, colour in colours.items():
    col = status_col if value in statuses else severity_col
    ws.conditional_formatting.add(f"{col}2:{col}{last + 200}", CellIsRule(operator="equal", formula=[f'"{value}"'], fill=fill(colour)))

# ---------------------------------------------------------------- Summary (formulas, so it follows edits made in Excel)
sm = wb.create_sheet("Summary")
sm["A1"], sm["A1"].font = f"{data['project']} bug log - summary", Font(name=FONT, size=14, bold=True)
sm["A2"], sm["A2"].font = "Counts are formulas over the Bugs sheet.", Font(name=FONT, size=10, italic=True, color="595959")

def block(top, title, values, column_letter):
    sm.cell(row=top, column=1, value=title).font = bold
    sm.cell(row=top, column=2, value="Count").font = bold
    for i, v in enumerate(values, 1):
        sm.cell(row=top + i, column=1, value=v).font = base
        sm.cell(row=top + i, column=2, value=f'=COUNTIF(Bugs!${column_letter}$2:${column_letter}${last + 200},A{top + i})').font = base
    total = top + len(values) + 1
    sm.cell(row=total, column=1, value="Total").font = bold
    sm.cell(row=total, column=2, value=f"=SUM(B{top + 1}:B{total - 1})").font = bold
    return total + 2

nxt = block(4, "By status", statuses, status_col)
nxt = block(nxt, "By severity (all bugs)", severities, severity_col)
sm.cell(row=nxt, column=1, value="Not yet fixed, by severity").font = bold
sm.cell(row=nxt, column=2, value="Count").font = bold
for i, v in enumerate(severities, 1):
    sm.cell(row=nxt + i, column=1, value=v).font = base
    rng_s, rng_t = f"Bugs!${severity_col}$2:${severity_col}${last + 200}", f"Bugs!${status_col}$2:${status_col}${last + 200}"
    sm.cell(row=nxt + i, column=2, value=f'=COUNTIFS({rng_s},A{nxt + i},{rng_t},"<>Fixed",{rng_t},"<>Won\'t fix")').font = base
sm.column_dimensions["A"].width = 30
sm.column_dimensions["B"].width = 10

# ---------------------------------------------------------------- How to use
hw = wb.create_sheet("How to use")
lines = [
    ("What this is", "A log of every bug found while building and running the E2E tests, with its current status."),
    ("Source of truth", "e2e/bugs/bugs.json. This workbook is generated from it: python3 bugs/build_bug_log.py. Edits made only in Excel are lost on the next build."),
    ("To change a status", 'Edit "status" (and "fixed": "YYYY-MM-DD") for that bug in bugs.json, rebuild, and remove the knownBug(...) line from its test.'),
    ("Statuses", "Open = confirmed, not started. In progress = being fixed. Needs decision = works as built; the owner must decide whether to change it. Fixed = fixed and covered by a test. Won't fix = accepted."),
    ("Severity", "Critical = money or data loss, or a security hole anyone can use. High = a main flow is blocked for many people. Medium = wrong behaviour with a workaround, or a privacy/accessibility failure. Low = cosmetic or rare."),
    ("Covered by test", 'Tests marked knownBug("BUG-00X") assert the correct behaviour and are expected to fail. When the bug is fixed the test passes and Playwright flags it, which is the signal to update this log.'),
    ("Columns D and E", "Have drop-down lists and colours. The Summary sheet counts them with formulas."),
]
for r, (k, v) in enumerate(lines, 1):
    hw.cell(row=r, column=1, value=k).font = bold
    c = hw.cell(row=r, column=2, value=v)
    c.font, c.alignment = base, wrap
    hw.cell(row=r, column=1).alignment = wrap
hw.column_dimensions["A"].width = 22
hw.column_dimensions["B"].width = 110

out = here / "bug-log.xlsx"
wb.save(out)
print(f"wrote {out.relative_to(here.parent)}: {len(bugs)} bugs, " + ", ".join(f"{s} {sum(b['status'] == s for b in bugs)}" for s in statuses))
