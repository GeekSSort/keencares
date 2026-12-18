import { defineRouteConfig } from "@medusajs/admin-sdk"
import { BuildingTax, CurrencyDollar, InformationCircleSolid, Receipt, ShoppingCart, Trash } from "@medusajs/icons"
import { Button, Container, IconButton, Input, Label, Text, toast, usePrompt } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import { LoadError, RowsSkeleton } from "../../components/kc"
import { Callout, Hero, IconChip, StatCard } from "../../components/visual"
import { taka } from "../../lib/kc"
import { T, useT } from "../../lib/lang"
import { sdk } from "../../lib/sdk"
import { numberBox } from "../../lib/number-box.js"

type Settings = { on: boolean; country: string; name: string; rate: number; included: boolean; number: string }
type Period = { month: string; orders: number; sales: number; collected: number; paid: number; to_pay: number; credit: number }
type Data = { settings: Settings; report: { this_month: Period; last_month: Period } }
type Own = { product_id: string; title: string; thumbnail: string | null; rate: number }
type Found = { product_id: string; title: string; thumbnail: string | null }

/**
 * Starting points only: every figure can be changed below. Standard rates as of late 2026; some goods carry a
 * lower rate or none (in Bangladesh, medicine), which is what "Products with a different rate" is for.
 * `included`: how shops in that country usually show shelf prices.
 */
const COUNTRIES = [
  { key: "bd", label: "Bangladesh", bn: "বাংলাদেশ", name: "VAT", rate: 15, included: true, number: "BIN" },
  { key: "sa", label: "Saudi Arabia", bn: "সৌদি আরব", name: "VAT", rate: 15, included: true, number: "VAT number" },
  { key: "ae", label: "UAE", bn: "আরব আমিরাত", name: "VAT", rate: 5, included: true, number: "TRN" },
  { key: "in", label: "India", bn: "ভারত", name: "GST", rate: 18, included: true, number: "GSTIN" },
  { key: "pk", label: "Pakistan", bn: "পাকিস্তান", name: "Sales tax", rate: 18, included: true, number: "STRN" },
  { key: "my", label: "Malaysia", bn: "মালয়েশিয়া", name: "SST", rate: 10, included: true, number: "SST number" },
  { key: "sg", label: "Singapore", bn: "সিঙ্গাপুর", name: "GST", rate: 9, included: true, number: "GST number" },
  { key: "other", label: "Another country", bn: "অন্য দেশ", name: "VAT", rate: 0, included: true, number: "Tax number" },
] as const
const tap = "outline-hidden transition-[background-color,transform,box-shadow] duration-150 focus-visible:shadow-borders-focus active:scale-[0.98]"
const choice = (on: boolean) => `rounded-xl px-4 py-3 text-left ${tap} ${on ? "border-2 border-ui-tag-green-icon bg-ui-tag-green-bg" : "border-2 border-transparent bg-ui-bg-subtle hover:bg-ui-bg-subtle-hover"}`
const chip = (on: boolean) => `txt-compact-small-plus h-10 rounded-full px-4 ${tap} ${on ? "bg-ui-bg-interactive text-ui-fg-on-color" : "bg-ui-tag-purple-bg text-ui-tag-purple-text hover:bg-ui-bg-subtle-hover"}`
const monthName = (ym: string) => new Date(ym + "-01T00:00:00Z").toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" })
const Step = ({ n, title, bn, children }: { n: number; title: string; bn: string; children: React.ReactNode }) => (
  <section className="space-y-3">
    <Text weight="plus" className="flex items-center gap-2"><span className="flex h-8 w-8 items-center justify-center rounded-full bg-ui-bg-interactive text-sm font-semibold text-ui-fg-on-color shadow-elevation-card-rest">{n}</span><T en={title} bn={bn} /></Text>
    {children}
  </section>
)
const Row = ({ label, value, strong }: { label: string; value: string; strong?: boolean }) => (
  <div className={`flex items-baseline justify-between gap-3 tabular-nums ${strong ? "txt-compact-medium-plus mt-2 rounded-xl bg-ui-tag-orange-bg px-3 py-2 text-ui-tag-orange-text" : "txt-compact-small text-ui-fg-subtle"}`}><span>{label}</span><span>{value}</span></div>
)

