import { defineRouteConfig } from "@medusajs/admin-sdk"
import { BellAlert } from "@medusajs/icons"
import { Badge, Button, Container, Drawer, Input, Switch, Text, toast } from "@medusajs/ui"
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { ClearFilters, Empty, enterNext, LoadError, PageHead, Pager, Pick, Pills, RowsSkeleton } from "../../components/kc"
import { taka } from "../../lib/kc"
import { useT } from "../../lib/lang"
import { sdk } from "../../lib/sdk"

type Contacted = { how: string; at: string; actor: string } | null
type Line = {
  phone: string; name: string; product_id: string; order_id: string; display_id: number | null; bought_at: string; quantity: number
  days_left: number; times: number; title: string; thumbnail: string | null; contacted: Contacted; stopped: boolean; can_sms: boolean; message: string
}
type Customer = { phone: string; name: string; orders: number; spent: number; first_at: string; last_at: string; counter: number; website: number; stopped: boolean }
type Settings = { auto: boolean; days_before: number; counter_sms: boolean }
type List = {
  rows: (Line | Customer)[]; count: number
  counts: { now: number; reminded: number; later: number; customers: number; missing: number }
  settings: Settings; came_back: { reminded: number; returned: number }
}
type Card = Customer & {
  shelf: Line[]
  recent: { id: string; display_id: number; created_at: string; total: number; canceled: boolean; counter: boolean; pieces: number }[]
  log: { id: string; how: string; note: string | null; actor: string; created_at: string; product: string | null }[]
}
type Tab = "now" | "reminded" | "later" | "customers" | "lasts"
type How = "sms" | "whatsapp" | "call" | "note" | "stop" | "resume"

const PAGE = 50
const KEYS = ["kc-crm", "kc-crm-card", "kc-crm-lasts"]
const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { timeZone: "Asia/Dhaka", day: "numeric", month: "short", year: "2-digit" })

/** Getting in touch, keeping a note, stopping reminders: one call, then every list on the page is read again. */
function useContact() {
  const qc = useQueryClient()
  const t = useT()
  return useMutation({
    mutationFn: (body: { phone: string; how: How; product_id?: string; order_id?: string; note?: string }) => sdk.client.fetch("/admin/kc/crm", { method: "POST", body }),
    onSuccess: (_r, v) => {
      toast.success({ sms: t("SMS sent", "এসএমএস পাঠানো হয়েছে"), whatsapp: t("Marked as reminded", "জানানো হয়েছে বলে রাখা হলো"), call: t("Marked as called", "কল করা হয়েছে বলে রাখা হলো"), note: t("Note saved", "নোট সেভ হয়েছে"), stop: t("No more reminders for this customer", "এই ক্রেতাকে আর মনে করানো হবে না"), resume: t("Reminders are back on", "আবার মনে করানো হবে") }[v.how])
      for (const k of KEYS) qc.invalidateQueries({ queryKey: [k] })
    },
    onError: (e: any) => toast.error(t("Not done", "হয়নি"), { description: e.message }),
  })
}

const Thumb = ({ src }: { src: string | null }) => src ? <img src={src} alt="" loading="lazy" className="h-10 w-10 shrink-0 rounded-md border border-ui-border-base bg-white object-contain" /> : <div className="h-10 w-10 shrink-0 rounded-md bg-ui-bg-subtle" />

function Left({ days }: { days: number }) {
  const t = useT()
  return days > 0 ? <Badge size="2xsmall" color={days <= 5 ? "orange" : "grey"}>{t(`${days} day${days === 1 ? "" : "s"} left`, `${days} দিন বাকি`)}</Badge>
    : days === 0 ? <Badge size="2xsmall" color="red">{t("Runs out today", "আজ শেষ")}</Badge>
    : <Badge size="2xsmall" color="red">{t(`Ran out ${-days} day${days === -1 ? "" : "s"} ago`, `${-days} দিন আগে শেষ`)}</Badge>
}

