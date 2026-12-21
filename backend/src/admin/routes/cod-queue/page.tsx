import { T, useT } from "../../lib/lang"
import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Adjustments, ArrowPath, ArrowUturnLeft, InformationCircleSolid, Phone, ShoppingBag, TruckFast, XCircle } from "@medusajs/icons"
import { Badge, Button, Checkbox, Container, Input, Table, Text, toast, usePrompt } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import type { JSX } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { ClearFilters, Empty, LoadError, Pager, Pick, RowsSkeleton } from "../../components/kc"
import { Avatar, Callout, Hero, StatCard, type Tone } from "../../components/visual"
import { bookCourier, Courier, COURIER_NAMES, courierName, decide, getQueue, openPrint, QueueRow, restock, syncCouriers, taka } from "../../lib/kc"
import { STAGE_STATUS, STATUS_TONE } from "../../lib/colors"
import { PayChip } from "../../components/color-code"

const TABS = [
  { key: "to_confirm", label: "To confirm", bn: "নিশ্চিত করতে হবে", hint: "Call these customers, or wait for them to tap the SMS link.", hintBn: "এই ক্রেতাদের কল করুন, অথবা তারা SMS-এর লিংকে চাপা পর্যন্ত অপেক্ষা করুন।", empty: "No orders are waiting for a call.", emptyBn: "কল করার মতো কোনো অর্ডার নেই।" },
  { key: "to_ship", label: "To ship", bn: "পাঠাতে হবে", hint: "Confirmed and ready to pack. Book the courier from the row.", hintBn: "নিশ্চিত হয়েছে, প্যাক করার জন্য তৈরি। সারি থেকেই কুরিয়ার বুক করুন।", empty: "Every confirmed order has a courier.", emptyBn: "নিশ্চিত হওয়া সব অর্ডার কুরিয়ারে দেওয়া হয়েছে।" },
  { key: "in_transit", label: "With courier", bn: "কুরিয়ারে", hint: "Status is checked every 30 minutes.", hintBn: "প্রতি 30 মিনিটে অবস্থা দেখা হয়।", empty: "No parcels are on the way.", emptyBn: "পথে কোনো পার্সেল নেই।" },
  { key: "returned", label: "Returned", bn: "ফেরত", hint: "The courier cancelled or returned these parcels. When a parcel is really back, press Goods are back and its pieces return to stock. If the customer got it after all, open the order and press Delivered by hand.", hintBn: "কুরিয়ার এই পার্সেলগুলো বাতিল বা ফেরত দিয়েছে। পার্সেল সত্যিই হাতে ফিরলে “মাল ফেরত এসেছে” চাপুন, পণ্য stock-এ ফিরে যাবে। ক্রেতা পেয়ে থাকলে অর্ডার খুলে “নিজে পৌঁছে দিয়েছি” চাপুন।", empty: "No parcel has come back.", emptyBn: "কোনো পার্সেল ফেরত আসেনি।" },
  { key: "cancelled", label: "Cancelled", bn: "বাতিল", hint: "Cancelled in the last 30 days, on this desk or on the order page.", hintBn: "গত 30 দিনে বাতিল হওয়া অর্ডার, এই ডেস্কে বা অর্ডারের পাতায়।", empty: "No order was cancelled in the last 30 days.", emptyBn: "গত 30 দিনে কোনো অর্ডার বাতিল হয়নি।" },
] as const
const SOURCE = { web: { label: "Website", bn: "ওয়েবসাইট" }, app: { label: "App", bn: "অ্যাপ" } } as const
type Tab = (typeof TABS)[number]["key"]
const LOOK: Record<Tab, { tone: Tone; icon: JSX.Element; short: string; shortBn: string }> = {
  // the stage colours come from the shop's colour code (lib/colors.ts STAGE_STATUS): amber needs someone, blue is
  // on its way through the shop, red stopped, grey closed
  to_confirm: { tone: STATUS_TONE[STAGE_STATUS.to_confirm], icon: <Phone />, short: "waiting for a call", shortBn: "কলের অপেক্ষায়" },
  to_ship: { tone: STATUS_TONE[STAGE_STATUS.to_ship], icon: <ShoppingBag />, short: "ready to pack", shortBn: "প্যাক করার জন্য তৈরি" },
  in_transit: { tone: STATUS_TONE[STAGE_STATUS.in_transit], icon: <TruckFast />, short: "on the way", shortBn: "পথে আছে" },
  returned: { tone: STATUS_TONE[STAGE_STATUS.returned], icon: <ArrowUturnLeft />, short: "came back", shortBn: "ফেরত এসেছে" },
  cancelled: { tone: STATUS_TONE[STAGE_STATUS.cancelled], icon: <XCircle />, short: "last 30 days", shortBn: "গত ৩০ দিন" },
}
/** How long an order has been waiting, as a coloured badge: the older it is, the redder. */
function Waiting({ since }: { since: string }) {
  const tt = useT()
  const h = Math.max(0, Math.floor((Date.now() - new Date(since).getTime()) / 3_600_000))
  const label = h < 1 ? tt("just now", "এইমাত্র") : h < 24 ? tt(`${h} h`, `${h} ঘণ্টা`) : tt(`${Math.floor(h / 24)} d`, `${Math.floor(h / 24)} দিন`)
  return <Badge size="2xsmall" color={h >= 24 ? "red" : h >= 6 ? "orange" : "grey"} className="ml-2 max-md:hidden">{label}</Badge>
}
const PAGE = 25

