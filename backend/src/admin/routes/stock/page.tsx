import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ArchiveBox, Check, ExclamationCircle, LightBulb, Minus, PencilSquare, Plus, XCircle } from "@medusajs/icons"
import { Badge, Button, Container, Input, Switch, Table, Text, toast, usePrompt } from "@medusajs/ui"
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useState, useRef } from "react"
import type { JSX } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { AddProduct } from "../../components/add-product"
import { ClearFilters, Empty, LoadError, Pager, Pick, RowsSkeleton } from "../../components/kc"
import { Callout, Hero, StatCard, type Tone } from "../../components/visual"
import { taka } from "../../lib/kc"
import { T, useT } from "../../lib/lang"
import { useScanner } from "../../lib/scanner"
import { ScanButton } from "../../components/scan-button"
import { sdk } from "../../lib/sdk"
import { numberBox } from "../../lib/number-box.js"
import { bigPriceChange } from "../../lib/checks.js"
import { useRequestKey } from "../../lib/request-key.js"
import { GoogleGaps, GoogleSummary } from "./google-gaps.js"

type Status = "in" | "low" | "out" | "uncounted"
type Row = {
  variant_id: string; product_id: string; title: string; variant_title: string | null; sku: string | null; barcode: string | null
  thumbnail: string | null; page_done: number; page_total: number; status: Status; stocked: number | null; reserved: number; available: number | null; cost: number | null; price: number | null; was: number | null; expiry: string | null; on_website: boolean
  // the expiry dates still on the shelf, soonest first (dated deliveries, oldest sold first)
  batches: { expiry: string; quantity: number }[]
  /** what it still lacks for Google; filled only while the "Not ready for Google" filter is on */
  google: string[]
}
type Data = { items: Row[]; count: number; counts: Record<"all" | Status, number>; google?: { ready: number; total: number } }
const FILTERS = [
  { key: "all", label: "All products", bn: "সব পণ্য" }, { key: "low", label: "Running low", bn: "কমে গেছে" },
  { key: "out", label: "Out of stock", bn: "স্টক শেষ" }, { key: "uncounted", label: "No quantity yet", bn: "গোনা হয়নি" },
] as const
type Filter = (typeof FILTERS)[number]["key"]
const LOOK: Record<Filter, { tone: Tone; icon: JSX.Element; hint: string; bn: string }> = {
  all: { tone: "green", icon: <ArchiveBox />, hint: "products in the shop", bn: "দোকানের পণ্য" },
  low: { tone: "orange", icon: <ExclamationCircle />, hint: "5 or fewer left", bn: "৫টি বা কম বাকি" },
  out: { tone: "red", icon: <XCircle />, hint: "cannot be sold", bn: "বিক্রি করা যাবে না" },
  uncounted: { tone: "purple", icon: <PencilSquare />, hint: "count them to track", bn: "গুনে নিন" },
}
// one word per state; the number itself is in the Quantity column, so the badge never repeats it
const STATUS: Record<Status, { color: "green" | "orange" | "red" | "grey"; label: string; bn: string }> = {
  in: { color: "green", label: "In stock", bn: "স্টকে আছে" },
  low: { color: "orange", label: "Running low", bn: "কমে গেছে" },
  out: { color: "red", label: "Out of stock", bn: "স্টক শেষ" },
  uncounted: { color: "grey", label: "No quantity yet", bn: "গোনা হয়নি" },
}
const REASONS = [{ key: "damaged", label: "Damaged", bn: "নষ্ট" }, { key: "expired", label: "Expired", bn: "মেয়াদ শেষ" }, { key: "lost", label: "Lost / missing", bn: "হারিয়ে গেছে" }, { key: "own_use", label: "Used in the shop", bn: "দোকানে ব্যবহার" }, { key: "other", label: "Other", bn: "অন্য" }] as const
const LABEL_SIZES = ["38x25", "50x30"] as const
const mmYYYY = (ym: string) => `${ym.slice(5, 7)}/${ym.slice(0, 4)}`
const daysTo = (ym: string) => Math.round((Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0) - Date.now()) / 86_400_000)
const small = "txt-compact-xsmall rounded text-ui-fg-interactive outline-hidden hover:text-ui-fg-interactive-hover focus-visible:shadow-borders-focus disabled:text-ui-fg-disabled"
const PAGE = 50
const step = "flex h-8 w-8 items-center justify-center text-ui-fg-subtle outline-hidden transition-colors hover:bg-ui-bg-base-hover hover:text-ui-fg-base focus-visible:shadow-borders-focus disabled:opacity-40"

/** One product. The quantity saves by itself: on Enter, on leaving the box, or on − / +. There is no Save button to find. */
/** A tick beside a box once it saved. Icon-sized, so the columns stay narrow enough for a laptop screen. */
const SaveMark = ({ pending, saved }: { pending: boolean; saved: boolean }) => (
  <span className="flex w-4 shrink-0 items-center justify-center" aria-live="polite">
    {pending ? <><span aria-hidden className="h-1.5 w-1.5 rounded-full bg-ui-fg-muted motion-safe:animate-pulse" /><span className="sr-only"><T en="Saving" bn="সেভ হচ্ছে" /></span></>
      : saved ? <><Check aria-hidden className="text-ui-fg-interactive" /><span className="sr-only"><T en="Saved" bn="সেভ" /></span></> : null}
  </span>
)