/** What one month's tax comes to: collected from customers, less what was paid to suppliers. */
const Month = ({ p, name }: { p: Period; name: string }) => {
  const t = useT()
  return (
  <Container className="space-y-2 border-t-4 border-t-ui-tag-blue-icon p-5">
    <Text weight="plus">{monthName(p.month)}</Text>
    <Row label={t(`Sales (${p.orders} orders)`, `বিক্রি (${p.orders}টি অর্ডার)`)} value={taka(p.sales)} />
    <Row label={t(`${name} collected from customers`, `ক্রেতার কাছ থেকে আদায় করা ${name}`)} value={taka(p.collected)} />
    <Row label={t(`${name} you paid on purchases`, `মাল কেনায় আপনার দেওয়া ${name}`)} value={`− ${taka(p.paid)}`} />
    <Row strong label={p.credit ? t(`${name} credit to carry forward`, `${name} জমা, পরের মাসে যাবে`) : t(`${name} to pay`, `${name} দিতে হবে`)} value={taka(p.credit || p.to_pay)} />
  </Container>
  )
}

/**
 * Sales tax, set by the owner: whether the shop charges it, what it is called, the rate, whether shelf prices
 * already include it, and the registration number for receipts. Countries differ on every one of these, so
 * nothing is fixed. Below the settings: what is owed for this month and last, and products taxed differently.
 */
