import { defineRouteConfig } from "@medusajs/admin-sdk"
import { CurrencyDollar, ExclamationCircle, PencilSquare, ShoppingBag, Trash } from "@medusajs/icons"
import { Badge, Button, Container, FocusModal, IconButton, Input, Label, Text, toast, usePrompt } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useRef, useState } from "react"
import { AddProduct } from "../../components/add-product"
import { ClearFilters, Empty, enterNext, Key, LoadError, Pick, RowsSkeleton } from "../../components/kc"
import { Avatar, Hero, IconChip, StatCard } from "../../components/visual"
import { taka, shortDay as day } from "../../lib/kc"
import { useScanner } from "../../lib/scanner"
import { ScanButton } from "../../components/scan-button"
import { T, useT } from "../../lib/lang"
import { sdk } from "../../lib/sdk"
import { usePhoneStep } from "../../lib/phone-step"
import { numberBox } from "../../lib/number-box.js"
import { DrawerTick } from "../../components/drawer-tick.js"
import { bigPriceChange } from "../../lib/checks.js"
import { useRequestKey } from "../../lib/request-key.js"

type Found = { variant_id: string; title: string; variant_title: string | null; thumbnail: string | null; price: number }
// stocked / costNow: what is on the shelf and what it cost last time (null = not counted / not known yet)
type Line = Found & { quantity: string; cost: string; sell: string; expiry: string; stocked?: number | null; costNow?: number | null }
type Purchase = { id: string; supplier: string; bought_on: string; invoice_no: string | null; items: { title: string; quantity: number; cost: number }[]; total: number; paid: number; note: string | null; tax?: number }
type Data = { month: string; purchases: Purchase[]; total: number; suppliers: string[]; dues: { supplier: string; due: number }[] }
type Paying = "all" | "none" | "part"

const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" })
const whole = (text: string) => { const n = Number(text); return text !== "" && Number.isInteger(n) && n >= 0 ? n : null }
const tap = "outline-hidden transition-[background-color,transform,box-shadow] duration-150 focus-visible:shadow-borders-focus active:scale-[0.98]"
const choice = (on: boolean) => `rounded-xl px-4 py-3 text-left ${tap} ${on ? "border-2 border-ui-tag-green-icon bg-ui-tag-green-bg" : "border-2 border-transparent bg-ui-bg-subtle hover:bg-ui-bg-subtle-hover"}`
const Step = ({ n, title, bn, children }: { n: number; title: string; bn: string; children: React.ReactNode }) => (
  <section className="space-y-3">
    <Text weight="plus" className="flex items-center gap-2"><span className="flex h-8 w-8 items-center justify-center rounded-full bg-ui-bg-interactive text-sm font-semibold text-ui-fg-on-color shadow-elevation-card-rest">{n}</span><T en={title} bn={bn} /></Text>
    {children}
  </section>
)

/** Money owed to one supplier, with a box to record a payment. It comes off their oldest unpaid purchase first. */
function Due({ supplier, due, onPaid }: { supplier: string; due: number; onPaid: () => void }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const [amount, setAmount] = useState("")
  const [drawer, setDrawer] = useState(false)
  const requestKey = useRequestKey(supplier, open, amount, drawer)
  const pay = useMutation({
    mutationFn: (n: number) => sdk.client.fetch("/admin/kc/purchases/pay-supplier", { method: "POST", body: { supplier, amount: n, from_drawer: drawer, request_key: `${requestKey}-${n}` } }),
    onSuccess: (_r, n) => { toast.success(t(`${taka(n)} paid to ${supplier}`, `${supplier}-কে ${taka(n)} দেওয়া হয়েছে`), { description: n < due ? t(`You still owe ${taka(due - n)}.`, `এখনো বাকি ${taka(due - n)}।`) : t("Nothing more is owed.", "আর কোনো বাকি নেই।") }); setOpen(false); setAmount(""); onPaid() },
    onError: (e: any) => toast.error(t("Payment not saved", "টাকা দেওয়া সেভ হয়নি"), { description: e.message }),
  })
  const n = whole(amount)
  return (
    <div className="flex flex-wrap items-center gap-3 px-6 py-3">
      <Avatar name={supplier} /><Text weight="plus" className="min-w-[8rem] flex-1">{supplier}</Text>
      <Text weight="plus" className="tabular-nums text-ui-tag-orange-text">{taka(due)}</Text>
      {!open ? (
        <Button size="small" variant="secondary" onClick={() => setOpen(true)}><T en="Pay" bn="টাকা দিন" /></Button>
      ) : (
        <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (n && n <= due) pay.mutate(n) }}>
          <Input autoFocus size="small" min={1} max={due} step={1} placeholder={t("Amount ৳", "কত ৳")} aria-label={t(`Amount paid to ${supplier}`, `${supplier}-কে কত দিলেন`)} className="w-28 tabular-nums" value={amount} {...numberBox((e) => setAmount(e.target.value))} />
          <Button size="small" type="submit" disabled={!n || n > due} isLoading={pay.isPending}><T en="Save" bn="সেভ" /></Button>
          <Button size="small" type="button" variant="secondary" disabled={pay.isPending} onClick={() => pay.mutate(due)}>{t(`Pay all ${taka(due)}`, `পুরো ${taka(due)} দিন`)}</Button>
          <Button size="small" type="button" variant="transparent" onClick={() => setOpen(false)}><T en="Cancel" bn="বাতিল" /></Button>
          <DrawerTick id={`drawer-${supplier}`} checked={drawer} onChange={setDrawer} />
        </form>
      )}
    </div>
  )
}

