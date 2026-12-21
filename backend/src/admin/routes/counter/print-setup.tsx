import { Button, Drawer, Text, toast } from "@medusajs/ui"
import { useEffect, useState } from "react"
import { T, useT } from "../../lib/lang"
import { hasDrawer, openDrawer, printerStatus, type PrinterState } from "../../lib/desktop"
import { type AfterSale, cleanPrefs, DEFAULT_PREFS, type PrintPrefs, readPrefs, savePrefs } from "../../lib/print-prefs"
import { usePhoneStep } from "../../lib/phone-step"
import { tap } from "./types"

const AFTER: { key: AfterSale; en: string; bn: string; hint: string; hint_bn: string }[] = [
  { key: "button", en: "Only when I press Print receipt", bn: "রসিদ ছাপুন চাপলে তবেই", hint: "As the till always did. Enter prints it.", hint_bn: "আগের মতোই। Enter চাপলে ছাপে।" },
  { key: "open", en: "Show the receipt", bn: "রসিদ দেখান", hint: "The receipt opens by itself; Enter prints it.", hint_bn: "রসিদ নিজেই খোলে; Enter চাপলে ছাপে।" },
  { key: "print", en: "Print it straight away", bn: "সাথে সাথে ছাপুন", hint: "Every sale prints its receipt at once.", hint_bn: "প্রতিটি বিক্রির রসিদ সাথে সাথে ছাপে।" },
]

// the printer's fit, in millimetres, half a millimetre at a time
const FIT: { key: "width" | "shift" | "margin" | "feed"; en: string; bn: string; hint: string; hint_bn: string; min: number; max: number }[] = [
  { key: "width", en: "Printing width", bn: "ছাপার চওড়া", hint: "What the printer really prints on its roll; most 80 mm printers print 72. 0 = the whole paper.", hint_bn: "রোলে প্রিন্টার আসলে যতটা ছাপে; ৮০ মিমি প্রিন্টার সাধারণত ৭২ ছাপে। ০ = পুরো কাগজ।", min: 0, max: 80 },
  { key: "shift", en: "Move sideways", bn: "পাশে সরান", hint: "If the receipt sits off-centre: + moves it right, − left.", hint_bn: "রসিদ এক পাশে সরে থাকলে: + ডানে, − বাঁয়ে।", min: -15, max: 15 },
  { key: "margin", en: "Side margins", bn: "পাশের ফাঁকা", hint: "Blank space at each side, inside the printing width.", hint_bn: "ছাপার চওড়ার ভেতরে দুই পাশের ফাঁকা।", min: 0, max: 12 },
  { key: "feed", en: "Paper before the cut", bn: "কাটার আগে কাগজ", hint: "Blank paper after the last line, so the cutter does not cut the words.", hint_bn: "শেষ লাইনের পরে ফাঁকা কাগজ, যাতে কাটার লেখা না কাটে।", min: 0, max: 30 },
]

const DOT: Record<PrinterState["state"], string> = { ready: "bg-[#00873F]", busy: "bg-[#2563EB]", attention: "bg-[#F5A524]", offline: "bg-[#D92D20]", none: "bg-ui-fg-muted", unknown: "bg-ui-fg-muted" }