function StockRow({ row, onSaved, onEdit, startOpen = false }: { row: Row; onSaved: () => void; onEdit: () => void; startOpen?: boolean }) {
  // a phone shows the count and the selling price; cost, old price, write-off and labels open on a tap
  const [more, setMore] = useState<boolean | null>(null)
  // a product selling below its cost opens by itself: the warning is in the cost cell
  const open = more ?? (startOpen || (row.cost !== null && row.price !== null && row.price < row.cost))
  const t = useT()
  const [value, setValue] = useState(row.stocked === null ? "" : String(row.stocked))
  const [justSaved, setJustSaved] = useState(false)
  // show the server's number again whenever it changes (a sale elsewhere, or after saving)
  useEffect(() => setValue(row.stocked === null ? "" : String(row.stocked)), [row.stocked])
  const save = useMutation({
    mutationFn: (quantity: number) => sdk.client.fetch("/admin/kc/counter/stock", { method: "POST", body: { variant_id: row.variant_id, quantity } }),
    onSuccess: () => { setJustSaved(true); setTimeout(() => setJustSaved(false), 2000); onSaved() },
    onError: (e: any) => { toast.error(t("Quantity not saved", "পরিমাণ সেভ হয়নি"), { description: e.message }); setValue(row.stocked === null ? "" : String(row.stocked)) },
  })
  const commit = (text: string) => {
    const n = Number(text)
    if (text === "" || n === row.stocked) return
    // a negative or fractional count is not saved: say so and show the saved number again
    if (!Number.isInteger(n) || n < 0) { toast.error(t("Enter a whole number, 0 or more", "পুরো সংখ্যা লিখুন, 0 বা তার বেশি"), { description: row.title }); return setValue(row.stocked === null ? "" : String(row.stocked)) }
    save.mutate(n)
  }
  const bump = (by: number) => { const n = Math.max(0, (Number(value) || 0) + by); setValue(String(n)); commit(String(n)) }
  // the cost price saves the same way: on Enter or on leaving the box; an empty box clears it
  const [cost, setCost] = useState(row.cost === null ? "" : String(row.cost))
  const [costSaved, setCostSaved] = useState(false)
  useEffect(() => setCost(row.cost === null ? "" : String(row.cost)), [row.cost])
  const saveCost = useMutation({
    mutationFn: (value: number | null) => sdk.client.fetch("/admin/kc/counter/cost", { method: "POST", body: { variant_id: row.variant_id, cost: value } }),
    onSuccess: () => { setCostSaved(true); setTimeout(() => setCostSaved(false), 2000); onSaved() },
    onError: (e: any) => { toast.error(t("Cost price not saved", "কেনা দাম সেভ হয়নি"), { description: e.message }); setCost(row.cost === null ? "" : String(row.cost)) },
  })
  const commitCost = (text: string) => {
    const n = text === "" ? null : Number(text)
    if (n === row.cost) return
    if (n !== null && !(n >= 0)) { toast.error(t("The cost price cannot be below 0", "কেনা দাম 0-এর কম হয় না"), { description: row.title }); return setCost(row.cost === null ? "" : String(row.cost)) }
    saveCost.mutate(n)
  }
  // the selling price: what the customer pays, on the website and at the till
  const [price, setPrice] = useState(row.price === null ? "" : String(row.price))
  const [priceSaved, setPriceSaved] = useState(false)
  useEffect(() => setPrice(row.price === null ? "" : String(row.price)), [row.price])
  const savePrice = useMutation({
    mutationFn: (value: number) => sdk.client.fetch("/admin/kc/counter/price", { method: "POST", body: { variant_id: row.variant_id, price: value } }),
    onSuccess: () => { setPriceSaved(true); setTimeout(() => setPriceSaved(false), 2000); onSaved() },
    onError: (e: any) => { toast.error(t("Selling price not saved", "বিক্রি দাম সেভ হয়নি"), { description: e.message }); setPrice(row.price === null ? "" : String(row.price)) },
  })
  const commitPrice = (text: string) => {
    const n = Number(text)
    if (text === "" || n === row.price) return setPrice(row.price === null ? "" : String(row.price))
    if (!Number.isInteger(n) || n < 1) { toast.error(t("The selling price is whole taka, 1 or more", "বিক্রি দাম পুরো টাকায় লিখুন, 1 বা তার বেশি"), { description: row.title }); return setPrice(row.price === null ? "" : String(row.price)) }
    askThenSave(n)
  }
  // a price far from the old one is asked about first. The box also saves on leaving it, and the question takes the cursor away,
  // so a second call while asking is ignored.
  const prompt = usePrompt()
  const asking = useRef(false)
  const askThenSave = async (n: number) => {
    if (asking.current) return
    asking.current = true
    const yes = !bigPriceChange(row.price, n) || await prompt({ title: t("Is this price right?", "দামটা কি ঠিক?"), description: `${row.title}: ${taka(row.price!)} → ${taka(n)}`, confirmText: t("Yes, save", "হ্যাঁ, সেভ করুন"), cancelText: t("No", "না") })
    asking.current = false
    if (yes) savePrice.mutate(n)
    else setPrice(row.price === null ? "" : String(row.price))
  }
  // the old price: the higher, crossed-out price the website shows beside the selling price
  const [was, setWas] = useState(row.was === null ? "" : String(row.was))
  useEffect(() => setWas(row.was === null ? "" : String(row.was)), [row.was])
  const saveWas = useMutation({
    mutationFn: (value: number) => sdk.client.fetch("/admin/kc/counter/price", { method: "POST", body: { variant_id: row.variant_id, was: value } }),
    onSuccess: () => { toast.success(t("Old price saved", "আগের দাম সেভ হয়েছে"), { description: row.title }); onSaved() },
    onError: (e: any) => { toast.error(t("Old price not saved", "আগের দাম সেভ হয়নি"), { description: e.message }); setWas(row.was === null ? "" : String(row.was)) },
  })
  const commitWas = (text: string) => {
    const n = Number(text)
    if (text === "" || n === row.was) return setWas(row.was === null ? "" : String(row.was))
    if (!Number.isInteger(n) || n <= Number(row.price)) { toast.error(t("The old price must be higher than the selling price", "আগের দাম বিক্রি দামের চেয়ে বেশি হতে হবে"), { description: row.title }); return setWas(row.was === null ? "" : String(row.was)) }
    saveWas.mutate(n)
  }
  // the expiry month printed on the pack; the dashboard warns from it
  const [expiry, setExpiry] = useState(row.expiry || "")
  useEffect(() => setExpiry(row.expiry || ""), [row.expiry])
  const [addingExpiry, setAddingExpiry] = useState(false)
  const saveExpiry = useMutation({
    mutationFn: (value: string | null) => sdk.client.fetch("/admin/kc/counter/expiry", { method: "POST", body: { product_id: row.product_id, expiry: value } }),
    onSuccess: () => { toast.success(expiry ? t("Expiry date saved", "মেয়াদ সেভ হয়েছে") : t("Expiry date removed", "মেয়াদ মুছে দেওয়া হয়েছে"), { description: row.title }); onSaved() },
    onError: (e: any) => { toast.error(t("Expiry date not saved", "মেয়াদ সেভ হয়নি"), { description: e.message }); setExpiry(row.expiry || "") },
  })
  // the date that matters is the soonest one still on the shelf, which can be an older delivery than the newest
  const soonest = row.batches[0]?.expiry || row.expiry
  const daysLeft = soonest ? daysTo(soonest) : null
  // pieces that will never be sold (broken, expired, missing): taken off the shelf and counted as a loss
  const [mode, setMode] = useState<null | "off" | "labels">(null)
  const [offN, setOffN] = useState("")
  const [reason, setReason] = useState<(typeof REASONS)[number]["key"]>("damaged")
  const offOk = Number.isInteger(Number(offN)) && Number(offN) >= 1 && Number(offN) <= (row.stocked || 0)
  const requestKey = useRequestKey(row.variant_id, mode, offN, reason)
  const writeOff = useMutation({
    mutationFn: () => sdk.client.fetch<{ writeoff: { loss: number } }>("/admin/kc/writeoffs", { method: "POST", body: { variant_id: row.variant_id, quantity: Number(offN), reason, request_key: requestKey } }),
    onSuccess: (r) => { toast.success(t(`${offN} written off`, `${offN}টি স্টক থেকে বাদ গেল`), { description: `${row.title} · ${t("loss", "লোকসান")} ${taka(r.writeoff.loss)}` }); setMode(null); setOffN(""); onSaved() },
    onError: (e: any) => toast.error(t("Not written off", "বাদ দেওয়া যায়নি"), { description: e.message }),
  })
  // barcode labels to stick on the product; a product with no barcode is given a shop barcode on the first print
  const [labelN, setLabelN] = useState(String(row.stocked || 1))
  const [size, setSize] = useState<string>(() => { try { return localStorage.getItem("kc-label-size") || LABEL_SIZES[0] } catch { return LABEL_SIZES[0] } })
  const printLabels = () => {
    try { localStorage.setItem("kc-label-size", size) } catch { /* private mode */ }
    window.open(`${import.meta.env.VITE_BACKEND_URL || ""}/admin/kc/print/barcodes?variant_id=${row.variant_id}&count=${Math.max(1, Math.floor(Number(labelN)) || 1)}&size=${size}&auto=1`, "_blank", "noopener")
    setMode(null)
    setTimeout(onSaved, 1500) // the product may have just been given its barcode
  }
  // profit on one piece at the numbers in the boxes right now
  const gain = cost !== "" && price !== "" ? Number(price) - Number(cost) : null
  // Enter saves and moves to the same box of the next product, so a whole column can be typed without the mouse
  const down = (e: React.FormEvent<HTMLFormElement>, kind: string) => {
    const all = [...document.querySelectorAll<HTMLInputElement>(`input[data-col="${kind}"]`)]
    const next = all[all.indexOf(e.currentTarget.querySelector<HTMLInputElement>(`input[data-col="${kind}"]`)!) + 1]
    if (next) { next.focus(); next.select() }
  }
  // shown on the website or not; the product stays here and at the counter either way
  const showOnWebsite = useMutation({
    mutationFn: (visible: boolean) => sdk.client.fetch(`/admin/kc/products/${row.product_id}/website`, { method: "POST", body: { visible } }),
    onSuccess: (_, visible) => {
      toast.success(visible ? t("Shown on the website", "ওয়েবসাইটে দেখাচ্ছে") : t("Hidden from the website", "ওয়েবসাইট থেকে লুকানো হয়েছে"), { description: `${row.title} · ${visible ? t("The shop updates in a few minutes", "কয়েক মিনিটে দোকানে দেখা যাবে") : t("You can still sell it at the counter", "কাউন্টারে এখনও বিক্রি করা যাবে")}` })
      onSaved()
    },
    onError: (e: any) => toast.error(t("Not changed", "বদলানো যায়নি"), { description: e.message }),
  })
  const s = STATUS[row.status]
  return (
    <Table.Row className={open ? "kc-open" : ""}>
      <Table.Cell>
        <div className="flex min-w-[200px] items-center gap-3 py-2">
          {row.thumbnail ? <img src={row.thumbnail} alt="" loading="lazy" className="h-10 w-10 shrink-0 rounded-md border border-ui-border-base bg-white object-contain" /> : <div className="h-10 w-10 shrink-0 rounded-md bg-ui-bg-subtle" />}
          <div className="min-w-0">
            {/* the name opens the short edit panel (name, photo, category, barcode), not Medusa's product screen */}
            <button type="button" onClick={onEdit} title={t("Edit the name, photo, category or barcode", "নাম, ছবি, ক্যাটাগরি বা বারকোড বদলান")} className="group flex items-start gap-1.5 text-left outline-hidden focus-visible:shadow-borders-focus">
              <span className="txt-compact-small-plus line-clamp-2 text-ui-fg-base group-hover:text-ui-fg-interactive">{row.title}{row.variant_title ? ` · ${row.variant_title}` : ""}</span>
              <PencilSquare className="mt-0.5 shrink-0 text-ui-fg-muted group-hover:text-ui-fg-interactive" />
            </button>
            {/* hidden from the website: the product stays here and at the counter */}
            <label className={`txt-compact-xsmall my-0.5 flex items-center gap-2 max-md:py-2 ${row.on_website ? "text-ui-fg-muted" : "text-ui-tag-red-text"}`}>
              <Switch size="small" checked={row.on_website} disabled={showOnWebsite.isPending} aria-label={t(`Show on the website: ${row.title}`, `ওয়েবসাইটে দেখান: ${row.title}`)} onCheckedChange={(v) => showOnWebsite.mutate(v)} />
              {row.on_website ? <T en="On website" bn="ওয়েবসাইটে আছে" /> : <T en="Hidden from website" bn="ওয়েবসাইটে লুকানো" />}
            </label>
            {/* expiry month from the pack: red once passed, orange inside 90 days. With none yet, a short link
                instead of an empty month box (which the browser draws as "--------- ----") */}
            {!expiry && !addingExpiry ? (
              <button type="button" onClick={() => setAddingExpiry(true)} className="txt-compact-xsmall mt-0.5 text-ui-fg-muted outline-hidden hover:text-ui-fg-interactive focus-visible:shadow-borders-focus max-md:mr-4 max-md:py-1.5">
                + <T en="Add expiry" bn="মেয়াদ দিন" />
              </button>
            ) : (
            <label className={`txt-compact-xsmall mt-0.5 flex items-center gap-1.5 ${daysLeft === null ? "text-ui-fg-muted" : daysLeft < 0 ? "text-ui-fg-error" : daysLeft <= 90 ? "text-ui-tag-orange-text" : "text-ui-fg-muted"}`}>
              {daysLeft === null || row.batches.length > 1 ? t("Expiry", "মেয়াদ") : daysLeft < 0 ? t("Expired", "মেয়াদ শেষ") : daysLeft <= 90 ? t(`Expires in ${daysLeft} days`, `মেয়াদ আর ${daysLeft} দিন`) : t("Expiry", "মেয়াদ")}
              <input type="month" autoFocus={addingExpiry} aria-label={t(`Expiry month: ${row.title}`, `মেয়াদের মাস: ${row.title}`)} value={expiry} onChange={(e) => { setExpiry(e.target.value); if (e.target.value !== (row.expiry || "")) saveExpiry.mutate(e.target.value || null) }}
                onBlur={() => setAddingExpiry(false)}
                className="h-6 rounded-md bg-ui-bg-field px-1.5 text-ui-fg-base shadow-borders-base outline-hidden focus:shadow-borders-interactive-with-active" />
            </label>
            )}
            {/* the product page still has empty details: a link to the screen where they are filled in */}
            {row.page_done < row.page_total && (
              <Link to={`/products/${row.product_id}`} className="txt-compact-xsmall mt-0.5 block text-ui-fg-muted outline-hidden hover:text-ui-fg-interactive focus-visible:shadow-borders-focus max-md:inline-block max-md:py-1.5" title={t("Fill in the details the product page shows", "পণ্যের পেজে দেখানো তথ্য পূরণ করুন")}>
                <T en={`Page ${row.page_done}/${row.page_total} · fill in`} bn={`পেজ ${row.page_done}/${row.page_total} · পূরণ করুন`} />
              </Link>
            )}
            <GoogleGaps gaps={row.google} />
            {/* more than one date on the shelf: an older delivery sits behind the newer one */}
            {(row.batches.length > 1 || (row.batches[0] && row.batches[0].expiry !== row.expiry)) && (
              <p className="txt-compact-xsmall mt-0.5 flex flex-wrap gap-x-2 tabular-nums">
                {row.batches.map((b) => { const d = daysTo(b.expiry); return <span key={b.expiry} className={d < 0 ? "text-ui-fg-error" : d <= 90 ? "text-ui-tag-orange-text" : "text-ui-fg-muted"}>{t(`${b.quantity} pcs ${d < 0 ? "expired" : "until"} ${mmYYYY(b.expiry)}`, `${b.quantity}টি, ${d < 0 ? "মেয়াদ শেষ" : "মেয়াদ"} ${mmYYYY(b.expiry)}`)}</span> })}
              </p>
            )}
          </div>
        </div>
      </Table.Cell>
      <Table.Cell data-label={t("Quantity in stock", "স্টকে কয়টি")}>
        <div className="flex items-center gap-2">
          <form noValidate className="flex items-center rounded-md shadow-borders-base" onSubmit={(e) => { e.preventDefault(); commit(value); down(e, "qty") }}>
            <button type="button" className={`${step} rounded-l-md`} aria-label={t(`One fewer: ${row.title}`, `একটি কম: ${row.title}`)} disabled={save.isPending || !(Number(value) > 0)} onClick={() => bump(-1)}><Minus /></button>
            <Input data-col="qty" min={0} size="small" placeholder="–" aria-label={t(`Quantity in stock: ${row.title}`, `স্টকে কয়টি: ${row.title}`)} value={value}
              className="w-16 rounded-none text-center tabular-nums shadow-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
              {...numberBox((e) => setValue(e.target.value))} onBlur={() => commit(value)} />
            <button type="button" className={`${step} rounded-r-md`} aria-label={t(`One more: ${row.title}`, `আরও একটি: ${row.title}`)} disabled={save.isPending} onClick={() => bump(1)}><Plus /></button>
          </form>
          <SaveMark pending={save.isPending} saved={justSaved} />
        </div>
      </Table.Cell>
      <Table.Cell data-label={t("Cost price (৳)", "কেনা দাম (৳)")}>
        <form noValidate className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); commitCost(cost); down(e, "cost") }}>
          <Input data-col="cost" min={0} step="any" size="small" placeholder="–" aria-label={t(`Cost price in taka: ${row.title}`, `কেনা দাম (টাকা): ${row.title}`)} value={cost}
            className="w-20 tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
            {...numberBox((e) => setCost(e.target.value), { decimal: true })} onBlur={() => commitCost(cost)} />
          <SaveMark pending={saveCost.isPending} saved={costSaved} />
        </form>
        {/* profit on one piece sits under the cost it comes from, instead of a column of its own (the table has to fit a laptop) */}
        <div className="mt-1 whitespace-nowrap tabular-nums">
          {gain === null ? null
            : gain < 0 ? <Badge size="2xsmall" color="red">{t("Loss", "লোকসান")} ৳{Math.abs(gain).toLocaleString("en-IN")}</Badge>
            : <Text size="xsmall" className="text-ui-fg-subtle">{t("Profit", "লাভ")} ৳{gain.toLocaleString("en-IN")}{Number(price) > 0 ? ` · ${Math.round((gain / Number(price)) * 100)}%` : ""}</Text>}
        </div>
      </Table.Cell>
      <Table.Cell className="py-2" data-label={t("Selling price (৳)", "বিক্রি দাম (৳)")}>
        <form noValidate className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); commitPrice(price); down(e, "price") }}>
          <Input data-col="price" min={1} step={1} size="small" placeholder="–" aria-label={t(`Selling price in taka: ${row.title}`, `বিক্রি দাম (টাকা): ${row.title}`)} value={price}
            className="w-20 tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
            {...numberBox((e) => setPrice(e.target.value))} onBlur={() => commitPrice(price)} />
          <SaveMark pending={savePrice.isPending} saved={priceSaved} />
        </form>
        {/* shown crossed out on the website next to the selling price; only products that have one */}
        {row.was !== null && row.price !== null && row.was > row.price && (
          // the box sits right under the selling price box, the same width, so the two numbers line up
          <form noValidate className="kc-was mt-1 flex items-center gap-1.5" onSubmit={(e) => { e.preventDefault(); commitWas(was); down(e, "was") }}>
            <Input id={`was-${row.variant_id}`} data-col="was" min={1} step={1} size="small" aria-label={t(`Old price, shown crossed out on the website: ${row.title}`, `আগের দাম, ওয়েবসাইটে কাটা দাগ দিয়ে দেখায়: ${row.title}`)} value={was}
              className="h-7 w-20 text-ui-fg-subtle tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
              {...numberBox((e) => setWas(e.target.value))} onBlur={() => commitWas(was)} />
            <label htmlFor={`was-${row.variant_id}`} className="txt-compact-xsmall whitespace-nowrap text-ui-fg-muted" title={t("The higher price shown crossed out on the website", "ওয়েবসাইটে কাটা দাগ দিয়ে দেখানো বেশি দাম")}><T en="Old price" bn="আগের দাম" /></label>
          </form>
        )}
      </Table.Cell>
      <Table.Cell>
        {mode === "off" ? (
          <form noValidate className="w-36 space-y-1.5 py-1" onSubmit={(e) => { e.preventDefault(); if (offOk) writeOff.mutate() }} onKeyDown={(e) => { if (e.key === "Escape") setMode(null) }}>
            <div className="space-y-1.5">
              <Input autoFocus min={1} max={row.stocked || 0} size="small" placeholder={t("How many", "কয়টি")} aria-label={t(`How many to write off: ${row.title}`, `কয়টি বাদ যাবে: ${row.title}`)} className="w-full tabular-nums" value={offN} {...numberBox((e) => setOffN(e.target.value))} />
              <select aria-label={t("Why", "কেন")} value={reason} onChange={(e) => setReason(e.target.value as typeof reason)} className="txt-compact-small h-7 w-full rounded-md bg-ui-bg-field px-1.5 text-ui-fg-base shadow-borders-base outline-hidden focus:shadow-borders-interactive-with-active">
                {REASONS.map((r) => <option key={r.key} value={r.key}>{t(r.label, r.bn)}</option>)}
              </select>
            </div>
            <Text size="xsmall" className="tabular-nums text-ui-fg-muted">{offN && !offOk ? t(`1 to ${row.stocked}`, `1 থেকে ${row.stocked}`) : offOk && row.cost !== null ? `${t("Loss", "লোকসান")} ${taka(Number(offN) * row.cost)}` : t("Comes off stock and off profit", "স্টক ও লাভ থেকে বাদ যাবে")}</Text>
            <div className="flex items-center gap-2.5"><Button size="small" type="submit" disabled={!offOk} isLoading={writeOff.isPending}><T en="Write off" bn="বাদ দিন" /></Button><button type="button" className={small} onClick={() => setMode(null)}><T en="Cancel" bn="বাতিল" /></button></div>
          </form>
        ) : mode === "labels" ? (
          <form noValidate className="w-36 space-y-1.5 py-1" onSubmit={(e) => { e.preventDefault(); printLabels() }} onKeyDown={(e) => { if (e.key === "Escape") setMode(null) }}>
            <div className="space-y-1.5">
              <Input autoFocus min={1} max={500} size="small" placeholder={t("How many", "কয়টি")} aria-label={t(`How many labels: ${row.title}`, `কয়টি লেবেল: ${row.title}`)} className="w-full tabular-nums" value={labelN} {...numberBox((e) => setLabelN(e.target.value))} />
              <select aria-label={t("Label size in mm", "লেবেলের মাপ (mm)")} value={size} onChange={(e) => setSize(e.target.value)} className="txt-compact-small h-7 w-full rounded-md bg-ui-bg-field px-1.5 text-ui-fg-base shadow-borders-base outline-hidden focus:shadow-borders-interactive-with-active">
                {LABEL_SIZES.map((z) => <option key={z} value={z}>{z.replace("x", " × ")} mm</option>)}
              </select>
            </div>
            <Text size="xsmall" className="text-ui-fg-muted">{row.barcode || row.sku ? `${t("Barcode", "বারকোড")} ${row.barcode || row.sku}` : t("Gets its own shop barcode", "দোকানের নিজের বারকোড পাবে")}</Text>
            <div className="flex items-center gap-2.5"><Button size="small" type="submit"><T en="Print" bn="প্রিন্ট" /></Button><button type="button" className={small} onClick={() => setMode(null)}><T en="Cancel" bn="বাতিল" /></button></div>
          </form>
        ) : (
          <>
            <Badge size="2xsmall" color={s.color} className="whitespace-nowrap">{t(s.label, s.bn)}</Badge>
            {row.reserved > 0 && <Text size="xsmall" className="mt-0.5 tabular-nums text-ui-fg-muted">{t(`${row.reserved} of these already ordered`, `এর ${row.reserved}টি অর্ডার হয়ে আছে`)}</Text>}
            <button type="button" aria-expanded={open} onClick={() => setMore(!open)} className="kc-row-more txt-compact-small-plus text-ui-fg-interactive md:hidden">
              {open ? <T en="Less ▴" bn="কম ▴" /> : <T en="Cost, labels ▾" bn="কেনা দাম, লেবেল ▾" />}
            </button>
            <div className="kc-acts mt-1 flex gap-3 whitespace-nowrap">
              <button type="button" className={small} disabled={!row.stocked} title={t("Damaged, expired or missing pieces: take them off the shelf and count the loss", "নষ্ট, মেয়াদ শেষ বা হারানো মাল: স্টক থেকে বাদ দিন, লোকসান হিসাবে ধরা হবে")} onClick={() => setMode("off")}><T en="Write off" bn="বাদ দিন" /></button>
              <button type="button" className={small} title={t("Print barcode labels to stick on this product", "এই পণ্যে লাগানোর বারকোড লেবেল প্রিন্ট করুন")} onClick={() => setMode("labels")}><T en="Labels" bn="লেবেল" /></button>
            </div>
          </>
        )}
      </Table.Cell>
    </Table.Row>
  )
}