const TaxPage = () => {
  const qc = useQueryClient()
  const t = useT()
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ["kc-tax"], queryFn: () => sdk.client.fetch<Data>("/admin/kc/tax") })
  const own = useQuery({ queryKey: ["kc-tax-products"], queryFn: () => sdk.client.fetch<{ products: Own[] }>("/admin/kc/tax/products") })
  const [f, setF] = useState<Settings | null>(null)
  const [rate, setRate] = useState("")
  const [editing, setEditing] = useState(false) // the two questions; closed once answered
  useEffect(() => { if (data && !f) { setF(data.settings); setRate(data.settings.rate ? String(data.settings.rate) : "") } }, [data])
  const [q, setQ] = useState("")
  const search = useQuery({ queryKey: ["kc-tax-find", q], queryFn: () => sdk.client.fetch<{ items: Found[] }>("/admin/kc/counter/items", { query: { q } }), enabled: q.trim().length >= 2 })
  const refresh = () => { for (const k of ["kc-tax", "kc-tax-products", "kc-dashboard", "kc-counter", "kc-counter-items"]) qc.invalidateQueries({ queryKey: [k] }) }

  const n = Number(rate)
  const problem = !f ? "" : !(n > 0) ? t("Type the rate", "কত শতাংশ, লিখুন") : n > 50 ? t("A rate above 50% is not allowed here", "50%-এর বেশি এখানে দেওয়া যায় না") : f.name.trim().length < 2 ? t("Give the tax a name", "ট্যাক্সের একটা নাম দিন") : ""
  const save = useMutation({
    // `on` false switches the tax off; otherwise saving the form switches it on with the numbers typed
    mutationFn: (on: boolean | void) => sdk.client.fetch<{ settings: Settings }>("/admin/kc/tax", { method: "POST", body: { ...f!, on: on !== false, rate: on !== false ? n : 0, name: f!.name.trim() || "VAT", number: f!.number.trim() } }),
    onSuccess: (r) => {
      toast.success(r.settings.on ? t(`${r.settings.name} ${r.settings.rate}% is on`, `${r.settings.name} ${r.settings.rate}% চালু হয়েছে`) : t("The shop charges no tax", "দোকান কোনো ট্যাক্স নিচ্ছে না"), { description: r.settings.on ? (r.settings.included ? t("Prices stay the same; the tax is counted inside them.", "দাম একই থাকবে; ট্যাক্স দামের ভেতরেই ধরা হবে।") : t("The tax is now added on top at the till and at checkout.", "এখন থেকে কাউন্টারে ও ওয়েবসাইটে দামের উপরে ট্যাক্স যোগ হবে।")) : undefined })
      setF(r.settings); setRate(r.settings.rate ? String(r.settings.rate) : ""); setEditing(false); refresh()
    },
    onError: (e: any) => toast.error(t("Not saved", "সেভ হয়নি"), { description: e.message }),
  })
  // one rate for a whole category at once
  const prompt = usePrompt()
  const cats = useQuery({ queryKey: ["kc-tax-cats"], queryFn: () => sdk.admin.productCategory.list({ limit: 100, fields: "id,name,parent_category_id" } as any) })
  const [cat, setCat] = useState("")
  const [catRate, setCatRate] = useState("")
  const bulk = useMutation({
    mutationFn: (v: { category_id: string; rate: number | null }) => sdk.client.fetch<{ products: number }>("/admin/kc/tax/category", { method: "POST", body: v }),
    onSuccess: (r, v) => { toast.success(v.rate === null ? t(`${r.products} products are back on the shop's rate`, `${r.products}টি পণ্য আবার দোকানের হারে`) : t(`${r.products} products now at ${v.rate}%`, `${r.products}টি পণ্য এখন ${v.rate}%-এ`)); setCat(""); setCatRate(""); refresh() },
    onError: (e: any) => toast.error(t("Not saved", "সেভ হয়নি"), { description: e.message }),
  })
  const applyCategory = async (rate: number | null) => {
    const name = ((cats.data?.product_categories || []) as any[]).find((c) => c.id === cat)?.name || t("this category", "এই ক্যাটাগরি")
    const ok = await prompt({ variant: "confirmation", title: rate === null ? t(`Put ${name} back on the shop's rate?`, `${name} আবার দোকানের হারে নেবেন?`) : t(`Tax every product in ${name} at ${rate}%?`, `${name}-এর সব পণ্যে ${rate}% বসাবেন?`),
      description: rate === null ? t("Each product in the category loses its own rate.", "এই ক্যাটাগরির পণ্যগুলোর নিজের হার আর থাকবে না।") : t("Each product in the category gets this rate, replacing any rate it has now. Products you add to the category later start on the shop's rate.", "এই ক্যাটাগরির সব পণ্যে এই হার বসবে, আগের হার থাকলে বদলে যাবে। পরে যোগ করা পণ্য দোকানের হারেই শুরু হবে।"), confirmText: t("Yes, apply", "হ্যাঁ, বসান"), cancelText: t("Cancel", "বাতিল") })
    if (ok) bulk.mutate({ category_id: cat, rate })
  }
  const setOwn = useMutation({
    mutationFn: (v: { product_id: string; rate: number | null }) => sdk.client.fetch("/admin/kc/tax/products", { method: "POST", body: v }),
    onSuccess: () => refresh(),
    onError: (e: any) => toast.error(t("Not saved", "সেভ হয়নি"), { description: e.message }),
  })

  if (isError) return <Container className="p-0"><LoadError what={t("the tax settings", "ট্যাক্সের সেটিংস")} onRetry={() => refetch()} /></Container>
  if (isLoading || !f || !data) return <Container className="p-0"><RowsSkeleton rows={5} /></Container>
  const country = COUNTRIES.find((c) => c.key === f.country) || COUNTRIES[COUNTRIES.length - 1]
  const example = 115
  const saved = data.settings
  const cancel = () => { setF(saved); setRate(saved.rate ? String(saved.rate) : ""); setEditing(false) }
  const due = data.report.this_month

  return (
    <div className="flex flex-col gap-3">
      <Container className="divide-y p-0">
        <Hero icon={<BuildingTax />} title={t("Tax", "ভ্যাট / ট্যাক্স")} hint={t("VAT, GST or sales tax. Answer two questions once; receipts, the till, the website and the dashboard follow.", "ভ্যাট, জিএসটি বা সেলস ট্যাক্স। একবার দুটো প্রশ্নের উত্তর দিন; রসিদ, কাউন্টার, ওয়েবসাইট ও ড্যাশবোর্ড সেভাবেই চলবে।")} />

        {!editing ? (
          saved.on ? (
            /* the answer in one line, with one button to change it */
            <div className="m-5 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-2xl border border-ui-tag-green-border bg-ui-tag-green-bg px-5 py-4">
              <IconChip tone="green" size={44}><BuildingTax /></IconChip>
              <div className="min-w-0 flex-1">
                <p className="text-[24px] font-semibold leading-tight tracking-tight text-ui-fg-base tabular-nums">{saved.name} {saved.rate}%</p>
                <Text size="small" className="text-ui-fg-subtle">{saved.included ? t("Already inside your prices. Customers pay the price on the shelf.", "দামের ভেতরেই আছে। ক্রেতা গায়ের দামই দেয়।") : t("Added on top of your prices when the customer pays.", "ক্রেতা টাকা দেওয়ার সময় দামের উপরে যোগ হয়।")}{saved.number ? t(` · No. ${saved.number}`, ` · নং ${saved.number}`) : ""}</Text>
              </div>
              <Button variant="secondary" onClick={() => setEditing(true)}><T en="Change" bn="বদলান" /></Button>
            </div>
          ) : (
            /* one question, two answers */
            <div className="space-y-3 px-6 py-5">
              <Text weight="plus"><T en="Does your shop charge VAT or tax?" bn="আপনার দোকান কি ভ্যাট বা ট্যাক্স নেয়?" /></Text>
              <div className="grid gap-2 sm:grid-cols-2">
                <div className={choice(true)}>
                  <span className="txt-compact-medium-plus block text-ui-fg-base"><T en="No" bn="না" /></span>
                  <span className="txt-compact-small text-ui-fg-subtle"><T en="This is how it is now. Nothing is added to prices and nothing is counted as tax." bn="এখন এভাবেই আছে। দামে কিছু যোগ হয় না, ট্যাক্স হিসাবেও কিছু ধরা হয় না।" /></span>
                </div>
                <button type="button" autoFocus className={choice(false)} onClick={() => { const c = COUNTRIES[0]; setF({ ...f, on: true, country: f.country || c.key, name: f.name || c.name }); if (!rate) setRate(String(saved.rate || c.rate)); setEditing(true) }}>
                  <span className="txt-compact-medium-plus block text-ui-fg-base"><T en="Yes, set it up" bn="হ্যাঁ, সেট করুন" /></span>
                  <span className="txt-compact-small text-ui-fg-subtle"><T en="For a shop registered for VAT or GST. Two questions." bn="ভ্যাট বা জিএসটি নিবন্ধন করা দোকানের জন্য। দুটো প্রশ্ন।" /></span>
                </button>
              </div>
            </div>
          )
        ) : (
          <form className="space-y-6 px-6 py-6" onSubmit={(e) => { e.preventDefault(); if (!problem) save.mutate() }} onKeyDown={(e) => { if (e.key === "Escape") cancel() }}>
            <Step n={1} title="How much is it?" bn="কত শতাংশ?">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2">
                  <Input id="t-rate" autoFocus min={0} max={50} step="any" aria-label={t("Tax rate in percent", "ট্যাক্স কত শতাংশ")} className="h-12 w-28 text-[20px] font-semibold tabular-nums" value={rate} {...numberBox((e) => setRate(e.target.value), { decimal: true })} />
                  <Text weight="plus">%</Text>
                </div>
                <label className="txt-compact-small flex items-center gap-2 text-ui-fg-subtle"><T en="Usual rate in" bn="যে দেশের চলতি হার" />
                  <select aria-label={t("Country", "দেশ")} value={f.country} className="txt-compact-small h-8 rounded-md bg-ui-bg-field px-2 text-ui-fg-base shadow-borders-base outline-hidden focus:shadow-borders-interactive-with-active"
                    onChange={(e) => { const c = COUNTRIES.find((x) => x.key === e.target.value)!; setF({ ...f, country: c.key, name: c.name, included: c.included }); setRate(c.rate ? String(c.rate) : "") }}>
                    {COUNTRIES.map((c) => <option key={c.key} value={c.key}>{t(c.label, c.bn)}{c.rate ? ` (${c.name} ${c.rate}%)` : ""}</option>)}
                  </select>
                </label>
              </div>
            </Step>

            <Step n={2} title="Is it already inside your prices?" bn="দামের মধ্যে আছে?">
              <div role="radiogroup" aria-label={t("Whether prices include the tax", "দামের ভেতরে ট্যাক্স আছে কি না")} className="grid gap-2 sm:grid-cols-2">
                <button type="button" role="radio" aria-checked={f.included} onClick={() => setF({ ...f, included: true })} className={choice(f.included)}>
                  <span className="txt-compact-medium-plus block text-ui-fg-base"><T en="Yes, it is inside the price" bn="দামের ভেতরে" /></span>
                  <span className="txt-compact-small tabular-nums text-ui-fg-subtle">{t(`A product marked ${taka(example)} costs the customer ${taka(example)}${n > 0 ? `; ${taka(Math.round(((example * n) / (100 + n)) * 100) / 100)} of that is ${f.name || "tax"}` : ""}.`, `${taka(example)} দামের পণ্যে ক্রেতা দেয় ${taka(example)}${n > 0 ? `; এর মধ্যে ${taka(Math.round(((example * n) / (100 + n)) * 100) / 100)} ${f.name || "ট্যাক্স"}` : ""}।`)}</span>
                </button>
                <button type="button" role="radio" aria-checked={!f.included} onClick={() => setF({ ...f, included: false })} className={choice(!f.included)}>
                  <span className="txt-compact-medium-plus block text-ui-fg-base"><T en="No, add it on top" bn="দামের উপরে" /></span>
                  <span className="txt-compact-small tabular-nums text-ui-fg-subtle">{t(`A product marked ${taka(example)} costs the customer ${taka(n > 0 ? Math.round(example * (100 + n)) / 100 : example)}${n > 0 ? `: ${taka(Math.round(example * n) / 100)} ${f.name || "tax"} is added when they pay` : ""}.`, `${taka(example)} দামের পণ্যে ক্রেতা দেয় ${taka(n > 0 ? Math.round(example * (100 + n)) / 100 : example)}${n > 0 ? `: টাকা দেওয়ার সময় ${taka(Math.round(example * n) / 100)} ${f.name || "ট্যাক্স"} যোগ হয়` : ""}।`)}</span>
                </button>
              </div>
            </Step>

            {/* rarely needed: closed until asked for */}
            <details className="group">
              <summary className="txt-compact-small-plus cursor-pointer rounded text-ui-fg-interactive outline-hidden focus-visible:shadow-borders-focus"><T en="Name on receipts and your registration number (optional)" bn="রসিদে যে নাম থাকবে ও আপনার নিবন্ধন নম্বর (চাইলে)" /></summary>
              <div className="mt-3 flex flex-wrap items-end gap-3">
                <div className="space-y-1"><Label htmlFor="t-name" size="small"><T en="Name on receipts" bn="রসিদে নাম" /></Label><Input id="t-name" maxLength={20} className="w-40" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
                <div className="space-y-1"><Label htmlFor="t-no" size="small">{t(`Your ${country.number}`, `আপনার ${country.number}`)}</Label><Input id="t-no" maxLength={40} className="w-56" placeholder={t("Printed on receipts and invoices", "রসিদ ও ইনভয়েসে ছাপা হবে")} value={f.number} onChange={(e) => setF({ ...f, number: e.target.value })} /></div>
              </div>
            </details>

            <div className="flex flex-wrap items-center gap-3 border-t border-ui-border-base pt-4">
              <Button type="submit" disabled={!!problem} isLoading={save.isPending}><T en="Save" bn="সেভ" /></Button>
              <Button type="button" variant="secondary" onClick={cancel}><T en="Cancel" bn="বাতিল" /></Button>
              {saved.on && <Button type="button" variant="transparent" onClick={async () => { if (await prompt({ variant: "danger", title: t("Stop charging tax?", "ট্যাক্স নেওয়া বন্ধ করবেন?"), description: t("Nothing will be added to prices or counted as tax from the next sale. Earlier orders keep the tax they were made with.", "পরের বিক্রি থেকে দামে কিছু যোগ হবে না, ট্যাক্স হিসাবেও ধরা হবে না। আগের অর্ডারের ট্যাক্স যেমন ছিল তেমনই থাকবে।"), confirmText: t("Yes, switch it off", "হ্যাঁ, বন্ধ করুন"), cancelText: t("Cancel", "বাতিল") })) save.mutate(false) }}><T en="Switch tax off" bn="ট্যাক্স বন্ধ করুন" /></Button>}
              <Text size="small" className="text-ui-fg-muted">{problem || t("It applies from the next sale. Earlier orders keep the tax they were made with.", "পরের বিক্রি থেকে চালু হবে। আগের অর্ডারের ট্যাক্স যেমন ছিল তেমনই থাকবে।")}</Text>
            </div>
          </form>
        )}
      </Container>

      {saved.on && !editing && (
        <>
          {/* the number the owner came for, first and large */}
          <Container className="space-y-4 p-5">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
              <StatCard className="col-span-2 md:col-span-1" tone={due.credit ? "green" : "orange"} icon={<CurrencyDollar />} label={due.credit ? t(`${saved.name} credit for ${monthName(due.month)}`, `${monthName(due.month)}-এর ${saved.name} জমা`) : t(`${saved.name} to pay for ${monthName(due.month)} so far`, `${monthName(due.month)}: এ পর্যন্ত ${saved.name} দিতে হবে`)} value={taka(due.credit || due.to_pay)} />
              <StatCard tone="green" icon={<ShoppingCart />} label={t("Collected from customers", "ক্রেতার কাছ থেকে আদায়")} value={taka(due.collected)} />
              <StatCard tone="blue" icon={<Receipt />} label={t("Paid on purchases", "মাল কেনায় দেওয়া")} value={taka(due.paid)} />
            </div>
            <details>
              <summary className="txt-compact-small-plus cursor-pointer rounded text-ui-fg-interactive outline-hidden focus-visible:shadow-borders-focus"><T en="Show the working, and last month" bn="হিসাব ও গত মাস দেখুন" /></summary>
              <div className="mt-3 grid gap-3 md:grid-cols-2"><Month p={data.report.this_month} name={saved.name} /><Month p={data.report.last_month} name={saved.name} /></div>
              <Callout tone="blue" icon={<InformationCircleSolid />} className="mt-3">{t(`Counted from orders made after tax was switched on. ${saved.name} paid on purchases is the amount you type on each New purchase. Give these figures to your accountant; they are not a filed return. The Dashboard's month report has the same numbers as a spreadsheet.`, `ট্যাক্স চালু করার পরের অর্ডার থেকে হিসাব করা। মাল কেনায় দেওয়া ${saved.name} হলো প্রতিবার “মাল এসেছে”-তে যে অঙ্ক লেখেন। এই হিসাব আপনার হিসাবরক্ষককে দিন; এটা জমা দেওয়া রিটার্ন নয়। ড্যাশবোর্ডের “মাসের হিসাব”-এ একই সংখ্যা এক্সেল ফাইলে পাবেন।`)}</Callout>
            </details>
          </Container>

          <Container className="p-0">
            <details>
              <summary className="flex cursor-pointer items-baseline justify-between gap-3 px-6 py-4 outline-hidden hover:bg-ui-bg-base-hover focus-visible:shadow-borders-focus">
                <Text weight="plus" className="flex items-center gap-3"><IconChip tone="purple" size={32}><Receipt /></IconChip><span><T en="Products with a different rate" bn="আলাদা হারের পণ্য" /> <span className="txt-compact-small text-ui-fg-subtle">· {own.data?.products.length ? t(`${own.data.products.length} product${own.data.products.length === 1 ? "" : "s"}`, `${own.data.products.length}টি পণ্য`) : t(`none: everything is ${saved.rate}%`, `নেই: সব পণ্যে ${saved.rate}%`)}</span></span></Text>
                <Text size="small" className="text-ui-fg-interactive"><T en="Open" bn="খুলুন" /></Text>
              </summary>
              <div className="divide-y border-t border-ui-border-base">
                <div className="space-y-3 px-6 py-4">
                  <Callout tone="purple" icon={<InformationCircleSolid />} className="max-w-[70ch]">{t(`Only for goods taxed differently, such as medicine. Find the product and type its rate (0 = no ${saved.name}).`, `শুধু আলাদা হারের মালের জন্য, যেমন ওষুধ। পণ্য খুঁজে তার হার লিখুন (0 = ${saved.name} নেই)।`)}</Callout>
                  <div className="relative max-w-[520px]">
                    <Input type="search" autoComplete="off" placeholder={t("Scan the barcode, or type the product's name", "বারকোড স্ক্যান করুন, অথবা পণ্যের নাম লিখুন")} aria-label={t("Find a product", "পণ্য খুঁজুন")} value={q} onChange={(e) => setQ(e.target.value)} />
                    {q.trim().length >= 2 && (
                      <div className="absolute z-10 mt-1 max-h-72 w-full overflow-y-auto rounded-lg bg-ui-bg-base shadow-elevation-flyout">
                        {search.isLoading ? <Text size="small" className="px-3 py-2 text-ui-fg-muted"><T en="Searching" bn="খোঁজা হচ্ছে" /></Text>
                          : !search.data?.items.length ? <Text size="small" className="px-3 py-2 text-ui-fg-muted"><T en="No product found" bn="কোনো পণ্য পাওয়া যায়নি" /></Text>
                          : search.data.items.slice(0, 12).map((p) => (
                            <button key={p.product_id} type="button" onClick={() => { setOwn.mutate({ product_id: p.product_id, rate: 0 }); setQ("") }} className="flex w-full items-center gap-3 px-3 py-2 text-left outline-hidden hover:bg-ui-bg-base-hover focus-visible:bg-ui-bg-base-hover">
                              {p.thumbnail ? <img src={p.thumbnail} alt="" className="h-8 w-8 shrink-0 rounded-md bg-white object-contain" /> : <span className="h-8 w-8 shrink-0 rounded-md bg-ui-bg-subtle" />}
                              <span className="txt-compact-small line-clamp-2">{p.title}</span>
                            </button>
                          ))}
                      </div>
                    )}
                  </div>
                </div>
                <div className="space-y-3 px-6 py-4">
                  <Text size="small" weight="plus"><T en="Or a whole category at once" bn="অথবা পুরো ক্যাটাগরি" /></Text>
                  <div className="flex flex-wrap gap-2">
                    {((cats.data?.product_categories || []) as any[]).filter((c) => !c.parent_category_id).map((c) => <button key={c.id} type="button" aria-pressed={cat === c.id} onClick={() => setCat(cat === c.id ? "" : c.id)} className={chip(cat === c.id)}>{c.name}</button>)}
                  </div>
                  {cat && (
                    <div className="flex flex-wrap items-center gap-2">
                      <Input min={0} max={50} step="any" aria-label={t("Rate for the category", "ক্যাটাগরির হার")} placeholder={t("Rate %", "হার %")} className="w-28 tabular-nums" value={catRate} {...numberBox((e) => setCatRate(e.target.value), { decimal: true })} />
                      <Button disabled={catRate === "" || !(Number(catRate) >= 0) || Number(catRate) > 50 || bulk.isPending} isLoading={bulk.isPending} onClick={() => applyCategory(Number(catRate))}><T en="Apply to every product in it" bn="এর সব পণ্যে বসান" /></Button>
                      <Button variant="secondary" disabled={bulk.isPending} onClick={() => applyCategory(null)}><T en="Back to the shop's rate" bn="আবার দোকানের হারে" /></Button>
                      {bulk.isPending && <Text size="small" className="text-ui-fg-muted"><T en="Working through the products. This can take a minute." bn="পণ্যগুলোতে বসানো হচ্ছে। এক মিনিট লাগতে পারে।" /></Text>}
                    </div>
                  )}
                </div>
                {(own.data?.products || []).map((p) => (
                  <OwnRate key={p.product_id} p={p} name={saved.name} onSave={(r) => setOwn.mutate({ product_id: p.product_id, rate: r })} />
                ))}
              </div>
            </details>
          </Container>
        </>
      )}
    </div>
  )
}

