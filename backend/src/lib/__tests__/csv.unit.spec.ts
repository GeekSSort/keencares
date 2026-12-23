import { csvCell } from "../csv"

describe("csvCell", () => {
  it("leaves a plain value alone", () => {
    expect(csvCell("Dhaka Pharma")).toBe("Dhaka Pharma")
    expect(csvCell("01712345678")).toBe("01712345678")
  })

  it("quotes commas, quotes and newlines", () => {
    expect(csvCell("Vitamin D3, 1000 IU")).toBe('"Vitamin D3, 1000 IU"')
    expect(csvCell('she said "hi"')).toBe('"she said ""hi"""')
    expect(csvCell("line1\nline2")).toBe('"line1\nline2"')
  })

  it("defuses a formula by prefixing a quote", () => {
    expect(csvCell("=HYPERLINK(\"http://evil\")")).toBe('"\'=HYPERLINK(""http://evil"")"')
    expect(csvCell("@SUM(A1)")).toBe("'@SUM(A1)")
    expect(csvCell("+1+1")).toBe("'+1+1")
    expect(csvCell("-2+3+cmd|/C calc!A0")).toBe("'-2+3+cmd|/C calc!A0")
    expect(csvCell("\t=1")).toBe("'\t=1")
  })

  it("keeps a real number a number, so the sheet can add it up", () => {
    expect(csvCell(-1500)).toBe("-1500")
    expect(csvCell("-1500")).toBe("-1500")
    expect(csvCell("-12.5")).toBe("-12.5")
    expect(csvCell("+5")).toBe("+5")
  })

  it("treats null and undefined as empty", () => {
    expect(csvCell(null)).toBe("")
    expect(csvCell(undefined)).toBe("")
  })
})
