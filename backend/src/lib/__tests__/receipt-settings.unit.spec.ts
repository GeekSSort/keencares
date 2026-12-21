import { DEFAULT_FIT, DEFAULT_RECEIPT, normalizeReceipt, parseCopies, parseFit, receiptChanges } from "../receipt-settings"
import { renderPrint, sampleReceiptOrder } from "../print"

describe("receipt settings", () => {
  it("turns anything stored into a complete setting, the standard one when nothing is", () => {
    expect(normalizeReceipt(undefined)).toEqual(DEFAULT_RECEIPT)
    expect(normalizeReceipt({ paper: "58", size: "huge", show: { qr: false }, return_days: 500, thanks_bn: "  ধন্যবাদ  " })).toEqual({
      ...DEFAULT_RECEIPT, paper: 58, show: { ...DEFAULT_RECEIPT.show, qr: false }, return_days: 365, thanks_bn: "ধন্যবাদ",
    })
  })

  it("reads a printer's fit from the address, pulling odd values back in", () => {
    expect(parseFit({})).toEqual(DEFAULT_FIT)
    expect(parseFit({ fw: "72", fx: "-1.3", fm: "2", ff: "40" })).toEqual({ width: 72, shift: -1.5, margin: 2, feed: 30 })
    expect(parseFit({ fw: "20", fx: "abc" })).toEqual({ ...DEFAULT_FIT, width: 36 })
    expect(parseCopies("2")).toBe(2)
    expect(parseCopies("9")).toBe(1)
  })

  it("says in words what changed, for History", () => {
    const b = normalizeReceipt({ paper: 58, show: { qr: false }, return_days: 7 })
    expect(receiptChanges(DEFAULT_RECEIPT, b)).toEqual(["paper 80 mm → 58 mm", "qr shown → hidden", "returns line none → 7 days"])
    expect(receiptChanges(b, b)).toEqual([])
  })
})

describe("the printed receipt", () => {
  const order = sampleReceiptOrder()
  it("prints as before with the standard settings", () => {
    const html = renderPrint("receipt", [order])
    expect(html).toContain("width:80mm;padding:4mm 4mm 8mm")
    expect(html).toContain("Thank you. 100% original products.")
    expect(html).toContain("Keep this receipt for returns: we scan the code above.")
    expect(html).toContain("Rahima Akter")
    expect(html.match(/class="page receipt"/g)).toHaveLength(1)
  })

  it("follows the owner's choices and the printer's fit", () => {
    const r = normalizeReceipt({ paper: 58, show: { barcode: false, qr: false, customer: false }, thanks_en: "Thanks!", thanks_bn: "ধন্যবাদ", return_days: 7 })
    const html = renderPrint("receipt", [order], { receipt: r, fit: parseFit({ fw: "48", fm: "1", ff: "12" }), copies: 2 })
    expect(html).toContain("width:48mm;padding:4mm 1mm 12mm")
    expect(html).toContain("@page{size:58mm auto")
    expect(html).toContain('data-paper="58"')
    expect(html).toContain("<div>Thanks!</div><div>ধন্যবাদ</div>")
    expect(html).toContain("Returns within 7 days with this receipt.</div>")
    expect(html).not.toContain("Rahima Akter")
    expect(html).not.toContain(`class="rc-qr"`)
    expect(html.match(/class="page receipt"/g)).toHaveLength(2)
  })

  it("puts a ruler on a test receipt and leaves the toolbar out of the preview", () => {
    expect(renderPrint("receipt", [order], { test: true })).toContain("printing width 80 mm")
    const preview = renderPrint("receipt", [order], { preview: true })
    expect(preview).not.toContain("toolbar\"")
    expect(preview).not.toContain("<script>")
  })
})

// the till computer keeps its printer's fit (admin/lib/print-fit.ts) and sends it in the receipt's address; the server reads it back
import { cleanPrefs, DEFAULT_PREFS, fitQuery } from "../../admin/lib/print-fit"
describe("a till computer's printer fit reaches the receipt unchanged", () => {
  const back = (p: ReturnType<typeof cleanPrefs>) => parseFit(Object.fromEntries(new URLSearchParams(fitQuery(p).slice(1))))
  it("sends nothing for the standard, so the receipt is the one printed before", () => {
    expect(fitQuery(DEFAULT_PREFS)).toBe("")
    expect(back(DEFAULT_PREFS)).toEqual(DEFAULT_FIT)
  })
  it("sends what was changed, and both sides pull odd values in the same way", () => {
    for (const raw of [{ width: 72, shift: -2.5, margin: 1, feed: 14, copies: 2 }, { width: 20, shift: 99, margin: -3, feed: "x" }, { width: 58.3, feed: 0 }]) {
      const p = cleanPrefs(raw)
      expect(back(p)).toEqual({ width: p.width, shift: p.shift, margin: p.margin, feed: p.feed })
      expect(parseCopies(new URLSearchParams(fitQuery(p).slice(1)).get("copies"))).toBe(p.copies)
    }
  })
})
