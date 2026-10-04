import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ArrowRightMini, CashSolid, Check, CreditCard, MagnifyingGlass, Minus, Phone, Plus, ShoppingCart, Trash } from "@medusajs/icons"
import { Badge, Button, Container, Input, Label, Skeleton, Text, toast } from "@medusajs/ui"
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useRef, useState } from "react"
import { Link } from "react-router-dom"
import { CashClosing } from "../../components/cash-closing"
import { CounterReturn } from "../../components/counter-return"
import { Empty, LoadError, Pager } from "../../components/kc"
import { openPrint, taka } from "../../lib/kc"
import { sdk } from "../../lib/sdk"

type Item = {
  variant_id: string; product_id: string; title: string; variant_title: string | null; sku: string | null; barcode: string | null
  thumbnail: string | null; price: number; was: number; available: number | null
}
type Line = Item & { quantity: number }
type Summary = { count: number; total: number; by_payment: Record<string, number>; refunds: Record<string, number>; recent: { id: string; display_id: number; created_at: string; total: number; payment: string; transaction_id: string | null; phone: string | null }[] }
type Done = { order_id: string; display_id?: number; total: number; payment: Payment; change: number | null; trx: string; warning?: string }
const PAYMENTS = [{ key: "cash", label: "Cash" }, { key: "bkash", label: "bKash" }, { key: "card", label: "Card" }] as const
type Payment = (typeof PAYMENTS)[number]["key"]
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

/**
 * A USB barcode scanner in "serial port" mode (it does not type like a keyboard). Chrome and Edge can read it
 * directly (Web Serial). The cashier allows the device once with "Connect scanner"; after that the browser
 * remembers it and it reconnects by itself, also when it is unplugged and plugged back in.
 * A scanner in keyboard mode needs none of this: it types into the scan box.
 */
function useScanner(onCode: (code: string) => void) {
  const serial = (navigator as any).serial
  const [on, setOn] = useState(false)
  const handler = useRef(onCode)
  handler.current = onCode
  const port = useRef<any>(null)
  const reader = useRef<any>(null)

  const open = async (p: any) => {
    if (port.current) return
    port.current = p
    try {
      await p.open({ baudRate: 9600 })
      // many scanners stay silent until the computer raises these two lines
      await p.setSignals({ dataTerminalReady: true, requestToSend: true }).catch(() => {})
      setOn(true)
      let text = ""
      let idle: ReturnType<typeof setTimeout> | undefined
      const flush = () => { const c = text.trim(); text = ""; if (c) handler.current(c) }
      const decoder = new TextDecoder()
      reader.current = p.readable.getReader()
      for (;;) {
        const { value, done } = await reader.current.read()
        if (done) break
        clearTimeout(idle)
        text += decoder.decode(value, { stream: true })
        // a scan usually ends with Enter (CR, LF or both)...
        const parts = text.split(/[\r\n]+/)
        text = parts.pop() || ""
        parts.map((c) => c.trim()).filter(Boolean).forEach((c) => handler.current(c))
        // ...but some scanners send only the digits, so a short silence also ends the scan
        if (text) idle = setTimeout(flush, 150)
      }
    } catch { /* unplugged, or the port is open in another tab */ }
    try { reader.current?.releaseLock() } catch { /* already released */ }
    await p.close().catch(() => {})
    reader.current = null
    port.current = null
    setOn(false)
  }

  useEffect(() => {
    if (!serial) return
    const first = () => serial.getPorts().then((ports: any[]) => { if (ports[0]) open(ports[0]) })
    first()
    serial.addEventListener("connect", first)
    return () => { serial.removeEventListener("connect", first); reader.current?.cancel().catch(() => {}) }
  }, [])

  const connect = () => serial.requestPort().then(open).catch(() => {}) // the cashier closed the chooser
  return { supported: !!serial, on, connect }
}

