import { BellAlert, BellAlertSolid } from "@medusajs/icons"
import { Button } from "@medusajs/ui"
import { Key } from "../../components/kc"
import { T, useT } from "../../lib/lang"
import { TONE, type Tone } from "../../components/visual"
import { play, setSound } from "../../lib/sound"
import { taka } from "../../lib/kc"
import { type Summary, PAYMENTS, PAY_TONE } from "./types"

type Props = { menu: boolean; s: Summary | undefined; setClosing: (v: boolean) => void; setDues: (v: boolean) => void; setMenu: (v: boolean) => void; setReturning: (code: string) => void; setSoundState: (on: boolean) => void; sound: boolean }

export function Toolbar({ menu, s, setClosing, setDues, setMenu, setReturning, setSoundState, sound }: Props) {
  const tt = useT()
  return (
    <>
            <div className="flex items-center gap-x-6 gap-y-2 overflow-x-auto p-0.5 [scrollbar-width:none] md:flex-wrap md:justify-between md:overflow-visible md:p-0">
              <div className="flex shrink-0 items-center gap-2 md:shrink md:flex-wrap md:gap-3">
                <h1 className="hidden whitespace-nowrap text-[22px] md:block font-semibold leading-none tracking-tight text-ui-fg-base"><T en="Counter sale" bn="কাউন্টার বিক্রি" /></h1>
                <div className={menu ? "contents" : "hidden md:contents"}>
                <Button size="small" variant="secondary" onClick={() => setReturning("?")}><T en="Return" bn="ফেরত" /> <span className="hidden md:inline-flex"><Key>F4</Key></span></Button>
                <Button size="small" variant="secondary" onClick={() => setDues(true)}><T en="Dues" bn="বাকি" /></Button>
                </div>
                <Button size="small" variant="secondary" aria-pressed={sound} aria-label={tt("Till sounds", "কাউন্টারের শব্দ")} title={sound ? tt("Sounds on (tap to mute)", "শব্দ চালু (বন্ধ করতে চাপুন)") : tt("Sounds off (tap to turn on)", "শব্দ বন্ধ (চালু করতে চাপুন)")}
                  onClick={() => { const on = !sound; setSound(on); setSoundState(on); if (on) play("add") }}>{sound ? <BellAlertSolid /> : <BellAlert className="opacity-50" />}</Button>
                <Button size="small" variant="secondary" className="md:hidden" aria-expanded={menu} aria-label={tt("More", "আরও")} onClick={() => setMenu(!menu)}>⋯</Button>
                <div className={menu ? "contents" : "hidden md:contents"}>
                <Button size="small" variant="secondary" onClick={() => setClosing(true)}><T en="Close the day" bn="দিন শেষ" /> <span className="hidden md:inline-flex"><Key>F10</Key></span></Button>
                </div>
              </div>
              <dl className={`flex shrink-0 gap-1.5 tabular-nums md:shrink md:flex-wrap ${menu ? "" : "max-md:hidden"}`}>
                {[{ label: tt("Today", "আজ"), value: s ? `${taka(s.total)} · ${s.count} ${tt(s.count === 1 ? "sale" : "sales", "টি বিক্রি")}` : "…", strong: true }, ...PAYMENTS.map((p) => ({ label: tt(p.label, p.bn), value: s ? taka(s.by_payment[p.key] || 0) : "…", strong: false, tone: PAY_TONE[p.key] })),
                  ...(s?.credit ? [{ label: tt("Sold on credit", "বাকিতে বিক্রি"), value: taka(s.credit), strong: false, tone: PAY_TONE.due }] : []),
                  ...(s && Object.values(s.refunds || {}).some(Boolean) ? [{ label: tt("Refunds, already taken off", "ফেরত দেওয়া, বাদ দেওয়া হয়েছে"), value: taka(Object.values(s.refunds).reduce((a, b) => a + b, 0)), strong: false, tone: PAY_TONE.refund }] : [])].map((x: { label: string; value: string; strong: boolean; tone?: Tone }) => (
                  <div key={x.label} className={`flex shrink-0 items-baseline gap-1.5 whitespace-nowrap rounded-full border px-3 py-1 ${x.strong ? "border-transparent bg-[#BDEB3B] text-[#10201A]" : x.tone ? TONE[x.tone].chip : "border-transparent bg-ui-bg-subtle text-ui-fg-base"}`}>
                    <dt className="txt-compact-xsmall opacity-70">{x.label}</dt>
                    <dd className="txt-compact-small-plus">{x.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
    </>
  )
}
