import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ArrowRightMini, BellAlert, BellAlertSolid, CashSolid, Check, Clock, CreditCard, GridLayout, ListBullet, MagnifyingGlass, Minus, Phone, Plus, ShoppingCart, Trash } from "@medusajs/icons"
import { Badge, Button, Container, Input, Label, Skeleton, Text, toast } from "@medusajs/ui"
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useRef, useState } from "react"
import { Link } from "react-router-dom"
import { AddProduct } from "../../components/add-product"
import { CashClosing } from "../../components/cash-closing"
import { CounterDues } from "../../components/counter-dues"
import { CounterReturn } from "../../components/counter-return"
import { Empty, Key, LoadError, Pager } from "../../components/kc"
import { TONE, type Tone } from "../../components/visual"
import { ScanButton } from "../../components/scan-button"
import { openPrint, taka } from "../../lib/kc"
import { useScanner } from "../../lib/scanner"
import { play, setSound, soundOn } from "../../lib/sound"
import { T, useT } from "../../lib/lang"
import { sdk } from "../../lib/sdk"

type Item = {
  variant_id: string; product_id: string; title: string; variant_title: string | null; sku: string | null; barcode: string | null
  thumbnail: string | null; price: number; was: number; available: number | null
  tax_rate?: number
}
type Line = Item & { quantity: number }
type Summary = { tax?: { on: boolean; name: string; included: boolean }; count: number; total: number; by_payment: Record<string, number>; refunds: Record<string, number>; credit?: number; discount_max?: number | null; recent: { id: string; display_id: number; created_at: string; total: number; payment: string; parts?: Record<string, number>; transaction_id: string | null; phone: string | null }[] }
type Done = { order_id: string; display_id?: number; total: number; payment: Payment; parts?: Record<string, number>; change: number | null; trx: string; discount?: number; warning?: string }
// the three ways money comes in (also what a sale's payment can be corrected to, and the top-bar totals)...
const PAYMENTS = [{ key: "cash", label: "Cash", bn: "নগদ" }, { key: "bkash", label: "bKash", bn: "বিকাশ" }, { key: "card", label: "Card", bn: "কার্ড" }] as const
// ...plus selling on credit: the customer takes the goods and pays later (collected under "Dues")
const SALE_PAYMENTS = [...PAYMENTS, { key: "due", label: "Credit", bn: "বাকি" }] as const
type Payment = (typeof SALE_PAYMENTS)[number]["key"]
type Held = { id: string; at: number; lines: Line[]; phone: string; discount: string; promo?: { code: string; taka: number } | null }
// sales held on this computer before they were kept on the server: sent up once, then forgotten
const HELD_KEY = "kc-held-sales"
const RECENT_KEY = "kc-recent-items" // the last products sold on this till, for the "Recent" tab
const VIEW_KEY = "kc-counter-view"
const readRecent = (): string[] => { try { return JSON.parse(localStorage.getItem(RECENT_KEY) || "[]") } catch { return [] } }
const readHeld = (): Held[] => { try { return JSON.parse(localStorage.getItem(HELD_KEY) || "[]") } catch { return [] } }
/**
 * Product photos come with different amounts of white space around the product, so a tube looks tiny next to a box.
 * This finds the product inside the photo (everything that is not near-white) and zooms so each one fills the same
 * share of the tile. If the photo cannot be read (no CORS), it is shown as it is.
 */
function Photo({ src }: { src: string }) {
  const [transform, setTransform] = useState<string>()
  const measure = (img: HTMLImageElement) => {
    try {
      const N = 48
      const c = document.createElement("canvas")
      c.width = c.height = N
      const ctx = c.getContext("2d")!
      ctx.fillStyle = "#fff"
      ctx.fillRect(0, 0, N, N)
      const k = N / Math.max(img.naturalWidth, img.naturalHeight)
      const w = img.naturalWidth * k, h = img.naturalHeight * k
      ctx.drawImage(img, (N - w) / 2, (N - h) / 2, w, h)
      const d = ctx.getImageData(0, 0, N, N).data
      let x0 = N, y0 = N, x1 = -1, y1 = -1
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const i = (y * N + x) * 4
        if (d[i] < 235 || d[i + 1] < 235 || d[i + 2] < 235) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
      }
      if (x1 < 0) return
      const bw = (x1 - x0 + 1) / N, bh = (y1 - y0 + 1) / N
      const scale = Math.min(0.8 / bw, 0.8 / bh, 4)
      const cx = (x0 + x1 + 1) / 2 / N, cy = (y0 + y1 + 1) / 2 / N
      setTransform(`scale(${scale.toFixed(3)}) translate(${((0.5 - cx) * 100).toFixed(1)}%, ${((0.5 - cy) * 100).toFixed(1)}%)`)
    } catch { /* tainted canvas: leave the photo as it is */ }
  }
  return <img src={src} alt="" loading="lazy" crossOrigin="anonymous" onLoad={(e) => measure(e.currentTarget)} style={{ transform }} className="h-full w-full object-contain mix-blend-multiply" />
}

/** How many are on the shelf, as a solid coloured pill: green is fine, amber is running out, red is gone. Quiet text when not counted yet. */
function StockPill({ available }: { available: number | null }) {
  if (available === null) return <span className="txt-compact-xsmall whitespace-nowrap text-ui-fg-muted"><T en="Not counted" bn="গোনা হয়নি" /></span>
  const tone = available <= 0 ? "bg-[#D92D20] text-white" : available <= LOW ? "bg-[#F5A524] text-[#10201A]" : "bg-[#00873F] text-white"
  return (
    <span className={`txt-compact-small-plus inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2.5 py-0.5 tabular-nums shadow-sm ${tone}`}>
      {available <= 0 ? <T en="Out of stock" bn="স্টক শেষ" /> : available <= LOW ? <T en={`Only ${available} left`} bn={`মাত্র ${available}টি বাকি`} /> : <T en={`${available} in stock`} bn={`${available}টি আছে`} />}
    </span>
  )
}

const STEPS = ["Products", "Payment", "Done"] as const
const STEPS_BN = ["পণ্য", "পেমেন্ট", "শেষ"]
const RECEIPT = /^KC-?\d{1,9}$/i
// each way of paying has its own colour, in the totals along the top and on the payment buttons
const PAY_TONE: Record<string, Tone> = { cash: "green", bkash: "purple", card: "blue", due: "orange", refund: "red" }
const PAY_ICON = { cash: CashSolid, bkash: Phone, card: CreditCard, due: Clock } as const
// pale wells behind the product photos, the same family the website uses
const TINTS = ["#E4F4EA", "#E6E9FB", "#FDE7EE", "#E3F1FB", "#FBEBDD", "#EEF6D8"]
const LOW = 5 // at or under this many, the tile warns that the product is running out
const PAGE = 40
// a scanner types the digits and presses Enter; anything this shape is treated as a barcode, not a name
const looksLikeBarcode = (s: string) => /^\d{8,14}$/.test(s)
const tap = "outline-none transition-[background-color,box-shadow,transform] duration-150 focus-visible:shadow-borders-focus active:scale-[0.98]"

/**
 * The till, as three steps a cashier follows in order:
 *   1. Add products  - tap tiles by category or scan barcodes; the sale builds up on the right
 *   2. Take payment  - how they paid, cash received and the change to give
 *   3. Done          - the sale is saved; print the receipt and start the next customer
 * Stock is the same stock the website sells from. Quantities are entered on the Inventory page, not here.
 */
