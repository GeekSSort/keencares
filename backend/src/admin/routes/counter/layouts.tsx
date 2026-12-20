import { Bolt, GridLayout, TablePen, Tablet } from "@medusajs/icons"
import { useT } from "../../lib/lang"

/**
 * How the till is laid out on this computer (SortPi's idea: the counter PC can run one layout while a tablet runs another).
 * `wall` is the till as it always was. A phone (under 768px) always gets its own three-screen flow, whatever is chosen here.
 *   wall     product photos on the left, the bag and the pay buttons on the right
 *   express  a fast lane for a queue: a big scan box, the product just added shown large, quick keys, the bag as big rows
 *   sheet    the bag as a numbered table (code, name, quantity, price, total) with a key on every button, for keyboard cashiers
 *   touch    for a tablet: categories down the side, big photo tiles with − and + on each, big buttons in the bag
 */
export type TillLayout = "wall" | "express" | "sheet" | "touch"
const KEY = "kc-till-layout"
export const LAYOUTS: { key: TillLayout; en: string; bn: string; enHint: string; bnHint: string; Icon: typeof GridLayout }[] = [
  { key: "wall", en: "Product photos", bn: "পণ্যের ছবি", enHint: "Photos to tap on the left, the bag on the right.", bnHint: "বাঁয়ে চাপার জন্য ছবি, ডানে ব্যাগ।", Icon: GridLayout },
  { key: "express", en: "Express (scanner)", bn: "এক্সপ্রেস (স্ক্যানার)", enHint: "For a queue: a big scan box, the last item shown large, quick keys, big rows.", bnHint: "লাইনের জন্য: বড় স্ক্যান বক্স, শেষ পণ্য বড় করে, দ্রুত বোতাম, বড় সারি।", Icon: Bolt },
  { key: "sheet", en: "Spreadsheet (keyboard)", bn: "স্প্রেডশিট (কিবোর্ড)", enHint: "The bag as a numbered table; type the quantity in the row.", bnHint: "ব্যাগ একটি নম্বর দেওয়া টেবিল; সারিতেই সংখ্যা লিখুন।", Icon: TablePen },
  { key: "touch", en: "Touch (tablet)", bn: "টাচ (ট্যাবলেট)", enHint: "Categories down the side, big tiles with − and +.", bnHint: "পাশে ক্যাটাগরি, − আর + সহ বড় টাইল।", Icon: Tablet },
]
export const readLayout = (): TillLayout => {
  try {
    const v = localStorage.getItem(KEY)
    return LAYOUTS.some((l) => l.key === v) ? (v as TillLayout) : "wall"
  } catch { return "wall" }
}
export const saveLayout = (v: TillLayout) => { try { localStorage.setItem(KEY, v) } catch { /* kept for this visit only */ } }

/**
 * The layout switch in the till's toolbar (computers and tablets; a phone has its own flow): four buttons, one tap each.
 * It was a drop-down menu, but that menu shuts itself when the browser window loses focus, which happens all the time
 * once the customer screen (a second window) is open, so the cashier could not change the layout.
 */
export function LayoutPicker({ layout, setLayout }: { layout: TillLayout; setLayout: (v: TillLayout) => void }) {
  const tt = useT()
  return (
    <div role="group" aria-label={tt("Layout on this computer", "এই কম্পিউটারের লেআউট")} className="hidden items-center gap-0.5 rounded-lg bg-ui-bg-component p-0.5 shadow-borders-base md:inline-flex">
      {LAYOUTS.map((l) => {
        const on = l.key === layout
        return (
          <button key={l.key} type="button" aria-pressed={on} aria-label={tt(l.en, l.bn)} title={`${tt(l.en, l.bn)}: ${tt(l.enHint, l.bnHint)}`}
            onClick={() => { if (!on) setLayout(l.key) }}
            className={`flex h-7 w-8 items-center justify-center rounded-md transition-colors ${on ? "bg-ui-tag-green-bg text-ui-tag-green-icon shadow-borders-base" : "text-ui-fg-muted hover:bg-ui-bg-base-hover hover:text-ui-fg-base"}`}>
            <l.Icon />
          </button>
        )
      })}
    </div>
  )
}