/**
 * Stock bought from suppliers. The page itself only shows what matters day to day: who you owe, and what you
 * bought. Recording a delivery is one button, "New purchase", which asks three questions in order: who from,
 * what arrived, how much was paid. Saving adds the quantities to stock, sets each product's cost price
 * (averaged with what is on the shelf) and its selling price if changed.
 */
const PurchasesPage = () => {
  const qc = useQueryClient()
  const t = useT()
  const [month, setMonth] = useState(today().slice(0, 7))
  const [open, setOpen] = useState(false) // the "New purchase" screen
  usePhoneStep(open, t("New purchase", "নতুন কেনা"), () => setOpen(false))
  const [supplier, setSupplier] = useState("")
  const [lines, setLines] = useState<Line[]>([])
  const [q, setQ] = useState("")
  const [paying, setPaying] = useState<Paying>("all")
  const [from, setFrom] = useState("") // list filter: one supplier
  const [unpaid, setUnpaid] = useState("") // list filter: only purchases not fully paid
  const [part, setPart] = useState("")
  const [more, setMore] = useState(false) // date, invoice number and note: rarely needed, so tucked away
  const [extra, setExtra] = useState({ bought_on: today(), invoice_no: "", note: "", tax: "" })
  const [adding, setAdding] = useState<string | null>(null) // a new product being added from this page, with its barcode
  const [drawer, setDrawer] = useState(false) // what was paid came out of the till
  const requestKey = useRequestKey(open, supplier, lines.map((l) => [l.variant_id, l.quantity, l.cost, l.sell]), paying, part, drawer)
  useScanner((code) => { if (open) setQ(code) }) // a scanned pack goes into the product search
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ["kc-purchases", month], queryFn: () => sdk.client.fetch<Data>("/admin/kc/purchases", { query: { month } }) })
  // what is running out, grouped by who it was last bought from; closed until asked for
  const [showBuy, setShowBuy] = useState(false)
  const reorder = useQuery({ queryKey: ["kc-purchases", "reorder"], queryFn: () => sdk.client.fetch<{ count: number; groups: { supplier: string; items: { variant_id: string; title: string; available: number; sold_30: number; suggest: number; last_cost: number | null }[] }[] }>("/admin/kc/purchases/reorder") })
  const copyList = (g: { supplier: string; items: { title: string; suggest: number }[] }) =>
    navigator.clipboard.writeText(`${g.supplier || t("Order", "অর্ডার")}\n${g.items.map((i) => `${i.suggest} × ${i.title}`).join("\n")}`).then(() => toast.success(t("List copied", "লিস্ট কপি হয়েছে"), { description: t("Paste it into a message to the supplier.", "সাপ্লায়ারকে মেসেজে পেস্ট করে পাঠান।") }), () => toast.error(t("Could not copy the list", "লিস্ট কপি হয়নি")))
  const search = useQuery({ queryKey: ["kc-purchase-find", q], queryFn: () => sdk.client.fetch<{ exact?: boolean; items: Found[] }>("/admin/kc/counter/items", { query: { q } }), enabled: open && q.trim().length >= 2 })
  const refresh = () => { for (const key of ["kc-purchases", "kc-stock", "kc-counter-items", "kc-dashboard"]) qc.invalidateQueries({ queryKey: [key] }) }
  const start = () => { setSupplier(""); setLines([]); setQ(""); setPaying("all"); setPart(""); setMore(false); setDrawer(false); setExtra({ bought_on: today(), invoice_no: "", note: "", tax: "" }); setOpen(true) }

  const owed = (data?.dues || []).reduce((s, d) => s + d.due, 0)
  const total = Math.round(lines.reduce((s, l) => s + (Number(l.quantity) || 0) * (Number(l.cost) || 0), 0))
  const pieces = lines.reduce((s, l) => s + (Number(l.quantity) || 0), 0)
  const paid = paying === "all" ? total : paying === "none" ? 0 : whole(part)
  const linesOk = lines.length > 0 && lines.every((l) => (whole(l.quantity) || 0) > 0 && l.cost !== "" && Number(l.cost) >= 0 && (whole(l.sell) || 0) > 0)
  // the one thing still missing, said in plain words next to the Save button
  const missing = !supplier.trim() ? t("Say who you bought from", "কার কাছ থেকে কিনেছেন লিখুন")
    : !lines.length ? t("Add what you bought", "কী কী এসেছে যোগ করুন")
    : !linesOk ? t("Fill in the quantity, cost and selling price of every product", "সব পণ্যের পরিমাণ, কেনা দাম ও বিক্রি দাম লিখুন")
    : paid === null || paid > total ? t("Check the amount you paid", "কত টাকা দিয়েছেন ঠিক করে লিখুন")
    : ""
  const save = useMutation({
    mutationFn: () => sdk.client.fetch("/admin/kc/purchases", { method: "POST", body: {
      from_drawer: drawer && !!paid, request_key: requestKey,
      supplier: supplier.trim(), bought_on: extra.bought_on, invoice_no: extra.invoice_no.trim() || null, paid, note: extra.note.trim() || null, tax: Number(extra.tax) > 0 ? Number(extra.tax) : null,
      // the selling price goes along only when it was changed on the line
      items: lines.map((l) => ({ variant_id: l.variant_id, quantity: Number(l.quantity), cost: Number(l.cost), price: Number(l.sell) !== l.price ? Number(l.sell) : null, expiry: l.expiry || null })),
    } }),
    onSuccess: () => {
      toast.success(t("Purchase saved", "মাল কেনা সেভ হয়েছে"), { description: t(`${pieces} pieces added to stock.${paid !== null && total - paid > 0 ? ` You owe ${supplier.trim()} ${taka(total - paid)}.` : ""}`, `${pieces}টি স্টকে যোগ হয়েছে।${paid !== null && total - paid > 0 ? ` ${supplier.trim()}-এর বাকি ${taka(total - paid)}।` : ""}`) })
      setMonth(extra.bought_on.slice(0, 7)); setOpen(false); refresh()
    },
    onError: (e: any) => toast.error(t("Purchase not saved", "মাল কেনা সেভ হয়নি"), { description: e.message }),
  })
  const pick = (f: Found) => {
    setQ("")
    // a product already on the purchase is not added twice: jump to its quantity instead
    const focusQty = () => setTimeout(() => document.getElementById(`p-qty-${f.variant_id}`)?.focus(), 50)
    if (lines.some((l) => l.variant_id === f.variant_id)) return focusQty()
    setLines((ls) => [...ls, { ...f, quantity: "", cost: "", sell: String(f.price || ""), expiry: "" }])
    focusQty()
    // what is on the shelf and what it cost last time; the cost box starts from that
    sdk.client.fetch<{ stocked: number | null; cost: number | null }>("/admin/kc/purchases/facts", { query: { variant_id: f.variant_id } })
      .then((x) => setLines((ls) => ls.map((l) => (l.variant_id === f.variant_id ? { ...l, stocked: x.stocked, costNow: x.cost, cost: l.cost || (x.cost === null ? "" : String(x.cost)) } : l))))
      .catch(() => {})
  }
  // a scanned barcode (one exact match) goes straight onto the purchase
  const exact = search.data?.exact && search.data.items.length === 1 ? search.data.items[0] : null
  useEffect(() => { if (exact && q.trim()) pick(exact) }, [exact?.variant_id])
  const edit = (id: string, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.variant_id === id ? { ...l, ...patch } : l)))
  // correcting a saved purchase: its details in place, or the whole purchase taken back
  const prompt = usePrompt()
  const [editing, setEditing] = useState<{ id: string; supplier: string; bought_on: string; invoice_no: string; note: string; tax: string } | null>(null)
  const editSave = useMutation({
    mutationFn: () => sdk.client.fetch(`/admin/kc/purchases/${editing!.id}`, { method: "POST", body: { supplier: editing!.supplier.trim(), bought_on: editing!.bought_on, invoice_no: editing!.invoice_no.trim() || null, note: editing!.note.trim() || null, tax: Number(editing!.tax) > 0 ? Number(editing!.tax) : null } }),
    onSuccess: () => { toast.success(t("Purchase corrected", "ঠিক করা হয়েছে")); setEditing(null); refresh() },
    onError: (e: any) => toast.error(t("Not saved", "সেভ হয়নি"), { description: e.message }),
  })
  const removePurchase = useMutation({
    mutationFn: (id: string) => sdk.client.fetch<{ pieces: number }>(`/admin/kc/purchases/${id}`, { method: "DELETE" }),
    onSuccess: (r) => { toast.success(t("Purchase deleted", "মুছে ফেলা হয়েছে"), { description: t(`${r.pieces} pieces were taken back off your stock. Check the cost prices on Inventory.`, `${r.pieces}টি স্টক থেকে কমানো হয়েছে। স্টক পাতায় কেনা দাম দেখে নিন।`) }); refresh() },
    onError: (e: any) => toast.error(t("Could not delete", "মোছা যায়নি"), { description: e.message }),
  })
  const confirmRemove = async (p: Purchase) => {
    if (await prompt({ title: t("Delete this purchase?", "এই কেনা মুছবেন?"), description: t(`${p.supplier} · ${taka(p.total)} on ${day(p.bought_on)}. Its quantities come back off your stock. Use this only for a purchase entered by mistake.`, `${p.supplier} · ${taka(p.total)}, ${day(p.bought_on)}। এর মাল স্টক থেকে কমে যাবে। শুধু ভুল করে তোলা কেনা হলে মুছুন।`), confirmText: t("Delete", "মুছুন"), cancelText: t("Keep", "রাখুন") })) removePurchase.mutate(p.id)
  }
  // a selling price typed far from what it was is checked first: 7900 for 790 would be on the shelf and the website at once
  const asking = useRef(false)
  const saveChecked = async () => {
    if (asking.current || save.isPending) return
    const odd = lines.filter((l) => Number(l.sell) !== l.price && bigPriceChange(l.price, Number(l.sell)))
    asking.current = true
    const yes = !odd.length || await prompt({ title: t("Check the selling price", "বিক্রি দাম দেখে নিন"), description: odd.map((l) => `${l.title}: ${taka(l.price)} → ${taka(Number(l.sell))}`).join(" · "), confirmText: t("Yes, it is right", "হ্যাঁ, ঠিক আছে"), cancelText: t("No, go back", "না, ফিরে যাই") })
    asking.current = false
    if (yes) save.mutate()
  }
  // F2: open a new purchase from the page, save it from inside. Kept in a ref so the listener always sees today's state.
  const f2 = useRef(() => {})
  f2.current = () => { if (adding !== null) return; if (!open) start(); else if (!missing) saveChecked() }
  useEffect(() => {
    const on = (e: KeyboardEvent) => { if (e.key === "F2") { e.preventDefault(); f2.current() } }
    window.addEventListener("keydown", on)
    return () => window.removeEventListener("keydown", on)
  }, [])

  return (
    <div className="flex flex-col gap-3">
      <AddProduct open={adding !== null} barcode={adding || ""} onClose={() => setAdding(null)}
        onAdded={(p) => { refresh(); pick({ variant_id: p.variant_id, title: p.title, variant_title: null, thumbnail: p.thumbnail, price: p.price }) }} />

      <Container className="p-0">
        <Hero icon={<ShoppingBag />} title={t("Purchases", "মাল কেনা")} hint={t("Stock you buy from suppliers. Record a delivery and its stock and cost prices fill in by themselves.", "সাপ্লায়ারের কাছ থেকে কেনা মাল। মাল এলে তুলে রাখুন, স্টক আর কেনা দাম নিজে থেকেই বসে যাবে।")}>
          <Button size="large" variant="secondary" data-kc-fab onClick={start}><T en="New purchase" bn="মাল এসেছে" /> <Key>F2</Key></Button>
        </Hero>
        <div className="grid grid-cols-2 gap-3 px-6 pb-5 md:grid-cols-3 max-md:px-4">
          <StatCard className="col-span-2 md:col-span-1" tone="green" icon={<ShoppingBag />} label={t("Bought this month", "এ মাসে কেনা")} value={data ? taka(data.total) : "–"} hint={t("in the month chosen below", "নিচে বাছা মাসে")} />
          <StatCard tone={owed ? "orange" : "grey"} icon={<CurrencyDollar />} label={t("You owe suppliers", "সাপ্লায়ারের বাকি")} value={taka(owed)} hint={t("still to pay", "এখনো দিতে হবে")} />
          <StatCard tone={reorder.data?.count ? "red" : "grey"} icon={<ExclamationCircle />} label={t("What to buy", "কী কিনতে হবে")} value={reorder.data?.count ?? "–"} hint={t("products out or running low", "পণ্য শেষ বা কমে গেছে")} />
        </div>
      </Container>

      {/* ---------- who you owe ---------- */}
      {!!data?.dues.length && (
        <Container className="divide-y p-0">
          <div className="flex items-baseline justify-between gap-3 px-6 py-3">
            <Text weight="plus" className="flex items-center gap-2"><IconChip tone="orange" size={28}><CurrencyDollar /></IconChip><T en="You owe suppliers" bn="সাপ্লায়ারের বাকি" /></Text>
            <Text weight="plus" className="tabular-nums text-ui-tag-orange-text">{taka(owed)}</Text>
          </div>
          {data.dues.map((d) => <Due key={d.supplier} supplier={d.supplier} due={d.due} onPaid={refresh} />)}
        </Container>
      )}

      {/* ---------- what to buy: out or running low, by supplier ---------- */}
      {!!reorder.data?.count && (
        <Container className="divide-y p-0">
          <button type="button" aria-expanded={showBuy} onClick={() => setShowBuy(!showBuy)} className="flex w-full items-baseline justify-between gap-3 px-6 py-3 text-left outline-hidden hover:bg-ui-bg-base-hover focus-visible:shadow-borders-focus">
            <Text weight="plus" className="flex items-center gap-2"><IconChip tone="red" size={28}><ExclamationCircle /></IconChip><span><T en="What to buy" bn="কী কিনতে হবে" /> <span className="txt-compact-small text-ui-fg-subtle">{t(`· ${reorder.data.count} ${reorder.data.count === 1 ? "product is" : "products are"} out or running low`, `· ${reorder.data.count}টি পণ্য শেষ বা কমে গেছে`)}</span></span></Text>
            <Text size="small" className="text-ui-fg-interactive">{showBuy ? t("Hide", "লুকান") : t("Show", "দেখান")}</Text>
          </button>
          {showBuy && reorder.data.groups.map((g) => (
            <div key={g.supplier} className="px-6 py-3">
              <div className="flex items-center justify-between gap-3">
                <Text size="small" weight="plus">{g.supplier || t("Never bought through Purchases", "এখান থেকে আগে কেনা হয়নি")}</Text>
                <Button size="small" variant="secondary" onClick={() => copyList(g)}><T en="Copy list" bn="লিস্ট কপি" /></Button>
              </div>
              <ul className="mt-1 divide-y divide-dashed divide-ui-border-base">
                {g.items.map((i) => (
                  <li key={i.variant_id} className="flex flex-wrap items-baseline gap-x-4 gap-y-0.5 py-1.5 tabular-nums">
                    <Text size="small" className="min-w-0 flex-1 truncate">{i.title}</Text>
                    <Text size="small" className={i.available <= 0 ? "text-ui-fg-error" : "text-ui-tag-orange-text"}>{i.available <= 0 ? t("none left", "একটিও নেই") : t(`${i.available} left`, `${i.available}টি আছে`)}</Text>
                    <Text size="small" className="w-28 text-ui-fg-subtle">{t(`${i.sold_30} sold in 30 days`, `30 দিনে ${i.sold_30}টি বিক্রি`)}</Text>
                    <Text size="small" className="w-24 text-ui-fg-subtle">{i.last_cost === null ? "" : t(`last ${taka(i.last_cost)}`, `আগে ${taka(i.last_cost)}`)}</Text>
                    <Text size="small" weight="plus" className="w-20 text-right">{t(`buy ${i.suggest}`, `কিনুন ${i.suggest}`)}</Text>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </Container>
      )}

      {/* ---------- what you bought ---------- */}
      <Container className="divide-y p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
          <div>
            <Text size="small" className="text-ui-fg-subtle"><T en="Bought in" bn="যে মাসে কেনা" /></Text>
            <Input type="month" size="small" aria-label={t("Month", "মাস")} max={today().slice(0, 7)} value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Pick label={t("Any supplier", "সব সাপ্লায়ার")} value={from} onChange={setFrom} options={[...new Set((data?.purchases || []).map((p) => p.supplier))].sort().map((s) => ({ value: s, label: s }))} />
            <Pick label={t("Paid or not", "দেওয়া বা বাকি")} value={unpaid} onChange={setUnpaid} options={[{ value: "1", label: t("Still owed only", "শুধু বাকি আছে") }]} />
            <ClearFilters on={!!(from || unpaid)} onClear={() => { setFrom(""); setUnpaid("") }} />
          </div>
        </div>
        {isError ? (
          <LoadError what={t("the purchases", "কেনার তালিকা")} onRetry={() => refetch()} />
        ) : isLoading ? (
          <RowsSkeleton rows={4} />
        ) : !data?.purchases.length ? (
          <Empty title={t("Nothing bought in this month", "এই মাসে কিছু কেনা হয়নি")} hint={t("When a delivery arrives, press New purchase.", "মাল এলে “মাল এসেছে” চাপুন।")}>
            <Button onClick={start}><T en="New purchase" bn="মাল এসেছে" /></Button>
          </Empty>
        ) : (
          data.purchases.filter((p) => (!from || p.supplier === from) && (!unpaid || p.total - p.paid > 0)).map((p) => editing?.id === p.id ? (
            <form key={p.id} className="grid gap-2 bg-ui-bg-subtle px-6 py-3 sm:grid-cols-[minmax(0,1fr)_160px_160px]" onSubmit={(e) => { e.preventDefault(); if (editing.supplier.trim() && editing.bought_on) editSave.mutate() }}
              onKeyDown={(e) => { if (e.key === "Escape") setEditing(null) }}>
              <div className="space-y-1"><Label size="small"><T en="Supplier" bn="সাপ্লায়ার" /></Label><Input autoFocus size="small" maxLength={120} value={editing.supplier} onChange={(e) => setEditing({ ...editing, supplier: e.target.value })} /></div>
              <div className="space-y-1"><Label size="small"><T en="Day it arrived" bn="যেদিন এসেছে" /></Label><Input size="small" type="date" max={today()} value={editing.bought_on} onChange={(e) => setEditing({ ...editing, bought_on: e.target.value })} /></div>
              <div className="space-y-1"><Label size="small"><T en="Their invoice number" bn="তাদের ইনভয়েস নম্বর" /></Label><Input size="small" maxLength={60} value={editing.invoice_no} onChange={(e) => setEditing({ ...editing, invoice_no: e.target.value })} /></div>
              <div className="space-y-1"><Label size="small"><T en="Note" bn="নোট" /></Label><Input size="small" maxLength={200} value={editing.note} onChange={(e) => setEditing({ ...editing, note: e.target.value })} /></div>
              <div className="space-y-1"><Label size="small"><T en="VAT / GST on their invoice (৳)" bn="তাদের ইনভয়েসের ভ্যাট (৳)" /></Label><Input size="small" min={0} step="any" className="tabular-nums" value={editing.tax} {...numberBox((e) => setEditing({ ...editing, tax: e.target.value }), { decimal: true })} /></div>
              <div className="flex items-end gap-2">
                <Button size="small" type="submit" disabled={!editing.supplier.trim() || !editing.bought_on} isLoading={editSave.isPending}><T en="Save" bn="সেভ" /> <Key>Enter</Key></Button>
                <Button size="small" type="button" variant="secondary" onClick={() => setEditing(null)}><T en="Cancel" bn="বাতিল" /></Button>
              </div>
              <Text size="xsmall" className="text-ui-fg-muted sm:col-span-3"><T en="The products and amounts on a saved purchase cannot be changed. If they are wrong, delete the purchase and enter it again." bn="সেভ করা কেনার পণ্য ও টাকার অঙ্ক বদলানো যায় না। ভুল হলে মুছে আবার তুলুন।" /></Text>
            </form>
          ) : (
            <div key={p.id} className="flex flex-wrap items-start gap-x-4 gap-y-1 px-6 py-3">
              <Avatar name={p.supplier} className="mt-0.5" />
              <div className="min-w-[14rem] flex-1">
                <Text size="small" weight="plus">{p.supplier} <Badge size="2xsmall" color="blue" className="tabular-nums">{day(p.bought_on)}</Badge>{p.invoice_no ? <span className="font-normal text-ui-fg-muted">{t(` · invoice ${p.invoice_no}`, ` · ইনভয়েস ${p.invoice_no}`)}</span> : null}</Text>
                <Text size="small" className="text-ui-fg-subtle">{p.items.map((i) => `${i.quantity} × ${i.title}`).join(", ")}</Text>
                {p.note && <Text size="xsmall" className="text-ui-fg-muted">{p.note}</Text>}
              </div>
              <Text size="small" weight="plus" className="w-24 text-right tabular-nums">{taka(p.total)}</Text>
              <div className="w-28 text-right">{p.total - p.paid <= 0 ? <Badge size="2xsmall" color="green"><T en="Paid" bn="শোধ" /></Badge> : <Badge size="2xsmall" color="orange" className="tabular-nums">{t("Owe", "বাকি")} {taka(p.total - p.paid)}</Badge>}</div>
              <div className="flex shrink-0">
                <IconButton size="small" variant="transparent" aria-label={t(`Edit the purchase from ${p.supplier}`, `${p.supplier}-এর কেনা বদলান`)} onClick={() => setEditing({ id: p.id, supplier: p.supplier, bought_on: p.bought_on, invoice_no: p.invoice_no || "", note: p.note || "", tax: p.tax ? String(p.tax) : "" })}><PencilSquare /></IconButton>
                <IconButton size="small" variant="transparent" aria-label={t(`Delete the purchase from ${p.supplier}`, `${p.supplier}-এর কেনা মুছুন`)} onClick={() => confirmRemove(p)}><Trash /></IconButton>
              </div>
            </div>
          ))
        )}
      </Container>

      {/* ---------- New purchase: three questions, top to bottom ---------- */}
      <FocusModal open={open} onOpenChange={(o) => { if (!o && !save.isPending) setOpen(false) }}>
        <FocusModal.Content>
          <FocusModal.Header><FocusModal.Title className="txt-compact-medium-plus"><T en="New purchase" bn="মাল এসেছে" /></FocusModal.Title></FocusModal.Header>
          <FocusModal.Body className="overflow-y-auto">
            <div className="mx-auto flex w-full max-w-[980px] flex-col gap-8 px-5 py-8">
              <Step n={1} title="Who did you buy from?" bn="কার কাছ থেকে?">
                {!!data?.suppliers.length && (
                  <div className="flex flex-wrap gap-2">
                    {data.suppliers.map((s) => <button key={s} type="button" aria-pressed={supplier === s} onClick={() => setSupplier(s)} className={`txt-compact-small-plus h-10 rounded-full px-4 ${tap} ${supplier === s ? "bg-ui-bg-interactive text-ui-fg-on-color" : "bg-ui-tag-purple-bg text-ui-tag-purple-text hover:bg-ui-bg-subtle-hover"}`}>{s}</button>)}
                  </div>
                )}
                <Input id="p-supplier" autoFocus autoComplete="off" maxLength={120} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); document.getElementById("p-find")?.focus() } }} placeholder={data?.suppliers.length ? t("Or type a new supplier's name", "অথবা নতুন সাপ্লায়ারের নাম লিখুন") : t("Supplier's name", "সাপ্লায়ারের নাম")} aria-label={t("Supplier", "সাপ্লায়ার")} className="max-w-[420px]" value={supplier} onChange={(e) => setSupplier(e.target.value)} />
              </Step>

              <Step n={2} title="What did you buy?" bn="কী কী এসেছে?">
                <div className="relative flex max-w-[520px] items-center gap-2">
                  <div className="min-w-0 flex-1">
                  <Input id="p-find" type="search" autoComplete="off" placeholder={t("Scan the barcode, or type the product's name", "বারকোড স্ক্যান করুন, অথবা পণ্যের নাম লিখুন")} aria-label={t("Add a product", "পণ্য যোগ করুন")} value={q} onChange={(e) => setQ(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter" && search.data?.items[0]) { e.preventDefault(); pick(search.data.items[0]) } }} />
                  </div>
                  <ScanButton onCode={(code) => setQ(code)} />
                  {q.trim().length >= 2 && (
                    <div className="absolute z-10 mt-1 max-h-72 w-full overflow-y-auto rounded-lg bg-ui-bg-base shadow-elevation-flyout">
                      {search.isLoading ? <Text size="small" className="px-3 py-2 text-ui-fg-muted"><T en="Searching" bn="খোঁজা হচ্ছে" /></Text>
                        : !search.data?.items.length ? (
                          <div className="flex items-center justify-between gap-3 px-3 py-2">
                            <Text size="small" className="text-ui-fg-muted"><T en="No product found" bn="কোনো পণ্য পাওয়া যায়নি" /></Text>
                            {/* a new product in the delivery: add it here and it goes straight onto the purchase */}
                            <Button size="small" variant="secondary" onClick={() => { setAdding(/\d{4,}/.test(q) && !/\s/.test(q.trim()) ? q.trim() : ""); setQ("") }}><T en="Add as a new product" bn="নতুন পণ্য হিসেবে যোগ করুন" /></Button>
                          </div>
                        ) : search.data.items.slice(0, 12).map((f) => (
                          <button key={f.variant_id} type="button" onClick={() => pick(f)} className="flex w-full items-center gap-3 px-3 py-2 text-left outline-hidden hover:bg-ui-bg-base-hover focus-visible:bg-ui-bg-base-hover">
                            {f.thumbnail ? <img src={f.thumbnail} alt="" className="h-8 w-8 shrink-0 rounded-md bg-white object-contain" /> : <span className="h-8 w-8 shrink-0 rounded-md bg-ui-bg-subtle" />}
                            <span className="txt-compact-small line-clamp-2">{f.title}{f.variant_title ? ` · ${f.variant_title}` : ""}</span>
                          </button>
                        ))}
                    </div>
                  )}
                </div>
                {!!lines.length && (
                  <div>
                    <div className="txt-compact-xsmall-plus hidden items-center gap-3 border-b border-ui-border-base pb-2 text-ui-fg-muted md:flex">
                      <span className="flex-1 pl-[52px]"><T en="Product" bn="পণ্য" /></span><span className="w-24"><T en="How many" bn="কয়টি" /></span><span className="w-28"><T en="Cost each (৳)" bn="কেনা দাম (৳)" /></span><span className="w-28"><T en="Sell at (৳)" bn="বিক্রি দাম (৳)" /></span><span className="w-36"><T en="Expiry on pack" bn="প্যাকেটের মেয়াদ" /></span><span className="w-24 text-right"><T en="Total" bn="মোট" /></span><span className="w-7" />
                    </div>
                    <div className="divide-y divide-dashed divide-ui-border-base">
                      {lines.map((l) => {
                        const cost = l.cost === "" ? null : Number(l.cost)
                        const sell = Number(l.sell) || 0
                        const gain = cost === null ? null : sell - cost
                        return (
                          <div key={l.variant_id} className="flex flex-wrap items-center gap-3 py-2.5" onKeyDown={(e) => enterNext(e, () => document.getElementById("p-find")?.focus())}>
                            {l.thumbnail ? <img src={l.thumbnail} alt="" className="h-10 w-10 shrink-0 rounded-md border border-ui-border-base bg-white object-contain" /> : <span className="h-10 w-10 shrink-0 rounded-md bg-ui-bg-subtle" />}
                            <div className="min-w-[12rem] flex-1">
                              <Text size="small" weight="plus" className="line-clamp-2">{l.title}{l.variant_title ? ` · ${l.variant_title}` : ""}</Text>
                              {/* what the owner needs to judge the buying price: stock, last cost, and the profit it leaves */}
                              <Text size="xsmall" className="tabular-nums text-ui-fg-muted">
                                {l.stocked === undefined ? "" : l.stocked === null ? t("Not counted yet", "গোনা হয়নি") : t(`${l.stocked} in stock now`, `এখন স্টকে ${l.stocked}টি`)}
                                {gain !== null && gain >= 0 && sell > 0 ? <span className="text-ui-fg-subtle">{t(` · ${taka(gain)} profit each`, ` · প্রতিটিতে লাভ ${taka(gain)}`)}</span> : null}
                                {gain !== null && gain < 0 ? <span className="text-ui-fg-error">{t(` · costs ${taka(-gain)} more than it sells for`, ` · বিক্রি দামের চেয়ে কেনা দাম ${taka(-gain)} বেশি`)}</span> : null}
                              </Text>
                            </div>
                            <Input id={`p-qty-${l.variant_id}`} min={1} step={1} size="small" placeholder={t("How many", "কয়টি")} aria-label={t(`Quantity bought: ${l.title}`, `কয়টি কেনা: ${l.title}`)} className="w-24 tabular-nums" value={l.quantity} {...numberBox((e) => edit(l.variant_id, { quantity: e.target.value }))} />
                            <Input min={0} step="any" size="small" placeholder={t("Cost each", "কেনা দাম")} aria-label={t(`Cost of one unit in taka: ${l.title}`, `একটির কেনা দাম (টাকা): ${l.title}`)} className="w-28 tabular-nums" value={l.cost} {...numberBox((e) => edit(l.variant_id, { cost: e.target.value }), { decimal: true })} />
                            <Input min={1} step={1} size="small" placeholder={t("Sell at", "বিক্রি দাম")} aria-label={t(`Selling price in taka: ${l.title}`, `বিক্রি দাম (টাকা): ${l.title}`)} className="w-28 tabular-nums" value={l.sell} {...numberBox((e) => edit(l.variant_id, { sell: e.target.value }))} />
                            <Input type="month" size="small" aria-label={t(`Expiry month on the pack: ${l.title}`, `প্যাকেটে লেখা মেয়াদের মাস: ${l.title}`)} className="w-36" value={l.expiry} onChange={(e) => edit(l.variant_id, { expiry: e.target.value })} />
                            <Text size="small" weight="plus" className="w-24 text-right tabular-nums">{taka((Number(l.quantity) || 0) * (Number(l.cost) || 0))}</Text>
                            <IconButton size="small" variant="transparent" aria-label={t(`Remove ${l.title}`, `${l.title} বাদ দিন`)} onClick={() => setLines((ls) => ls.filter((x) => x.variant_id !== l.variant_id))}><Trash /></IconButton>
                          </div>
                        )
                      })}
                    </div>
                    <div className="flex justify-end border-t border-ui-border-base pt-3"><Text weight="plus" className="tabular-nums">{t("Total", "মোট")} {taka(total)}</Text></div>
                  </div>
                )}
              </Step>

              <Step n={3} title="How much have you paid?" bn="কত টাকা দিয়েছেন?">
                <div role="radiogroup" aria-label={t("How much was paid", "কত টাকা দেওয়া হয়েছে")} className="grid gap-2 sm:grid-cols-3">
                  <button type="button" role="radio" aria-checked={paying === "all"} onClick={() => setPaying("all")} className={choice(paying === "all")}>
                    <span className="txt-compact-medium-plus block text-ui-fg-base"><T en="All of it" bn="পুরোটা" /></span><span className="txt-compact-small tabular-nums text-ui-fg-subtle">{t(`${taka(total)} paid, nothing owed`, `${taka(total)} দেওয়া, বাকি নেই`)}</span>
                  </button>
                  <button type="button" role="radio" aria-checked={paying === "none"} onClick={() => setPaying("none")} className={choice(paying === "none")}>
                    <span className="txt-compact-medium-plus block text-ui-fg-base"><T en="Nothing yet" bn="বাকি" /></span><span className="txt-compact-small tabular-nums text-ui-fg-subtle">{t(`You will owe ${taka(total)}`, `বাকি থাকবে ${taka(total)}`)}</span>
                  </button>
                  <button type="button" role="radio" aria-checked={paying === "part"} onClick={() => { setPaying("part"); setTimeout(() => document.getElementById("p-paid")?.focus(), 30) }} className={choice(paying === "part")}>
                    <span className="txt-compact-medium-plus block text-ui-fg-base"><T en="Part of it" bn="কিছু" /></span><span className="txt-compact-small text-ui-fg-subtle"><T en="Type the amount" bn="কত দিলেন লিখুন" /></span>
                  </button>
                </div>
                {paying === "part" && (
                  <div className="flex flex-wrap items-center gap-3">
                    <Input id="p-paid" min={0} max={total} step={1} placeholder={t("Paid ৳", "দিলাম ৳")} aria-label={t("Amount paid in taka", "কত টাকা দেওয়া হয়েছে")} className="w-40 tabular-nums" value={part} {...numberBox((e) => setPart(e.target.value))} />
                    {paid !== null && paid <= total && <Text size="small" className="tabular-nums text-ui-fg-subtle">{t(`You will owe ${taka(total - paid)}`, `বাকি থাকবে ${taka(total - paid)}`)}</Text>}
                    {paid !== null && paid > total && <Text size="small" className="text-ui-fg-error"><T en="That is more than the total." bn="এটা মোটের চেয়ে বেশি।" /></Text>}
                  </div>
                )}
                {paying !== "none" && <DrawerTick id="p-drawer" checked={drawer} onChange={setDrawer} />}
              </Step>

              {!more ? (
                <Text size="small" className="text-ui-fg-subtle"><T en="Dated today." bn="আজকের তারিখে।" /> <button type="button" className="text-ui-fg-interactive outline-hidden hover:underline focus-visible:underline" onClick={() => setMore(true)}><T en="Another day, an invoice number, the VAT on their invoice, or a note" bn="অন্য দিন, ইনভয়েস নম্বর, ভ্যাট বা নোট দিন" /></button></Text>
              ) : (
                <div className="grid gap-3 sm:grid-cols-[160px_180px_180px_minmax(0,1fr)]">
                  <div className="space-y-1"><Label htmlFor="p-date" size="small"><T en="Day it arrived" bn="যেদিন এসেছে" /></Label><Input id="p-date" type="date" max={today()} value={extra.bought_on} onChange={(e) => setExtra({ ...extra, bought_on: e.target.value })} /></div>
                  <div className="space-y-1"><Label htmlFor="p-inv" size="small"><T en="Their invoice number" bn="তাদের ইনভয়েস নম্বর" /></Label><Input id="p-inv" maxLength={60} value={extra.invoice_no} onChange={(e) => setExtra({ ...extra, invoice_no: e.target.value })} /></div>
                  <div className="space-y-1"><Label htmlFor="p-tax" size="small"><T en="VAT / GST on their invoice (৳)" bn="তাদের ইনভয়েসের ভ্যাট (৳)" /></Label><Input id="p-tax" min={0} step="any" placeholder="0" className="tabular-nums" value={extra.tax} {...numberBox((e) => setExtra({ ...extra, tax: e.target.value }), { decimal: true })} /></div>
                  <div className="space-y-1"><Label htmlFor="p-note" size="small"><T en="Note" bn="নোট" /></Label><Input id="p-note" maxLength={200} value={extra.note} onChange={(e) => setExtra({ ...extra, note: e.target.value })} /></div>
                </div>
              )}
            </div>
          </FocusModal.Body>
          <FocusModal.Footer>
            <Text size="small" className={`mr-auto tabular-nums ${missing ? "text-ui-tag-orange-text" : "text-ui-fg-subtle"}`}>{missing || t(`${lines.length} product${lines.length === 1 ? "" : "s"} · ${pieces} pieces · ${taka(total)}`, `${lines.length}টি পণ্য · ${pieces} পিস · ${taka(total)}`)}</Text>
            <Button variant="secondary" disabled={save.isPending} onClick={() => setOpen(false)}><T en="Cancel" bn="বাতিল" /></Button>
            <Button disabled={!!missing} isLoading={save.isPending} onClick={saveChecked}><T en="Save purchase" bn="সেভ" /> <Key>F2</Key></Button>
          </FocusModal.Footer>
        </FocusModal.Content>
      </FocusModal>
    </div>
  )
}

export const config = defineRouteConfig({ label: "Purchases", icon: ShoppingBag })
export default PurchasesPage
