import type { ReactNode } from "react"
import { ComputerDesktop } from "@medusajs/icons"
import { Button } from "@medusajs/ui"
import { Key } from "../../components/kc"
import { T, useT } from "../../lib/lang"
import { play, setSound } from "../../lib/sound"
import { taka } from "../../lib/kc"
import { type Summary, PAYMENTS } from "./types"
import { PAY, tint } from "../../lib/colors"
import { PayIcon } from "../../components/color-code"
import type { PayMarkKey } from "../../lib/pay-marks"

type Props = { menu: boolean; s: Summary | undefined; setClosing: (v: boolean) => void; setDues: (v: boolean) => void; setMenu: (v: boolean) => void; setReturning: (code: string) => void; setSoundState: (on: boolean) => void; sound: boolean; screenOn: boolean; openScreen: () => void; layoutPicker?: ReactNode; printerButton?: ReactNode }

/** A speaker for the sound switch: it was a bell, next to the admin's own notification bell, so the till showed two bells. */
const Speaker = ({ on }: { on: boolean }) => (
  <svg width="15" height="15" viewBox="0 0 15 15" fill="none" aria-hidden className={on ? "" : "opacity-50"}>
    <path d="M2 5.5h2.2L7.5 2.5v10L4.2 9.5H2z" fill="currentColor" />
    {on
      ? <path d="M9.6 5.2a3.2 3.2 0 0 1 0 4.6M11.3 3.6a5.6 5.6 0 0 1 0 7.8" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
      : <path d="M10 5.5l3.2 4M13.2 5.5l-3.2 4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />}
  </svg>
)

/**
 * The payment chips beside "Today": only ways that took money today, and none when one way took it all (its chip would
 * repeat the Today figure, with ৳0 beside the others).
 */
const paidChips = (s: Summary | undefined) => {
  if (!s) return []
  const paid = PAYMENTS.filter((p) => (s.by_payment[p.key] || 0) > 0)
  return paid.length === 1 && (s.by_payment[paid[0].key] || 0) === s.total ? [] : paid
}

export function Toolbar({ menu, s, setClosing, setDues, setMenu, setReturning, setSoundState, sound, screenOn, openScreen, layoutPicker, printerButton }: Props) {
  const tt = useT()
  return (
    <>
            <div className="flex items-center gap-x-6 gap-y-2 p-0.5 max-md:flex-wrap md:flex-wrap md:justify-between md:p-0">
              <div className="flex shrink-0 items-center gap-2 max-md:flex-wrap md:shrink md:flex-wrap md:gap-3">
                <h1 className="hidden whitespace-nowrap text-[22px] md:block font-semibold leading-none tracking-tight text-ui-fg-base"><T en="Counter sale" bn="কাউন্টার বিক্রি" /></h1>
                <div className={menu ? "contents" : "hidden md:contents"}>
                <Button size="small" variant="secondary" onClick={() => setReturning("?")}><T en="Return" bn="ফেরত" /> <span className="hidden md:inline-flex"><Key>F4</Key></span></Button>
                <Button size="small" variant="secondary" onClick={() => setDues(true)}><T en="Dues" bn="বাকি" /></Button>
                </div>
                <Button size="small" variant="secondary" aria-pressed={sound} aria-label={tt("Till sounds", "কাউন্টারের শব্দ")} title={sound ? tt("Sounds on (tap to mute)", "শব্দ চালু (বন্ধ করতে চাপুন)") : tt("Sounds off (tap to turn on)", "শব্দ বন্ধ (চালু করতে চাপুন)")}
                  onClick={() => { const on = !sound; setSound(on); setSoundState(on); if (on) play("add") }}><Speaker on={sound} /></Button>
                {layoutPicker}
                {/* a second window for a monitor that faces the customer; a computer only (a phone has no second screen) */}
                <Button size="small" variant="secondary" className="hidden md:inline-flex" aria-pressed={screenOn} onClick={openScreen}
                  title={screenOn ? tt("The customer screen is open. Drag it onto the customer's monitor and press F11.", "কাস্টমার স্ক্রিন খোলা আছে। কাস্টমারের মনিটরে টেনে নিয়ে F11 চাপুন।") : tt("Open a screen the customer can see: items, total and change", "কাস্টমার দেখতে পায় এমন স্ক্রিন খুলুন: পণ্য, মোট আর ফেরত")}>
                  <ComputerDesktop className={screenOn ? "text-ui-tag-green-icon" : ""} /> <T en="Customer screen" bn="কাস্টমার স্ক্রিন" /></Button>
                <div className={menu ? "contents" : "hidden md:contents"}>{printerButton}</div>
                <Button size="small" variant="secondary" className="md:hidden" aria-expanded={menu} aria-label={tt("More", "আরও")} onClick={() => setMenu(!menu)}>⋯</Button>
                <div className={menu ? "contents" : "hidden md:contents"}>
                <Button size="small" variant="secondary" onClick={() => setClosing(true)}><T en="Close the day" bn="দিন শেষ" /> <span className="hidden md:inline-flex"><Key>F10</Key></span></Button>
                </div>
              </div>
              <dl className={`flex shrink-0 gap-1.5 tabular-nums max-md:flex-wrap md:shrink md:flex-wrap ${menu ? "" : "max-md:hidden"}`}>
                {[{ label: tt("Today", "আজ"), value: s ? `${taka(s.total)} · ${s.count} ${tt(s.count === 1 ? "sale" : "sales", "টি বিক্রি")}` : "…", strong: true }, ...paidChips(s).map((p) => ({ label: tt(p.label, p.bn), value: taka(s!.by_payment[p.key] || 0), strong: false, tone: PAY[p.key] as string, pay: p.key as PayMarkKey })),
                  ...(s?.credit ? [{ label: tt("Sold on credit", "বাকিতে বিক্রি"), value: taka(s.credit), strong: false, tone: PAY.due as string, pay: "due" as PayMarkKey }] : []),
                  ...(s && Object.values(s.refunds || {}).some(Boolean) ? [{ label: tt("Refunds, already taken off", "ফেরত দেওয়া, বাদ দেওয়া হয়েছে"), value: taka(Object.values(s.refunds).reduce((a, b) => a + b, 0)), strong: false, tone: PAY.refund as string, pay: "refund" as PayMarkKey }] : [])].map((x: { label: string; value: string; strong: boolean; tone?: string; pay?: PayMarkKey }) => (
                  <div key={x.label} style={x.tone ? { backgroundColor: tint(x.tone, 12), borderColor: tint(x.tone, 40) } : undefined} className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1 ${x.strong ? "border-transparent bg-[#BDEB3B] text-[#10201A]" : x.tone ? "text-ui-fg-base" : "border-transparent bg-ui-bg-subtle text-ui-fg-base"}`}>
                    {x.pay && <PayIcon pay={x.pay} size={14} />}
                    <dt className="txt-compact-xsmall opacity-70">{x.label}</dt>
                    <dd className="txt-compact-small-plus">{x.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
    </>
  )
}