/** The three ways to reach a customer about one product. SMS only shows when the customer may be texted. */
function Reach({ l }: { l: Line }) {
  const t = useT()
  const contact = useContact()
  const about = { phone: l.phone, product_id: l.product_id, order_id: l.order_id }
  return (
    <div className="flex shrink-0 flex-wrap gap-2">
      {l.can_sms && <Button size="small" disabled={contact.isPending} onClick={() => contact.mutate({ ...about, how: "sms" })}>{t("Send SMS", "এসএমএস পাঠান")}</Button>}
      <Button size="small" variant="secondary" disabled={contact.isPending} onClick={() => { window.open(`https://wa.me/88${l.phone}?text=${encodeURIComponent(l.message)}`, "_blank", "noopener"); contact.mutate({ ...about, how: "whatsapp" }) }}>WhatsApp</Button>
      <Button size="small" variant="secondary" disabled={contact.isPending} onClick={() => contact.mutate({ ...about, how: "call" })}>{t("I called", "কল করেছি")}</Button>
    </div>
  )
}

function Lines({ rows, tab, onOpen }: { rows: Line[]; tab: Tab; onOpen: (phone: string) => void }) {
  const t = useT()
  const how = { sms: t("SMS", "এসএমএস"), whatsapp: "WhatsApp", call: t("Called", "কল") } as Record<string, string>
  return (
    <ul className="divide-y">
      {rows.map((l) => (
        <li key={l.phone + l.product_id} className="flex flex-col gap-3 px-6 py-3 lg:flex-row lg:items-center">
          <button type="button" onClick={() => onOpen(l.phone)} className="w-full shrink-0 rounded-md text-left outline-none focus-visible:shadow-borders-focus lg:w-44">
            <Text size="small" weight="plus" className="truncate">{l.name || t("Customer", "ক্রেতা")}</Text>
            <Text size="small" className="tabular-nums text-ui-fg-interactive">{l.phone}</Text>
          </button>
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <Thumb src={l.thumbnail} />
            <div className="min-w-0">
              <Text size="small" className="truncate">{l.title}</Text>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                <Left days={l.days_left} />
                <Text size="xsmall" className="tabular-nums text-ui-fg-muted">
                  {t(`Bought ${day(l.bought_at)}`, `কিনেছেন ${day(l.bought_at)}`)}{l.quantity > 1 ? ` × ${l.quantity}` : ""}{l.times > 1 ? ` · ${t(`${l.times} times`, `${l.times} বার`)}` : ""}
                  {l.contacted ? ` · ${how[l.contacted.how] || l.contacted.how} ${day(l.contacted.at)}${l.contacted.actor === "auto" ? ` (${t("automatic", "নিজে থেকে")})` : ""}` : ""}
                </Text>
              </div>
            </div>
          </div>
          {tab !== "later" && <Reach l={l} />}
        </li>
      ))}
    </ul>
  )
}