/** One product with its own rate: the box saves on Enter or on leaving it; the bin puts it back on the shop's rate. */
function OwnRate({ p, name, onSave }: { p: Own; name: string; onSave: (rate: number | null) => void }) {
  const t = useT()
  const [v, setV] = useState(String(p.rate))
  useEffect(() => setV(String(p.rate)), [p.rate])
  const commit = () => { const n = Number(v); if (v === "" || !(n >= 0) || n > 50) return setV(String(p.rate)); if (n !== p.rate) onSave(n) }
  return (
    <div className="flex items-center gap-3 px-6 py-2.5">
      {p.thumbnail ? <img src={p.thumbnail} alt="" className="h-9 w-9 shrink-0 rounded-md border border-ui-border-base bg-white object-contain" /> : <span className="h-9 w-9 shrink-0 rounded-md bg-ui-bg-subtle" />}
      <Text size="small" className="line-clamp-2 min-w-0 flex-1">{p.title}</Text>
      <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); commit() }}>
        <Input min={0} max={50} step="any" size="small" aria-label={t(`${name} rate for ${p.title}`, `${p.title}-এর ${name} হার`)} className="w-20 tabular-nums" value={v} {...numberBox((e) => setV(e.target.value), { decimal: true })} onBlur={commit} />
        <Text size="small" className="w-24 text-ui-fg-subtle">{Number(v) === 0 ? t(`% · no ${name}`, `% · ${name} নেই`) : "%"}</Text>
      </form>
      <IconButton size="small" variant="transparent" aria-label={t(`Put ${p.title} back on the shop's rate`, `${p.title} আবার দোকানের হারে নিন`)} onClick={() => onSave(null)}><Trash /></IconButton>
    </div>
  )
}

export const config = defineRouteConfig({ label: "Tax", icon: BuildingTax })
export default TaxPage