/** The printer's state as a small dot and a sentence; nothing in a browser tab (only the desktop app can read it). */
export function PrinterDot({ status }: { status: PrinterState | null }) {
  if (!status || status.state === "none") return null
  return <span title={status.text} aria-label={status.text} className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${DOT[status.state]}`} />
}

/** Reads the receipt printer's state every 20 seconds while the till is open (desktop app only; read-only, nothing is printed). */
export function usePrinterStatus() {
  const [status, setStatus] = useState<PrinterState | null>(null)
  useEffect(() => {
    if (!hasDrawer()) return
    let live = true
    const read = () => printerStatus().then((s) => { if (live) setStatus(s) })
    read()
    const t = setInterval(read, 20_000)
    return () => { live = false; clearInterval(t) }
  }, [])
  return status
}

type Props = { open: boolean; onClose: () => void; testPrint: (p: PrintPrefs) => void; status: PrinterState | null }

/**
 * This computer's printer (taken from SortPi's "Printers & cash drawer"): what happens after a sale, how many receipts, how the receipt fits
 * the printer (with a test receipt to check it), and, in the desktop app, the cash drawer. Kept in this browser, saved as it is changed.
 * How the receipt looks for the whole shop is the owner's, on Shop settings > Receipt.
 */
export function PrintSetup({ open, onClose, testPrint, status }: Props) {
  const tt = useT()
  const [p, setP] = useState<PrintPrefs>(readPrefs)
  usePhoneStep(open, tt("Printer", "প্রিন্টার"), onClose)
  useEffect(() => { if (open) setP(readPrefs()) }, [open])
  const change = (next: Partial<PrintPrefs>) => { const v = cleanPrefs({ ...p, ...next }); setP(v); savePrefs(v) }
  const desk = hasDrawer()
  const choice = (on: boolean) => `rounded-xl border px-3 py-2 text-left ${on ? "border-[#00873F] bg-ui-tag-green-bg" : "border-ui-border-base hover:bg-ui-bg-subtle-hover"} ${tap}`

  return (
    <Drawer open={open} onOpenChange={(o) => { if (!o) onClose() }}>
      <Drawer.Content>
        <Drawer.Header><Drawer.Title><T en="This computer's printer" bn="এই কম্পিউটারের প্রিন্টার" /></Drawer.Title></Drawer.Header>
        <Drawer.Body className="flex flex-col gap-6 overflow-y-auto">
          {desk && status && (
            <div className="flex items-center gap-2 rounded-xl bg-ui-bg-subtle px-3 py-2">
              <PrinterDot status={status} />
              <Text size="small">{status.name ? `${status.name}: ` : ""}{status.text}</Text>
            </div>
          )}

          <fieldset className="space-y-2">
            <legend className="txt-compact-medium-plus mb-2"><T en="After a sale" bn="বিক্রির পরে" /></legend>
            {AFTER.map((a) => (
              <button key={a.key} type="button" aria-pressed={p.after === a.key} onClick={() => change({ after: a.key })} className={`${choice(p.after === a.key)} block w-full`}>
                <span className="txt-compact-small-plus block">{tt(a.en, a.bn)}</span>
                <span className="txt-compact-xsmall block text-ui-fg-subtle">{tt(a.hint, a.hint_bn)}</span>
              </button>
            ))}
          </fieldset>

          <fieldset>
            <legend className="txt-compact-medium-plus mb-2"><T en="Receipts per sale" bn="প্রতি বিক্রিতে রসিদ" /></legend>
            <div className="grid grid-cols-2 gap-2">
              {([1, 2] as const).map((n) => (
                <button key={n} type="button" aria-pressed={p.copies === n} onClick={() => change({ copies: n })} className={choice(p.copies === n)}>
                  <span className="txt-compact-small-plus">{n === 1 ? tt("One", "একটি") : tt("Two (one for the shop)", "দুটি (একটি দোকানের)")}</span>
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className="space-y-3">
            <legend className="txt-compact-medium-plus mb-1"><T en="Fit the receipt to the printer" bn="রসিদ প্রিন্টারে মানান" /></legend>
            <Text size="xsmall" className="text-ui-fg-subtle"><T en="Print a test receipt. If an edge or a mark of its ruler is cut off, or the words are off-centre, change these and test again. In millimetres." bn="একটি টেস্ট রসিদ ছাপুন। মাপের দাগ বা কিনারা কেটে গেলে, বা লেখা এক পাশে সরে গেলে, এগুলো বদলে আবার টেস্ট করুন। মাপ মিলিমিটারে।" /></Text>
            {FIT.map((f) => (
              <div key={f.key} className="flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="txt-compact-small-plus">{tt(f.en, f.bn)}</p>
                  <p className="txt-compact-xsmall text-ui-fg-subtle">{tt(f.hint, f.hint_bn)}</p>
                </div>
                <div className="flex items-center rounded-full bg-ui-bg-subtle">
                  <button type="button" aria-label={tt(`${f.en}: less`, `${f.bn}: কম`)} disabled={p[f.key] <= f.min} onClick={() => change({ [f.key]: f.key === "width" && p.width === 36 ? 0 : p[f.key] - (f.key === "width" && !p.width ? 0 : 0.5) })}
                    className={`h-10 w-10 rounded-full text-[18px] hover:bg-ui-bg-subtle-hover disabled:opacity-40 ${tap}`}>−</button>
                  <span className="w-12 text-center tabular-nums txt-compact-small-plus">{f.key === "width" && !p.width ? tt("whole", "পুরো") : p[f.key]}</span>
                  <button type="button" aria-label={tt(`${f.en}: more`, `${f.bn}: বেশি`)} disabled={p[f.key] >= f.max} onClick={() => change({ [f.key]: f.key === "width" && !p.width ? 72 : p[f.key] + 0.5 })}
                    className={`h-10 w-10 rounded-full text-[18px] hover:bg-ui-bg-subtle-hover disabled:opacity-40 ${tap}`}>+</button>
                </div>
              </div>
            ))}
            <div className="grid grid-cols-2 gap-2">
              <Button type="button" onClick={() => testPrint(p)}><T en="Print a test receipt" bn="টেস্ট রসিদ ছাপুন" /></Button>
              <Button type="button" variant="secondary" onClick={() => change({ ...DEFAULT_PREFS, after: p.after, copies: p.copies, drawer: p.drawer })}><T en="Back to standard" bn="আগের মাপে ফিরুন" /></Button>
            </div>
          </fieldset>

          <fieldset className="space-y-2">
            <legend className="txt-compact-medium-plus mb-1"><T en="Cash drawer" bn="ক্যাশ ড্রয়ার" /></legend>
            {desk ? (
              <>
                <label className="flex items-start gap-3 rounded-xl border border-ui-border-base px-3 py-2">
                  <input type="checkbox" className="mt-1 h-4 w-4" checked={p.drawer} onChange={(e) => change({ drawer: e.target.checked })} />
                  <span>
                    <span className="txt-compact-small-plus block"><T en="Open the drawer when cash comes in or goes back" bn="নগদ এলে বা ফেরত গেলে ড্রয়ার খুলুন" /></span>
                    <span className="txt-compact-xsmall block text-ui-fg-subtle"><T en="For a drawer plugged into the receipt printer. bKash, card and credit sales leave it shut." bn="রসিদ প্রিন্টারে লাগানো ড্রয়ারের জন্য। বিকাশ, কার্ড আর বাকির বিক্রিতে খোলে না।" /></span>
                  </span>
                </label>
                <Button type="button" variant="secondary" onClick={async () => { const problem = await openDrawer(); if (problem) toast.error(tt("The drawer did not open", "ড্রয়ার খোলেনি"), { description: problem }); else toast.success(tt("Drawer opened", "ড্রয়ার খুলেছে")) }}>
                  <T en="Open the drawer now" bn="এখনই ড্রয়ার খুলুন" />
                </Button>
              </>
            ) : (
              <Text size="small" className="text-ui-fg-subtle"><T en="A browser cannot open a cash drawer. Use the KeenCares desktop app on the till computer (it also shows the printer's state)." bn="ব্রাউজার ক্যাশ ড্রয়ার খুলতে পারে না। কাউন্টারের কম্পিউটারে KeenCares ডেস্কটপ অ্যাপ ব্যবহার করুন (এটি প্রিন্টারের অবস্থাও দেখায়)।" /></Text>
            )}
          </fieldset>

          <Text size="xsmall" className="text-ui-fg-muted"><T en="These are kept on this computer only. How the receipt looks (paper, logo, the thank-you line) is set by the owner on Shop settings > Receipt." bn="এগুলো শুধু এই কম্পিউটারে থাকে। রসিদ দেখতে কেমন (কাগজ, লোগো, ধন্যবাদের লাইন) তা মালিক ঠিক করেন: দোকানের সেটিংস > রসিদ।" /></Text>
        </Drawer.Body>
        <Drawer.Footer><Button type="button" variant="secondary" onClick={onClose}><T en="Done" bn="হয়েছে" /></Button></Drawer.Footer>
      </Drawer.Content>
    </Drawer>
  )
}