/** One customer: what they spent, what is on their shelf, notes, last orders. */
function CustomerCard({ phone, onClose }: { phone: string | null; onClose: () => void }) {
  const t = useT()
  const contact = useContact()
  const [note, setNote] = useState("")
  const { data, isLoading, isError } = useQuery({ queryKey: ["kc-crm-card", phone], queryFn: () => sdk.client.fetch<{ customer: Card }>("/admin/kc/crm/customer", { query: { phone: phone! } }), enabled: !!phone })
  const c = data?.customer
  const said = { sms: t("SMS sent", "এসএমএস পাঠানো"), whatsapp: "WhatsApp", call: t("Called", "কল করা হয়েছে"), note: t("Note", "নোট"), stop: t("Reminders stopped", "মনে করানো বন্ধ"), resume: t("Reminders back on", "মনে করানো চালু") } as Record<string, string>
  return (
    <Drawer open={!!phone} onOpenChange={(o) => { if (!o) { onClose(); setNote("") } }}>
      <Drawer.Content>
        <Drawer.Header><Drawer.Title>{c ? `${c.name || t("Customer", "ক্রেতা")} · ${c.phone}` : phone || ""}</Drawer.Title></Drawer.Header>
        <Drawer.Body className="flex flex-col gap-5 overflow-y-auto">
          {isLoading ? <Text size="small" className="text-ui-fg-muted">{t("Loading", "লোড হচ্ছে")}</Text>
            : isError || !c ? <Text size="small" className="text-ui-fg-error">{t("Could not load. Close this and try again.", "লোড হয়নি। বন্ধ করে আবার চেষ্টা করুন।")}</Text>
            : (<>
              <div className="grid grid-cols-3 gap-2 tabular-nums">
                {[[t("Spent", "মোট কেনা"), taka(c.spent)], [t("Orders", "অর্ডার"), String(c.orders)], [t("Last bought", "শেষ কেনা"), day(c.last_at)]].map(([k, v]) => (
                  <div key={k} className="rounded-xl bg-ui-bg-subtle px-3 py-2"><Text size="xsmall" className="text-ui-fg-muted">{k}</Text><Text weight="plus">{v}</Text></div>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <a className="txt-compact-small-plus rounded-md bg-ui-bg-subtle px-3 py-1.5 text-ui-fg-base outline-none focus-visible:shadow-borders-focus" href={`tel:${c.phone}`}>{t("Call", "কল করুন")} {c.phone}</a>
                <a className="txt-compact-small-plus rounded-md bg-ui-bg-subtle px-3 py-1.5 text-ui-fg-base outline-none focus-visible:shadow-borders-focus" href={`https://wa.me/88${c.phone}`} target="_blank" rel="noreferrer">WhatsApp</a>
                <Button size="small" variant="transparent" disabled={contact.isPending} onClick={() => contact.mutate({ phone: c.phone, how: c.stopped ? "resume" : "stop" })}>{c.stopped ? t("Remind again", "আবার মনে করান") : t("Stop reminders", "মনে করানো বন্ধ করুন")}</Button>
              </div>
              {c.stopped && <Text size="small" className="rounded-xl bg-ui-tag-orange-bg px-4 py-2 text-ui-tag-orange-text">{t("This customer asked not to be reminded.", "এই ক্রেতা মনে করাতে মানা করেছেন।")}</Text>}

              <section>
                <Text size="small" weight="plus" className="mb-2">{t("On their shelf", "তাদের শেলফে")}</Text>
                {!c.shelf.length ? <Text size="small" className="text-ui-fg-muted">{t("Nothing they bought has a \"lasts about\" yet.", "তাদের কেনা কোনো পণ্যে \"কত দিন চলে\" দেওয়া নেই।")}</Text>
                  : <ul className="flex flex-col gap-2">{c.shelf.map((l) => (
                    <li key={l.product_id} className="flex items-center gap-3"><Thumb src={l.thumbnail} /><div className="min-w-0 flex-1"><Text size="small" className="truncate">{l.title}</Text><Left days={l.days_left} /></div></li>
                  ))}</ul>}
              </section>

              <section>
                <Text size="small" weight="plus" className="mb-2">{t("Notes and what was said", "নোট ও যোগাযোগ")}</Text>
                <form onSubmit={(e) => { e.preventDefault(); if (note.trim()) contact.mutate({ phone: c.phone, how: "note", note }, { onSuccess: () => setNote("") }) }}>
                  <Input maxLength={500} placeholder={t("Write a note and press Enter", "নোট লিখে Enter চাপুন")} aria-label={t("Note about this customer", "এই ক্রেতা সম্পর্কে নোট")} value={note} onChange={(e) => setNote(e.target.value)} />
                </form>
                <ul className="mt-2 divide-y">{c.log.map((g) => (
                  <li key={g.id} className="py-2">
                    <Text size="small">{g.how === "note" ? g.note : `${said[g.how] || g.how}${g.product ? `: ${g.product}` : ""}`}</Text>
                    <Text size="xsmall" className="tabular-nums text-ui-fg-muted">{day(g.created_at)} · {g.actor === "auto" ? t("automatic", "নিজে থেকে") : g.actor}</Text>
                  </li>
                ))}</ul>
              </section>

              <section>
                <Text size="small" weight="plus" className="mb-2">{t("Last orders", "শেষ অর্ডারগুলো")}</Text>
                <ul className="divide-y tabular-nums">{c.recent.map((o) => (
                  <li key={o.id} className="flex items-center justify-between gap-3 py-2">
                    <a className="txt-compact-small text-ui-fg-interactive" href={`/app/orders/${o.id}`}>KC-{o.display_id}</a>
                    <Text size="small" className="flex-1 text-ui-fg-muted">{day(o.created_at)} · {o.counter ? t("counter", "কাউন্টার") : t("website", "ওয়েবসাইট")} · {t(`${o.pieces} pcs`, `${o.pieces} পিস`)}{o.canceled ? ` · ${t("cancelled", "বাতিল")}` : ""}</Text>
                    <Text size="small" weight="plus">{taka(o.total)}</Text>
                  </li>
                ))}</ul>
              </section>
            </>)}
        </Drawer.Body>
      </Drawer.Content>
    </Drawer>
  )
}

/** How long a pack of each product lasts. One number per row; Enter saves it and moves down. */
function Lasts({ q }: { q: string }) {
  const t = useT()
  const qc = useQueryClient()
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ["kc-crm-lasts", q], queryFn: () => sdk.client.fetch<{ items: { id: string; title: string; thumbnail: string | null; sold: number; days: number | null }[]; missing: number; filled: number }>("/admin/kc/crm/lasts", { query: { q } }), placeholderData: keepPreviousData })
  const save = useMutation({
    mutationFn: (v: { product_id: string; days: number | null }) => sdk.client.fetch("/admin/kc/crm/lasts", { method: "POST", body: v }),
    // the list is not read again here: a saved row stays where it is so Enter can walk down the page
    onSuccess: () => { toast.success(t("Saved", "সেভ হয়েছে")); qc.invalidateQueries({ queryKey: ["kc-crm"] }) },
    onError: (e: any) => toast.error(t("Not saved", "সেভ হয়নি"), { description: e.message }),
  })
  if (isLoading) return <RowsSkeleton rows={8} />
  if (isError) return <LoadError what={t("products", "পণ্য")} onRetry={refetch} />
  if (!data?.items.length) return <Empty title={q ? t("Nothing found", "কিছু পাওয়া যায়নি") : t("Every product has it", "সব পণ্যে দেওয়া আছে")} hint={t("Search a product's name to change its number.", "সংখ্যা বদলাতে পণ্যের নাম খুঁজুন।")} />
  return (
    <div onKeyDown={(e) => enterNext(e)}>
      <Text size="small" className="px-6 pb-2 text-ui-fg-subtle">{t("How many days does one pack last? Type the number and press Enter. Best sellers are first, so start from the top.", "এক প্যাক কত দিন চলে? সংখ্যা লিখে Enter চাপুন। বেশি বিক্রি হওয়া পণ্য আগে, তাই ওপর থেকে শুরু করুন।")}</Text>
      <ul className="divide-y">
        {data.items.map((p) => (
          <li key={p.id} className="flex items-center gap-3 px-6 py-2">
            <Thumb src={p.thumbnail} />
            <div className="min-w-0 flex-1"><Text size="small" className="truncate">{p.title}</Text><Text size="xsmall" className="tabular-nums text-ui-fg-muted">{t(`${p.sold} sold`, `${p.sold}টি বিক্রি`)}</Text></div>
            <Input type="number" min={1} max={730} inputMode="numeric" className="w-24 tabular-nums" placeholder={t("days", "দিন")} aria-label={`${p.title}: ${t("days one pack lasts", "এক প্যাক কত দিন চলে")}`} defaultValue={p.days ?? ""}
              onFocus={(e) => e.target.select()}
              onBlur={(e) => { const n = e.target.value === "" ? null : Math.round(Number(e.target.value)); if (n !== p.days && (n === null || (n >= 1 && n <= 730))) { p.days = n; save.mutate({ product_id: p.id, days: n }) } }} />
          </li>
        ))}
      </ul>
    </div>
  )
}

function SettingsPanel({ value, onDone }: { value: Settings; onDone: () => void }) {
  const t = useT()
  const qc = useQueryClient()
  const [s, setS] = useState({ ...value, days_before: String(value.days_before) })
  const days = Number(s.days_before)
  const ok = s.days_before !== "" && Number.isInteger(days) && days >= 0 && days <= 30
  const save = useMutation({
    mutationFn: () => sdk.client.fetch("/admin/kc/crm/settings", { method: "POST", body: { auto: s.auto, days_before: days, counter_sms: s.counter_sms } }),
    onSuccess: () => { toast.success(t("Saved", "সেভ হয়েছে")); qc.invalidateQueries({ queryKey: ["kc-crm"] }); onDone() },
    onError: (e: any) => toast.error(t("Not saved", "সেভ হয়নি"), { description: e.message }),
  })
  return (
    <form className="mx-6 mb-4 flex flex-col gap-3 rounded-xl bg-ui-bg-subtle px-4 py-3" onSubmit={(e) => { e.preventDefault(); if (ok) save.mutate() }}>
      <label className="flex items-center justify-between gap-4"><span><Text size="small" weight="plus">{t("Send the SMS automatically", "এসএমএস নিজে থেকে যাবে")}</Text><Text size="small" className="text-ui-fg-subtle">{t("Every day at 11 am, to customers who agreed to SMS. Off: you send each one from this page.", "প্রতিদিন সকাল ১১টায়, যারা এসএমএসে রাজি। বন্ধ থাকলে এই পাতা থেকে নিজে পাঠাবেন।")}</Text></span><Switch checked={s.auto} onCheckedChange={(auto) => setS({ ...s, auto })} /></label>
      <label className="flex items-center justify-between gap-4"><span><Text size="small" weight="plus">{t("Remind how many days before it runs out", "শেষ হওয়ার কত দিন আগে মনে করাবেন")}</Text><Text size="small" className="text-ui-fg-subtle">{t("Long enough for the delivery to arrive.", "ডেলিভারি পৌঁছাতে যত দিন লাগে।")}</Text></span><Input type="number" min={0} max={30} inputMode="numeric" className="w-20 tabular-nums" aria-label={t("Days before", "কত দিন আগে")} value={s.days_before} onChange={(e) => setS({ ...s, days_before: e.target.value })} /></label>
      <label className="flex items-center justify-between gap-4"><span><Text size="small" weight="plus">{t("Also text customers from the counter", "কাউন্টারের ক্রেতাকেও এসএমএস")}</Text><Text size="small" className="text-ui-fg-subtle">{t("They gave their number at the shop but ticked nothing. Off: they stay on this page for a call or WhatsApp.", "তারা দোকানে নম্বর দিয়েছেন, কিন্তু সম্মতি দেননি। বন্ধ থাকলে কল বা WhatsApp-এর জন্য এই পাতায় থাকবেন।")}</Text></span><Switch checked={s.counter_sms} onCheckedChange={(counter_sms) => setS({ ...s, counter_sms })} /></label>
      <div className="flex gap-2"><Button size="small" type="submit" disabled={!ok} isLoading={save.isPending}>{t("Save", "সেভ করুন")}</Button><Button size="small" type="button" variant="secondary" onClick={onDone}>{t("Cancel", "বাতিল")}</Button></div>
    </form>
  )
}

/**
 * Reminders: the shop's customer follow-up. "Remind now" is the work list (who is about to run out of what);
 * a row is done with one button and moves to "Reminded" until the customer buys again. Rules in lib/refills.ts.
 */
const RemindersPage = () => {
  const t = useT()
  const [tab, setTab] = useState<Tab>("now")
  const [q, setQ] = useState("")
  const [page, setPage] = useState(0)
  const [card, setCard] = useState<string | null>(null)
  const [settings, setSettings] = useState(false)
  const [where, setWhere] = useState("")
  const [sort, setSort] = useState("")
  const listTab = tab === "lasts" ? "now" : tab
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["kc-crm", listTab, tab === "lasts" ? "" : q, where, sort, page],
    queryFn: () => sdk.client.fetch<List>("/admin/kc/crm", { query: { tab: listTab, q: tab === "lasts" ? "" : q, where: where || undefined, sort: tab === "customers" ? sort || undefined : undefined, offset: page * PAGE, limit: PAGE } }),
    // keep the rows while searching or paging, but never show one tab's customers under another tab's buttons
    placeholderData: (prev, was) => (was?.queryKey[1] === listTab ? prev : prev && { ...prev, rows: [], count: 0 }),
  })
  const n = data?.counts, s = data?.settings, back = data?.came_back
  const empty = {
    now: [t("Nobody needs a reminder today", "আজ কাউকে মনে করাতে হবে না"), t("Customers show here a few days before their product runs out.", "পণ্য শেষ হওয়ার কয়েক দিন আগে ক্রেতারা এখানে আসবেন।")],
    reminded: [t("Nobody is waiting on a reminder", "কেউ অপেক্ষায় নেই"), t("Reminded customers stay here until they buy again.", "মনে করানো ক্রেতারা আবার না কেনা পর্যন্ত এখানে থাকবেন।")],
    later: [t("Nobody yet", "এখনও কেউ নেই"), t("Customers whose product still has time left show here.", "যাদের পণ্য এখনও অনেক দিন চলবে তারা এখানে থাকবেন।")],
    customers: [t("No customers yet", "এখনও কোনো ক্রেতা নেই"), t("Everyone who orders with a mobile number shows here.", "মোবাইল নম্বর দিয়ে যারা অর্ডার করেন তারা এখানে থাকবেন।")],
  }
  return (
    <Container className="p-0">
      <PageHead title={t("Reminders", "রিমাইন্ডার")} hint={t("Customers whose product is about to run out. Remind them and they buy again from you.", "যাদের পণ্য শেষ হয়ে আসছে। মনে করালে তারা আবার আপনার কাছ থেকেই কিনবেন।")}>
        <Input autoFocus type="search" className="w-full sm:w-64" placeholder={tab === "lasts" ? t("Search a product", "পণ্য খুঁজুন") : t("Mobile number, name or product", "মোবাইল নম্বর, নাম বা পণ্য")} aria-label={t("Search", "খুঁজুন")} value={q} onChange={(e) => { setQ(e.target.value); setPage(0) }} />
      </PageHead>
      {s && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-6 pb-3">
          <Text size="small" className="text-ui-fg-subtle">
            {s.auto ? t(`SMS goes by itself, ${s.days_before} days before.`, `এসএমএস নিজে থেকে যায়, ${s.days_before} দিন আগে।`) : t("SMS does not go by itself.", "এসএমএস নিজে থেকে যায় না।")}
            {back && back.reminded > 0 ? ` ${t(`${back.returned} of ${back.reminded} reminded customers bought again (last 90 days).`, `গত ৯০ দিনে মনে করানো ${back.reminded} জনের মধ্যে ${back.returned} জন আবার কিনেছেন।`)}` : ""}
          </Text>
          {!settings && <Button size="small" variant="transparent" onClick={() => setSettings(true)}>{t("Change", "বদলান")}</Button>}
        </div>
      )}
      {settings && s && <SettingsPanel value={s} onDone={() => setSettings(false)} />}
      <div className="overflow-x-auto px-6 pb-3">
        <Pills<Tab> scroll label={t("Which customers", "কোন ক্রেতা")} value={tab} onChange={(k) => { setTab(k); setPage(0); setQ(""); if (where === "repeat") setWhere("") }} tabs={[
          { key: "now", label: t("Remind now", "এখন মনে করান"), count: n?.now, alert: true },
          { key: "reminded", label: t("Reminded", "মনে করানো হয়েছে"), count: n?.reminded },
          { key: "later", label: t("Later", "পরে"), count: n?.later },
          { key: "customers", label: t("All customers", "সব ক্রেতা"), count: n?.customers },
          { key: "lasts", label: t("How long products last", "পণ্য কত দিন চলে"), count: n?.missing, alert: true },
        ]} />
      </div>
      {tab !== "lasts" && (
        <div className="flex flex-wrap items-center gap-2 px-6 pb-3">
          <Pick label={t("Website and counter", "ওয়েবসাইট ও কাউন্টার")} value={where} onChange={(v) => { setWhere(v); setPage(0) }} options={[
            { value: "website", label: t("Bought on the website", "ওয়েবসাইটে কিনেছেন") }, { value: "counter", label: t("Bought at the counter", "কাউন্টারে কিনেছেন") },
            ...(tab === "customers" ? [{ value: "repeat", label: t("Bought more than once", "একাধিকবার কিনেছেন") }] : []),
          ]} />
          {tab === "customers" && <Pick label={t("Newest buyer first", "নতুন ক্রেতা আগে")} value={sort} onChange={(v) => { setSort(v); setPage(0) }} options={[{ value: "spent", label: t("Spent the most first", "বেশি কেনা আগে") }, { value: "orders", label: t("Most orders first", "বেশি অর্ডার আগে") }]} />}
          <ClearFilters on={!!(where || sort)} onClear={() => { setWhere(""); setSort(""); setPage(0) }} />
          {!!data && <Text size="small" className="ml-auto tabular-nums text-ui-fg-muted">{t(`${data.count} shown`, `${data.count}টি দেখানো হচ্ছে`)}</Text>}
        </div>
      )}
      {tab === "lasts" ? <Lasts q={q} />
        : isLoading ? <RowsSkeleton rows={8} />
        : isError ? <LoadError what={t("the list", "তালিকা")} onRetry={refetch} />
        : !data?.rows.length ? (
          <Empty title={q || where ? t("Nothing found", "কিছু পাওয়া যায়নি") : empty[tab][0]} hint={empty[tab][1]}>
            {tab !== "customers" && !!n?.missing && <Button size="small" variant="secondary" onClick={() => { setTab("lasts"); setQ("") }}>{t(`${n.missing} products have no "lasts about" yet`, `${n.missing}টি পণ্যে "কত দিন চলে" দেওয়া নেই`)}</Button>}
          </Empty>
        )
        : tab === "customers" ? (
          <ul className="divide-y">
            {(data.rows as Customer[]).map((c) => (
              <li key={c.phone}>
                <button type="button" onClick={() => setCard(c.phone)} className="flex w-full items-center gap-4 px-6 py-3 text-left outline-none hover:bg-ui-bg-base-hover focus-visible:shadow-borders-focus">
                  <div className="min-w-0 flex-1">
                    <Text size="small" weight="plus" className="truncate">{c.name || t("Customer", "ক্রেতা")}{c.stopped ? ` · ${t("no reminders", "মনে করানো বন্ধ")}` : ""}</Text>
                    <Text size="small" className="tabular-nums text-ui-fg-muted">{c.phone} · {t(`${c.orders} order${c.orders === 1 ? "" : "s"}`, `${c.orders}টি অর্ডার`)} · {t(`last ${day(c.last_at)}`, `শেষ ${day(c.last_at)}`)}</Text>
                  </div>
                  <Text weight="plus" className="shrink-0 tabular-nums">{taka(c.spent)}</Text>
                </button>
              </li>
            ))}
          </ul>
        )
        : <Lines rows={data.rows as Line[]} tab={tab} onOpen={setCard} />}
      {tab !== "lasts" && <Pager page={page} pageSize={PAGE} count={data?.count || 0} onPage={setPage} />}
      <CustomerCard phone={card} onClose={() => setCard(null)} />
    </Container>
  )
}

export const config = defineRouteConfig({ label: "Reminders", icon: BellAlert })
export default RemindersPage
