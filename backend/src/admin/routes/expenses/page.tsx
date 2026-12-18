import { defineRouteConfig } from "@medusajs/admin-sdk"
import { CurrencyDollar, PencilSquare, PlusMini, Receipt, Trash, Tag, InformationCircleSolid } from "@medusajs/icons"
import { Badge, Button, Container, IconButton, Input, Label, Text, toast, usePrompt } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useRef, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { Key, LoadError, RowsSkeleton } from "../../components/kc"
import { Callout, Hero, StatCard, TONE, type Tone } from "../../components/visual"
import { taka, shortDay as day } from "../../lib/kc"
import { T, useLang, useT } from "../../lib/lang"
import { sdk } from "../../lib/sdk"
import { numberBox } from "../../lib/number-box.js"
import { DrawerTick } from "../../components/drawer-tick.js"
import { bigExpense } from "../../lib/checks.js"
import { useRequestKey } from "../../lib/request-key.js"

// keys match EXPENSE_CATEGORIES in api/admin/kc/expenses/validators.ts
const KINDS = [
  { key: "rent", label: "Rent", bn: "ভাড়া" },
  { key: "salaries", label: "Salaries", bn: "বেতন" },
  { key: "ads", label: "Ads", bn: "বিজ্ঞাপন" },
  { key: "courier", label: "Courier", bn: "কুরিয়ার" },
  { key: "packaging", label: "Packaging", bn: "প্যাকেজিং" },
  { key: "utilities", label: "Bills", bn: "বিদ্যুৎ, নেট, ফোন" },
  { key: "payment_fees", label: "bKash / card fees", bn: "ফি" },
  { key: "stock_purchase_other", label: "Transport, customs", bn: "পরিবহন" },
  { key: "other", label: "Other", bn: "অন্যান্য" },
] as const
// one colour per kind of expense: its button, its bar and its badge
const KIND_TONE: Record<string, Tone> = { rent: "purple", salaries: "blue", ads: "orange", courier: "green", packaging: "purple", utilities: "blue", payment_fees: "red", stock_purchase_other: "orange", other: "grey" }
const BAR: Record<Tone, string> = { green: "bg-ui-tag-green-icon", blue: "bg-ui-tag-blue-icon", orange: "bg-ui-tag-orange-icon", red: "bg-ui-tag-red-icon", purple: "bg-ui-tag-purple-icon", grey: "bg-ui-fg-muted" }
const toneOf = (key: string): Tone => KIND_TONE[key] || "grey"
type Expense = { id: string; spent_on: string; category: string; amount: number; note: string | null }
type Data = { month: string; expenses: Expense[]; total: number; by_category: Record<string, number>; last: Record<string, number> }

// today and this month as Dhaka calendar days, the same days the backend uses
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" })
const tap = "outline-hidden transition-[background-color,transform,box-shadow] duration-150 focus-visible:shadow-borders-focus active:scale-[0.98]"

/**
 * The shop's running costs. Two things on the page, in the order they are used:
 *   1. Add one: tap what it was for, type the amount, press Enter. The date is today unless changed.
 *   2. This month: the total, a bar per kind, and the list.
 * The cost of the products themselves is not entered here; that is a purchase.
 */