const CodQueuePage = () => {
  const qc = useQueryClient()
  const tt = useT()
  // the dashboard links here with ?tab=cancelled
  const [params] = useSearchParams()
  const [chosen, setTab] = useState<Tab>(() => TABS.find((t) => t.key === params.get("tab"))?.key ?? "to_confirm")
  const [picked, setPicked] = useState<string[]>([])
  const [q, setQ] = useState("")
  const [page, setPage] = useState(0)
  const [area, setArea] = useState("")
  const [pay, setPay] = useState("")
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ["kc-queue"], queryFn: getQueue, refetchInterval: 60_000 })
  const sync = useMutation({
    mutationFn: syncCouriers,
    onSuccess: (r) => { toast.success(r.changed ? tt(`${r.changed} order(s) updated`, `${r.changed}টি অর্ডার আপডেট হয়েছে`) : tt("No courier changes", "কুরিয়ারে নতুন কিছু নেই")); qc.invalidateQueries({ queryKey: ["kc-queue"] }) },
    onError: (e: any) => toast.error(tt("Could not reach the courier", "কুরিয়ারের সাথে যোগাযোগ হয়নি"), { description: e?.message }),
  })
  // Confirm or cancel straight from the list: no need to open each order just to press one button
  const prompt = usePrompt()
  const [justDone, setJustDone] = useState<Record<string, "confirmed" | "cancelled">>({})
  const [filtering, setFiltering] = useState(false) // the area and payment filters, folded away on a phone
  const answer = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: "confirmed" | "cancelled"; display_id: number }) => decide(id, decision),
    onSuccess: (_r, v) => {
      toast.success(v.decision === "confirmed" ? tt(`#${v.display_id} confirmed. The customer got an SMS.`, `#${v.display_id} নিশ্চিত হয়েছে। ক্রেতা SMS পেয়েছে।`) : tt(`#${v.display_id} cancelled`, `#${v.display_id} বাতিল হয়েছে`))
      // the row says what happened before it leaves the list
      setJustDone((m) => ({ ...m, [v.id]: v.decision }))
      setTimeout(() => { qc.invalidateQueries({ queryKey: ["kc-queue"] }); qc.invalidateQueries({ queryKey: ["kc-dashboard"] }) }, 1500)
    },
    onError: (e: any) => toast.error(tt("Not saved", "সেভ হয়নি"), { description: e?.message }),
  })
  const back = useMutation({
    mutationFn: (v: { id: string; undo: boolean }) => restock(v.id, v.undo),
    onSuccess: (r, v) => {
      toast.success(v.undo ? tt(`#${r.display_id}: ${r.pieces} pieces taken off again`, `#${r.display_id}: ${r.pieces}টি আবার বাদ গেল`) : r.pieces ? tt(`#${r.display_id}: ${r.pieces} pieces back in stock`, `#${r.display_id}: ${r.pieces}টি stock-এ ফিরল`) : tt(`#${r.display_id}: marked as back`, `#${r.display_id}: ফেরত এসেছে বলে লেখা হলো`), { description: [r.short ? tt(`${r.short} were no longer on the shelf. Check Inventory.`, `${r.short}টি আর shelf-এ ছিল না। Inventory দেখে নিন।`) : "", r.uncounted?.length ? tt(`Not counted, so unchanged: ${r.uncounted.join(", ")}`, `গোনা হয় না, তাই বদলায়নি: ${r.uncounted.join(", ")}`) : "", r.failed?.length ? tt(`Could not add: ${r.failed.join(", ")}`, `যোগ হয়নি: ${r.failed.join(", ")}`) : ""].filter(Boolean).join(" ") || undefined })
      qc.invalidateQueries({ queryKey: ["kc-queue"] })
    },
    onError: (e: any) => toast.error(tt("Stock not changed", "Stock বদলায়নি"), { description: /no stock left/.test(e.message) ? tt(e.message, "এই পার্সেলের জন্য stock থেকে কিছু বাদ যায়নি, তাই যোগ করার কিছু নেই।") : e.message }),
  })
  const goodsBack = async (r: QueueRow) => {
    if (await prompt({ title: tt(`#${r.display_id}: is the parcel back?`, `#${r.display_id}: পার্সেল কি হাতে ফিরেছে?`), description: tt("Its pieces are added to stock. Press No if you already counted them in on Inventory.", "এর পণ্যগুলো stock-এ যোগ হবে। Inventory-তে আগেই গুনে তুলে থাকলে “না” চাপুন।"), confirmText: tt("Yes, add to stock", "হ্যাঁ, stock-এ তুলুন"), cancelText: tt("No", "না") })) back.mutate({ id: r.id, undo: false })
  }
  const cancel = async (r: QueueRow) => {
    if (await prompt({ title: tt(`Cancel order #${r.display_id}?`, `#${r.display_id} অর্ডার বাতিল করবেন?`), description: tt(`${r.name} · ${taka(r.total)}. The customer is told by SMS. This cannot be undone.`, `${r.name} · ${taka(r.total)}। ক্রেতাকে SMS-এ জানানো হবে। বাতিল করলে আর ফেরানো যাবে না।`), confirmText: tt("Cancel the order", "অর্ডার বাতিল করুন"), cancelText: tt("Keep it", "রাখুন") })) answer.mutate({ id: r.id, decision: "cancelled", display_id: r.display_id })
  }
  // ...and hand a confirmed order to the courier from the list as well
  const book = useMutation({
    mutationFn: ({ id, courier }: { id: string; courier: Courier; display_id: number }) => bookCourier(id, courier),
    onSuccess: (r, v) => { toast.success(tt(`#${v.display_id} booked with ${COURIER_NAMES[v.courier]}`, `#${v.display_id} ${COURIER_NAMES[v.courier]}-এ বুক হয়েছে`), { description: r.courier?.tracking_code ? tt(`Tracking ${r.courier.tracking_code}. The customer got an SMS.`, `ট্র্যাকিং ${r.courier.tracking_code}। ক্রেতা SMS পেয়েছে।`) : undefined }); qc.invalidateQueries({ queryKey: ["kc-queue"] }) },
    onError: (e: any) => toast.error(tt("Courier not booked", "কুরিয়ার বুক হয়নি"), { description: e?.message }),
  })
  const couriers = data?.couriers
  const ready = (Object.keys(couriers ?? {}) as Courier[]).filter((c) => couriers?.[c])
  const anyCourier = ready.length > 0
  // find one customer without scrolling: order number, name, phone or city
  const word = q.trim().toLowerCase()
  // "581", "#581" or "KC-581" (the receipt barcode) is an order number: matched exactly, never against phone digits,
  // and looked up on every tab so staff land on the order wherever it is. Phone numbers are 11 digits, so no clash.
  const num = /^(#|kc-?)?\d{1,6}$/.test(word) ? Number(word.replace(/\D/g, "")) : null
  const numTab = num ? TABS.find((t) => data?.[t.key]?.some((r) => r.display_id === num))?.key : undefined
  const tab = numTab ?? chosen
  const all: QueueRow[] = (data?.[tab] as QueueRow[] | undefined) ?? []
  // "Dhaka City" is the inside-Dhaka delivery area (storefront lib/util/bd-districts.ts); every other district is outside
  const found = all.filter((r) => (!word || (num ? r.display_id === num : [`#${r.display_id}`, r.name, r.phone, r.city, ...(r.items || [])].some((t) => String(t || "").toLowerCase().includes(word))))
    && (!area || (r.city === "Dhaka City") === (area === "inside")) && (!pay || (r.payment === "cod") === (pay === "cod")))
  const rows = found.slice(page * PAGE, page * PAGE + PAGE)
  const current = TABS.find((t) => t.key === tab)!

  return (
    <Container className="divide-y p-0">
      <Hero icon={<Phone />} title={tt("Order desk", "অর্ডার ডেস্ক")} hint={tt("Confirm Cash-on-Delivery orders and hand them to the courier.", "ক্যাশ অন ডেলিভারির অর্ডার নিশ্চিত করুন, তারপর কুরিয়ারে দিন।")}>
        <Button size="small" variant="secondary" data-kc-dup isLoading={sync.isPending} onClick={() => sync.mutate()}><T en="Check courier updates" bn="কুরিয়ারের খবর দেখুন" /></Button>
      </Hero>
      <div className="px-6 py-4 max-md:px-4 max-md:py-3">
        <div role="tablist" aria-label={tt("Order stage", "অর্ডারের ধাপ")} className="grid grid-cols-5 gap-3 max-lg:grid-cols-3 max-md:grid-cols-2">
          {TABS.map((t) => <StatCard key={t.key} className="max-md:min-w-[150px] max-md:snap-start" tone={LOOK[t.key].tone} icon={LOOK[t.key].icon} label={tt(t.label, t.bn)} value={data?.[t.key]?.length ?? "–"} hint={tt(LOOK[t.key].short, LOOK[t.key].shortBn)} active={tab === t.key} onClick={() => { setTab(t.key); setPicked([]); setPage(0) }} />)}
        </div>
        <Callout tone={LOOK[tab].tone} icon={<InformationCircleSolid />} className="mt-3 max-md:hidden">{tt(current.hint, current.hintBn)}</Callout>
      </div>
      <div className={`flex flex-wrap items-center justify-between gap-3 px-6 py-3 max-md:px-4 max-md:py-2 ${picked.length ? "" : "max-md:hidden"}`}>
        <div className={`flex items-center gap-2 max-md:flex-wrap ${picked.length ? "" : "max-md:hidden"}`}>
          {picked.length ? <Badge size="xsmall" color="green">{tt(`${picked.length} selected`, `${picked.length}টি বাছা হয়েছে`)}</Badge> : <Text size="xsmall" className="tabular-nums text-ui-fg-subtle">{tt("Select orders to print", "প্রিন্ট করতে অর্ডার বাছুন")}</Text>}
          <Button size="small" variant="secondary" disabled={!picked.length} onClick={() => openPrint("label", picked)}><T en="Labels" bn="লেবেল" /></Button>
          <Button size="small" variant="secondary" disabled={!picked.length} onClick={() => openPrint("slip", picked)}><T en="Packing slips" bn="প্যাকিং স্লিপ" /></Button>
          <Button size="small" variant="secondary" disabled={!picked.length} onClick={() => openPrint("invoice", picked)}><T en="Invoices" bn="ইনভয়েস" /></Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3 max-md:px-4 max-md:py-2">
        <div className="w-full max-w-[320px] max-md:w-auto max-md:min-w-0 max-md:max-w-none max-md:flex-1"><Input size="small" type="search" placeholder={tt("Order number, name, phone or city", "অর্ডার নম্বর, নাম, ফোন বা শহর")} aria-label={tt("Search orders", "অর্ডার খুঁজুন")} value={q} onChange={(e) => { setQ(e.target.value); setPage(0) }} /></div>
        <button type="button" aria-label={tt("Filter by area and payment", "এলাকা ও পেমেন্ট দিয়ে বাছুন")} aria-expanded={filtering} onClick={() => setFiltering(!filtering)} className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border md:hidden ${area || pay ? "border-ui-border-interactive bg-ui-bg-highlight" : "border-ui-border-base bg-ui-bg-base"}`}><Adjustments /></button>
        <button type="button" aria-label={tt("Check courier updates", "কুরিয়ারের খবর দেখুন")} disabled={sync.isPending} onClick={() => sync.mutate()} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-ui-border-base bg-ui-bg-base disabled:opacity-50 md:hidden"><ArrowPath className={sync.isPending ? "animate-spin" : ""} /></button>
        <div className={`kc-filters contents max-md:w-full max-md:gap-2 max-md:[&>*]:min-w-0 max-md:[&>*]:flex-1 ${filtering || area || pay ? "max-md:flex" : "max-md:hidden"}`}>
        <Pick label={tt("Anywhere", "সব জায়গা")} value={area} onChange={(v) => { setArea(v); setPage(0); setPicked([]) }} options={[{ value: "inside", label: tt("Inside Dhaka", "ঢাকার ভিতরে") }, { value: "outside", label: tt("Outside Dhaka", "ঢাকার বাইরে") }]} />
        <Pick label={tt("Any payment", "সব পেমেন্ট")} value={pay} onChange={(v) => { setPay(v); setPage(0); setPicked([]) }} options={[{ value: "cod", label: tt("Cash on delivery", "ক্যাশ অন ডেলিভারি") }, { value: "paid", label: tt("Already paid", "আগেই পরিশোধ") }]} />
        <ClearFilters on={!!(area || pay)} onClear={() => { setArea(""); setPay(""); setPage(0) }} />
        </div>
      </div>

      {isError ? (
        <LoadError what={tt("the order desk", "অর্ডার ডেস্ক")} onRetry={() => refetch()} />
      ) : isLoading ? (
        <RowsSkeleton rows={6} />
      ) : !rows.length ? (
        <Empty title={word || area || pay ? tt("No order matches that search", "এই খোঁজে কোনো অর্ডার পাওয়া যায়নি") : tt("All caught up", "সব কাজ শেষ")} hint={word || area || pay ? tt("Check the number or try part of the name.", "নম্বর ঠিক আছে কি না দেখুন, অথবা নামের কিছু অংশ লিখুন।") : tt(current.empty, current.emptyBn)} />
      ) : (
        <>
          <div className="overflow-x-auto"><Table className={`kc-orders ${picked.length ? "kc-picking" : ""}`}>
            <Table.Header>
              <Table.Row>
                <Table.HeaderCell data-label={tt("Select all on this page", "এই পাতার সব বাছুন")}>
                  {/* the label widens the tap area around the small box */}
                  <label className="flex h-9 w-9 cursor-pointer items-center justify-center">
                    <Checkbox checked={rows.every((r) => picked.includes(r.id))} aria-label={tt("Select all on this page", "এই পাতার সব বাছুন")}
                      onCheckedChange={(v) => setPicked((p) => (v ? [...new Set([...p, ...rows.map((r) => r.id)])] : p.filter((id) => !rows.some((r) => r.id === id))))} />
                  </label>
                </Table.HeaderCell>
                <Table.HeaderCell><T en="Order" bn="অর্ডার" /></Table.HeaderCell>
                <Table.HeaderCell><T en="Customer" bn="ক্রেতা" /></Table.HeaderCell>
                <Table.HeaderCell><T en="Phone" bn="ফোন" /></Table.HeaderCell>
                <Table.HeaderCell className="text-right"><T en="Total" bn="মোট" /></Table.HeaderCell>
                <Table.HeaderCell><T en="Payment" bn="পেমেন্ট" /></Table.HeaderCell>
                <Table.HeaderCell><T en="Source" bn="কোথা থেকে" /></Table.HeaderCell>
                <Table.HeaderCell>{tab === "in_transit" || tab === "returned" ? tt("Courier", "কুরিয়ার") : tt("Placed", "অর্ডারের সময়")}</Table.HeaderCell>
                {tab === "to_confirm" && <Table.HeaderCell className="w-64"><T en="After the call" bn="কলের পরে" /></Table.HeaderCell>}
                {tab === "to_ship" && <Table.HeaderCell className="w-64"><T en="Hand to courier" bn="কুরিয়ারে দিন" /></Table.HeaderCell>}
                {tab === "returned" && <Table.HeaderCell className="w-64"><T en="The goods" bn="পণ্য" /></Table.HeaderCell>}
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {rows.map((r) => (
                <Table.Row key={r.id}>
                  <Table.Cell>
                    <label className="flex h-9 w-9 cursor-pointer items-center justify-center">
                      <Checkbox checked={picked.includes(r.id)} aria-label={tt(`Select #${r.display_id}`, `#${r.display_id} বাছুন`)}
                        onCheckedChange={(v) => setPicked((p) => (v ? [...p, r.id] : p.filter((x) => x !== r.id)))} />
                    </label>
                  </Table.Cell>
                  <Table.Cell><Link className="txt-compact-small-plus tabular-nums rounded-md bg-ui-bg-highlight px-2 py-1 text-ui-fg-interactive hover:text-ui-fg-interactive-hover" to={`/orders/${r.id}`}>#{r.display_id}</Link></Table.Cell>
                  <Table.Cell>
                    <div className="flex max-w-[52ch] items-start gap-3 py-2">
                      <Avatar name={r.name || r.phone} className="mt-0.5 max-md:hidden" />
                      <div className="kc-cust min-w-0">
                        <span className="txt-compact-small-plus text-ui-fg-base">{r.name}</span><span className="txt-compact-xsmall text-ui-fg-muted"> · {[r.address, r.city].filter(Boolean).join(", ")}</span>
                        {/* what they ordered, so staff can read it back on the call without opening the order */}
                        <div className="txt-compact-xsmall text-ui-fg-subtle">{(r.items || []).join(", ")}</div>
                      </div>
                    </div>
                  </Table.Cell>
                  <Table.Cell><a href={`tel:${r.phone}`} className="tabular-nums text-ui-fg-interactive hover:text-ui-fg-interactive-hover">{r.phone}</a></Table.Cell>
                  <Table.Cell className="text-right tabular-nums">{taka(r.total)}</Table.Cell>
                  <Table.Cell><PayChip pay={r.payment === "cod" ? "cash" : "online"} className="txt-compact-xsmall-plus whitespace-nowrap text-ui-fg-base">{r.payment === "cod" ? "COD" : tt("Paid online", "অনলাইনে পেইড")}</PayChip>{tab === "cancelled" && <Badge size="2xsmall" color="red" className="ml-1 md:hidden">{tt("Cancelled", "বাতিল")}</Badge>}</Table.Cell>
                  <Table.Cell>{r.source ? <Badge size="2xsmall" color="grey">{tt(SOURCE[r.source].label, SOURCE[r.source].bn)}</Badge> : <span className="text-ui-fg-muted" title={tt("Placed before the source was recorded", "উৎস রাখা শুরুর আগের অর্ডার")}>–</span>}</Table.Cell>
                  <Table.Cell className="tabular-nums">
                    {(tab === "in_transit" || tab === "returned") && r.courier
                      ? <><span>{courierName(r.courier.name)}</span> · {r.courier.courier_status || r.courier.status}</>
                      : <>{new Date(r.created_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}{(tab === "to_confirm" || tab === "to_ship") && <Waiting since={r.created_at} />}</>}
                  </Table.Cell>
                  {tab === "to_ship" && (
                    <Table.Cell>
                      {anyCourier ? (
                        <div className="flex flex-wrap gap-2">
                          {ready.map((c, i) => <Button key={c} size="small" variant={i ? "secondary" : "primary"} disabled={book.isPending} onClick={() => book.mutate({ id: r.id, courier: c, display_id: r.display_id })}>{COURIER_NAMES[c]}</Button>)}
                        </div>
                      ) : <Link to="/couriers" className="txt-compact-xsmall text-ui-fg-interactive hover:text-ui-fg-interactive-hover"><T en="No courier is connected yet: set one up" bn="এখনো কোনো কুরিয়ার যুক্ত হয়নি: সেট করুন" /></Link>}
                      <Button size="small" variant="transparent" className="mt-1 !text-ui-tag-red-text" disabled={answer.isPending} onClick={() => cancel(r)}><T en="Cancel order" bn="অর্ডার বাতিল" /></Button>
                    </Table.Cell>
                  )}
                  {tab === "returned" && (
                    <Table.Cell>
                      {r.restocked ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge size="2xsmall" color="green">{tt("Back in stock", "Stock-এ ফিরেছে")}</Badge>
                          <Button size="small" variant="transparent" disabled={back.isPending} onClick={() => back.mutate({ id: r.id, undo: true })}><T en="Undo" bn="ফিরিয়ে নিন" /></Button>
                        </div>
                      ) : (
                        <Button size="small" disabled={back.isPending} onClick={() => goodsBack(r)}><T en="Goods are back" bn="মাল ফেরত এসেছে" /></Button>
                      )}
                    </Table.Cell>
                  )}
                  {tab === "to_confirm" && (
                    <Table.Cell>
                      {justDone[r.id] ? (
                        <div className="flex min-h-11 items-center justify-center"><Badge color={justDone[r.id] === "confirmed" ? "green" : "red"}>{justDone[r.id] === "confirmed" ? tt("Confirmed ✓", "নিশ্চিত হয়েছে ✓") : tt("Cancelled", "বাতিল হয়েছে")}</Badge></div>
                      ) : (
                      <div className="flex gap-2">
                        <Button size="small" disabled={answer.isPending} onClick={() => answer.mutate({ id: r.id, decision: "confirmed", display_id: r.display_id })}><T en="Confirm" bn="নিশ্চিত" /></Button>
                        <Button size="small" variant="secondary" className="!text-ui-tag-red-text" disabled={answer.isPending} onClick={() => cancel(r)}><T en="Cancel" bn="বাতিল" /></Button>
                      </div>
                      )}
                    </Table.Cell>
                  )}
                </Table.Row>
              ))}
            </Table.Body>
          </Table></div>
          <Pager page={page} pageSize={PAGE} count={found.length} onPage={setPage} />
        </>
      )}
    </Container>
  )
}

export const config = defineRouteConfig({ label: "Order desk", icon: Phone })
export default CodQueuePage