const STEPS = ["Products", "Payment", "Done"] as const
const RECEIPT = /^KC-?\d{1,9}$/i
const PAY_ICON = { cash: CashSolid, bkash: Phone, card: CreditCard } as const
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
  const scan = useRef<HTMLInputElement>(null)
  const [step, setStep] = useState<0 | 1 | 2>(0)
  const [category, setCategory] = useState("")
  const [page, setPage] = useState(0)
  const [typed, setTyped] = useState("")
  const [search, setSearch] = useState("") // a name search in progress; empty shows the category grid
  const [unknown, setUnknown] = useState("") // a scanned barcode no product has yet
  const [lines, setLines] = useState<Line[]>([])
  const [payment, setPayment] = useState<Payment>("cash")
  const [received, setReceived] = useState("")
  const [trx, setTrx] = useState("") // bKash transaction ID
  const [phone, setPhone] = useState("")
  const [done, setDone] = useState<Done | null>(null)
  const [returning, setReturning] = useState("") // the receipt code of a return in progress
  const [closing, setClosing] = useState(false) // the "Close the day" drawer

  const summary = useQuery({ queryKey: ["kc-counter"], queryFn: () => sdk.client.fetch<Summary>("/admin/kc/counter/sales"), refetchInterval: 60_000 })
  const cats = useQuery({
    queryKey: ["kc-counter-cats"],
    queryFn: () => sdk.admin.productCategory.list({ limit: 100, fields: "id,name,rank,parent_category_id" } as any),
  })
  const grid = useQuery({
    queryKey: ["kc-counter-items", category, page, search],
    queryFn: () => sdk.client.fetch<{ items: Item[]; count?: number }>("/admin/kc/counter/items", {
      query: search ? { q: search } : { category_id: category || undefined, offset: page * PAGE, limit: PAGE },
    }),
    placeholderData: keepPreviousData,
  })
  useEffect(() => { if (step === 0) scan.current?.focus() }, [step])
  const tabs = [{ key: "", label: "All" }, ...((cats.data?.product_categories || []) as any[]).filter((c) => !c.parent_category_id).map((c) => ({ key: c.id as string, label: c.name as string }))]

  const add = (item: Item) => {
    if (item.available !== null && item.available <= 0) return toast.error("Out of stock", { description: item.title })
    // never more than what is on the shelf (checked here, not inside the updater, so the message shows once)
    const max = item.available ?? Infinity
    if ((lines.find((l) => l.variant_id === item.variant_id)?.quantity || 0) >= max) return toast.error(`Only ${max} in stock`, { description: item.title, id: `max-${item.variant_id}` })
    setLines((ls) => {
      const at = ls.findIndex((l) => l.variant_id === item.variant_id)
      if (at < 0) return [...ls, { ...item, quantity: 1 }]
      return ls.map((l, i) => (i === at ? { ...l, quantity: Math.min(max, l.quantity + 1) } : l))
    })
  }
  const backToGrid = () => { setTyped(""); setSearch(""); setUnknown(""); scan.current?.focus() }

  // Enter in the scan box: an exact barcode / SKU goes straight into the sale; anything else becomes a name search
  const lookup = useMutation({
    mutationFn: (text: string) => sdk.client.fetch<{ exact: boolean; items: Item[] }>("/admin/kc/counter/items", { query: { q: text } }),
    onSuccess: (r, text) => {
      if (r.exact && r.items.length === 1) { add(r.items[0]); return backToGrid() }
      if (!r.items.length && looksLikeBarcode(text)) { setUnknown(text); setTyped(""); setSearch(""); return }
      setSearch(text)
    },
    onError: (e: any) => toast.error(e.message),
  })
  const link = useMutation({
    mutationFn: (item: Item) => sdk.client.fetch("/admin/kc/counter/barcode", { method: "POST", body: { variant_id: item.variant_id, barcode: unknown } }).then(() => item),
    onSuccess: (item) => {
      toast.success("Barcode saved", { description: `Scanning ${unknown} now finds ${item.title}.` })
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
    if (step !== 0) return toast.info("Finish this sale first", { description: `Scanned ${code}` })
    scanned(code)
  })

  const total = lines.reduce((s, l) => s + l.price * l.quantity, 0)
  const units = lines.reduce((n, l) => n + l.quantity, 0)
  const cash = payment === "cash"
  const change = Math.round((Number(received) - total) * 100) / 100
  const trxOk = /^[A-Z0-9]{8,12}$/.test(trx)
  // the mobile number is the customer's ID: 11 digits starting 01, nothing else is asked
  const phoneOk = /^01[3-9]\d{8}$/.test(phone)
  const customer = useQuery({
    queryKey: ["kc-counter-customer", phone],
    queryFn: () => sdk.client.fetch<{ customer: { name: string | null; orders: number; customer_id: string | null } }>("/admin/kc/counter/customer", { query: { phone } }).then((r) => r.customer),
    enabled: phoneOk,
  })
  // round amounts a customer is likely to hand over: the exact total, then the next 100, 500 and 1,000
  const quick = [...new Set([total, ...[100, 500, 1000].map((n) => Math.ceil(total / n) * n)])].filter((n) => n > 0).slice(0, 4)

  const sell = useMutation({
    mutationFn: () => sdk.client.fetch<{ order_id: string; display_id?: number; total: number; warning?: string }>("/admin/kc/counter/sales", {
      method: "POST",
      body: { items: lines.map((l) => ({ variant_id: l.variant_id, quantity: l.quantity })), payment, phone: phone || null, transaction_id: payment === "bkash" ? trx : null },
    }),
    onSuccess: (r) => {
      setDone({ ...r, total: r.total || total, payment, trx: payment === "bkash" ? trx : "", change: cash && received ? Math.round((Number(received) - (r.total || total)) * 100) / 100 : null })
      setStep(2)
      qc.invalidateQueries({ queryKey: ["kc-counter"] })
      qc.invalidateQueries({ queryKey: ["kc-counter-items"] })
      // the same customer may come back to the till: their order count has just changed
      qc.invalidateQueries({ queryKey: ["kc-counter-customer"] })
    },
    onError: (e: any) => toast.error("Sale not completed", { description: e.message }),
  })
  const nextCustomer = () => {
    setLines([]); setReceived(""); setTrx(""); setPhone(""); setPayment("cash"); setDone(null); setStep(0); backToGrid()
  }
  const setQty = (id: string, quantity: number) =>
    setLines((ls) => ls.flatMap((l) => (l.variant_id !== id ? [l] : quantity < 1 ? [] : [{ ...l, quantity: Math.min(quantity, l.available ?? 999) }])))

  const s = summary.data
  const items = grid.data?.items || []
  const picking = step === 0
  return (
    <div className="kc-pos isolate flex flex-col gap-4">
      <CashClosing open={closing} onClose={() => setClosing(false)} />
      <CounterReturn code={returning} onClose={() => { setReturning(""); backToGrid() }} />
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
        {/* ---------- products (step 1) ---------- */}
        <section className={`overflow-hidden rounded-xl bg-ui-bg-base shadow-elevation-card-rest ${picking ? "" : "pointer-events-none opacity-50"}`} aria-hidden={!picking}>
          {/* scan box and categories stay at the top while the products scroll under them */}
          <div className="sticky top-0 z-10 space-y-3 bg-ui-bg-base px-5 pb-3 pt-4 shadow-[0_1px_0_var(--border-base)]">
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
              <div className="flex items-center gap-3">
                <h1 className="text-[22px] font-semibold leading-none tracking-tight text-ui-fg-base">Counter sale</h1>
                <Button size="small" variant="secondary" onClick={() => setReturning("?")}>Return</Button>
                <Button size="small" variant="secondary" onClick={() => setClosing(true)}>Close the day</Button>
              </div>
              <dl className="flex flex-wrap gap-1.5 tabular-nums">
                {[{ label: "Today", value: s ? `${taka(s.total)} · ${s.count} sale${s.count === 1 ? "" : "s"}` : "…", strong: true }, ...PAYMENTS.map((p) => ({ label: p.label, value: s ? taka(s.by_payment[p.key] || 0) : "…", strong: false })),
                  ...(s && Object.values(s.refunds || {}).some(Boolean) ? [{ label: "Refunds, already taken off", value: taka(Object.values(s.refunds).reduce((a, b) => a + b, 0)), strong: false }] : [])].map((x) => (
                  <div key={x.label} className={`flex items-baseline gap-1.5 rounded-full px-3 py-1 ${x.strong ? "bg-[#BDEB3B] text-[#10201A]" : "bg-ui-bg-subtle text-ui-fg-base"}`}>
                    <dt className="txt-compact-xsmall opacity-70">{x.label}</dt>
                    <dd className="txt-compact-small-plus">{x.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (typed.trim()) scanned(typed.trim()) }}>
              <label className="flex h-12 flex-1 items-center gap-3 rounded-xl bg-ui-bg-field px-4 shadow-borders-base transition-shadow focus-within:shadow-borders-interactive-with-active">
                <MagnifyingGlass className="shrink-0 text-ui-fg-muted" />
                <input ref={scan} value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Scan a product or a receipt, or type a name and press Enter" aria-label="Scan a product or a receipt, or search for a product" autoComplete="off" tabIndex={picking ? 0 : -1}
                  className="txt-medium h-full min-w-0 flex-1 bg-transparent text-ui-fg-base outline-none placeholder:text-ui-fg-muted" />
              </label>
              {(search || typed) && <Button type="button" variant="secondary" className="h-12 rounded-xl px-4" onClick={backToGrid}>Clear</Button>}
              {scanner.supported && (scanner.on
                ? <span role="status" className="txt-compact-small-plus flex h-12 items-center gap-2 rounded-xl bg-ui-tag-green-bg px-4 text-ui-tag-green-text"><span className="h-2 w-2 rounded-full bg-ui-tag-green-icon" />Scanner connected</span>
                : <Button type="button" variant="secondary" className="h-12 rounded-xl px-4" onClick={scanner.connect}>Connect scanner</Button>)}
            </form>
            {unknown ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-ui-tag-orange-bg px-4 py-3">
                <div>
                  <Text size="small" weight="plus">No product has barcode {unknown} yet</Text>
                  <Text size="small">Tap the product it belongs to. The barcode is saved, so the next scan finds it.</Text>
                </div>
                <Button size="small" variant="secondary" onClick={() => setUnknown("")}>Forget this barcode</Button>
              </div>
            ) : search ? (
              <Text size="small" className="text-ui-fg-subtle">Results for "{search}"</Text>
            ) : (
              <div role="tablist" aria-label="Category" className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
                {tabs.map((t) => (
                  <button key={t.key} type="button" role="tab" aria-selected={category === t.key} onClick={() => { setCategory(t.key); setPage(0) }}
                    className={`txt-compact-small-plus h-9 shrink-0 rounded-full px-4 ${tap} ${category === t.key ? "bg-ui-contrast-bg-base text-ui-contrast-fg-primary" : "bg-ui-bg-subtle text-ui-fg-subtle hover:bg-ui-bg-subtle-hover hover:text-ui-fg-base"}`}>
                    {t.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {grid.isError ? (
            <LoadError what="products" onRetry={() => grid.refetch()} />
          ) : grid.isLoading ? (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(128px,1fr))] gap-3 p-5">{Array.from({ length: 12 }, (_, i) => <Skeleton key={i} className="h-56 rounded-xl" />)}</div>
          ) : !items.length ? (
            <Empty title={search ? "No product found" : "No products in this category"} hint={search ? "Check the spelling, or try a shorter word such as the brand." : undefined} />
          ) : (
            <div className={`grid grid-cols-[repeat(auto-fill,minmax(128px,1fr))] gap-3 p-5 ${grid.isPlaceholderData ? "opacity-60" : ""}`}>
              {items.map((item, n) => {
                const inSale = lines.find((l) => l.variant_id === item.variant_id)?.quantity
                const out = item.available !== null && item.available <= 0
                const low = item.available !== null && item.available > 0 && item.available <= LOW
                return (
                  <button key={item.variant_id} type="button" disabled={(out && !unknown) || link.isPending || !picking}
                    aria-label={`${unknown ? "Use this barcode for" : "Add"} ${item.title}, ${taka(item.price)}${item.available === null ? "" : `, ${item.available} in stock`}`}
                    onClick={() => (unknown ? link.mutate(item) : add(item))}
                    className={`group relative flex flex-col overflow-hidden rounded-xl bg-ui-bg-base text-left ${tap} hover:-translate-y-0.5 hover:shadow-elevation-card-hover disabled:translate-y-0 disabled:opacity-55 ${inSale ? "shadow-[0_0_0_2px_#00873F]" : "shadow-borders-base"}`}>
                    {/* the photo sits in a pale well, as on the website; multiply blends its white background into the tint */}
                    <div className="relative aspect-square w-full overflow-hidden" style={{ background: TINTS[n % TINTS.length] }}>
                      {item.thumbnail && <Photo src={item.thumbnail} />}
                      {inSale
                        ? <span className="txt-compact-small-plus absolute right-2 top-2 flex h-7 min-w-7 items-center justify-center rounded-full bg-[#00873F] px-2 tabular-nums text-white">×{inSale}</span>
                        : !out && <span className="absolute bottom-2 right-2 flex h-8 w-8 items-center justify-center rounded-full bg-[#10201A] text-white opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"><Plus /></span>}
                      {out && <span className="txt-compact-xsmall-plus absolute left-2 top-2 rounded-full bg-ui-tag-red-bg px-2 py-0.5 text-ui-tag-red-text">Out of stock</span>}
                    </div>
                    <div className="flex flex-1 flex-col gap-1.5 p-2.5">
                      <p className="txt-compact-xsmall-plus line-clamp-3 min-h-[3.6em] text-ui-fg-base" title={item.title}>{item.title}{item.variant_title ? ` · ${item.variant_title}` : ""}</p>
                      <div className="mt-auto flex items-baseline justify-between gap-2 tabular-nums">
                        <span className="text-[16px] font-semibold leading-none text-ui-fg-base">{taka(item.price)}</span>
                        {/* stock shows only when it has been entered on the Inventory page */}
                        {item.available !== null && !out && (
                          <span className={`txt-compact-xsmall flex items-center gap-1 ${low ? "text-ui-tag-orange-text" : "text-ui-fg-muted"}`}>
                            <span className={`h-1.5 w-1.5 rounded-full ${low ? "bg-ui-tag-orange-icon" : "bg-ui-tag-green-icon"}`} />{item.available} left
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>
          )}
          {!search && <Pager page={page} pageSize={PAGE} count={grid.data?.count ?? 0} onPage={setPage} />}
        </section>

        {/* ---------- the sale: one ticket, three steps ---------- */}
        <section className="flex flex-col overflow-hidden rounded-xl bg-ui-bg-base shadow-elevation-card-rest lg:sticky lg:top-3 lg:max-h-[calc(100dvh-88px)]">
          <ol className="flex items-center gap-1 bg-[#10201A] p-2" aria-label="Steps">
            {STEPS.map((label, i) => (
              <li key={label} aria-current={i === step ? "step" : undefined}
                className={`txt-compact-small-plus flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 ${i === step ? "bg-[#BDEB3B] text-[#10201A]" : i < step ? "text-white" : "text-white/50"}`}>
                <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] tabular-nums ${i === step ? "bg-[#10201A] text-white" : i < step ? "bg-[#00873F] text-white" : "bg-white/15"}`}>{i < step ? <Check /> : i + 1}</span>
                {label}
              </li>
            ))}
          </ol>

          {/* the items stay listed through steps 1 and 2, so the cashier can read the sale back to the customer */}
          {step < 2 && (
            <div className="min-h-28 flex-1 divide-y divide-dashed divide-ui-border-base overflow-y-auto px-5">
              {!lines.length && (
                <div className="flex flex-col items-center gap-2 py-10 text-center">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-ui-bg-subtle text-ui-fg-muted"><ShoppingCart /></span>
                  <Text size="small" weight="plus">No items yet</Text>
                  <Text size="small" className="text-ui-fg-muted">Tap a product or scan a barcode.</Text>
                </div>
              )}
              {lines.map((l) => (
                <div key={l.variant_id} className="flex items-center gap-3 py-3">
                  <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-white shadow-borders-base">{l.thumbnail && <img src={l.thumbnail} alt="" className="h-full w-full object-contain" />}</div>
                  <div className="min-w-0 flex-1">
                    <p className="txt-compact-small-plus line-clamp-2 text-ui-fg-base">{l.title}{l.variant_title ? ` · ${l.variant_title}` : ""}</p>
                    <p className="txt-compact-xsmall tabular-nums text-ui-fg-muted">{picking ? `${taka(l.price)} each` : `${l.quantity} × ${taka(l.price)}`}{picking && l.available !== null && l.quantity >= l.available ? <span className="text-ui-tag-orange-text"> · all {l.available} in stock</span> : null}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className="txt-compact-small-plus tabular-nums text-ui-fg-base">{taka(l.price * l.quantity)}</span>
                    {picking && (
                      <div className="flex items-center rounded-full bg-ui-bg-subtle">
                        <button type="button" aria-label={l.quantity > 1 ? `One fewer ${l.title}` : `Remove ${l.title}`} onClick={() => setQty(l.variant_id, l.quantity - 1)} className={`flex h-8 w-8 items-center justify-center rounded-full hover:bg-ui-bg-subtle-hover ${tap}`}>{l.quantity > 1 ? <Minus /> : <Trash />}</button>
                        <span className="txt-compact-small-plus w-6 text-center tabular-nums">{l.quantity}</span>
                        <button type="button" aria-label={`One more ${l.title}`} disabled={l.available !== null && l.quantity >= l.available} onClick={() => setQty(l.variant_id, l.quantity + 1)} className={`flex h-8 w-8 items-center justify-center rounded-full hover:bg-ui-bg-subtle-hover disabled:opacity-40 ${tap}`}><Plus /></button>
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
                <Text size="small" className="tabular-nums text-ui-fg-subtle">{units ? `${units} item${units === 1 ? "" : "s"}` : "Total"}</Text>
                <p className="text-[40px] font-semibold leading-none tracking-tight tabular-nums text-ui-fg-base">{taka(total)}</p>
              </div>
              <button type="button" disabled={!lines.length} onClick={() => setStep(1)}
                className={`flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-[#00873F] text-[17px] font-semibold text-white hover:bg-[#006E33] disabled:bg-ui-bg-disabled disabled:text-ui-fg-disabled ${tap}`}>
                Take payment <ArrowRightMini />
              </button>
              {!!lines.length && <button type="button" onClick={() => setLines([])} className={`txt-compact-small w-full rounded-md py-1 text-ui-fg-subtle hover:text-ui-fg-base ${tap}`}>Cancel this sale</button>}
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4 border-t border-ui-border-base px-5 py-4">
              <div className="flex items-end justify-between">
                <Text size="small" className="text-ui-fg-subtle">To pay</Text>
                <p className="text-[40px] font-semibold leading-none tracking-tight tabular-nums text-ui-fg-base">{taka(total)}</p>
              </div>
              <div role="radiogroup" aria-label="How are they paying?" className="grid grid-cols-3 gap-2">
                {PAYMENTS.map((p) => {
                  const on = payment === p.key
                  const Icon = PAY_ICON[p.key]
                  return (
                    <button key={p.key} type="button" role="radio" aria-checked={on} onClick={() => setPayment(p.key)}
                      className={`flex flex-col items-center gap-1.5 rounded-xl py-3 ${tap} ${on ? "bg-ui-bg-highlight text-ui-fg-interactive shadow-[0_0_0_2px_#00873F]" : "bg-ui-bg-subtle text-ui-fg-subtle hover:bg-ui-bg-subtle-hover hover:text-ui-fg-base"}`}>
                      <Icon />
                      <span className="txt-compact-small-plus">{p.label}</span>
                    </button>
                  )
                })}
              </div>
              {cash ? (
                <div className="space-y-2">
                  <Label htmlFor="c-received" size="small">Cash received</Label>
                  <input id="c-received" type="number" min={0} inputMode="numeric" autoFocus value={received} onChange={(e) => setReceived(e.target.value)} placeholder={String(total)}
                    className="h-14 w-full rounded-xl bg-ui-bg-field px-4 text-[24px] font-semibold tabular-nums text-ui-fg-base shadow-borders-base outline-none transition-shadow [appearance:textfield] placeholder:font-normal placeholder:text-ui-fg-disabled focus:shadow-borders-interactive-with-active [&::-webkit-inner-spin-button]:appearance-none" />
                  <div className="flex flex-wrap gap-1.5">
                    {quick.map((n) => <button key={n} type="button" onClick={() => setReceived(String(n))} className={`txt-compact-small-plus h-9 rounded-full bg-ui-bg-subtle px-3.5 tabular-nums text-ui-fg-base hover:bg-ui-bg-subtle-hover ${tap}`}>{n === total ? "Exact" : taka(n)}</button>)}
                  </div>
                  {!!received && (
                    <div className={`flex items-center justify-between rounded-xl px-4 py-3 tabular-nums ${change < 0 ? "bg-ui-tag-red-bg" : "bg-[#BDEB3B] text-[#10201A]"}`}>
                      <span className="txt-compact-small-plus">{change < 0 ? "Still to pay" : "Change to give"}</span>
                      <span className="text-[24px] font-semibold leading-none">{taka(Math.abs(change))}</span>
                    </div>
                  )}
                </div>
              ) : payment === "bkash" ? (
                <div className="space-y-2">
                  <Label htmlFor="c-trx" size="small">bKash transaction ID</Label>
                  {/* typed in capitals with no spaces, the way bKash prints it */}
                  <input id="c-trx" autoFocus autoComplete="off" spellCheck={false} placeholder="AGK7X2L9QP" maxLength={12}
                    value={trx} onChange={(e) => setTrx(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
                    className="h-14 w-full rounded-xl bg-ui-bg-field px-4 font-mono text-[20px] font-semibold uppercase tracking-[0.12em] text-ui-fg-base shadow-borders-base outline-none transition-shadow placeholder:font-normal placeholder:text-ui-fg-disabled focus:shadow-borders-interactive-with-active" />
                  <Text size="xsmall" className="text-ui-fg-muted">The TrxID in the customer's bKash message for <span className="txt-compact-xsmall-plus tabular-nums text-ui-fg-base">{taka(total)}</span>. Each ID can pay for one sale only.</Text>
                </div>
              ) : (
                <Text size="small" className="rounded-xl bg-ui-bg-subtle px-4 py-3">Check the card payment of <span className="txt-compact-small-plus tabular-nums">{taka(total)}</span> has gone through before you confirm.</Text>
              )}
              <div className="space-y-1">
                <Label htmlFor="c-phone" size="small">Customer's mobile number (optional)</Label>
                <Input id="c-phone" inputMode="numeric" autoComplete="off" maxLength={11} placeholder="01XXXXXXXXX" className="tabular-nums"
                  value={phone} onChange={(e) => setPhone(e.target.value.replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d))).replace(/\D/g, ""))} />
                <Text size="xsmall" className={`tabular-nums ${phone && !phoneOk ? "text-ui-fg-error" : "text-ui-fg-muted"}`}>
                  {!phone ? "The number is the customer's ID. Leave it empty for a walk-in sale."
                    : !phoneOk ? "A mobile number has 11 digits and starts with 01."
                    : customer.isLoading ? "Looking up this number"
                    : customer.data?.orders ? `Returning customer${customer.data.name ? `: ${customer.data.name}` : ""} · ${customer.data.orders} earlier order${customer.data.orders === 1 ? "" : "s"}`
                    : customer.data?.name ? `Has an account: ${customer.data.name} · first order`
                    : "New customer. This sale will be saved under this number."}
                </Text>
              </div>
              <div className="flex gap-2">
                <button type="button" disabled={sell.isPending} onClick={() => setStep(0)} className={`txt-compact-medium-plus h-14 rounded-xl bg-ui-bg-subtle px-5 text-ui-fg-base hover:bg-ui-bg-subtle-hover ${tap}`}>Back</button>
                <button type="button" disabled={sell.isPending || (cash && !!received && change < 0) || (payment === "bkash" && !trxOk) || (!!phone && !phoneOk)} onClick={() => sell.mutate()}
                  className={`flex h-14 flex-1 items-center justify-center gap-2 rounded-xl bg-[#00873F] text-[17px] font-semibold text-white hover:bg-[#006E33] disabled:bg-ui-bg-disabled disabled:text-ui-fg-disabled ${tap}`}>
                  {sell.isPending ? "Saving the sale" : <>Confirm payment <Check /></>}
                </button>
              </div>
            </div>
          )}

          {step === 2 && done && (
            <div className="space-y-5 px-5 py-8 text-center">
              <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#BDEB3B] text-[#10201A] [&_svg]:h-7 [&_svg]:w-7"><Check /></span>
              <div className="space-y-1">
                <p className="text-[24px] font-semibold leading-none tracking-tight text-ui-fg-base">Sale complete</p>
                <Text size="small" className="tabular-nums text-ui-fg-subtle">{done.display_id ? `Receipt KC-${done.display_id} · ` : ""}{taka(done.total)} by {PAYMENTS.find((p) => p.key === done.payment)?.label}</Text>
                {!!done.trx && <Text size="small" className="font-mono text-ui-fg-subtle">TrxID {done.trx}</Text>}
              </div>
              {done.change !== null && done.change > 0 && (
                <div className="rounded-xl bg-[#10201A] px-4 py-4 tabular-nums text-white">
                  <p className="txt-compact-small text-white/70">Change to give</p>
                  <p className="text-[40px] font-semibold leading-tight text-[#BDEB3B]">{taka(done.change)}</p>
                </div>
              )}
              {done.warning && <Text size="small" className="rounded-xl bg-ui-tag-orange-bg px-4 py-3 text-left">{done.warning}</Text>}
              <div className="space-y-2">
                <button type="button" autoFocus onClick={nextCustomer} className={`flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-[#00873F] text-[17px] font-semibold text-white hover:bg-[#006E33] ${tap}`}>Next customer <ArrowRightMini /></button>
                <button type="button" onClick={() => openPrint("receipt", [done.order_id])} className={`txt-compact-medium-plus h-12 w-full rounded-xl bg-ui-bg-subtle text-ui-fg-base hover:bg-ui-bg-subtle-hover ${tap}`}>Print receipt</button>
              </div>
            </div>
          )}
        </section>
      </div>

      {!!s?.recent.length && (
        <Container className="divide-y p-0">
          <div className="px-5 py-3"><Text size="small" weight="plus">Today's counter sales</Text></div>
          {s.recent.map((o) => (
            <div key={o.id} className="flex items-center gap-3 px-5 py-2.5 tabular-nums">
              <Link to={`/orders/${o.id}`} className="txt-compact-small-plus w-16 text-ui-fg-interactive hover:text-ui-fg-interactive-hover">#{o.display_id}</Link>
              <Text size="small" className="w-16 text-ui-fg-muted">{new Date(o.created_at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</Text>
              <Badge size="2xsmall">{PAYMENTS.find((p) => p.key === o.payment)?.label || o.payment}</Badge>
              <Text size="small" className="flex-1 truncate text-ui-fg-muted">{[o.transaction_id && `TrxID ${o.transaction_id}`, o.phone].filter(Boolean).join(" · ")}</Text>
              <Text size="small" weight="plus">{taka(o.total)}</Text>
              <Button size="small" variant="transparent" onClick={() => setReturning(`KC${o.display_id}`)}>Return</Button>
              <Button size="small" variant="transparent" onClick={() => openPrint("receipt", [o.id])}>Receipt</Button>
            </div>
          ))}
        </Container>
      )}
    </div>
  )
}

export const config = defineRouteConfig({ label: "Counter sale", icon: CashSolid })
export default CounterPage