/**
 * Inventory made simple: a product, a quantity, a status. Change the number and it saves. Medusa's own inventory
 * screens (locations, reservations) are still there under "Advanced settings" for the rare case they are needed.
 */
const StockPage = () => {
  const qc = useQueryClient()
  const t = useT()
  // the dashboard links here with ?filter=out, so "See all" lands on the list it promised
  const [params] = useSearchParams()
  const [filter, setFilter] = useState<Filter>(() => FILTERS.find((f) => f.key === params.get("filter"))?.key ?? "all")
  const [q, setQ] = useState("")
  const [page, setPage] = useState(0)
  const [adding, setAdding] = useState<string | null>(null) // null = closed; otherwise the barcode to start with
  const [editing, setEditing] = useState<string | null>(null) // the product whose name, photo, category or barcode is being changed
  // a scanned pack: show that product, or offer to add it when no product has the barcode
  // The barcode of the last scan: from the serial scanner, or Enter in the search box (a keyboard scanner ends
  // every scan with Enter). Typing a name never sets it, so the popup below only follows a real scan.
  const [scanned, setScanned] = useState("")
  const scanner = useScanner((code) => { setQ(code); setPage(0); setScanned(code.trim()) })
  const [category, setCategory] = useState("")
  const [missing, setMissing] = useState("")
  const [website, setWebsite] = useState("")
  const categories = useQuery({ queryKey: ["kc-categories"], queryFn: () => sdk.client.fetch<{ product_categories: { id: string; name: string }[] }>("/admin/product-categories", { query: { limit: 200, fields: "id,name", order: "name" } }), staleTime: 300_000 })
  const prompt = usePrompt()
  const looksScanned = /^[0-9A-Za-z-]{6,}$/.test(q.trim()) && /\d{4,}/.test(q)
  const { data, isLoading, isError, isFetching, isPlaceholderData, refetch } = useQuery({
    queryKey: ["kc-stock", filter, q, category, missing, website, page],
    queryFn: () => sdk.client.fetch<Data>("/admin/kc/stock", { query: { status: filter === "all" ? undefined : filter, q: q || undefined, category: category || undefined, missing: missing || undefined, website: website || undefined, offset: page * PAGE, limit: PAGE } }),
    placeholderData: keepPreviousData,
  })
  const refresh = () => { qc.invalidateQueries({ queryKey: ["kc-stock"] }); qc.invalidateQueries({ queryKey: ["kc-counter-items"] }); qc.invalidateQueries({ queryKey: ["kc-dashboard"] }) }
  const items = data?.items ?? []
  // Scan a pack -> it is looked up here -> if no product has that barcode, say so and offer to add it at once.
  useEffect(() => {
    if (!scanned || scanned !== q.trim() || isFetching || isPlaceholderData || !data || adding !== null || editing !== null) return
    const code = scanned
    setScanned("") // ask once per scan
    if (data.items.length) return
    prompt({ title: t("New product detected", "নতুন পণ্য পাওয়া গেছে"), description: t(`No product in your inventory has the barcode ${code}. Add it as a new product now?`, `${code} বারকোডে আপনার স্টকে কোনো পণ্য নেই। এখনই নতুন পণ্য হিসেবে যোগ করবেন?`), confirmText: t("Add new product", "নতুন পণ্য যোগ করুন"), cancelText: t("Not now", "এখন না"), variant: "confirmation" })
      .then((yes) => { if (yes) setAdding(code) })
  }, [scanned, q, isFetching, isPlaceholderData, data, adding])
  const c = data?.counts
  // what was written off in the last 30 days; a line entered by mistake can be undone
  const [showOff, setShowOff] = useState(false)
  const offs = useQuery({ queryKey: ["kc-stock", "writeoffs"], queryFn: () => sdk.client.fetch<{ items: { id: string; title: string; quantity: number; cost: number | null; reason: string; day: string }[]; loss: number }>("/admin/kc/writeoffs") })
  const undo = useMutation({
    mutationFn: (id: string) => sdk.client.fetch(`/admin/kc/writeoffs/${id}`, { method: "DELETE" }),
    onSuccess: () => { toast.success(t("Undone. The pieces are back on the shelf.", "ফিরিয়ে নেওয়া হয়েছে। মাল আবার স্টকে উঠেছে।")); refresh() },
    onError: (e: any) => toast.error(t("Not undone", "ফিরিয়ে নেওয়া যায়নি"), { description: e.message }),
  })

  return (
    <Container className="divide-y p-0">
      <AddProduct open={adding !== null || editing !== null} barcode={adding || ""} editId={editing} checklist onClose={() => { setAdding(null); setEditing(null) }} onAdded={refresh} />
      <Hero icon={<ArchiveBox />} title={t("Inventory", "স্টক")} hint={t("Stock, cost and selling price of every product, on one screen.", "সব পণ্যের স্টক, কেনা দাম ও বিক্রি দাম, এক পর্দায়।")}>
        <Button size="small" variant="secondary" data-kc-fab onClick={() => setAdding("")}><T en="Add product" bn="পণ্য যোগ করুন" /></Button>
      </Hero>
      <div className="px-6 pb-2 max-md:px-4">
        <div role="tablist" aria-label={t("Show", "দেখান")} className="grid grid-cols-4 gap-3 max-md:grid-cols-2">
          {FILTERS.map((f) => <StatCard key={f.key} className="max-md:min-w-[150px] max-md:snap-start" tone={LOOK[f.key].tone} icon={LOOK[f.key].icon} label={t(f.label, f.bn)} value={c?.[f.key] ?? "–"} hint={t(LOOK[f.key].hint, LOOK[f.key].bn)} active={filter === f.key} onClick={() => { setFilter(f.key); setPage(0) }} />)}
        </div>
        <Callout tone="blue" icon={<LightBulb />} className="mt-3 max-md:hidden">{t("Type a number and press Enter: it saves and moves to the next product. Quantity, cost price and selling price all save the same way.", "সংখ্যা লিখে Enter চাপুন: সেভ হয়ে পরের পণ্যে যাবে। স্টক, কেনা দাম ও বিক্রি দাম সবই একইভাবে সেভ হয়।")}</Callout>
      </div>
      <div className="flex flex-wrap items-center gap-2 px-6 py-3 max-md:px-4">
        {/* the search box leads the toolbar; a scan lands here too */}
        <div className="w-full sm:w-[320px]"><Input autoFocus={!matchMedia("(pointer: coarse)").matches} size="small" type="search" placeholder={t("Scan a barcode, or type a name", "বারকোড স্ক্যান করুন, অথবা নাম লিখুন")} aria-label={t("Search products", "পণ্য খুঁজুন")} value={q}
          onKeyDown={(e) => { if (e.key === "Enter" && looksScanned) setScanned(q.trim()) }} onChange={(e) => { setQ(e.target.value); setPage(0) }} /></div>
        <ScanButton onCode={(code) => { setQ(code); setPage(0); setScanned(code.trim()) }} />
        {scanner.supported && !scanner.on && <Button size="small" variant="secondary" className="max-md:hidden" onClick={scanner.connect}><T en="Connect scanner" bn="স্ক্যানার যুক্ত করুন" /></Button>}
        {!!offs.data?.items.length && <Button size="small" variant="secondary" aria-expanded={showOff} onClick={() => setShowOff(!showOff)}><span className="text-ui-tag-red-text"><T en="Written off" bn="বাদ দেওয়া মাল" /> · {taka(offs.data.loss)}</span></Button>}
        <Link to="/inventory" className="txt-compact-small max-md:hidden ml-auto text-ui-fg-subtle outline-hidden hover:text-ui-fg-base focus-visible:shadow-borders-focus"><T en="Advanced settings" bn="আরও সেটিংস" /></Link>
      </div>
      {showOff && !!offs.data?.items.length && (
        <div className="border-y border-ui-tag-red-border bg-ui-tag-red-bg px-6 py-3">
          <Text size="small" weight="plus">{t(`Written off in the last 30 days: ${taka(offs.data.loss)} lost`, `গত 30 দিনে বাদ দেওয়া মাল: লোকসান ${taka(offs.data.loss)}`)}</Text>
          <ul className="mt-1 divide-y divide-ui-border-base">
            {offs.data.items.map((w) => (
              <li key={w.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1.5 tabular-nums">
                <Text size="small" className="w-24 text-ui-fg-muted">{w.day}</Text>
                <Text size="small" className="min-w-0 flex-1 truncate">{w.quantity} × {w.title}</Text>
                <Text size="small" className="text-ui-fg-subtle">{REASONS.filter((r) => r.key === w.reason).map((r) => t(r.label, r.bn))[0] || w.reason}</Text>
                <Text size="small" weight="plus" className="w-20 text-right">{w.cost === null ? "–" : taka(w.quantity * w.cost)}</Text>
                <Button size="small" variant="transparent" disabled={undo.isPending} onClick={() => undo.mutate(w.id)}><T en="Undo" bn="ফিরিয়ে নিন" /></Button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="kc-filters flex flex-wrap items-center gap-3 px-6 py-3">
        <Pick label={t("Any category", "সব ক্যাটাগরি")} value={category} onChange={(v) => { setCategory(v); setPage(0) }} options={(categories.data?.product_categories || []).map((c) => ({ value: c.id, label: c.name }))} />
        <Pick label={t("Missing something?", "কিছু বাদ আছে?")} value={missing} onChange={(v) => { setMissing(v); setPage(0) }} options={[{ value: "cost", label: t("No cost price", "কেনা দাম নেই") }, { value: "barcode", label: t("No barcode", "বারকোড নেই") }, { value: "expiry", label: t("No expiry date", "মেয়াদ দেওয়া নেই") }, { value: "page", label: t("Page details missing", "পেজের তথ্য বাকি") }, { value: "google", label: t("Not ready for Google", "গুগলের জন্য তৈরি নয়") }]} />
        <Pick label={t("Shown and hidden", "দেখানো ও লুকানো")} value={website} onChange={(v) => { setWebsite(v); setPage(0) }} options={[{ value: "hidden", label: t("Hidden from website", "ওয়েবসাইটে লুকানো") }, { value: "shown", label: t("On the website", "ওয়েবসাইটে আছে") }]} />
        <ClearFilters on={!!(category || missing || website)} onClear={() => { setCategory(""); setMissing(""); setWebsite(""); setPage(0) }} />
      </div>
      {missing === "google" && data?.google && <GoogleSummary {...data.google} />}

      {isError ? (
        <LoadError what={t("the inventory", "স্টক")} onRetry={() => refetch()} />
      ) : isLoading ? (
        <RowsSkeleton rows={6} />
      ) : !items.length ? (
        q && looksScanned ? (
          <Empty title={t(`No product has the barcode ${q.trim()}`, `${q.trim()} বারকোডে কোনো পণ্য নেই`)} hint={t("If this is a new product, add it now. The barcode is filled in for you.", "নতুন পণ্য হলে এখনই যোগ করুন। বারকোড লেখা থাকবে।")}>
            <Button onClick={() => setAdding(q.trim())}><T en="Add this product" bn="এই পণ্য যোগ করুন" /></Button>
          </Empty>
        ) : (
        <Empty title={q ? t("No product matches that search", "এই নামে কোনো পণ্য পাওয়া যায়নি") : filter === "uncounted" ? t("Every product has a quantity", "সব পণ্য গোনা হয়েছে") : filter === "out" ? t("Nothing is out of stock", "কোনো পণ্যের স্টক শেষ হয়নি") : filter === "low" ? t("Nothing is running low", "কোনো পণ্য কমে যায়নি") : t("No products yet", "এখনো কোনো পণ্য নেই")} />
        )
      ) : (
        <div className="overflow-x-auto"><Table className="kc-rows kc-stock">
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell><T en="Product" bn="পণ্য" /></Table.HeaderCell>
              <Table.HeaderCell className="w-40"><T en="Quantity in stock" bn="স্টকে কয়টি" /></Table.HeaderCell>
              <Table.HeaderCell className="w-32"><T en="Cost price (৳)" bn="কেনা দাম (৳)" /></Table.HeaderCell>
              <Table.HeaderCell className="w-44"><T en="Selling price (৳)" bn="বিক্রি দাম (৳)" /></Table.HeaderCell>
              <Table.HeaderCell className="w-32"><T en="Status" bn="অবস্থা" /></Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>{items.map((row) => <StockRow key={row.variant_id} row={row} startOpen={missing === "cost"} onSaved={refresh} onEdit={() => setEditing(row.product_id)} />)}</Table.Body>
        </Table></div>
      )}
      <Pager page={page} pageSize={PAGE} count={data?.count ?? 0} onPage={setPage} />
    </Container>
  )
}

export const config = defineRouteConfig({ label: "Inventory", icon: ArchiveBox })
export default StockPage
