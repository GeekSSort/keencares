import { defineRouteConfig } from "@medusajs/admin-sdk"
import { CashSolid, Check, GridLayout, ListBullet, MagnifyingGlass } from "@medusajs/icons"
import { Button, Text, toast } from "@medusajs/ui"
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useRef, useState } from "react"
import { AddProduct } from "../../components/add-product"
import { CashClosing } from "../../components/cash-closing"
import { CounterDues } from "../../components/counter-dues"
import { CounterReturn } from "../../components/counter-return"
import { Pager } from "../../components/kc"
import { ScanButton } from "../../components/scan-button"
import { openReceiptPage, ReceiptPopup, receiptNeedsOwnPage } from "./receipt-popup"
import { useScanner } from "../../lib/scanner"
import { play, soundOn } from "../../lib/sound"
import { T, useT } from "../../lib/lang"
import { sdk } from "../../lib/sdk"
import { DoneStep } from "./done-step"
import { PayBar } from "./pay-bar"
import { PaymentStep } from "./payment-step"
import { ProductGrid } from "./product-grid"
import { SaleLines } from "./sale-lines"
import { SaleTotal } from "./sale-total"
import { TodaysSales } from "./todays-sales"
import { Toolbar } from "./toolbar"
import { type Item, type Line, type Summary, type Done, PAYMENTS, SALE_PAYMENTS, type Payment, type Held, HELD_KEY, RECENT_KEY, VIEW_KEY, readRecent, readHeld, STEPS, STEPS_BN, RECEIPT, PAGE, looksLikeBarcode, tap, type Fixable, readSale, writeSale } from "./types"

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
  const [saved] = useState(readSale) // the sale that was on the till when the page was last closed or refreshed
  const [step, setStep] = useState<0 | 1 | 2>(0)
  const [review, setReview] = useState(false) // phones: the bag is a screen of its own, opened from the pay bar
  const [menu, setMenu] = useState(false) // phones: Return / Dues / Close the day / totals sit behind the "…" button
  const [category, setCategory] = useState("")
  const [page, setPage] = useState(0)
  const [typed, setTyped] = useState("")
  const [search, setSearch] = useState("") // a name search in progress; empty shows the category grid
  const [unknown, setUnknown] = useState("") // a scanned barcode no product has yet
  const [lines, setLines] = useState<Line[]>(saved?.lines || [])
  const [payment, setPayment] = useState<Payment>("cash")
  const [received, setReceived] = useState("")
  const [trx, setTrx] = useState("") // bKash transaction ID
  const [discount, setDiscount] = useState(saved?.discount || "") // taka taken off at the till
  // a loyalty voucher issued for this sale (points turned into a code). The points are spent when
  // it is issued, so there is no undo here; a mistake is corrected on the Loyalty page.
  const [promo, setPromo] = useState<{ code: string; taka: number } | null>(saved?.promo || null)
  const [phone, setPhone] = useState(saved?.phone || "")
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
    queryFn: () => sdk.client.fetch<{ items: Item[]; count?: number; more?: boolean }>("/admin/kc/counter/items", {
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
  // the owner can limit what a cashier login may take off (Shop settings > Cashier discount); the server checks it again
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

  // One key per sale attempt, kept while the sale is the same: if the answer is lost (Wi-Fi, a timeout) and Confirm is pressed again, the server
  // returns the sale it already made instead of making a second one (stock taken twice, cash counted twice). A different sale gets a new key.
  const saleKey = useRef<{ sig: string; key: string } | null>(saved?.saleKey || null)
  const sell = useMutation({
    mutationFn: () => {
      const body = { items: lines.map((l) => ({ variant_id: l.variant_id, quantity: l.quantity })), payment, also, phone: phone || null, transaction_id: usesBkash ? trx : null, discount: off || null, promo_code: promo?.code || null }
      const sig = JSON.stringify(body)
      if (saleKey.current?.sig !== sig) saleKey.current = { sig, key: typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `k${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}` }
      writeSale({ lines, phone, discount, promo, saleKey: saleKey.current }) // before asking, so a reload now cannot make a second sale
      return sdk.client.fetch<{ order_id: string; display_id?: number; total: number; parts?: Record<string, number>; warning?: string }>("/admin/kc/counter/sales", {
        method: "POST",
        body: { ...body, sale_key: saleKey.current.key },
      })
    },
    onSuccess: (r) => {
      writeSale(null)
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
  // keep the sale on this computer as it is built; once it is made (step 2) there is nothing left to keep
  useEffect(() => { if (step < 2) writeSale({ lines, phone, discount, promo, saleKey: saleKey.current }) }, [lines, phone, discount, promo, step])
  // a sale brought back after a reload is priced again: the price or the count may have changed since
  useEffect(() => {
    const ids = (saved?.lines || []).map((l) => l.variant_id)
    if (!ids.length) return
    const parts = Array.from({ length: Math.ceil(ids.length / 24) }, (_, i) => ids.slice(i * 24, i * 24 + 24))
    Promise.all(parts.map((p) => sdk.client.fetch<{ items: Item[] }>("/admin/kc/counter/items", { query: { ids: p.join(",") } }))).then((rs) => {
      const now = new Map(rs.flatMap((r) => r.items).map((i) => [i.variant_id, i]))
      setLines((ls) => ls.flatMap((l) => { const i = now.get(l.variant_id); return !i ? [l] : i.available !== null && i.available <= 0 ? [] : [{ ...i, quantity: Math.min(l.quantity, i.available ?? l.quantity) }] }))
    }, () => { /* offline: the prices kept with the sale are used, and the server checks them again */ })
  }, [])
  // the products appear while the name is typed; digits (a barcode) and receipt codes still wait for Enter or the scanner
  const live = useRef(false) // the list on screen came from typing, so emptying the box puts the categories back
  useEffect(() => {
    const text = typed.trim()
    if (!text) { if (live.current) { live.current = false; setSearch("") } return }
    if (text.length < 2 || /^[\d০-৯ ]+$/.test(text) || /^kc-?\d*$/i.test(text)) return
    const later = setTimeout(() => { live.current = true; setUnknown(""); setSearch(text) }, 350)
    return () => clearTimeout(later)
  }, [typed])
  const [receipt, setReceipt] = useState<string | null>(null) // the order whose receipt is up in the popup
  const printReceipt = (id: string) => (receiptNeedsOwnPage(id) ? openReceiptPage(id) : setReceipt(id))
  const nextCustomer = () => {
    setReceipt(null)
    setLines([]); setReceived(""); setTrx(""); setDiscount(""); setPromo(null); setPhone(""); setPayment("cash"); setRest(null); setDone(null); setStep(0); setReview(false); saleKey.current = null; backToGrid()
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
    if (returning || closing || dues || receipt || adding !== null || fixing) return // a panel or a correction is open and has the keyboard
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
    } else if (step === 2 && !inBox && e.key.toLowerCase() === "p" && done) printReceipt(done.order_id)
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
      {receipt && <ReceiptPopup orderId={receipt} onClose={() => setReceipt(null)} />}
      <CounterReturn code={returning} onClose={() => { setReturning(""); backToGrid() }} />
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
        {/* ---------- products (step 1) ---------- */}
        <section className={`overflow-hidden rounded-xl bg-ui-bg-base shadow-elevation-card-rest ${picking ? "" : "pointer-events-none opacity-50 max-lg:hidden"} ${review ? "max-md:hidden" : ""}`} aria-hidden={!picking}>
          {/* scan box and categories stay at the top while the products scroll under them */}
          <div className="sticky top-0 z-10 space-y-2 bg-ui-bg-base px-3 pb-2 pt-3 shadow-[0_1px_0_var(--border-base)] md:space-y-3 md:px-5 md:pb-3 md:pt-4">
            <Toolbar menu={menu} s={s} setClosing={setClosing} setDues={setDues} setMenu={setMenu} setReturning={setReturning} setSoundState={setSoundState} sound={sound} />
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (typed.trim()) scanned(typed.trim()); else if (lines.length) openPayment() }}
              onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); document.querySelector<HTMLButtonElement>("#kc-tiles button:not([disabled])")?.focus() } }}>
              <label className="flex h-12 min-w-0 flex-1 items-center gap-3 rounded-xl bg-ui-bg-field px-4 shadow-borders-base transition-shadow focus-within:shadow-borders-interactive-with-active">
                <MagnifyingGlass className="shrink-0 text-ui-fg-muted" />
                <input ref={scan} value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={tt("Scan a product or a receipt, or type a name", "পণ্য বা রসিদ স্ক্যান করুন, অথবা নাম লিখুন")} aria-label={tt("Scan a product or a receipt, or search for a product", "পণ্য বা রসিদ স্ক্যান করুন, অথবা পণ্য খুঁজুন")} autoComplete="off" tabIndex={picking ? 0 : -1}
                  className="txt-medium h-full min-w-0 flex-1 bg-transparent text-ui-fg-base outline-hidden placeholder:text-ui-fg-muted" />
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

          <ProductGrid add={add} backToGrid={backToGrid} grid={grid} items={items} lines={lines} link={link} picking={picking} search={search} tileKeys={tileKeys} unknown={unknown} view={view} />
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
          <SaleLines lines={lines} picking={picking} setQty={setQty} step={step} />

          <SaleTotal dropHeld={dropHeld} held={held} hold={hold} lines={lines} openPayment={openPayment} resume={resume} setLines={setLines} step={step} total={total} units={units} />

          <PaymentStep also={also} blocked={blocked} cash={cash} change={change} customer={customer} discount={discount} discountOk={discountOk} leavePayment={leavePayment} limit={limit} maxOff={maxOff} off={off} onCredit={onCredit} payable={payable} payment={payment} phone={phone} phoneOk={phoneOk} promo={promo} quick={quick} received={received} redeem={redeem} rest={rest} sell={sell} setDiscount={setDiscount} setPayment={setPayment} setPhone={setPhone} setReceived={setReceived} setRest={setRest} setTrx={setTrx} short={short} step={step} tax={tax} taxInfo={taxInfo} total={total} touch={touch} trx={trx} />

          <DoneStep done={done} nextCustomer={nextCustomer} printReceipt={printReceipt} setReturning={setReturning} step={step} />
        </section>
      </div>

      {/* On a phone the sale sits below the whole product grid. This bar keeps the total in reach: tap the total to review the sale, or Pay. */}
      <PayBar lines={lines} openPayment={openPayment} openReview={openReview} picking={picking} review={review} total={total} units={units} />

      <TodaysSales printReceipt={printReceipt} fix={fix} fixing={fixing} owner={owner} paidLabel={paidLabel} paidOneWay={paidOneWay} review={review} s={s} setFixing={setFixing} setReturning={setReturning} />
    </div>
  )
}

export const config = defineRouteConfig({ label: "Counter sale", icon: CashSolid })
export default CounterPage
