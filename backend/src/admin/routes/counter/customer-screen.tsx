import { type CSSProperties, useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { toast } from "@medusajs/ui"
import { taka } from "../../lib/kc"
import { useT } from "../../lib/lang"
import { type Done, type Line, type Payment, SALE_PAYMENTS } from "./types"
import { PAY, payColor } from "../../lib/colors"
import { LOGOS_OF, PAY_LOGO, PAY_MARK, type PayMarkKey } from "../../lib/pay-marks"
import { AMBIENT_HTML, MOTION_CSS, confettiHtml, rollNumber } from "../../lib/customer-motion"

/** An amount that rolls to its new value instead of jumping (lib/customer-motion.ts), drawn in the customer's window. */
function Rolling({ value, win, from, wait = 0 }: { value: number; win: Window | null; from?: number; wait?: number }) {
  const [shown, setShown] = useState(from ?? value)
  const at = useRef(from ?? value) // where the number is now, so a roll cut short by the next scan carries on from there
  useEffect(() => {
    if (!win) { at.current = value; setShown(value); return }
    return rollNumber(win, at.current, value, (v) => { at.current = v; setShown(v) }, 550, wait)
  }, [value, win, wait])
  return <>{taka(shown)}</>
}
const CONFETTI = confettiHtml()
const v = (i: number) => ({ "--i": i }) as CSSProperties

/** A way of paying on a white tile: bKash's logo, Visa and Mastercard for a card, the banknote for cash (lib/pay-marks.ts). */
function Mark({ pay, h = 22 }: { pay: string; h?: number }) {
  const logos = LOGOS_OF[pay as PayMarkKey]
  const m = PAY_MARK[pay as PayMarkKey]
  if (!logos && !m) return null
  return (
    <span className="mk" aria-hidden>
      {logos ? logos.map((k) => {
        const [, , w, ht] = PAY_LOGO[k].viewBox.split(" ").map(Number)
        const size = k === "bkash" ? h * 1.25 : h
        return <svg key={k} viewBox={PAY_LOGO[k].viewBox} height={size} width={Math.round((size * w) / ht)} dangerouslySetInnerHTML={{ __html: PAY_LOGO[k].body }} />
      }) : <svg viewBox={m.viewBox} width={h * 1.2} height={h * 1.2} style={{ color: payColor(pay) }} dangerouslySetInnerHTML={{ __html: m.body }} />}
    </span>
  )
}

/**
 * The customer screen (from SortPi's till): a second window, dragged onto a monitor that faces the customer and made full
 * screen, that shows what is being rung up, the total, and after the sale what was paid and the change. It is drawn by
 * the till itself (a React portal into the window), so it needs no server and no sign-in; it lives while the till tab is open.
 * The admin's stylesheet is not in that window, so it gets its own (CSS below), written into the window when it opens.
 */
const NAME = "kc-customer-screen"

/** The admin's logo (green mark, dark lettering) with light lettering, for the dark screen: the same rule the shop's dark logo uses. */
function lightLogo(): string | null {
  const src = (window as any).__KC_LOGO__ as string | undefined
  if (!src?.startsWith("data:image/svg+xml;base64,")) return src || null
  try {
    const svg = atob(src.split(",")[1]).replace(".st2{fill:#009245;}", ".st2{fill:#BDEB3B;}path:not(.st2):not(mask path),polygon:not(mask polygon){fill:#FFFFFF;}")
    return "data:image/svg+xml;base64," + btoa(svg)
  } catch { return src }
}

const CSS = `
*{box-sizing:border-box}
html,body{margin:0;height:100%}
body{background:#0B2A18;color:#fff;font-family:Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI","Noto Sans Bengali","Hind Siliguri",sans-serif;overflow:hidden;-webkit-font-smoothing:antialiased}
.scr{position:relative;height:100vh;display:flex;flex-direction:column;gap:3vh;padding:3.5vh 3.5vw;isolation:isolate}
.scr:before{content:"";position:absolute;inset:0;z-index:-1;background:radial-gradient(60vw 50vh at 100% 0%,rgba(189,235,59,.16),transparent 70%),radial-gradient(50vw 60vh at 0% 100%,rgba(0,135,63,.35),transparent 70%)}
.top{display:flex;align-items:center;justify-content:space-between;gap:2vw}
.logo{height:clamp(44px,8.5vh,88px);width:auto;display:block}
.brand{font-size:clamp(24px,3.4vw,44px);font-weight:800;letter-spacing:-.02em}
.chips{display:flex;gap:10px;flex-wrap:wrap;justify-content:flex-end}
.chip{display:inline-flex;align-items:center;gap:8px;padding:8px 16px;border-radius:999px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.14);font-size:clamp(13px,1.3vw,17px);font-weight:600}
.chip i{width:8px;height:8px;border-radius:50%;background:#BDEB3B;display:block}
.main{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:2.5vw}
.card{background:#fff;color:#10201A;border-radius:28px;box-shadow:0 20px 60px rgba(0,0,0,.25)}
.list{display:flex;flex-direction:column;min-height:0;overflow:hidden}
.list h2{margin:0;padding:2.4vh 2vw 1.6vh;font-size:clamp(15px,1.5vw,20px);font-weight:700;color:#4b5d53;display:flex;justify-content:space-between;border-bottom:1px solid #e6ece8}
.rows{flex:1;overflow:auto;padding:0 2vw}
.row{display:flex;align-items:center;gap:1.2vw;padding:1.4vh 0;border-bottom:1px dashed #dde5df;font-size:clamp(15px,1.6vw,22px)}
.row:last-child{border-bottom:0}
.ph{width:clamp(44px,5vw,72px);aspect-ratio:1;border-radius:14px;background:#F3F6F1;overflow:hidden;flex-shrink:0;display:flex;align-items:center;justify-content:center}
.ph img{width:100%;height:100%;object-fit:contain;mix-blend-mode:multiply}
.nm{flex:1;min-width:0;line-height:1.25}
.nm small{display:block;color:#6b7c72;font-size:.78em;margin-top:2px;font-variant-numeric:tabular-nums}
.q{min-width:2.4em;text-align:center;padding:4px 10px;border-radius:999px;background:#EEF8E0;color:#0D331D;font-weight:700;font-variant-numeric:tabular-nums}
.amt{font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap;min-width:5.5em;text-align:right}
.was{display:block;color:#98a69e;text-decoration:line-through;font-weight:500;font-size:.75em}
.side{display:flex;flex-direction:column;gap:2.5vh;min-height:0}
.just{display:flex;gap:1.4vw;align-items:center;padding:2.4vh 1.6vw;border-radius:28px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.12)}
.just .ph{width:clamp(80px,10vw,150px);border-radius:20px;background:#fff}
.lbl{color:#BDEB3B;font-size:clamp(12px,1.2vw,16px);font-weight:700;letter-spacing:.06em;text-transform:uppercase}
.jt{font-size:clamp(18px,2.1vw,30px);font-weight:700;line-height:1.2;margin-top:4px;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.jp{font-size:clamp(15px,1.6vw,22px);opacity:.8;margin-top:6px;font-variant-numeric:tabular-nums}
.pay{margin-top:auto;border-radius:28px;background:#BDEB3B;color:#0D331D;padding:3vh 2vw;box-shadow:0 20px 60px rgba(0,0,0,.25)}
.ln{display:flex;justify-content:space-between;font-size:clamp(15px,1.6vw,22px);font-variant-numeric:tabular-nums;padding:2px 0}
.save{display:inline-flex;margin:6px 0 4px;padding:6px 14px;border-radius:999px;background:#0D331D;color:#BDEB3B;font-weight:700;font-size:clamp(14px,1.5vw,20px)}
.tp{font-size:clamp(17px,2vw,26px);font-weight:700;margin-top:1vh}
.big{font-size:clamp(56px,8.5vw,128px);font-weight:800;line-height:1;letter-spacing:-.03em;font-variant-numeric:tabular-nums}
.center{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:2.4vh}
.hero{font-size:clamp(44px,7vw,104px);font-weight:800;letter-spacing:-.03em;line-height:1.05}
.hero span{display:block;color:#BDEB3B;font-size:.6em;margin-top:.2em;letter-spacing:0;word-spacing:.15em}
.sub{font-size:clamp(17px,2vw,26px);opacity:.85;max-width:46ch}
.perks{display:flex;gap:1.4vw;flex-wrap:wrap;justify-content:center;margin-top:2vh}
.perk{padding:14px 22px;border-radius:20px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.12);font-size:clamp(14px,1.5vw,20px);font-weight:600}
.tick{width:clamp(90px,11vw,150px);aspect-ratio:1;border-radius:50%;background:#BDEB3B;color:#0D331D;display:flex;align-items:center;justify-content:center}
.tick svg{width:55%;height:55%}
.change{border-radius:32px;background:#fff;color:#0D331D;padding:3vh 5vw;box-shadow:0 20px 60px rgba(0,0,0,.3)}
.change .lbl{color:#00873F}
.foot{display:flex;justify-content:space-between;align-items:center;gap:2vw;font-size:clamp(13px,1.3vw,17px);color:rgba(255,255,255,.7)}
.pays{display:flex;gap:8px}
.pays{align-items:center}
.pays b{display:inline-flex;align-items:center;gap:7px;padding:3px 12px 3px 3px;border-radius:999px;background:rgba(255,255,255,.1);color:#fff;font-weight:600}
.pays .mk{border-radius:999px;padding:3px 8px}
.mk{display:inline-flex;align-items:center;gap:6px;flex:none;padding:4px 10px;border-radius:12px;background:#fff}
.mk svg{display:block}
.way{display:inline-flex;align-items:center;gap:10px;align-self:flex-start;margin-bottom:1.2vh;padding:5px 18px 5px 5px;border-radius:999px;color:#fff;font-weight:700;font-size:clamp(15px,1.6vw,22px)}
.way .mk{border-radius:999px}
.pay .way{display:flex;width:fit-content}
.ways{display:flex;gap:10px;flex-wrap:wrap;justify-content:center}
.band{position:absolute;inset:0 0 auto 0;height:8px;transition:background-color .3s}
` + MOTION_CSS

export function useCustomerScreen() {
  const tt = useT()
  const [screen, setScreen] = useState<{ win: Window; root: HTMLElement } | null>(null)
  const open = () => {
    if (screen && !screen.win.closed) return screen.win.focus()
    const win = window.open("", NAME, "popup,width=1280,height=760")
    if (!win) return toast.error(tt("The browser blocked the customer screen", "ব্রাউজার কাস্টমার স্ক্রিন খুলতে দেয়নি"), { description: tt("Allow pop-ups for this site, then press it again.", "এই সাইটের পপ-আপ চালু করে আবার চাপুন।") })
    const doc = win.document
    // a window left open from before the till was reloaded is taken over again
    doc.head.innerHTML = `<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>KeenCares</title><style id="kc-cs">${CSS}</style>`
    doc.body.innerHTML = ""
    const root = doc.createElement("div")
    doc.body.appendChild(root)
    setScreen({ win, root })
    win.focus()
  }
  // the desktop app: the customer screen was open on the other till (the offline one, before the internet came back),
  // so it opens again by itself, in the same place
  useEffect(() => {
    const desk = (window as any).kcDesktop
    desk?.takeCustomerScreen?.().then((wanted: boolean) => { if (wanted) open() }).catch(() => {})
  }, [])
  // the person closed the window: the button says so
  useEffect(() => {
    if (!screen) return
    const t = setInterval(() => { if (screen.win.closed) setScreen(null) }, 1000)
    return () => clearInterval(t)
  }, [screen])
  return { screen, open, on: !!screen }
}

type Props = { screen: { root: HTMLElement } | null; lines: Line[]; last: string | null; total: number; off: number; payable: number; done: Done | null; paying?: Payment | null }

const Tick = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
const shopUrl = () => (((window as any).__KC_SHOP_URL__ as string) || "keencares.com").replace(/^https?:\/\//, "").replace(/\/$/, "")

export function CustomerScreen({ screen, lines, last, total, off, payable, done, paying = null }: Props) {
  const tt = useT()
  const [logo] = useState(lightLogo)
  // a window opened by an older copy of the till (before a reload or an update) has no stylesheet, or an old one
  useEffect(() => {
    const doc = screen?.root.ownerDocument
    if (!doc) return
    let tag = doc.getElementById("kc-cs") as HTMLStyleElement | null
    if (!tag) { tag = doc.createElement("style"); tag.id = "kc-cs"; doc.head.appendChild(tag) }
    if (tag.textContent !== CSS) tag.textContent = CSS
    doc.body.removeAttribute("style")
    doc.title = "KeenCares"
  }, [screen])
  const win = screen?.root.ownerDocument.defaultView ?? null
  const rows = useRef<HTMLDivElement>(null)
  const lastQty = lines.find((l) => l.variant_id === last)?.quantity
  // the list follows the scanner: the product just added scrolls into view
  useEffect(() => {
    Array.from(rows.current?.querySelectorAll<HTMLElement>(".row") || []).find((e) => e.dataset.v === last)?.scrollIntoView({ block: "nearest", behavior: "smooth" })
  }, [last, lastQty, lines.length])
  if (!screen) return null
  const just = lines.find((l) => l.variant_id === last) || lines[lines.length - 1]
  const wayName = (k: string) => { const p = SALE_PAYMENTS.find((x) => x.key === k); return p ? tt(p.label, p.bn) : k }
  const units = lines.reduce((n, l) => n + l.quantity, 0)
  // what the customer saves: sale prices (the crossed-out price is the regular one) plus the till's discount
  const saleSaving = lines.reduce((s, l) => s + (l.was > l.price ? (l.was - l.price) * l.quantity : 0), 0)
  const saving = Math.round((saleSaving + off) * 100) / 100

  const top = (
    <div className="top">
      {logo ? <img className="logo" src={logo} alt="KeenCares" /> : <span className="brand">KeenCares</span>}
      <div className="chips">
        <span className="chip"><i />{tt("100% original products", "১০০% আসল পণ্য")}</span>
        <span className="chip"><i />{tt("Order online", "অনলাইনে অর্ডার")} · {shopUrl()}</span>
      </div>
    </div>
  )

  let body
  if (!lines.length && done) {
    body = (
      <div className="center">
        <div className="tick"><Tick /><i className="rg" /><i className="rg" /></div>
        <div className="hero up" style={v(2)}>Thank you!<span>ধন্যবাদ, আবার আসবেন</span></div>
        {/* how it was paid, in the shop's colour code (lib/colors.ts PAY): one chip per part of a split payment */}
        <div className="ways up" style={v(3)}>{Object.keys(done.parts && Object.keys(done.parts).length ? done.parts : { [done.payment]: done.total }).map((k) => <span key={k} className="way" style={{ backgroundColor: payColor(k), marginBottom: 0 }}><Mark pay={k} />{wayName(k)}</span>)}</div>
        <div className="sub up" style={v(4)}>{done.change ? `${tt("Total", "মোট")} ${taka(done.total)} · ${tt("You gave", "আপনি দিয়েছেন")} ${taka(done.total + done.change)}` : `${tt("You paid", "আপনি দিয়েছেন")} ${taka(done.total)}`}</div>
        {done.change !== null && done.change > 0 && (
          <div className="change">
            <div className="lbl">{tt("Your change", "আপনার ফেরত")}</div>
            <div className="big"><Rolling value={done.change} from={0} win={win} wait={650} /></div>
          </div>
        )}
      </div>
    )
  } else if (!lines.length) {
    body = (
      <div className="center">
        <div className="hero up" style={v(0)}><em className="shine">Welcome to KeenCares</em><span>কিনকেয়ার্সে স্বাগতম</span></div>
        <div className="sub up" style={v(1)}>{tt("Your items will appear here as they are scanned.", "স্ক্যান করার সাথে সাথে আপনার পণ্য এখানে দেখা যাবে।")}</div>
        <div className="perks">
          <span className="perk" style={v(2)}>✓ {tt("100% original", "১০০% আসল")}</span>
          <span className="perk" style={v(3)}>✓ {tt("Health, beauty and baby care", "স্বাস্থ্য, সৌন্দর্য ও শিশুযত্ন")}</span>
          <span className="perk" style={v(4)}>✓ {tt("Home delivery across Bangladesh", "সারা বাংলাদেশে হোম ডেলিভারি")}</span>
        </div>
      </div>
    )
  } else {
    body = (
      <div className="main">
        <div className="card list">
          <h2><span>{tt("Your items", "আপনার পণ্য")}</span><span>{tt(`${units} ${units === 1 ? "item" : "items"}`, `${units}টি পণ্য`)}</span></h2>
          <div className="rows" ref={rows}>
            {lines.map((l) => (
              <div key={l.variant_id} data-v={l.variant_id} className="row">
                {/* the line just scanned flashes lime, again each time its count goes up */}
                {l.variant_id === last && <i className="fl" key={l.quantity} />}
                <div className="ph">{l.thumbnail && <img src={l.thumbnail} alt="" />}</div>
                <div className="nm">{l.title}{l.variant_title ? ` · ${l.variant_title}` : ""}<small>{taka(l.price)} {tt("each", "প্রতিটি")}</small></div>
                <span key={l.quantity} className={`q ${l.variant_id === last ? "bump" : ""}`}>×{l.quantity}</span>
                <span className="amt">{l.was > l.price && <span className="was">{taka(l.was * l.quantity)}</span>}{taka(l.price * l.quantity)}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="side">
          {just && (
            <div className="just" key={`${just.variant_id}-${just.quantity}`}>
              <div className="ph">{just.thumbnail && <img src={just.thumbnail} alt="" />}</div>
              <div style={{ minWidth: 0 }}>
                <div className="lbl">{tt("Just added", "এইমাত্র যোগ হলো")}</div>
                <div className="jt">{just.title}</div>
                <div className="jp">{just.quantity} × {taka(just.price)}</div>
              </div>
            </div>
          )}
          <div className="pay">
            <i className="pp" key={payable} />
            {payable !== total && <div className="ln"><span>{tt("Items", "পণ্যের দাম")}</span><span>{taka(total)}</span></div>}
            {/* a discount slides in and "You save" pops again each time it grows: the customer sees what they were given */}
            {off > 0 && <div className="ln disc"><span>{tt("Discount", "ছাড়")}</span><span>−{taka(off)}</span></div>}
            {saving > 0 && <span key={saving} className="save">{tt(`You save ${taka(saving)}`, `আপনার সাশ্রয় ${taka(saving)}`)}</span>}
            {paying && <span key={paying} className="way" style={{ backgroundColor: PAY[paying] }}><Mark pay={paying} />{tt("Paying by", "পেমেন্ট")} {wayName(paying)}</span>}
            <div className="tp">{tt("To pay", "মোট দিতে হবে")}</div>
            <div className="big"><Rolling value={payable} win={win} /></div>
          </div>
        </div>
      </div>
    )
  }
  return createPortal(
    <div className="scr">
      {/* a band across the top: green while shopping, the payment's own colour while paying */}
      <div style={{ display: "contents" }} dangerouslySetInnerHTML={{ __html: AMBIENT_HTML }} />
      <span className="band" aria-hidden style={{ backgroundColor: paying && lines.length ? PAY[paying] : PAY.cash }} />
      {/* choosing how to pay: a wave of that way's colour spreads from the total */}
      {paying && !!lines.length && [0, 1].map((n) => <i className="wash" key={`${paying}-${n}`} style={{ color: PAY[paying] }} />)}
      {!lines.length && done && <div style={{ display: "contents" }} dangerouslySetInnerHTML={{ __html: CONFETTI }} />}
      {top}
      {body}
      <div className="foot"><span>{tt("Thank you for shopping with KeenCares", "কিনকেয়ার্স থেকে কেনাকাটার জন্য ধন্যবাদ")}</span><span className="pays">{tt("We take", "আমরা নিই")} <b><Mark pay="cash" h={16} />{tt("Cash", "নগদ")}</b><Mark pay="bkash" h={18} /><Mark pay="card" h={16} /></span></div>
    </div>,
    screen.root,
  )
}