const CounterPage = () => {
  const qc = useQueryClient()
  const tt = useT() // one language at a time: tt("English", "বাংলা")
  const scan = useRef<HTMLInputElement>(null)
  // on a touch screen focusing the scan box pops the keyboard up over the products: leave that to a tap
  const touch = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches
  const focusScan = () => { if (!touch) scan.current?.focus() }
  const [step, setStep] = useState<0 | 1 | 2>(0)
  const [review, setReview] = useState(false) // phones: the bag is a screen of its own, opened from the pay bar
  const [menu, setMenu] = useState(false) // phones: Return / Dues / Close the day / totals sit behind the "…" button
  const [category, setCategory] = useState("")
  const [page, setPage] = useState(0)
  const [typed, setTyped] = useState("")
  const [search, setSearch] = useState("") // a name search in progress; empty shows the category grid
  const [unknown, setUnknown] = useState("") // a scanned barcode no product has yet
  const [lines, setLines] = useState<Line[]>([])
  const [payment, setPayment] = useState<Payment>("cash")
  const [received, setReceived] = useState("")
  const [trx, setTrx] = useState("") // bKash transaction ID
  const [discount, setDiscount] = useState("") // taka taken off at the till
  // a loyalty voucher issued for this sale (points turned into a code). The points are spent when
  // it is issued, so there is no undo here; a mistake is corrected on the Loyalty page.
  const [promo, setPromo] = useState<{ code: string; taka: number } | null>(null)
  const [phone, setPhone] = useState("")
  const [done, setDone] = useState<Done | null>(null)
  const [returning, setReturning] = useState("") // the receipt code of a return in progress
  const [closing, setClosing] = useState(false) // the "Close the day" drawer
  const [dues, setDues] = useState(false) // the "who owes the shop" drawer
  const [rest, setRest] = useState<Exclude<Payment, "cash"> | null>(null) // cash did not cover it: how the rest is paid
  // sales put aside while the customer fetches something, so the next one can be served; kept on the server, so every till sees them
  const heldQ = useQuery({ queryKey: ["kc-counter-held"], queryFn: () => sdk.client.fetch<{ held: Held[] }>("/admin/kc/counter/held").then((r) => r.held), refetchInterval: 30_000 })
  const held = heldQ.data || []
  const putAside = (h: { lines: Line[]; phone: string; discount: string; promo?: Held["promo"] }) => sdk.client.fetch("/admin/kc/counter/held", { method: "POST", body: h })
  const [recent, setRecent] = useState<string[]>(readRecent)
  const [sound, setSoundState] = useState(soundOn)
  const [view, setView] = useState<"grid" | "list">(() => { try { const saved = localStorage.getItem(VIEW_KEY); return saved === "list" || saved === "grid" ? saved : window.innerWidth < 640 ? "list" : "grid" } catch { return "grid" } })
  const [adding, setAdding] = useState<string | null>(null) // a new product being added from an unknown barcode
  const owner = !document.documentElement.classList.contains("kc-cashier")

  const summary = useQuery({ queryKey: ["kc-counter"], queryFn: () => sdk.client.fetch<Summary>("/admin/kc/counter/sales"), refetchInterval: 60_000 })
  const cats = useQuery({
    queryKey: ["kc-counter-cats"],
    queryFn: () => sdk.admin.productCategory.list({ limit: 100, fields: "id,name,rank,parent_category_id" } as any),
  })
  const grid = useQuery({
    queryKey: ["kc-counter-items", category, page, search, category === "recent" ? recent.join(",") : ""],
    queryFn: () => sdk.client.fetch<{ items: Item[]; count?: number }>("/admin/kc/counter/items", {
      query: search ? { q: search } : category === "recent" ? { ids: recent.join(",") } : { category_id: category || undefined, offset: page * PAGE, limit: PAGE },
    }),
    placeholderData: keepPreviousData,
  })
  useEffect(() => { if (step === 0) focusScan() }, [step])
  useEffect(() => {
    const old = readHeld()
    if (!old.length) return
    Promise.all(old.map((h) => putAside(h))).then(() => { try { localStorage.removeItem(HELD_KEY) } catch { /* nothing to clear */ } qc.invalidateQueries({ queryKey: ["kc-counter-held"] }) }, () => { /* offline: tried again on the next visit */ })
  }, [])
  const tabs = [{ key: "", label: tt("All", "সব") }, ...(recent.length ? [{ key: "recent", label: tt("Recent", "সাম্প্রতিক") }] : []), ...((cats.data?.product_categories || []) as any[]).filter((c) => !c.parent_category_id).map((c) => ({ key: c.id as string, label: c.name as string }))]

  const add = (item: Item) => {
    if (item.available !== null && item.available <= 0) return play("error"), toast.error(tt("Out of stock", "স্টক শেষ"), { description: item.title })
    // never more than what is on the shelf (checked here, not inside the updater, so the message shows once)
    const max = item.available ?? Infinity
    if ((lines.find((l) => l.variant_id === item.variant_id)?.quantity || 0) >= max) return play("error"), toast.error(tt(`Only ${max} in stock`, `স্টকে মাত্র ${max}টি আছে`), { description: item.title, id: `max-${item.variant_id}` })
    navigator.vibrate?.(8)
    play("add")
    setRecent((r) => { const next = [item.variant_id, ...r.filter((x) => x !== item.variant_id)].slice(0, 12); try { localStorage.setItem(RECENT_KEY, JSON.stringify(next)) } catch { /* kept for this visit only */ } return next })
    setLines((ls) => {
      const at = ls.findIndex((l) => l.variant_id === item.variant_id)
      if (at < 0) return [...ls, { ...item, quantity: 1 }]
      return ls.map((l, i) => (i === at ? { ...l, quantity: Math.min(max, l.quantity + 1) } : l))
    })
  }
  const backToGrid = () => { setTyped(""); setSearch(""); setUnknown(""); focusScan() }

  // Enter in the scan box: an exact barcode / SKU goes straight into the sale; anything else becomes a name search
  const lookup = useMutation({
    mutationFn: (text: string) => sdk.client.fetch<{ exact: boolean; items: Item[] }>("/admin/kc/counter/items", { query: { q: text } }),
    onSuccess: (r, text) => {
      // the scanned product alone stays on screen (the barcode is the search) until the next scan, Clear or Esc
      if (r.exact && r.items.length === 1) { add(r.items[0]); setTyped(""); setUnknown(""); setSearch(text); return focusScan() }
      if (!r.items.length && looksLikeBarcode(text)) { play("error"); setUnknown(text); setTyped(""); setSearch(""); return }
      setSearch(text)
    },
    onError: (e: any) => toast.error(e.message),
  })
  const link = useMutation({
    mutationFn: (item: Item) => sdk.client.fetch("/admin/kc/counter/barcode", { method: "POST", body: { variant_id: item.variant_id, barcode: unknown } }).then(() => item),
    onSuccess: (item) => {
      toast.success(tt("Barcode saved", "বারকোড সেভ হয়েছে"), { description: tt(`Scanning ${unknown} now finds ${item.title}.`, `${unknown} স্ক্যান করলে এখন ${item.title} আসবে।`) })
      add({ ...item, barcode: unknown })
      qc.invalidateQueries({ queryKey: ["kc-counter-items"] })
      backToGrid()
    },
    onError: (e: any) => toast.error(e.message),
  })

  // a receipt's barcode / QR code (KC209) opens the return for that order; anything else is a product
  const scanned = (code: string) => (RECEIPT.test(code) ? setReturning(code.toUpperCase()) : lookup.mutate(code))
  const scanner = useScanner((code) => {
    if (RECEIPT.test(code)) return setReturning(code.toUpperCase())
    if (step !== 0) return toast.info(tt("Finish this sale first", "আগে এই বিক্রি শেষ করুন"), { description: tt(`Scanned ${code}`, `স্ক্যান হয়েছে: ${code}`) })
    scanned(code)
  })

  // a sale rung up under the wrong payment method: the owner corrects it from today's list
  type Fixable = (typeof PAYMENTS)[number]["key"]
  const [fixing, setFixing] = useState<{ id: string; display_id: number; payment: Fixable; trx: string } | null>(null)
  const paidOneWay = (o: Summary["recent"][number]) => Object.keys(o.parts || { [o.payment]: 0 }).every((m) => m !== "due") && Object.keys(o.parts || { [o.payment]: 0 }).length === 1
  const paidLabel = (o: Summary["recent"][number]) => Object.keys(o.parts || { [o.payment]: 0 }).map((m) => { const p = SALE_PAYMENTS.find((x) => x.key === m); return p ? tt(p.label, p.bn) : m }).join(" + ")
  const fix = useMutation({
    mutationFn: () => sdk.client.fetch(`/admin/kc/counter/sales/${fixing!.id}`, { method: "POST", body: { payment: fixing!.payment, transaction_id: fixing!.payment === "bkash" ? fixing!.trx : null } }),
    onSuccess: () => { toast.success(tt(`KC-${fixing!.display_id} is now ${PAYMENTS.find((p) => p.key === fixing!.payment)!.label}`, `KC-${fixing!.display_id} এখন ${PAYMENTS.find((p) => p.key === fixing!.payment)!.bn}`)); setFixing(null); qc.invalidateQueries({ queryKey: ["kc-counter"] }); qc.invalidateQueries({ queryKey: ["kc-cash-closing"] }) },
    onError: (e: any) => toast.error(tt("Not changed", "পরিবর্তন হয়নি"), { description: e.message }),
  })

  const total = lines.reduce((s, l) => s + l.price * l.quantity, 0)
  const units = lines.reduce((n, l) => n + l.quantity, 0)
  const cash = payment === "cash"
  // a discount is whole taka and never more than the sale; `payable` is what the customer hands over
  const off = Math.min(total, Math.max(0, Math.floor(Number(discount) || 0)))
  // the loyalty voucher comes off like a discount, from the customer's own points
  const voucher = Math.min(total - off, Math.max(0, promo?.taka || 0))
  const offAll = off + voucher
  // the owner can limit what a cashier login may take off (Settings > Store > Shop rules); the server checks it again
  const limit = summary.data?.discount_max ?? null
  const maxOff = limit === null ? total : Math.floor((total * limit) / 100)
  const discountOk = discount === "" || (Number.isInteger(Number(discount)) && Number(discount) >= 0 && Number(discount) <= maxOff)
  // Sales tax. Included: it is already inside the prices, shown only for information. Added on top: it is worked
  // out per line on the discounted price, the same way the server does, and goes onto what the customer pays.
  const taxInfo = summary.data?.tax
  const tax = !taxInfo?.on ? 0 : Math.round(lines.reduce((s, l) => {
    const line = l.price * l.quantity
    const net = total > 0 ? line - (offAll * line) / total : line
    const rate = l.tax_rate || 0
    return s + (taxInfo.included ? (net * rate) / (100 + rate) : (net * rate) / 100)
  }, 0) * 100) / 100
  const payable = Math.round((total - offAll + (taxInfo?.on && !taxInfo.included ? tax : 0)) * 100) / 100
  const change = Math.round((Number(received) - payable) * 100) / 100
  // Cash that does not cover the sale: the rest goes by bKash, card or on credit (a sale paid in two parts)
  const short = cash && received !== "" && change < 0 ? -change : 0
  const also = short > 0 && rest ? { method: rest, amount: short } : null
  const usesBkash = payment === "bkash" || also?.method === "bkash"
  const onCredit = payment === "due" || also?.method === "due"
  const trxOk = /^[A-Z0-9]{8,12}$/.test(trx)
  // the mobile number is the customer's ID: 11 digits starting 01, nothing else is asked
  const phoneOk = /^01[3-9]\d{8}$/.test(phone)
  const customer = useQuery({
    queryKey: ["kc-counter-customer", phone],
    queryFn: () => sdk.client.fetch<{ customer: { name: string | null; orders: number; customer_id: string | null; due?: number; loyalty?: { points: number; value: number | null; min_redeem: number } | null } }>("/admin/kc/counter/customer", { query: { phone } }).then((r) => r.customer),
    enabled: phoneOk,
  })
  // turns the customer's whole point balance into a voucher code for this sale
  const redeem = useMutation({
    mutationFn: () => sdk.client.fetch<{ code: string; points: number; taka: number }>("/admin/kc/counter/loyalty", { method: "POST", body: { phone } }),
    onSuccess: (v) => {
      setPromo({ code: v.code, taka: v.taka })
      toast.success(tt(`${v.points} points used: ৳${v.taka} off`, `${v.points} পয়েন্ট ব্যবহার হলো: ৳${v.taka} ছাড়`), { description: tt(`Code ${v.code}. The points are spent now.`, `কোড ${v.code}। পয়েন্ট এখনই খরচ হয়ে গেল।`) })
    },
    onError: (e: any) => toast.error(tt("Could not redeem points", "পয়েন্ট ব্যবহার হয়নি"), { description: e.message }),
  })
  // round amounts a customer is likely to hand over: the exact total, then the next 100, 500 and 1,000
  const quick = [...new Set([payable, ...[100, 500, 1000].map((n) => Math.ceil(payable / n) * n)])].filter((n) => n > 0).slice(0, 4)

  const sell = useMutation({
    mutationFn: () => sdk.client.fetch<{ order_id: string; display_id?: number; total: number; parts?: Record<string, number>; warning?: string }>("/admin/kc/counter/sales", {
      method: "POST",
      body: { items: lines.map((l) => ({ variant_id: l.variant_id, quantity: l.quantity })), payment, also, phone: phone || null, transaction_id: usesBkash ? trx : null, discount: off || null, promo_code: promo?.code || null },
    }),
    onSuccess: (r) => {
      navigator.vibrate?.([18, 40, 18])
      play("sale")
      setDone({ ...r, total: r.total ?? payable, payment, trx: usesBkash ? trx : "", discount: off, change: cash && received && !also ? Math.round((Number(received) - (r.total ?? payable)) * 100) / 100 : null })
      setStep(2)
      qc.invalidateQueries({ queryKey: ["kc-counter"] })
      qc.invalidateQueries({ queryKey: ["kc-counter-items"] })
      // the same customer may come back to the till: their order count has just changed
      qc.invalidateQueries({ queryKey: ["kc-counter-customer"] })
      qc.invalidateQueries({ queryKey: ["kc-counter-dues"] })
    },
    onError: (e: any) => { play("error"); toast.error(tt("Sale not completed", "বিক্রি হয়নি"), { description: e.message }) },
  })
  const nextCustomer = () => {
    setLines([]); setReceived(""); setTrx(""); setDiscount(""); setPromo(null); setPhone(""); setPayment("cash"); setRest(null); setDone(null); setStep(0); setReview(false); backToGrid()
    if (flowEntry.current) { flowEntry.current = false; history.back() } // the payment screen's history entry
  }
  // Payment is a screen of its own: it gets a history entry, so the phone's Back button or swipe (and the top bar's arrow) go back to the
  // products instead of leaving the till; Back on "Done" is "next customer"
  const flowEntry = useRef(false)
  const stepRef = useRef(step)
  stepRef.current = step
  const nextCustomerRef = useRef(() => {})
  nextCustomerRef.current = nextCustomer
  const openPayment = () => { setStep(1); if (!flowEntry.current) { history.pushState({ kcFlow: 1 }, ""); flowEntry.current = true } }
  const leavePayment = () => { if (flowEntry.current) history.back(); else setStep(0) }
  const reviewRef = useRef(review)
  reviewRef.current = review
  const openReview = () => { setReview(true); if (!flowEntry.current) { history.pushState({ kcFlow: 1 }, ""); flowEntry.current = true } }
  const leaveReview = () => { if (flowEntry.current) history.back(); else setReview(false) }
  useEffect(() => {
    const onPop = () => {
      if (!flowEntry.current) return
      flowEntry.current = false
      if (stepRef.current === 1) {
        setStep(0)
        if (reviewRef.current) { history.pushState({ kcFlow: 1 }, ""); flowEntry.current = true } // back to the bag, which still needs its own entry
      } else if (stepRef.current === 2) nextCustomer()
      else if (reviewRef.current) setReview(false)
    }
    window.addEventListener("popstate", onPop)
    return () => window.removeEventListener("popstate", onPop)
  }, [])
  // tell the phone shell (theme/mobile-shell.js) what the top bar says and where its arrow goes while a step is open
  useEffect(() => {
    const w = window as any
    w.__KC_BACK__ = step === 0 && !review ? null : () => (stepRef.current === 1 ? leavePayment() : stepRef.current === 2 ? nextCustomerRef.current() : leaveReview())
    w.__KC_TITLE__ = step === 1 ? tt("Payment", "পেমেন্ট") : step === 2 ? tt("Sale complete", "বিক্রি সম্পন্ন") : review ? tt("Bag", "ব্যাগ") : null
    return () => { w.__KC_BACK__ = null; w.__KC_TITLE__ = null }
  }, [step, review])
  // the last item taken out of the bag (or the sale put on hold) closes the bag screen
  useEffect(() => { if (review && step === 0 && !lines.length) leaveReview() }, [lines.length])
  // put this sale aside and start an empty one; taking a held sale back swaps it with whatever is on the till now
  const holdErr = (e: any) => toast.error(tt("Could not hold the sale", "বিক্রি ধরে রাখা যায়নি"), { description: e.message })
  const refreshHeld = () => qc.invalidateQueries({ queryKey: ["kc-counter-held"] })
  const hold = () => {
    if (!lines.length) return
    putAside({ lines, phone, discount, promo }).then(() => { setLines([]); setPhone(""); setDiscount(""); setPromo(null); refreshHeld(); backToGrid() }, holdErr)
  }
  const resume = (h: Held) => {
    // the sale on the till now (if any) takes the place of the one taken back
    ;(lines.length ? putAside({ lines, phone, discount, promo }) : Promise.resolve()).then(() => sdk.client.fetch(`/admin/kc/counter/held/${h.id}`, { method: "DELETE" })).then(() => {
      setLines(h.lines); setPhone(h.phone); setDiscount(h.discount); setPromo(h.promo || null); refreshHeld(); backToGrid()
    }, holdErr)
  }
  const dropHeld = (h: Held) => sdk.client.fetch(`/admin/kc/counter/held/${h.id}`, { method: "DELETE" }).then(refreshHeld, holdErr)
  const setQty = (id: string, quantity: number) =>
    setLines((ls) => ls.flatMap((l) => (l.variant_id !== id ? [l] : quantity < 1 ? [] : [{ ...l, quantity: Math.min(quantity, l.available ?? 999) }])))
  // what stops the payment from being confirmed (the same rule for the button, Enter and F2)
  const blocked = sell.isPending || !discountOk || (short > 0 && !rest) || (usesBkash && !trxOk) || (!!phone && !phoneOk) || (onCredit && !phoneOk)

  /*
   * The till from the keyboard. A cashier's hands stay on the keys and the scanner:
   *   Enter   in the empty scan box: take payment.  In a payment box: confirm.  On "Done": next customer.
   *   F2      the next step, wherever the cursor is (take payment -> confirm -> next customer)
   *   Esc     back one step, or clear the search
   *   + / -   one more / one fewer of the last product added (scan box empty)
   *   F7 F8 F9  cash / bKash / card        F4 return        F10 close the day        P print the receipt (Done)
   *   Arrow down from the scan box goes into the products; arrows move, Enter adds, typing goes back to the box.
   */
  const keys = useRef<(e: KeyboardEvent) => void>(() => {})
  keys.current = (e) => {
    if (returning || closing || dues || adding !== null || fixing) return // a panel or a correction is open and has the keyboard
    const inBox = e.target instanceof HTMLInputElement
    if (e.key === "F2") {
      e.preventDefault()
      if (step === 0) { if (lines.length) openPayment() } else if (step === 1) { if (!blocked) sell.mutate() } else nextCustomer()
    } else if (e.key === "Escape") {
      if (step === 1 && !sell.isPending) leavePayment()
      else if (step === 0 && (typed || search || unknown)) backToGrid()
    } else if (e.key === "F4") { e.preventDefault(); setReturning("?") }
    else if (e.key === "F10") { e.preventDefault(); setClosing(true) }
    else if (step === 1 && ["F7", "F8", "F9"].includes(e.key)) { e.preventDefault(); setPayment(PAYMENTS[["F7", "F8", "F9"].indexOf(e.key)].key) }
    else if (step === 0 && !typed && lines.length && ["+", "=", "-"].includes(e.key) && (!inBox || e.target === scan.current)) {
      e.preventDefault()
      const last = lines[lines.length - 1]
      setQty(last.variant_id, last.quantity + (e.key === "-" ? -1 : 1))
    } else if (step === 2 && !inBox && e.key.toLowerCase() === "p" && done) openPrint("receipt", [done.order_id])
    else if (step === 0 && !inBox && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) focusScan() // typing anywhere goes to the scan box
  }
  useEffect(() => {
    const on = (e: KeyboardEvent) => keys.current(e)
    window.addEventListener("keydown", on)
    return () => window.removeEventListener("keydown", on)
  }, [])
  /** Arrow keys between product tiles; the row length is read from where the tiles actually sit. */
  const tileKeys = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return
    const tiles = [...e.currentTarget.querySelectorAll<HTMLButtonElement>("button:not([disabled])")]
    const at = tiles.indexOf(document.activeElement as HTMLButtonElement)
    if (at < 0) return
    e.preventDefault()
    const perRow = tiles.filter((t) => t.offsetTop === tiles[0].offsetTop).length || 1
    const to = at + (e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" ? -perRow : perRow)
    if (to < 0) focusScan(); else tiles[Math.min(to, tiles.length - 1)]?.focus()
  }

  const s = summary.data
  const items = grid.data?.items || []
  const picking = step === 0
  return (
    <div className={`kc-pos isolate flex flex-col gap-4 ${picking && !review && lines.length ? "max-md:pb-24" : ""}`}>
      <AddProduct open={adding !== null} barcode={adding || ""} onClose={() => { setAdding(null); backToGrid() }}
        onAdded={(p) => { qc.invalidateQueries({ queryKey: ["kc-counter-items"] }); add({ variant_id: p.variant_id, product_id: p.product_id, title: p.title, variant_title: null, sku: null, barcode: adding || null, thumbnail: p.thumbnail, price: p.price, was: p.price, available: null }) }} />
      <CashClosing open={closing} onClose={() => setClosing(false)} />
      <CounterDues open={dues} onClose={() => { setDues(false); backToGrid() }} />
      <CounterReturn code={returning} onClose={() => { setReturning(""); backToGrid() }} />
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
        {/* ---------- products (step 1) ---------- */}
        <section className={`overflow-hidden rounded-xl bg-ui-bg-base shadow-elevation-card-rest ${picking ? "" : "pointer-events-none opacity-50 max-lg:hidden"} ${review ? "max-md:hidden" : ""}`} aria-hidden={!picking}>
          {/* scan box and categories stay at the top while the products scroll under them */}
          <div className="sticky top-0 z-10 space-y-2 bg-ui-bg-base px-3 pb-2 pt-3 shadow-[0_1px_0_var(--border-base)] md:space-y-3 md:px-5 md:pb-3 md:pt-4">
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
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (typed.trim()) scanned(typed.trim()); else if (lines.length) openPayment() }}
              onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); document.querySelector<HTMLButtonElement>("#kc-tiles button:not([disabled])")?.focus() } }}>
              <label className="flex h-12 min-w-0 flex-1 items-center gap-3 rounded-xl bg-ui-bg-field px-4 shadow-borders-base transition-shadow focus-within:shadow-borders-interactive-with-active">
                <MagnifyingGlass className="shrink-0 text-ui-fg-muted" />
                <input ref={scan} value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={tt("Scan a product or a receipt, or type a name and press Enter", "পণ্য বা রসিদ স্ক্যান করুন, অথবা নাম লিখে Enter চাপুন")} aria-label={tt("Scan a product or a receipt, or search for a product", "পণ্য বা রসিদ স্ক্যান করুন, অথবা পণ্য খুঁজুন")} autoComplete="off" tabIndex={picking ? 0 : -1}
                  className="txt-medium h-full min-w-0 flex-1 bg-transparent text-ui-fg-base outline-none placeholder:text-ui-fg-muted" />
              </label>
              {(search || typed) && <Button type="button" variant="secondary" className="h-12 rounded-xl px-4" onClick={backToGrid}><T en="Clear" bn="মুছুন" /></Button>}
              <ScanButton className="h-12 shrink-0 rounded-xl !border-0 !bg-[#00873F] px-4 !text-white hover:!bg-[#006E33]" onCode={scanned} />
              {scanner.supported && (scanner.on
                ? <span role="status" className="txt-compact-small-plus flex h-12 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-ui-tag-green-bg px-4 text-ui-tag-green-text"><span className="h-2 w-2 rounded-full bg-ui-tag-green-icon" /><T en="Scanner connected" bn="স্ক্যানার চালু" /></span>
                : <Button type="button" variant="secondary" className="h-12 shrink-0 whitespace-nowrap rounded-xl px-4" onClick={scanner.connect}><span className="sm:hidden"><T en="Scanner" bn="স্ক্যানার" /></span><span className="hidden sm:inline"><T en="Connect scanner" bn="স্ক্যানার যুক্ত করুন" /></span></Button>)}
            </form>
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
            {unknown ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-ui-tag-orange-bg px-4 py-3">
                <div>
                  <Text size="small" weight="plus">{tt(`No product has barcode ${unknown} yet`, `${unknown} বারকোডে এখনো কোনো পণ্য নেই`)}</Text>
                  <Text size="small"><T en="Tap the product it belongs to. The barcode is saved, so the next scan finds it." bn="এটা যে পণ্যের, সেটায় চাপুন। বারকোড সেভ হবে, পরের বার স্ক্যান করলেই পাওয়া যাবে।" /></Text>
                </div>
                <div className="flex gap-2">
                  {owner && <Button size="small" onClick={() => { setAdding(unknown); setUnknown("") }}><T en="It is a new product" bn="এটা নতুন পণ্য" /></Button>}
                  <Button size="small" variant="secondary" onClick={() => setUnknown("")}><T en="Forget this barcode" bn="এই বারকোড বাদ দিন" /></Button>
                </div>
              </div>
            ) : search ? (
              <Text size="small" className="text-ui-fg-subtle">{tt(`Results for "${search}"`, `“${search}” খুঁজে যা পাওয়া গেছে`)}</Text>
            ) : (
              <div role="tablist" aria-label={tt("Category", "ক্যাটাগরি")} className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
                {tabs.map((t) => (
                  <button key={t.key} type="button" role="tab" aria-selected={category === t.key} onClick={() => { setCategory(t.key); setPage(0) }}
                    className={`txt-compact-small-plus h-9 shrink-0 rounded-full px-4 ${tap} ${category === t.key ? "bg-ui-contrast-bg-base text-ui-contrast-fg-primary" : "bg-ui-bg-subtle text-ui-fg-subtle hover:bg-ui-bg-subtle-hover hover:text-ui-fg-base"}`}>
                    {t.label}
                  </button>
                ))}
              </div>
            )}
              </div>
          <div role="radiogroup" aria-label={tt("How products are shown", "পণ্য কীভাবে দেখাবে")} className="flex h-9 shrink-0 items-center gap-0.5 rounded-full bg-ui-bg-subtle p-0.5">
            {(["grid", "list"] as const).map((m) => (
            <button key={m} type="button" role="radio" aria-checked={view === m} onClick={() => { setView(m); try { localStorage.setItem(VIEW_KEY, m) } catch { /* kept for this visit only */ } }}
              aria-label={m === "grid" ? tt("Photos", "ছবি") : tt("List", "তালিকা")} className={`txt-compact-small-plus flex h-full items-center gap-1.5 rounded-full px-2.5 sm:px-3 ${tap} ${view === m ? "bg-ui-bg-base shadow-borders-base" : "text-ui-fg-subtle hover:text-ui-fg-base"}`}>
                    {m === "grid" ? <GridLayout /> : <ListBullet />}<span className="hidden sm:inline">{m === "grid" ? tt("Photos", "ছবি") : tt("List", "তালিকা")}</span></button>
            ))}
          </div>
            </div>
          </div>

          {grid.isError ? (
            <LoadError what={tt("products", "পণ্য")} onRetry={() => grid.refetch()} />
          ) : grid.isLoading ? (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(128px,1fr))] gap-3 p-5">{Array.from({ length: 12 }, (_, i) => <Skeleton key={i} className="h-56 rounded-xl" />)}</div>
          ) : !items.length ? (
            <Empty title={search ? tt("No product found", "কোনো পণ্য পাওয়া যায়নি") : tt("No products in this category", "এই ক্যাটাগরিতে কোনো পণ্য নেই")} hint={search ? tt("Check the spelling, or try a shorter word such as the brand.", "বানান দেখুন, অথবা ছোট শব্দ দিয়ে খুঁজুন, যেমন ব্র্যান্ডের নাম।") : undefined} />
          ) : (
            <div id="kc-tiles" onKeyDown={tileKeys} className={`${view === "list" ? "flex flex-col gap-1.5" : "grid grid-cols-[repeat(auto-fill,minmax(128px,1fr))] gap-3"} p-5 ${grid.isPlaceholderData ? "opacity-60" : ""}`}>
              {items.map((item, n) => {
                const inSale = lines.find((l) => l.variant_id === item.variant_id)?.quantity
                const out = item.available !== null && item.available <= 0
                return (
                  <button key={item.variant_id} type="button" disabled={(out && !unknown) || link.isPending || !picking}
                    aria-label={tt(`${unknown ? "Use this barcode for" : "Add"} ${item.title}, ${taka(item.price)}${item.available === null ? "" : `, ${item.available} in stock`}`, `${item.title}, ${taka(item.price)}${item.available === null ? "" : `, স্টকে ${item.available}টি`}: ${unknown ? "এই বারকোড দিন" : "যোগ করুন"}`)}
                    onClick={() => { if (unknown) return link.mutate(item); add(item); if (search) backToGrid() }}
                    className={view === "list"
                      ? `flex items-center gap-3 rounded-xl bg-ui-bg-base px-3 py-2 text-left ${tap} hover:bg-ui-bg-subtle-hover ${inSale ? "shadow-[0_0_0_2px_#00873F]" : "shadow-borders-base"}`
                      : `group relative flex flex-col overflow-hidden rounded-xl bg-ui-bg-base text-left ${tap} hover:-translate-y-0.5 hover:shadow-elevation-card-hover disabled:translate-y-0 ${inSale ? "shadow-[0_0_0_2px_#00873F]" : "shadow-borders-base"}`}>
                    {view === "list" ? (<>
                      <div className={`h-10 w-10 shrink-0 overflow-hidden rounded-lg ${out ? "opacity-50" : ""}`} style={{ background: TINTS[n % TINTS.length] }}>{item.thumbnail && <Photo src={item.thumbnail} />}</div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className={`txt-compact-small-plus truncate text-ui-fg-base ${out ? "opacity-50" : ""}`} title={item.title}>{item.title}{item.variant_title ? ` · ${item.variant_title}` : ""}</p>
                        <StockPill available={item.available} />
                      </div>
                      {!!inSale && <span className="txt-compact-small-plus flex h-6 min-w-6 items-center justify-center rounded-full bg-[#00873F] px-1.5 tabular-nums text-white">×{inSale}</span>}
                      <span className={`w-20 shrink-0 text-right text-[16px] font-semibold tabular-nums text-ui-fg-base ${out ? "opacity-50" : ""}`}>{taka(item.price)}</span>
                    </>) : (<>
                    {/* the photo sits in a pale well, as on the website; multiply blends its white background into the tint */}
                    <div className="relative aspect-square w-full overflow-hidden" style={{ background: TINTS[n % TINTS.length] }}>
                      {item.thumbnail && <div className={`h-full w-full ${out ? "opacity-50" : ""}`}><Photo src={item.thumbnail} /></div>}
                      {inSale
                        ? <span className="txt-compact-small-plus absolute right-2 top-2 flex h-7 min-w-7 items-center justify-center rounded-full bg-[#00873F] px-2 tabular-nums text-white">×{inSale}</span>
                        : !out && <span className="absolute bottom-2 right-2 flex h-8 w-8 items-center justify-center rounded-full bg-[#10201A] text-white opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"><Plus /></span>}
                      {item.available !== null && <span className="absolute left-2 top-2"><StockPill available={item.available} /></span>}
                    </div>
                    <div className="flex flex-1 flex-col gap-1.5 p-2.5">
                      <p className={`txt-compact-xsmall-plus line-clamp-3 min-h-[3.6em] text-ui-fg-base ${out ? "opacity-50" : ""}`} title={item.title}>{item.title}{item.variant_title ? ` · ${item.variant_title}` : ""}</p>
                      <div className="mt-auto flex items-baseline justify-between gap-2 tabular-nums">
                        <span className={`text-[16px] font-semibold leading-none text-ui-fg-base ${out ? "opacity-50" : ""}`}>{taka(item.price)}</span>
                        {item.available === null && <StockPill available={null} />}
                      </div>
                    </div>
                    </>)}
                  </button>
                )
              })}
            </div>
          )}
          {!search && category !== "recent" && <Pager page={page} pageSize={PAGE} count={grid.data?.count ?? 0} onPage={setPage} />}
        </section>

        {/* ---------- the sale: one ticket, three steps ---------- */}
        <section id="kc-sale" className={`flex scroll-mt-3 flex-col overflow-hidden rounded-xl bg-ui-bg-base shadow-elevation-card-rest lg:sticky lg:top-3 lg:max-h-[calc(100dvh-88px)] ${picking && !review && lines.length ? "max-md:hidden" : ""}`}>
          <ol className="flex items-center gap-1 bg-[#10201A] p-2" aria-label={tt("Steps", "ধাপ")}>
            {STEPS.map((label, i) => (
              <li key={label} aria-current={i === step ? "step" : undefined}
                className={`txt-compact-small-plus flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 ${i === step ? "bg-[#BDEB3B] text-[#10201A]" : i < step ? "text-white" : "text-white/50"}`}>
                <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] tabular-nums ${i === step ? "bg-[#10201A] text-white" : i < step ? "bg-[#00873F] text-white" : "bg-white/15"}`}>{i < step ? <Check /> : i + 1}</span>
                <T en={label} bn={STEPS_BN[i]} />
              </li>
            ))}
          </ol>

          {/* the items stay listed through steps 1 and 2, so the cashier can read the sale back to the customer */}
          {step < 2 && (
            <div className={`divide-y divide-dashed divide-ui-border-base overflow-y-auto px-5 ${picking ? "min-h-28 flex-1" : "max-h-28 flex-none"} ${step === 1 ? "max-md:hidden" : ""}`}>
              {!lines.length && (
                <div className="flex flex-col items-center gap-2 py-10 text-center">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-ui-bg-subtle text-ui-fg-muted"><ShoppingCart /></span>
                  <Text size="small" weight="plus"><T en="No items yet" bn="এখনো কোনো পণ্য নেই" /></Text>
                  <Text size="small" className="text-ui-fg-muted"><T en="Tap a product or scan a barcode." bn="পণ্যে চাপুন অথবা বারকোড স্ক্যান করুন।" /></Text>
                </div>
              )}
              {lines.map((l) => (
                <div key={l.variant_id} className="flex items-center gap-3 py-3">
                  <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-white shadow-borders-base">{l.thumbnail && <img src={l.thumbnail} alt="" className="h-full w-full object-contain" />}</div>
                  <div className="min-w-0 flex-1">
                    <p className="txt-compact-small-plus line-clamp-2 text-ui-fg-base">{l.title}{l.variant_title ? ` · ${l.variant_title}` : ""}</p>
                    <p className="txt-compact-xsmall tabular-nums text-ui-fg-muted">{picking ? `${taka(l.price)} ${tt("each", "প্রতিটি")}` : `${l.quantity} × ${taka(l.price)}`}{picking && l.available !== null && l.quantity >= l.available ? <span className="text-ui-tag-orange-text">{tt(` · all ${l.available} in stock`, ` · স্টকের সব ${l.available}টি`)}</span> : null}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className="txt-compact-small-plus tabular-nums text-ui-fg-base">{taka(l.price * l.quantity)}</span>
                    {picking && (
                      <div className="flex items-center rounded-full bg-ui-bg-subtle">
                        <button type="button" aria-label={l.quantity > 1 ? tt(`One fewer ${l.title}`, `${l.title} একটি কম`) : tt(`Remove ${l.title}`, `${l.title} বাদ দিন`)} onClick={() => setQty(l.variant_id, l.quantity - 1)} className={`flex h-8 w-8 items-center justify-center rounded-full hover:bg-ui-bg-subtle-hover ${tap}`}>{l.quantity > 1 ? <Minus /> : <Trash />}</button>
                        <span className="txt-compact-small-plus w-6 text-center tabular-nums">{l.quantity}</span>
                        <button type="button" aria-label={tt(`One more ${l.title}`, `${l.title} আরও একটি`)} disabled={l.available !== null && l.quantity >= l.available} onClick={() => setQty(l.variant_id, l.quantity + 1)} className={`flex h-8 w-8 items-center justify-center rounded-full hover:bg-ui-bg-subtle-hover disabled:opacity-40 ${tap}`}><Plus /></button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {step === 0 && (
            <div className="space-y-3 border-t border-ui-border-base bg-ui-bg-subtle px-5 py-4">
              <div className="flex items-end justify-between">
                <Text size="small" className="tabular-nums text-ui-fg-subtle">{units ? `${units} ${tt(units === 1 ? "item" : "items", "টি পণ্য")}` : tt("Total", "মোট")}</Text>
                <p className="text-[40px] font-semibold leading-none tracking-tight tabular-nums text-ui-fg-base">{taka(total)}</p>
              </div>
              <button type="button" disabled={!lines.length} onClick={openPayment}
                className={`flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-[#00873F] text-[17px] font-semibold text-white hover:bg-[#006E33] disabled:bg-ui-bg-disabled disabled:text-ui-fg-disabled ${tap}`}>
                <T en="Take payment" bn="টাকা নিন" /> <Key>Enter</Key>
              </button>
              {!!lines.length && (
                <div className="flex gap-2">
                  <button type="button" onClick={hold} title={tt("Put this sale aside and serve the next customer", "এই বিক্রি সরিয়ে রেখে পরের ক্রেতাকে দিন")} className={`txt-compact-small flex-1 rounded-md py-1 text-ui-fg-subtle hover:text-ui-fg-base ${tap}`}><T en="Hold this sale" bn="এই বিক্রি ধরে রাখুন" /></button>
                  <button type="button" onClick={() => setLines([])} className={`txt-compact-small flex-1 rounded-md py-1 text-ui-fg-subtle hover:text-ui-fg-base ${tap}`}><T en="Cancel this sale" bn="এই বিক্রি বাতিল" /></button>
                </div>
              )}
              {held.map((h) => (
                <div key={h.id} className="flex items-center gap-2 rounded-xl bg-ui-tag-orange-bg px-3 py-2 tabular-nums">
                  <Text size="small" className="min-w-0 flex-1 truncate"><T en="On hold" bn="ধরে রাখা" /> · {new Date(h.at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })} · {h.lines.reduce((n, l) => n + l.quantity, 0)} <T en="items" bn="টি পণ্য" /> · {taka(h.lines.reduce((t, l) => t + l.price * l.quantity, 0))}</Text>
                  <Button size="small" onClick={() => resume(h)}><T en="Take back" bn="ফিরিয়ে আনুন" /></Button>
                  <Button size="small" variant="transparent" aria-label={tt("Delete this held sale", "ধরে রাখা বিক্রি মুছুন")} onClick={() => dropHeld(h)}><Trash /></Button>
                </div>
              ))}
            </div>
          )}

          {step === 1 && (
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto border-t border-ui-border-base px-5 py-4"
              onKeyDown={(e) => { if (e.key === "Enter" && e.target instanceof HTMLInputElement && !blocked) { e.preventDefault(); sell.mutate() } }}>
              <div className="flex items-end justify-between">
                <Text size="small" className="tabular-nums text-ui-fg-subtle"><T en="To pay" bn="দিতে হবে" />{off ? <> · <s>{taka(total)}</s> − {taka(off)}</> : null}{tax > 0 ? <> · {taxInfo!.included ? tt(`includes ${taxInfo!.name} ${taka(tax)}`, `${taxInfo!.name} ${taka(tax)} সহ`) : `+ ${taxInfo!.name} ${taka(tax)}`}</> : null}</Text>
                <p className="text-[40px] font-semibold leading-none tracking-tight tabular-nums text-ui-fg-base">{taka(payable)}</p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="c-discount" size="small"><T en="Discount (৳, optional)" bn="ছাড় (৳, চাইলে)" /></Label>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Input id="c-discount" type="number" min={0} max={total} step={1} inputMode="numeric" placeholder="0" className="w-28 tabular-nums" value={discount} onChange={(e) => setDiscount(e.target.value)} />
                  {[5, 10].filter((pct) => limit === null || pct <= limit).map((pct) => <button key={pct} type="button" onClick={() => setDiscount(String(Math.round((total * pct) / 100)))} className={`txt-compact-small-plus h-8 rounded-full bg-ui-bg-subtle px-3 tabular-nums text-ui-fg-base hover:bg-ui-bg-subtle-hover ${tap}`}>{pct}%</button>)}
                  {!!discount && <button type="button" onClick={() => setDiscount("")} className={`txt-compact-small h-8 rounded-full px-2 text-ui-fg-subtle hover:text-ui-fg-base ${tap}`}><T en="Remove" bn="বাদ দিন" /></button>}
                </div>
                {!discountOk && <Text size="xsmall" className="text-ui-fg-error">{limit !== null && Number(discount) > maxOff && Number(discount) <= total ? tt(`This login can give up to ${limit}% (${taka(maxOff)}). Ask the owner for more.`, `এই লগইন ${limit}% (${taka(maxOff)}) পর্যন্ত ছাড় দিতে পারে। বেশি লাগলে মালিককে বলুন।`) : tt(`Whole taka, and not more than ${taka(total)}.`, `পুরো টাকায় লিখুন, ${taka(total)}-এর বেশি নয়।`)}</Text>}
              </div>
              {promo ? (
                <Text size="xsmall" className="txt-compact-xsmall-plus tabular-nums text-ui-fg-subtle">
                  <T en="Points" bn="পয়েন্ট" /> −{taka(promo.taka)} · {promo.code} · <T en="spent, cannot be undone here" bn="খরচ হয়ে গেছে, এখানে ফেরানো যাবে না" />
                </Text>
              ) : phoneOk && !!customer.data?.loyalty && customer.data.loyalty.value ? (
                <button type="button" disabled={redeem.isPending} onClick={() => redeem.mutate()}
                  className={`txt-compact-small-plus h-8 rounded-full bg-[#BDEB3B] px-3 tabular-nums text-[#10201A] hover:bg-[#A8D62F] disabled:opacity-50 ${tap}`}>
                  {redeem.isPending ? tt("Using points", "পয়েন্ট ব্যবহার হচ্ছে") : tt(`Use ${customer.data.loyalty.points} points: ৳${customer.data.loyalty.value} off`, `${customer.data.loyalty.points} পয়েন্ট ব্যবহার করুন: ৳${customer.data.loyalty.value} ছাড়`)}
                </button>
              ) : null}
              <div role="radiogroup" aria-label={tt("How are they paying?", "কীভাবে টাকা দেবে?")} className="grid grid-cols-4 gap-2">
                {SALE_PAYMENTS.map((p) => {
                  const on = payment === p.key
                  const Icon = PAY_ICON[p.key]
                  return (
                    <button key={p.key} type="button" role="radio" aria-checked={on} onClick={() => { setPayment(p.key); setRest(null) }}
                      className={`flex flex-col items-center gap-1.5 rounded-xl border py-3 ${tap} ${TONE[PAY_TONE[p.key]].box} ${on ? "text-ui-fg-base shadow-[0_0_0_2px_#00873F]" : "text-ui-fg-subtle hover:-translate-y-0.5 hover:text-ui-fg-base"}`}>
                      <span className={TONE[PAY_TONE[p.key]].icon}><Icon /></span>
                      <span className="txt-compact-small-plus"><T en={p.label} bn={p.bn} /></span>
                      {p.key !== "due" && <Key>{{ cash: "F7", bkash: "F8", card: "F9" }[p.key]}</Key>}
                    </button>
                  )
                })}
              </div>
              {cash ? (
                <div className="space-y-2">
                  {/* phones: the usual case in one tap. The exact amount is paid and the sale is done */}
                  {!received && (
                    <button type="button" disabled={blocked} onClick={() => sell.mutate()}
                      className={`flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-[#00873F] text-[17px] font-semibold tabular-nums text-white hover:bg-[#006E33] disabled:bg-ui-bg-disabled disabled:text-ui-fg-disabled max-md:mb-2 md:hidden ${tap}`}>
                      <T en="Exact" bn="ঠিক টাকা" /> {taka(payable)} · <T en="done" bn="সম্পন্ন" />
                    </button>
                  )}
                  <Label htmlFor="c-received" size="small"><T en="Cash received" bn="নগদ পেলাম" /></Label>
                  <input id="c-received" type="number" min={0} inputMode="numeric" autoFocus={!touch} value={received} onChange={(e) => setReceived(e.target.value)} placeholder={String(payable)}
                    className="h-14 w-full rounded-xl bg-ui-bg-field px-4 text-[24px] font-semibold tabular-nums text-ui-fg-base shadow-borders-base outline-none transition-shadow [appearance:textfield] placeholder:font-normal placeholder:text-ui-fg-disabled focus:shadow-borders-interactive-with-active [&::-webkit-inner-spin-button]:appearance-none" />
                  <div className="flex flex-wrap gap-1.5">
                    {quick.map((n) => <button key={n} type="button" onClick={() => setReceived(String(n))} className={`txt-compact-small-plus h-9 rounded-full bg-ui-bg-subtle px-3.5 tabular-nums text-ui-fg-base hover:bg-ui-bg-subtle-hover ${tap} ${n === payable && !received ? "max-md:hidden" : ""}`}>{n === payable ? tt("Exact", "ঠিক ঠিক") : taka(n)}</button>)}
                  </div>
                  {!!received && (
                    <div className={`flex items-center justify-between rounded-xl px-4 py-3 tabular-nums ${change < 0 ? (rest ? "bg-ui-bg-subtle" : "bg-ui-tag-red-bg") : "bg-[#BDEB3B] text-[#10201A]"}`}>
                      <span className="txt-compact-small-plus">{change < 0 ? <><T en="Still to pay" bn="আরও দিতে হবে" /></> : <><T en="Change to give" bn="ফেরত দিন" /></>}</span>
                      <span className="text-[24px] font-semibold leading-none">{taka(Math.abs(change))}</span>
                    </div>
                  )}
                  {/* the cash does not cover it: the rest by another way, so one sale can be paid in two parts */}
                  {short > 0 && (
                    <div role="radiogroup" aria-label={tt("How is the rest paid?", "বাকিটা কীভাবে দেবে?")} className="flex flex-wrap items-center gap-1.5">
                      <Text size="small" className="text-ui-fg-subtle"><T en="The rest by" bn="বাকিটা" /></Text>
                      {SALE_PAYMENTS.filter((m) => m.key !== "cash").map((m) => (
                        <button key={m.key} type="button" role="radio" aria-checked={rest === m.key} onClick={() => setRest(rest === m.key ? null : (m.key as Exclude<Payment, "cash">))}
                          className={`txt-compact-small-plus h-9 rounded-full px-3.5 ${tap} ${rest === m.key ? "bg-[#10201A] text-white" : "bg-ui-bg-subtle text-ui-fg-base hover:bg-ui-bg-subtle-hover"}`}><T en={m.label} bn={m.bn} /></button>
                      ))}
                    </div>
                  )}
                  {also?.method === "bkash" && (
                    <input autoComplete="off" spellCheck={false} placeholder={tt("bKash TrxID", "বিকাশ TrxID")} aria-label={tt("bKash transaction ID", "বিকাশ ট্রানজেকশন আইডি")} maxLength={12} value={trx} onChange={(e) => setTrx(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
                      className="h-11 w-full rounded-xl bg-ui-bg-field px-4 font-mono text-[16px] font-semibold uppercase tracking-[0.12em] text-ui-fg-base shadow-borders-base outline-none placeholder:font-normal placeholder:text-ui-fg-disabled focus:shadow-borders-interactive-with-active" />
                  )}
                </div>
              ) : payment === "bkash" ? (
                <div className="space-y-2">
                  <Label htmlFor="c-trx" size="small"><T en="bKash transaction ID" bn="বিকাশ ট্রানজেকশন আইডি" /></Label>
                  {/* typed in capitals with no spaces, the way bKash prints it */}
                  <input id="c-trx" autoFocus={!touch} autoComplete="off" spellCheck={false} placeholder="AGK7X2L9QP" maxLength={12}
                    value={trx} onChange={(e) => setTrx(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
                    className="h-14 w-full rounded-xl bg-ui-bg-field px-4 font-mono text-[20px] font-semibold uppercase tracking-[0.12em] text-ui-fg-base shadow-borders-base outline-none transition-shadow placeholder:font-normal placeholder:text-ui-fg-disabled focus:shadow-borders-interactive-with-active" />
                  <Text size="xsmall" className="text-ui-fg-muted"><T en="The TrxID in the customer's bKash message for" bn="ক্রেতার বিকাশ মেসেজের TrxID লিখুন, টাকা" /> <span className="txt-compact-xsmall-plus tabular-nums text-ui-fg-base">{taka(payable)}</span><T en=". Each ID can pay for one sale only." bn="। একটি আইডি দিয়ে একটি বিক্রিই হবে।" /></Text>
                </div>
              ) : payment === "due" ? (
                <Text size="small" className="rounded-xl bg-ui-tag-orange-bg px-4 py-3"><T en="No money now: the whole" bn="এখন টাকা নয়: পুরো" /> <span className="txt-compact-small-plus tabular-nums">{taka(payable)}</span> <T en="goes on credit under the customer's number below. Collect it later from Dues." bn="নিচের নম্বরে বাকি থাকবে। পরে “বাকি” থেকে নিন।" /></Text>
              ) : (
                <Text size="small" className="rounded-xl border border-ui-tag-blue-border bg-ui-tag-blue-bg px-4 py-3"><T en="Check the card payment of" bn="নিশ্চিত করার আগে দেখুন কার্ড থেকে" /> <span className="txt-compact-small-plus tabular-nums">{taka(payable)}</span> <T en="has gone through before you confirm." bn="কাটা হয়েছে কি না।" /></Text>
              )}
              <div className="space-y-1">
                <Label htmlFor="c-phone" size="small">{onCredit ? <T en="Customer's mobile number (needed for credit)" bn="ক্রেতার মোবাইল নম্বর (বাকির জন্য লাগবে)" /> : <T en="Customer's mobile number (optional)" bn="ক্রেতার মোবাইল নম্বর (চাইলে)" />}</Label>
                <Input id="c-phone" inputMode="numeric" autoComplete="off" maxLength={11} placeholder="01XXXXXXXXX" className="tabular-nums"
                  value={phone} onChange={(e) => setPhone(e.target.value.replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d))).replace(/\D/g, ""))} />
                <Text size="xsmall" className={`tabular-nums ${phone && !phoneOk ? "text-ui-fg-error" : "text-ui-fg-muted"}`}>
                  {!phone ? tt("The number is the customer's ID. Leave it empty for a walk-in sale.", "নম্বরটাই ক্রেতার আইডি। নম্বর না দিলে খালি রাখুন।")
                    : !phoneOk ? tt("A mobile number has 11 digits and starts with 01.", "মোবাইল নম্বর 11 সংখ্যার, শুরু হয় 01 দিয়ে।")
                    : customer.isLoading ? tt("Looking up this number", "নম্বরটি খোঁজা হচ্ছে")
                    : customer.data?.orders ? tt(`Returning customer${customer.data.name ? `: ${customer.data.name}` : ""} · ${customer.data.orders} earlier order${customer.data.orders === 1 ? "" : "s"}`, `পুরনো ক্রেতা${customer.data.name ? `: ${customer.data.name}` : ""} · আগে ${customer.data.orders}টি অর্ডার`)
                    : customer.data?.name ? tt(`Has an account: ${customer.data.name} · first order`, `অ্যাকাউন্ট আছে: ${customer.data.name} · প্রথম অর্ডার`)
                    : tt("New customer. This sale will be saved under this number.", "নতুন ক্রেতা। এই বিক্রি এই নম্বরে সেভ হবে।")}
                </Text>
                {phoneOk && !!customer.data?.due && <Text size="xsmall" className="txt-compact-xsmall-plus tabular-nums text-ui-tag-orange-text"><T en="Already owes" bn="আগের বাকি" /> {taka(customer.data.due)}</Text>}
                {phoneOk && !!customer.data?.loyalty?.points && !promo && <Text size="xsmall" className="txt-compact-xsmall-plus tabular-nums text-ui-fg-subtle"><T en="Loyalty points" bn="লয়ালটি পয়েন্ট" /> {customer.data.loyalty.points}{customer.data.loyalty.value ? ` ≈ ৳${customer.data.loyalty.value}` : ""}{!customer.data.loyalty.value ? tt(` (a voucher starts at ${customer.data.loyalty.min_redeem} points)`, ` (${customer.data.loyalty.min_redeem} পয়েন্টে ভাউচার)`) : ""}</Text>}
              </div>
              <div className="flex gap-2">
                <button type="button" disabled={sell.isPending} onClick={leavePayment} className={`txt-compact-medium-plus h-14 rounded-xl bg-ui-bg-subtle px-5 text-ui-fg-base hover:bg-ui-bg-subtle-hover ${tap}`}><T en="Back" bn="পেছনে" /> <Key>Esc</Key></button>
                <button type="button" disabled={blocked} onClick={() => sell.mutate()}
                  className={`flex h-14 flex-1 items-center justify-center gap-2 rounded-xl bg-[#00873F] text-[17px] font-semibold text-white hover:bg-[#006E33] disabled:bg-ui-bg-disabled disabled:text-ui-fg-disabled ${tap}`}>
                  {sell.isPending ? tt("Saving the sale", "বিক্রি সেভ হচ্ছে") : <><T en="Confirm payment" bn="নিশ্চিত" /> <Key>Enter</Key></>}
                </button>
              </div>
            </div>
          )}

          {step === 2 && done && (
            <div className="space-y-5 px-5 py-8 text-center">
              <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#BDEB3B] text-[#10201A] [&_svg]:h-7 [&_svg]:w-7"><Check /></span>
              <div className="space-y-1">
                <p className="text-[24px] font-semibold leading-none tracking-tight text-ui-fg-base"><T en="Sale complete" bn="বিক্রি সম্পন্ন" /></p>
                <Text size="small" className="tabular-nums text-ui-fg-subtle">{done.display_id ? `${tt("Receipt", "রসিদ")} KC-${done.display_id} · ` : ""}{taka(done.total)} · {Object.entries(done.parts || { [done.payment]: done.total }).map(([m, a], _, all) => { const p = SALE_PAYMENTS.find((x) => x.key === m); return `${p ? tt(p.label, p.bn) : m}${all.length > 1 ? ` ${taka(a)}` : ""}` }).join(" + ")}{done.discount ? ` · ${taka(done.discount)} ${tt("discount", "ছাড়")}` : ""}</Text>
                {!!done.trx && <Text size="small" className="font-mono text-ui-fg-subtle">TrxID {done.trx}</Text>}
              </div>
              {done.change !== null && done.change > 0 && (
                <div className="rounded-xl bg-[#10201A] px-4 py-4 tabular-nums text-white">
                  <p className="txt-compact-small text-white/70"><T en="Change to give" bn="ফেরত দিন" /></p>
                  <p className="text-[40px] font-semibold leading-tight text-[#BDEB3B]">{taka(done.change)}</p>
                </div>
              )}
              {done.warning && <Text size="small" className="rounded-xl bg-ui-tag-orange-bg px-4 py-3 text-left">{done.warning}</Text>}
              <div className="space-y-2">
                <button type="button" autoFocus onClick={nextCustomer} className={`flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-[#00873F] text-[17px] font-semibold text-white hover:bg-[#006E33] ${tap}`}><T en="Next customer" bn="পরের ক্রেতা" /> <Key>Enter</Key></button>
                <button type="button" onClick={() => openPrint("receipt", [done.order_id])} className={`txt-compact-medium-plus h-12 w-full rounded-xl bg-ui-bg-subtle text-ui-fg-base hover:bg-ui-bg-subtle-hover ${tap}`}><T en="Print receipt" bn="রসিদ ছাপুন" /> <Key>P</Key></button>
                {!!done.display_id && <button type="button" onClick={() => setReturning(`KC${done.display_id}`)} className={`txt-compact-small w-full rounded-md py-1 text-ui-fg-subtle hover:text-ui-fg-base ${tap}`}><T en="Made a mistake? Undo this sale" bn="ভুল হয়েছে? এই বিক্রি ফেরত নিন" /></button>}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* On a phone the sale sits below the whole product grid. This bar keeps the total in reach: tap the total to review the sale, or Pay. */}
      {picking && !review && !!lines.length && (
        <div className="kc-pay-bar fixed inset-x-0 bottom-0 z-20 border-t border-ui-border-base bg-ui-bg-base px-3 pb-3 pt-2 lg:hidden">
        <div className="flex h-14 items-stretch overflow-hidden rounded-xl bg-[#00873F] text-white shadow-elevation-flyout">
          <button type="button" onClick={() => { if (window.matchMedia("(max-width: 767px)").matches) openReview(); else document.getElementById("kc-sale")?.scrollIntoView({ behavior: "smooth", block: "start" }) }}
            className={`txt-compact-medium-plus flex flex-1 flex-col items-start justify-center px-5 text-left tabular-nums ${tap}`}>
            <span className="text-[18px] font-semibold leading-none">{taka(total)}</span>
            <span className="mt-1 text-[12px] opacity-80">{units} {tt(units === 1 ? "item" : "items", "টি পণ্য")} · <T en="Review" bn="দেখুন" /></span>
          </button>
          <button type="button" onClick={() => { openPayment(); if (!window.matchMedia("(max-width: 767px)").matches) window.setTimeout(() => document.getElementById("kc-sale")?.scrollIntoView({ block: "start" }), 0) }}
            className={`flex items-center gap-1.5 bg-[#10201A] px-6 text-[16px] font-semibold ${tap}`}><T en="Pay" bn="টাকা নিন" /> <ArrowRightMini /></button>
        </div>
        </div>
      )}

      {!!s?.recent.length && (
        <Container className={`divide-y p-0 ${review ? "max-md:hidden" : ""}`}>
          <div className="px-5 py-3"><Text size="small" weight="plus"><T en="Today's counter sales" bn="আজকের কাউন্টার বিক্রি" /></Text></div>
          {s.recent.map((o) => fixing?.id === o.id ? (
            <form key={o.id} className="flex flex-wrap items-center gap-2 bg-ui-bg-subtle px-5 py-2.5" onSubmit={(e) => { e.preventDefault(); fix.mutate() }} onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); setFixing(null) } }}>
              <Text size="small" weight="plus" className="w-16">#{o.display_id}</Text>
              <div role="radiogroup" aria-label={tt("Paid by", "কীভাবে দিয়েছে")} className="inline-flex gap-1 rounded-lg bg-ui-bg-base p-1">
                {PAYMENTS.map((p) => <button key={p.key} type="button" role="radio" aria-checked={fixing.payment === p.key} onClick={() => setFixing({ ...fixing, payment: p.key })}
                  className={`txt-compact-small-plus rounded-md px-3 py-1 outline-none focus-visible:shadow-borders-focus ${fixing.payment === p.key ? "bg-[#10201A] text-white" : "text-ui-fg-subtle hover:text-ui-fg-base"}`}><T en={p.label} bn={p.bn} /></button>)}
              </div>
              {fixing.payment === "bkash" && <Input autoFocus size="small" maxLength={12} placeholder="TrxID" aria-label={tt("bKash transaction ID", "বিকাশ ট্রানজেকশন আইডি")} className="w-36 font-mono uppercase" value={fixing.trx} onChange={(e) => setFixing({ ...fixing, trx: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "") })} />}
              <Button size="small" type="submit" isLoading={fix.isPending} disabled={fixing.payment === "bkash" && !/^[A-Z0-9]{8,12}$/.test(fixing.trx)}><T en="Save" bn="সেভ" /></Button>
              <Button size="small" type="button" variant="secondary" onClick={() => setFixing(null)}><T en="Cancel" bn="বাতিল" /></Button>
            </form>
          ) : (
            <div key={o.id} className="flex items-center gap-3 px-5 py-2.5 tabular-nums">
              <Link to={`/orders/${o.id}`} className="txt-compact-small-plus w-16 text-ui-fg-interactive hover:text-ui-fg-interactive-hover">#{o.display_id}</Link>
              <Text size="small" className="w-16 text-ui-fg-muted">{new Date(o.created_at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</Text>
              {/* owner: tap the payment badge to correct a sale rung up under the wrong method */}
              {/* a sale paid in two parts or on credit shows each part and cannot be changed here */}
              {owner && paidOneWay(o)
                ? <button type="button" title={tt("Change how this sale was paid", "কীভাবে দিয়েছে তা বদলান")} onClick={() => setFixing({ id: o.id, display_id: o.display_id, payment: o.payment as Fixable, trx: o.transaction_id || "" })} className="rounded-md outline-none focus-visible:shadow-borders-focus"><Badge size="2xsmall">{paidLabel(o)} ✎</Badge></button>
                : <Badge size="2xsmall" color={o.parts?.due ? "orange" : "grey"}>{paidLabel(o)}</Badge>}
              <Text size="small" className="flex-1 truncate text-ui-fg-muted">{[o.transaction_id && `TrxID ${o.transaction_id}`, o.phone].filter(Boolean).join(" · ")}</Text>
              <Text size="small" weight="plus">{taka(o.total)}</Text>
              <Button size="small" variant="transparent" onClick={() => setReturning(`KC${o.display_id}`)}><T en="Return" bn="ফেরত" /></Button>
              <Button size="small" variant="transparent" onClick={() => openPrint("receipt", [o.id])}><T en="Receipt" bn="রসিদ" /></Button>
            </div>
          ))}
        </Container>
      )}
    </div>
  )
}

export const config = defineRouteConfig({ label: "Counter sale", icon: CashSolid })
export default CounterPage