const ExpensesPage = () => {
  const qc = useQueryClient()
  const prompt = usePrompt()
  const lang = useLang()
  const t = useT()
  const label = (key: string) => { const k = KINDS.find((c) => c.key === key); return k ? t(k.label, k.bn) : key }
  const [month, setMonth] = useState(today().slice(0, 7))
  const [only, setOnly] = useState("") // show one kind of expense
  const [kind, setKind] = useState("")
  const [amount, setAmount] = useState("")
  const [date, setDate] = useState(today())
  const [note, setNote] = useState("")
  const [more, setMore] = useState(false) // date and note are tucked away: most expenses are today's and need no note
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ["kc-expenses", month], queryFn: () => sdk.client.fetch<Data>("/admin/kc/expenses", { query: { month } }) })
  const refresh = () => { qc.invalidateQueries({ queryKey: ["kc-expenses"] }); qc.invalidateQueries({ queryKey: ["kc-dashboard"] }) }

  const n = Number(amount)
  const tooBig = n > 100000000 // the server refuses it; say so in plain words
  const ready = !!kind && amount !== "" && Number.isInteger(n) && n > 0 && !tooBig && !!date
  const [drawer, setDrawer] = useState(false) // paid with cash from the till
  const requestKey = useRequestKey(kind, amount, date, note, drawer)
  const add = useMutation({
    mutationFn: (value: number) => sdk.client.fetch("/admin/kc/expenses", { method: "POST", body: { spent_on: date, category: kind, amount: value, note: note.trim() || null, from_drawer: drawer, request_key: `${requestKey}-${value}` } }),
    onSuccess: (_r, value) => {
      toast.success(t(`${label(kind)} · ${taka(value)} added`, `${label(kind)} · ${taka(value)} যোগ হয়েছে`))
      setMonth(date.slice(0, 7)); setKind(""); setAmount(""); setNote(""); setMore(false); setDate(today()); setDrawer(false)
      refresh()
    },
    onError: (e: any) => toast.error(t("Expense not saved", "খরচ সেভ হয়নি"), { description: e.message }),
  })
  const remove = useMutation({
    mutationFn: (id: string) => sdk.client.fetch(`/admin/kc/expenses/${id}`, { method: "DELETE" }),
    onSuccess: () => { toast.success(t("Expense deleted", "খরচ মুছে ফেলা হয়েছে")); refresh() },
    onError: (e: any) => toast.error(t("Could not delete", "মোছা যায়নি"), { description: e.message }),
  })
  const confirmRemove = async (e: Expense) => {
    if (await prompt({ title: t("Delete this expense?", "এই খরচ মুছবেন?"), description: t(`${label(e.category)} · ${taka(e.amount)} on ${day(e.spent_on)}. This cannot be undone.`, `${label(e.category)} · ${taka(e.amount)}, ${day(e.spent_on)}। মুছলে আর ফেরত আনা যাবে না।`), confirmText: t("Delete", "মুছুন"), cancelText: t("Keep", "রাখুন") })) remove.mutate(e.id)
  }
  // correcting a line: it turns into boxes where it stands
  const [editing, setEditing] = useState<Expense | null>(null)
  // an extra zero goes straight into the profit figure, so an unusual amount is asked about before it is saved
  const looksRight = async (value: number, category: string) =>
    !bigExpense(value, data?.last?.[category]) || prompt({ title: t(`Is it really ${taka(value)}?`, `সত্যিই ${taka(value)}?`), description: t(`${label(category)}. Check the zeros.`, `${label(category)}। শূন্যগুলো দেখে নিন।`), confirmText: t("Yes, save", "হ্যাঁ, সেভ করুন"), cancelText: t("No, go back", "না, ফিরে যাই") })
  const edit = useMutation({
    mutationFn: (e: Expense) => sdk.client.fetch(`/admin/kc/expenses/${e.id}`, { method: "POST", body: { spent_on: e.spent_on, category: e.category, amount: Number(e.amount), note: e.note?.trim() || null } }),
    onSuccess: () => { toast.success(t("Expense corrected", "খরচ ঠিক করা হয়েছে")); setEditing(null); refresh() },
    onError: (e: any) => toast.error(t("Not saved", "সেভ হয়নি"), { description: e.message }),
  })
  const editOk = !!editing && Number.isInteger(Number(editing.amount)) && Number(editing.amount) > 0 && !!editing.spent_on
  // "Add expense" (here, or the Dashboard's shortcut with ?add=1) goes to the choices and puts the keys on the first one
  const startAdding = () => {
    document.getElementById("add-expense")?.scrollIntoView({ behavior: "smooth", block: "start" })
    setTimeout(() => document.querySelector<HTMLButtonElement>("#add-expense [role=radio]")?.focus(), 30)
  }
  const [params] = useSearchParams()
  useEffect(() => { if (params.get("add")) startAdding() }, [])
  const pick = (key: string) => { setKind(key); setAmount(""); setTimeout(() => document.getElementById("x-amount")?.focus(), 30) }
  // keys 1-9 pick what it was for (when the cursor is not in a box), then the amount and Enter: no mouse needed
  const pickRef = useRef(pick)
  pickRef.current = pick
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.ctrlKey || e.metaKey || e.altKey) { if (e.key === "Escape") { setKind(""); (e.target as HTMLElement).blur?.() } return }
      const k = KINDS[Number(e.key) - 1]
      if (k) { e.preventDefault(); pickRef.current(k.key) }
    }
    window.addEventListener("keydown", on)
    return () => window.removeEventListener("keydown", on)
  }, [])
  const groups = Object.entries(data?.by_category || {}).sort((a, b) => b[1] - a[1])
  const biggest = groups[0]?.[1] || 1
  const lastTime = kind ? data?.last?.[kind] : undefined

  return (
    <div className="flex flex-col gap-3">
      <Container className="divide-y p-0">
        <Hero icon={<CurrencyDollar />} title={t("Expenses", "খরচ")} hint={t("Money the shop spends to run. Not what you pay for products: that is a purchase.", "দোকান চালাতে যে টাকা খরচ হয়। মাল কেনার টাকা এখানে নয়: সেটা “মাল কেনা”।")}>
          <Button size="small" variant="secondary" data-kc-dup onClick={startAdding}><PlusMini /><T en="Add expense" bn="খরচ যোগ করুন" /></Button>
        </Hero>

        {/* ---------- 1. add one ---------- */}
        <div id="add-expense" className="scroll-mt-4 space-y-4 px-6 py-5">
          <Text weight="plus"><T en="1. What did you pay for?" bn="১. কীসের খরচ?" /></Text>
          <div role="radiogroup" aria-label={t("What the expense was for", "কীসের খরচ")} className="grid grid-cols-2 gap-2 max-md:grid-cols-3 sm:grid-cols-3 lg:grid-cols-5">
            {KINDS.map((k, i) => (
              <button key={k.key} type="button" role="radio" aria-checked={kind === k.key} onClick={() => pick(k.key)}
                className={`flex min-h-[52px] items-center rounded-xl border px-4 py-2.5 text-left max-md:min-h-11 max-md:px-2 max-md:py-1.5 max-md:text-center ${tap} ${TONE[toneOf(k.key)].box} ${kind === k.key ? "ring-2 ring-ui-border-interactive" : "hover:-translate-y-0.5 hover:shadow-elevation-card-hover"}`}>
                <span className="txt-compact-medium-plus flex w-full items-center justify-between gap-2 text-ui-fg-base"><T en={k.label} bn={k.bn} /> <Key>{String(i + 1)}</Key></span>
              </button>
            ))}
          </div>

          {kind && (
            <form className={`space-y-3 rounded-2xl border p-4 ${TONE[toneOf(kind)].box}`} onSubmit={async (e) => { e.preventDefault(); if (ready && !add.isPending && await looksRight(n, kind)) add.mutate(n) }}>
              <Text weight="plus">{lang === "bn" ? <span lang="bn">২. কত টাকা?</span> : <>2. How much was the {label(kind).toLowerCase()}?</>}</Text>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[24px] font-semibold text-ui-fg-muted">৳</span>
                  <input id="x-amount" min={1} step={1} aria-label={t("Amount in taka", "কত টাকা")} value={amount} {...numberBox((e) => setAmount(e.target.value))}
                    className="h-14 w-56 rounded-xl bg-ui-bg-field pl-10 pr-4 text-[24px] font-semibold tabular-nums text-ui-fg-base shadow-borders-base outline-hidden transition-shadow [appearance:textfield] focus:shadow-borders-interactive-with-active [&::-webkit-inner-spin-button]:appearance-none" />
                </div>
                <Button type="submit" size="large" className="h-14 px-6" disabled={!ready} isLoading={add.isPending}><T en="Save" bn="সেভ" /> <Key>Enter</Key></Button>
                {/* a regular cost is one tap: the same amount as the last time this kind was entered */}
                {!!lastTime && <Button type="button" variant="secondary" className="h-14" disabled={add.isPending} onClick={() => add.mutate(lastTime)}><T en="Same as last time" bn="আগের বারের মতো" /> · {taka(lastTime)}</Button>}
              </div>
              {amount !== "" && !(Number.isInteger(n) && n > 0) && <Text size="small" className="text-ui-fg-error"><T en="Type the amount in whole taka." bn="পুরো টাকায় লিখুন।" /></Text>}
              {tooBig && <Text size="small" className="text-ui-fg-error"><T en="That is too large. Check the zeros." bn="টাকার অঙ্কটা অনেক বড়। শূন্যগুলো দেখে নিন।" /></Text>}
              <DrawerTick id="x-drawer" checked={drawer} onChange={setDrawer} />
              {!more ? (
                <Text size="small" className="text-ui-fg-subtle"><T en="Saved for today." bn="আজকের তারিখে সেভ হবে।" /> <button type="button" className="text-ui-fg-interactive outline-hidden hover:underline focus-visible:underline" onClick={() => setMore(true)}><T en="Another day, or add a note" bn="অন্য দিন, অথবা নোট দিন" /></button></Text>
              ) : (
                <div className="flex flex-wrap items-end gap-3">
                  <div className="space-y-1"><Label htmlFor="x-date" size="small"><T en="Day it was paid" bn="যেদিন দেওয়া হয়েছে" /></Label><Input id="x-date" type="date" max={today()} value={date} onChange={(e) => setDate(e.target.value)} /></div>
                  <div className="min-w-[14rem] flex-1 space-y-1"><Label htmlFor="x-note" size="small"><T en="Note (optional)" bn="নোট (চাইলে)" /></Label><Input id="x-note" maxLength={200} placeholder={t("October shop rent", "অক্টোবরের দোকান ভাড়া")} value={note} onChange={(e) => setNote(e.target.value)} /></div>
                </div>
              )}
            </form>
          )}
        </div>
      </Container>

      {/* ---------- 2. this month ---------- */}
      <Container className="divide-y p-0">
        <div className="space-y-4 px-6 py-4 max-md:px-4">
          <div>
            <Text size="small" className="text-ui-fg-subtle"><T en="Spent in" bn="যে মাসের খরচ" /></Text>
            <Input type="month" size="small" aria-label={t("Month", "মাস")} max={today().slice(0, 7)} value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} />
          </div>
          <div className="grid grid-cols-3 gap-3 max-md:grid-cols-2">
            <StatCard className="max-md:min-w-[150px] max-md:snap-start" tone="orange" icon={<CurrencyDollar />} label={t("Spent", "খরচ")} value={data ? taka(data.total) : "–"} hint={t("this month, all kinds", "এই মাসে, সব মিলিয়ে")} />
            <StatCard className="max-md:min-w-[150px] max-md:snap-start" tone="blue" icon={<Receipt />} label={t("Entries", "এন্ট্রি")} value={data ? data.expenses.length : "–"} hint={t("lines entered", "তোলা লাইন")} />
            <StatCard className="max-md:min-w-[150px] max-md:snap-start" tone={groups[0] ? toneOf(groups[0][0]) : "grey"} icon={<Tag />} label={t("Biggest", "সবচেয়ে বেশি")} value={groups[0] ? label(groups[0][0]) : "–"} valueClass="md:!text-xl" hint={groups[0] ? taka(groups[0][1]) : undefined} />
          </div>
        </div>
        {isError ? (
          <LoadError what={t("the expenses", "খরচ")} onRetry={() => refetch()} />
        ) : isLoading ? (
          <RowsSkeleton rows={4} />
        ) : !data?.expenses.length ? (
          <div className="p-6"><Callout tone="blue" icon={<InformationCircleSolid />}><T en="Nothing entered for this month yet. Tap what you paid for above." bn="এই মাসে এখনো কিছু তোলা হয়নি। উপরে কীসের খরচ, সেটায় চাপুন।" /></Callout></div>
        ) : (
          <>
            {/* where the money went: one bar per kind, longest first */}
            <div className="space-y-2 px-6 py-4">
              {groups.map(([key, sum]) => (
                <button type="button" key={key} aria-pressed={only === key} title={t("Show only this kind", "শুধু এই খরচ দেখান")} onClick={() => setOnly(only === key ? "" : key)}
                  className={`flex w-full items-center gap-3 rounded-md px-1 py-0.5 text-left outline-hidden transition-colors hover:bg-ui-bg-base-hover focus-visible:shadow-borders-focus ${only && only !== key ? "opacity-40" : ""}`}>
                  <Text size="small" className="w-40 shrink-0 truncate max-md:w-24">{label(key)}</Text>
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-ui-bg-subtle"><div className={`h-full rounded-full ${BAR[toneOf(key)]}`} style={{ width: `${Math.max(2, (sum / biggest) * 100)}%` }} /></div>
                  <Text size="small" weight="plus" className="w-24 shrink-0 text-right tabular-nums">{taka(sum)}</Text>
                </button>
              ))}
              <Text size="xsmall" className="px-1 text-ui-fg-muted">{only ? <button type="button" className="text-ui-fg-interactive outline-hidden focus-visible:shadow-borders-focus" onClick={() => setOnly("")}>{t(`Showing only ${label(only)}. Show everything`, `শুধু ${label(only)} দেখানো হচ্ছে। সব দেখান`)}</button> : t("Tap a line to see only that kind.", "শুধু একটি খরচ দেখতে লাইনে চাপুন।")}</Text>
            </div>
            {data.expenses.filter((e) => !only || e.category === only).map((e) => editing?.id === e.id ? (
              <form key={e.id} className="flex flex-wrap items-center gap-2 bg-ui-bg-subtle px-6 py-2.5" onSubmit={async (ev) => { ev.preventDefault(); if (editOk && await looksRight(Number(editing.amount), editing.category)) edit.mutate(editing) }}
                onKeyDown={(ev) => { if (ev.key === "Escape") setEditing(null) }}>
                <Input type="date" size="small" aria-label={t("Day it was paid", "যেদিন দেওয়া হয়েছে")} max={today()} className="w-40" value={editing.spent_on} onChange={(ev) => setEditing({ ...editing, spent_on: ev.target.value })} />
                <select aria-label={t("What it was for", "কীসের খরচ")} value={editing.category} onChange={(ev) => setEditing({ ...editing, category: ev.target.value })}
                  className="txt-compact-small h-8 rounded-md bg-ui-bg-field px-2 text-ui-fg-base shadow-borders-base outline-hidden focus:shadow-borders-interactive-with-active">
                  {KINDS.map((k) => <option key={k.key} value={k.key}>{lang === "bn" ? k.bn : k.label}</option>)}
                </select>
                <Input autoFocus min={1} step={1} size="small" aria-label={t("Amount in taka", "কত টাকা")} className="w-28 tabular-nums" value={String(editing.amount)} {...numberBox((ev) => setEditing({ ...editing, amount: ev.target.value as any }))} />
                <div className="min-w-[10rem] flex-1"><Input size="small" maxLength={200} aria-label={t("Note", "নোট")} placeholder={t("Note", "নোট")} value={editing.note || ""} onChange={(ev) => setEditing({ ...editing, note: ev.target.value })} /></div>
                <Button size="small" type="submit" disabled={!editOk} isLoading={edit.isPending}><T en="Save" bn="সেভ" /> <Key>Enter</Key></Button>
                <Button size="small" type="button" variant="secondary" onClick={() => setEditing(null)}><T en="Cancel" bn="বাতিল" /> <Key>Esc</Key></Button>
              </form>
            ) : (
              <div key={e.id} className="flex items-center gap-4 px-6 py-2.5 max-md:gap-2 max-md:px-4">
                <Text size="small" className="w-16 shrink-0 tabular-nums text-ui-fg-muted max-md:w-12">{day(e.spent_on)}</Text>
                <span className="w-44 shrink-0 max-md:w-auto max-md:min-w-0 max-md:shrink max-md:truncate"><Badge size="xsmall" color={toneOf(e.category) === "grey" ? "grey" : toneOf(e.category)}>{label(e.category)}</Badge></span>
                <Text size="small" className="min-w-0 flex-1 truncate text-ui-fg-subtle">{e.note}</Text>
                <Text size="small" weight="plus" className="tabular-nums">{taka(e.amount)}</Text>
                <IconButton size="small" variant="transparent" className="shrink-0 max-md:h-11 max-md:w-11" aria-label={t(`Edit ${label(e.category)} ${taka(e.amount)}`, `${label(e.category)} ${taka(e.amount)} বদলান`)} onClick={() => setEditing(e)}><PencilSquare /></IconButton>
                <IconButton size="small" variant="transparent" className="shrink-0 max-md:h-11 max-md:w-11" aria-label={t(`Delete ${label(e.category)} ${taka(e.amount)}`, `${label(e.category)} ${taka(e.amount)} মুছুন`)} onClick={() => confirmRemove(e)}><Trash /></IconButton>
              </div>
            ))}
          </>
        )}
      </Container>
    </div>
  )
}

export const config = defineRouteConfig({ label: "Expenses", icon: CurrencyDollar })
export default ExpensesPage
