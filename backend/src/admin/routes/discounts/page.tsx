import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ArrowPath, PencilSquare, ReceiptPercent, Trash, XMark } from "@medusajs/icons"
import { Badge, Button, Container, IconButton, Input, Label, Switch, Text, toast, usePrompt } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Link } from "react-router-dom"
import { Empty, LoadError, Pick, Pills, RowsSkeleton, usePhone } from "../../components/kc"
import { Hero, SectionTitle } from "../../components/visual"
import { looksLikePercent } from "../../lib/discount-check"
import { taka } from "../../lib/kc"
import { T, useT } from "../../lib/lang"
import { sdk } from "../../lib/sdk"

type Promo = { id: string; code: string; status: string; is_automatic?: boolean; application_method?: { type: "percentage" | "fixed"; value: number } }
const KINDS = [{ key: "percentage", label: "% off", bn: "% ছাড়" }, { key: "fixed", label: "৳ off", bn: "৳ ছাড়" }] as const

/**
 * Discount codes, the short way: a code, how much it takes off, and an on/off switch. A customer types the code
 * at checkout; the till has its own Discount box. Medusa's full promotion screens (rules, campaigns, limits) are
 * still there under "More options" for the rare case.
 */
const DiscountsPage = () => {
  const qc = useQueryClient()
  const prompt = usePrompt()
  const t = useT()
  const phone = usePhone() // on a phone: two tabs, and each add form sits behind a "New" button
  const [tab, setTab] = useState<"codes" | "sales">("codes")
  const [showForm, setShowForm] = useState(false)
  const off = (p: Promo) => (p.application_method?.type === "fixed" ? t(`${taka(Number(p.application_method.value))} off`, `${taka(Number(p.application_method.value))} ছাড়`) : t(`${Number(p.application_method?.value || 0)}% off`, `${Number(p.application_method?.value || 0)}% ছাড়`))
  const [code, setCode] = useState("")
  const [kind, setKind] = useState<"percentage" | "fixed">("percentage")
  const [value, setValue] = useState("")
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["kc-discounts"],
    queryFn: () => sdk.client.fetch<{ promotions: Promo[] }>("/admin/promotions", { query: { limit: 100, order: "-created_at", fields: "id,code,status,is_automatic,*application_method" } }),
  })
  const refresh = () => qc.invalidateQueries({ queryKey: ["kc-discounts"] })
  const n = Number(value)
  const clean = code.trim().toUpperCase().replace(/[^A-Z0-9-]/g, "")
  const taken = (data?.promotions || []).some((p) => p.code === clean)
  const problem = clean.length < 3 ? t("The code needs at least 3 letters or numbers", "কোডে কমপক্ষে 3টি অক্ষর বা সংখ্যা লাগবে")
    : taken ? t("This code already exists", "এই কোড আগে থেকেই আছে")
    : !Number.isInteger(n) || n < 1 ? t("Type how much it takes off", "কত ছাড়, লিখুন")
    : kind === "percentage" && n > 90 ? t("A discount of more than 90% is not allowed here", "90%-এর বেশি ছাড় এখানে দেওয়া যায় না")
    : ""
  const add = useMutation({
    mutationFn: () => sdk.client.fetch("/admin/promotions", { method: "POST", body: {
      // tax-inclusive: "৳100 off" takes ৳100 off the price the customer sees, not ৳100 plus VAT (it took ৳115 at 15%)
      code: clean, type: "standard", status: "active", is_automatic: false, is_tax_inclusive: true,
      application_method: { type: kind, target_type: "items", allocation: "across", value: n, currency_code: "bdt" },
    } }),
    onSuccess: () => { setShowForm(false); toast.success(t(`Code ${clean} is live`, `${clean} কোড চালু হয়েছে`), { description: t(`${kind === "fixed" ? taka(n) : `${n}%`} off the products in the bag.`, `ব্যাগের পণ্যে ${kind === "fixed" ? taka(n) : `${n}%`} ছাড়।`) }); setCode(""); setValue(""); refresh() },
    onError: (e: any) => toast.error(t("Code not saved", "কোড সেভ হয়নি"), { description: e.message }),
  })
  const toggle = useMutation({
    mutationFn: (p: Promo) => sdk.client.fetch(`/admin/promotions/${p.id}`, { method: "POST", body: { status: p.status === "active" ? "inactive" : "active" } }),
    onSuccess: () => refresh(),
    onError: (e: any) => toast.error(t("Not saved", "সেভ হয়নি"), { description: e.message }),
  })
  const remove = useMutation({
    mutationFn: (id: string) => sdk.client.fetch(`/admin/promotions/${id}`, { method: "DELETE" }),
    onSuccess: () => { toast.success(t("Code deleted", "কোড মুছে ফেলা হয়েছে")); refresh() },
    onError: (e: any) => toast.error(t("Could not delete", "মোছা যায়নি"), { description: e.message }),
  })
  // change how much a code takes off, in place
  const [editing, setEditing] = useState<{ id: string; value: string; kind: "percentage" | "fixed" } | null>(null)
  const editN = Number(editing?.value)
  const editOk = !!editing && Number.isInteger(editN) && editN >= 1 && !(editing.kind === "percentage" && editN > 90)
  const edit = useMutation({
    mutationFn: () => sdk.client.fetch(`/admin/promotions/${editing!.id}`, { method: "POST", body: { is_tax_inclusive: true, application_method: { type: editing!.kind, value: editN, currency_code: "bdt" } } }),
    onSuccess: () => { toast.success(t("Code changed", "কোড বদলানো হয়েছে"), { description: t("New orders use the new amount. Orders already placed keep theirs.", "নতুন অর্ডারে নতুন ছাড় বসবে। আগের অর্ডারের ছাড় যেমন ছিল তেমনই থাকবে।") }); setEditing(null); refresh() },
    onError: (e: any) => toast.error(t("Not saved", "সেভ হয়নি"), { description: e.message }),
  })
  // a small "৳ off" is usually a percentage picked wrongly: ask before it goes live (lib/discount-check.ts)
  const takaMeant = async (k: "percentage" | "fixed", v: number) => !looksLikePercent(k, v) || prompt({
    title: t(`Take off only ${taka(v)}?`, `মাত্র ${taka(v)} ছাড় দেবেন?`),
    description: t(`This code takes ${taka(v)} off the whole bag, not ${v}%. For ${v}% off, go back and choose "% off".`, `এই কোডে পুরো ব্যাগ থেকে ${taka(v)} কমবে, ${v}% না। ${v}% ছাড় চাইলে ফিরে গিয়ে "% ছাড়" বাছুন।`),
    confirmText: t(`Yes, ${taka(v)} off`, `হ্যাঁ, ${taka(v)} ছাড়`), cancelText: t("Go back", "ফিরে যান"),
  })
  const confirmRemove = async (p: Promo) => {
    if (await prompt({ title: t(`Delete the code ${p.code}?`, `${p.code} কোড মুছবেন?`), description: t("Customers can no longer use it. Orders already placed keep their discount.", "ক্রেতারা আর এটা ব্যবহার করতে পারবে না। আগের অর্ডারের ছাড় থাকবে।"), confirmText: t("Delete", "মুছুন"), cancelText: t("Keep", "রাখুন") })) remove.mutate(p.id)
  }

  return (
    <div className="flex flex-col gap-y-3">
    {phone && <Pills label={t("Discounts", "ছাড়")} tabs={[{ key: "codes", label: t("Codes", "কোড") }, { key: "sales", label: t("Automatic sales", "অটো সেল") }]} value={tab} onChange={(k) => setTab(k)} />}
    <Container className={`divide-y p-0 ${phone && tab === "sales" ? "hidden" : ""}`}>
      <Hero icon={<ReceiptPercent />} title={t("Discount codes", "ছাড়ের কোড")} hint={phone ? undefined : t("A code the customer types at checkout to pay less. Switch a code off to pause it.", "ক্রেতা অর্ডারের সময় এই কোড লিখলে কম দাম দেয়। কোড কিছুদিন বন্ধ রাখতে চাইলে সুইচ বন্ধ করুন।")}>
        <Button size="small" variant="secondary" className="md:hidden" onClick={() => setShowForm(!showForm)}>{showForm ? t("Close", "বন্ধ") : t("New code", "নতুন কোড")}</Button>
        <Link to="/promotions" className="txt-compact-small-plus text-white underline underline-offset-4 outline-hidden [text-shadow:0_1px_3px_rgba(0,0,0,.45)] hover:text-white focus-visible:shadow-borders-focus"><T en="More options" bn="আরও অপশন" /></Link>
      </Hero>
      <form className={`kc-form mx-6 my-4 flex flex-wrap items-end gap-3 rounded-2xl border border-ui-tag-green-border bg-ui-tag-green-bg px-5 py-4 max-md:mx-4 max-md:px-4 ${phone && !showForm ? "hidden" : ""}`} onSubmit={async (e) => { e.preventDefault(); if (!problem && (await takaMeant(kind, n))) add.mutate() }}>
        <div className="space-y-1"><Label htmlFor="d-code" size="small"><T en="Code" bn="কোড" /></Label><Input id="d-code" autoComplete="off" maxLength={30} placeholder="EID10" className="w-44 uppercase" value={code} onChange={(e) => setCode(e.target.value)} /></div>
        <div className="space-y-1">
          <Label size="small"><T en="Takes off" bn="ছাড়" /></Label>
          <div className="flex items-center gap-2">
            <Input type="number" min={1} step={1} inputMode="numeric" aria-label={t("How much the code takes off", "কোডে কত ছাড়")} placeholder="10" className="w-24 tabular-nums" value={value} onChange={(e) => setValue(e.target.value)} />
            <div role="radiogroup" aria-label={t("Percent or taka", "শতাংশ না টাকা")} className="inline-flex gap-1 rounded-lg bg-ui-bg-subtle p-1">
              {KINDS.map((k) => (
                <button key={k.key} type="button" role="radio" aria-checked={kind === k.key} onClick={() => setKind(k.key)}
                  className={`txt-compact-small-plus rounded-md px-3 py-1 outline-hidden transition-colors focus-visible:shadow-borders-focus ${kind === k.key ? "bg-ui-bg-base text-ui-fg-base shadow-elevation-card-rest" : "text-ui-fg-subtle hover:text-ui-fg-base"}`}>{t(k.label, k.bn)}</button>
              ))}
            </div>
          </div>
        </div>
        <Button type="submit" disabled={!!problem} isLoading={add.isPending}><T en="Add code" bn="কোড যোগ করুন" /></Button>
        {problem && (code || value) ? <Text size="xsmall" className="basis-full text-ui-fg-error">{problem}</Text> : null}
      </form>

      {isError ? (
        <LoadError what={t("the discount codes", "ছাড়ের কোড")} onRetry={() => refetch()} />
      ) : isLoading ? (
        <RowsSkeleton rows={3} />
      ) : !data?.promotions.length ? (
        <Empty title={t("No discount codes yet", "এখনো কোনো ছাড়ের কোড নেই")} hint={phone ? t("Tap New code, for example EID10 for 10% off.", "নতুন কোড চাপুন, যেমন EID10 দিলে ১০% ছাড়।") : t("Add one above, for example EID10 for 10% off.", "উপরে একটি যোগ করুন, যেমন 10% ছাড়ের জন্য EID10।")} />
      ) : (
        data.promotions.map((p) => (
          <div key={p.id} className="flex items-center gap-4 px-6 py-3 max-md:grid max-md:grid-cols-[minmax(0,1fr)_auto_auto] max-md:gap-x-3 max-md:gap-y-1 max-md:px-4 max-md:py-3.5">
            <span className="w-44 max-md:col-start-1 max-md:row-start-1 max-md:w-auto"><span className="txt-compact-medium-plus inline-block max-w-full truncate rounded-lg bg-ui-bg-highlight px-2.5 py-1 font-mono text-ui-fg-interactive max-md:text-[18px]">{p.code}</span></span>
            {editing?.id === p.id ? (
              <form className="kc-form flex flex-1 flex-wrap items-center gap-2 max-md:col-span-3 max-md:row-start-2" onSubmit={async (e) => { e.preventDefault(); if (editOk && (await takaMeant(editing.kind, editN))) edit.mutate() }} onKeyDown={(e) => { if (e.key === "Escape") setEditing(null) }}>
                <Input autoFocus type="number" min={1} step={1} size="small" aria-label={t(`How much ${p.code} takes off`, `${p.code}-এ কত ছাড়`)} className="w-24 tabular-nums" value={editing.value} onChange={(e) => setEditing({ ...editing, value: e.target.value })} />
                <div role="radiogroup" aria-label={t("Percent or taka", "শতাংশ না টাকা")} className="inline-flex gap-1 rounded-lg bg-ui-bg-subtle p-1">
                  {KINDS.map((k) => <button key={k.key} type="button" role="radio" aria-checked={editing.kind === k.key} onClick={() => setEditing({ ...editing, kind: k.key })}
                    className={`txt-compact-small-plus rounded-md px-3 py-1 outline-hidden focus-visible:shadow-borders-focus ${editing.kind === k.key ? "bg-ui-bg-base text-ui-fg-base shadow-elevation-card-rest" : "text-ui-fg-subtle hover:text-ui-fg-base"}`}>{t(k.label, k.bn)}</button>)}
                </div>
                <Button size="small" type="submit" disabled={!editOk} isLoading={edit.isPending}><T en="Save" bn="সেভ" /></Button>
                <Button size="small" type="button" variant="secondary" onClick={() => setEditing(null)}><T en="Cancel" bn="বাতিল" /></Button>
              </form>
            ) : (
              <div className="flex flex-1 flex-wrap items-center gap-2 max-md:col-start-1 max-md:row-start-2"><Badge size="xsmall" color={p.application_method?.type === "fixed" ? "blue" : "green"} className="tabular-nums">{off(p)}</Badge>{p.is_automatic ? <Text size="small" className="text-ui-fg-subtle">{t("applied without a code", "কোড ছাড়াই বসে")}</Text> : null}</div>
            )}
            <IconButton size="small" variant="transparent" className={`max-md:col-start-2 max-md:row-start-2 max-md:!size-11 ${editing?.id === p.id ? "max-md:hidden" : ""}`} aria-label={t(`Change what ${p.code} takes off`, `${p.code}-এর ছাড় বদলান`)} onClick={() => setEditing({ id: p.id, value: String(Number(p.application_method?.value || 0)), kind: p.application_method?.type === "fixed" ? "fixed" : "percentage" })}><PencilSquare /></IconButton>
            <Badge size="2xsmall" color={p.status === "active" ? "green" : "grey"} className="w-fit max-md:col-start-2 max-md:row-start-1">{p.status === "active" ? t("On", "চালু") : t("Off", "বন্ধ")}</Badge>
            <Switch className="max-md:col-start-3 max-md:row-start-1" checked={p.status === "active"} disabled={toggle.isPending} aria-label={t(`${p.code}: switched on`, `${p.code}: চালু`)} onCheckedChange={() => toggle.mutate(p)} />
            <IconButton size="small" variant="transparent" className={`max-md:col-start-3 max-md:row-start-2 max-md:!size-11 ${editing?.id === p.id ? "max-md:hidden" : ""}`} aria-label={t(`Delete ${p.code}`, `${p.code} মুছুন`)} onClick={() => confirmRemove(p)}><Trash /></IconButton>
          </div>
        ))
      )}
    </Container>
    <div className={phone && tab === "codes" ? "hidden" : ""}><AutoSales /></div>
    </div>
  )
}

export const config = defineRouteConfig({ label: "Discount codes", icon: ReceiptPercent })
export default DiscountsPage

type Sale = {
  id: string; name: string; kind: "percentage" | "fixed"; amount: number; scope: "all" | "category" | "products"; ids: string[]
  starts_at: string | null; ends_at: string | null; on: boolean; status: "off" | "scheduled" | "live" | "ended"; products: number; product_titles: string[]
}
type SaleForm = { id?: string; name: string; kind: "percentage" | "fixed"; amount: string; scope: Sale["scope"]; category: string; products: { id: string; title: string }[]; starts_at: string; ends_at: string }
const NEW_SALE: SaleForm = { name: "", kind: "percentage", amount: "", scope: "category", category: "", products: [], starts_at: "", ends_at: "" }
// <input type="datetime-local"> works in local time; the API stores UTC
const toLocal = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 16) : "")
const toIso = (local: string) => (local ? new Date(local).toISOString() : null)
const STATUS = { live: ["green", "Live", "চলছে"], scheduled: ["orange", "Starts later", "পরে শুরু"], ended: ["red", "Ended", "শেষ"], off: ["grey", "Off", "বন্ধ"] } as const

/**
 * Automatic sales: a % or ৳ off that applies by itself to the whole shop, one category or chosen products, between
 * two dates. The website and the till show the sale price with the regular price crossed out. Prices are worked out
 * when the sale is saved; "Refresh prices" works them out again after prices change (lib/sales.ts).
 */
function AutoSales() {
  const qc = useQueryClient()
  const prompt = usePrompt()
  const t = useT()
  const phone = usePhone()
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState<SaleForm>(NEW_SALE)
  const [q, setQ] = useState("")
  const set = <K extends keyof SaleForm>(k: K, v: SaleForm[K]) => setForm((f) => ({ ...f, [k]: v }))
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ["kc-sales"], queryFn: () => sdk.client.fetch<{ sales: Sale[] }>("/admin/kc/sales") })
  const categories = useQuery({ queryKey: ["kc-categories"], queryFn: () => sdk.client.fetch<{ product_categories: { id: string; name: string }[] }>("/admin/product-categories", { query: { limit: 200, fields: "id,name", order: "name" } }), staleTime: 300_000 })
  const found = useQuery({
    queryKey: ["kc-sale-products", q], enabled: q.trim().length > 1,
    queryFn: () => sdk.client.fetch<{ products: { id: string; title: string }[] }>("/admin/products", { query: { q: q.trim(), limit: 8, fields: "id,title" } }),
  })
  const catName = (id: string) => categories.data?.product_categories.find((c) => c.id === id)?.name || t("a category", "একটি ক্যাটাগরি")
  const refresh = () => qc.invalidateQueries({ queryKey: ["kc-sales"] })
  const n = Number(form.amount)
  const problem = !form.name.trim() ? t("Give the sale a name, for example Eid sale", "সেলের একটি নাম দিন, যেমন ঈদ সেল")
    : !Number.isInteger(n) || n < 1 ? t("Type how much it takes off", "কত ছাড়, লিখুন")
    : form.kind === "percentage" && n > 90 ? t("A sale of more than 90% is not allowed here", "90%-এর বেশি ছাড় এখানে দেওয়া যায় না")
    : form.scope === "category" && !form.category ? t("Pick the category", "ক্যাটাগরি বেছে নিন")
    : form.scope === "products" && !form.products.length ? t("Search and add the products", "পণ্য খুঁজে যোগ করুন")
    : form.starts_at && form.ends_at && form.ends_at <= form.starts_at ? t("The sale must end after it starts", "সেল শুরুর পরে শেষ হতে হবে")
    : ""
  const save = useMutation({
    mutationFn: () => sdk.client.fetch<{ sale: Sale }>(form.id ? `/admin/kc/sales/${form.id}` : "/admin/kc/sales", { method: "POST", body: {
      name: form.name.trim(), kind: form.kind, amount: n, scope: form.scope,
      ids: form.scope === "category" ? [form.category] : form.scope === "products" ? form.products.map((p) => p.id) : [],
      starts_at: toIso(form.starts_at), ends_at: toIso(form.ends_at),
    } }),
    onSuccess: ({ sale }) => {
      toast.success(form.id ? t("Sale changed", "সেল বদলানো হয়েছে") : t(`${sale.name} saved`, `${sale.name} সেভ হয়েছে`), { description: t(`${sale.products} products get the sale price.`, `${sale.products}টি পণ্যে সেলের দাম বসেছে।`) })
      setForm(NEW_SALE); setQ(""); setShowForm(false); refresh()
    },
    onError: (e: any) => toast.error(t("Sale not saved", "সেল সেভ হয়নি"), { description: e.message }),
  })
  const toggle = useMutation({
    mutationFn: (s: Sale) => sdk.client.fetch(`/admin/kc/sales/${s.id}`, { method: "POST", body: { on: !s.on } }),
    onSuccess: () => refresh(),
    onError: (e: any) => toast.error(t("Not saved", "সেভ হয়নি"), { description: e.message }),
  })
  const reprice = useMutation({
    mutationFn: (s: Sale) => sdk.client.fetch<{ sale: Sale }>(`/admin/kc/sales/${s.id}/refresh`, { method: "POST" }),
    onSuccess: ({ sale }) => { toast.success(t("Prices refreshed", "দাম নতুন করে বসানো হয়েছে"), { description: t(`${sale.products} products, from today's prices.`, `আজকের দাম থেকে ${sale.products}টি পণ্য।`) }); refresh() },
    onError: (e: any) => toast.error(t("Not refreshed", "হয়নি"), { description: e.message }),
  })
  const remove = useMutation({
    mutationFn: (id: string) => sdk.client.fetch(`/admin/kc/sales/${id}`, { method: "DELETE" }),
    onSuccess: () => { toast.success(t("Sale deleted", "সেল মুছে ফেলা হয়েছে")); refresh() },
    onError: (e: any) => toast.error(t("Could not delete", "মোছা যায়নি"), { description: e.message }),
  })
  const confirmRemove = async (s: Sale) => {
    if (await prompt({ title: t(`Delete ${s.name}?`, `${s.name} মুছবেন?`), description: t("Prices go back to normal at once. Orders already placed keep their price.", "দাম সঙ্গে সঙ্গে আগের মতো হবে। আগের অর্ডারের দাম থাকবে।"), confirmText: t("Delete", "মুছুন"), cancelText: t("Keep", "রাখুন") })) remove.mutate(s.id)
  }
  const edit = (s: Sale) => setForm({
    id: s.id, name: s.name, kind: s.kind, amount: String(s.amount), scope: s.scope, category: s.scope === "category" ? s.ids[0] || "" : "",
    products: s.scope === "products" ? s.ids.map((id, i) => ({ id, title: s.product_titles[i] })) : [], starts_at: toLocal(s.starts_at), ends_at: toLocal(s.ends_at),
  })
  const addProduct = (p: { id: string; title: string }) => { if (!form.products.some((x) => x.id === p.id)) set("products", [...form.products, p]); setQ("") }
  const choice = (on: boolean) => `txt-compact-small-plus rounded-md px-3 py-1 outline-hidden transition-colors focus-visible:shadow-borders-focus ${on ? "bg-ui-bg-base text-ui-fg-base shadow-elevation-card-rest" : "text-ui-fg-subtle hover:text-ui-fg-base"}`
  const off = (s: { kind: string; amount: number }) => (s.kind === "fixed" ? t(`${taka(s.amount)} off`, `${taka(s.amount)} ছাড়`) : t(`${s.amount}% off`, `${s.amount}% ছাড়`))
  const day = (iso: string | null) => (iso ? new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "")

  return (
    <Container className="divide-y p-0">
      {!phone && <SectionTitle tone="orange" icon={<ReceiptPercent />} title={t("Automatic sales", "অটো সেল")} hint={t("Money off that applies by itself, no code needed. Customers see the sale price with the old price crossed out, on the website and at the till. Prices are worked out when you save; after changing product prices, press Refresh prices.", "কোড ছাড়াই নিজে থেকে বসা ছাড়। ওয়েবসাইট ও কাউন্টারে সেলের দাম দেখায়, পুরনো দাম কাটা থাকে। সেভ করার সময় দাম হিসাব হয়; পরে পণ্যের দাম বদলালে \"দাম রিফ্রেশ\" চাপুন।")} />}
      {phone && !form.id && <div className="px-4 py-3"><Button className="h-12 w-full" variant={showForm ? "secondary" : "primary"} onClick={() => setShowForm(!showForm)}>{showForm ? t("Close", "বন্ধ") : t("New sale", "নতুন সেল")}</Button></div>}
      <form className={`kc-form mx-6 my-4 flex flex-wrap items-end gap-3 rounded-2xl border border-ui-tag-orange-border bg-ui-tag-orange-bg px-5 py-4 max-md:mx-4 max-md:px-4 ${phone && !showForm && !form.id ? "hidden" : ""}`} onSubmit={(e) => { e.preventDefault(); if (!problem) save.mutate() }} onKeyDown={(e) => { if (e.key === "Escape" && form.id) { setForm(NEW_SALE); setQ("") } }}>
        <div className="space-y-1"><Label htmlFor="s-name" size="small"><T en="Name" bn="নাম" /></Label><Input id="s-name" autoComplete="off" maxLength={80} placeholder={t("Eid sale", "ঈদ সেল")} className="w-44" value={form.name} onChange={(e) => set("name", e.target.value)} /></div>
        <div className="space-y-1">
          <Label size="small"><T en="Takes off" bn="ছাড়" /></Label>
          <div className="flex items-center gap-2">
            <Input type="number" min={1} step={1} inputMode="numeric" aria-label={t("How much the sale takes off", "সেলে কত ছাড়")} placeholder="10" className="w-24 tabular-nums" value={form.amount} onChange={(e) => set("amount", e.target.value)} />
            <div role="radiogroup" aria-label={t("Percent or taka", "শতাংশ না টাকা")} className="inline-flex gap-1 rounded-lg bg-ui-bg-subtle p-1">
              {KINDS.map((k) => <button key={k.key} type="button" role="radio" aria-checked={form.kind === k.key} onClick={() => set("kind", k.key)} className={choice(form.kind === k.key)}>{t(k.label, k.bn)}</button>)}
            </div>
          </div>
        </div>
        <div className="space-y-1">
          <Label size="small"><T en="Which products" bn="কোন পণ্যে" /></Label>
          <div className="flex items-center gap-2">
            <div role="radiogroup" aria-label={t("Which products", "কোন পণ্যে")} className="inline-flex gap-1 rounded-lg bg-ui-bg-subtle p-1">
              {([["all", "Whole shop", "পুরো দোকান"], ["category", "One category", "একটি ক্যাটাগরি"], ["products", "Chosen products", "বাছাই করা পণ্য"]] as const).map(([k, en, bn]) => (
                <button key={k} type="button" role="radio" aria-checked={form.scope === k} onClick={() => set("scope", k)} className={choice(form.scope === k)}>{t(en, bn)}</button>
              ))}
            </div>
            {form.scope === "category" ? <Pick label={t("Pick a category", "ক্যাটাগরি বাছুন")} value={form.category} onChange={(v) => set("category", v)} options={(categories.data?.product_categories || []).map((c) => ({ value: c.id, label: c.name }))} /> : null}
          </div>
        </div>
        <div className="space-y-1"><Label htmlFor="s-start" size="small"><T en="Starts (empty: now)" bn="শুরু (খালি: এখনই)" /></Label><Input id="s-start" type="datetime-local" value={form.starts_at} onChange={(e) => set("starts_at", e.target.value)} /></div>
        <div className="space-y-1"><Label htmlFor="s-end" size="small"><T en="Ends (empty: never)" bn="শেষ (খালি: চলতেই থাকবে)" /></Label><Input id="s-end" type="datetime-local" value={form.ends_at} onChange={(e) => set("ends_at", e.target.value)} /></div>
        <Button type="submit" disabled={!!problem} isLoading={save.isPending}>{form.id ? <T en="Save changes" bn="বদল সেভ করুন" /> : <T en="Start sale" bn="সেল চালু করুন" />}</Button>
        {form.id ? <Button type="button" variant="secondary" onClick={() => { setForm(NEW_SALE); setQ("") }}><T en="Cancel" bn="বাতিল" /></Button> : null}
        {form.scope === "products" ? (
          <div className="basis-full space-y-2">
            <div className="relative w-80">
              <Input type="search" autoComplete="off" placeholder={t("Search a product by name, Enter adds the first", "নাম দিয়ে পণ্য খুঁজুন, Enter চাপলে প্রথমটি যোগ হবে")} value={q} onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); const first = found.data?.products[0]; if (first) addProduct(first) } }} />
              {q.trim().length > 1 && found.data?.products.length ? (
                <div className="absolute z-10 mt-1 w-full rounded-lg border bg-ui-bg-base p-1 shadow-elevation-flyout">
                  {found.data.products.map((p) => <button key={p.id} type="button" onClick={() => addProduct(p)} className="txt-compact-small block w-full truncate rounded-md px-2 py-1.5 text-left outline-hidden hover:bg-ui-bg-base-hover focus-visible:bg-ui-bg-base-hover">{p.title}</button>)}
                </div>
              ) : null}
            </div>
            <div className="flex flex-wrap gap-2">
              {form.products.map((p) => (
                <span key={p.id} className="txt-compact-small inline-flex items-center gap-1 rounded-full bg-ui-bg-base py-0.5 pl-3 pr-1 shadow-borders-base">{p.title}
                  <IconButton size="2xsmall" variant="transparent" type="button" aria-label={t(`Take ${p.title} out`, `${p.title} বাদ দিন`)} onClick={() => set("products", form.products.filter((x) => x.id !== p.id))}><XMark /></IconButton>
                </span>
              ))}
            </div>
          </div>
        ) : null}
        {problem && (form.name || form.amount) ? <Text size="xsmall" className="basis-full text-ui-fg-error">{problem}</Text> : null}
      </form>

      {isError ? (
        <LoadError what={t("the sales", "সেলগুলো")} onRetry={() => refetch()} />
      ) : isLoading ? (
        <RowsSkeleton rows={2} />
      ) : !data?.sales.length ? (
        <Empty title={t("No automatic sales yet", "এখনো কোনো অটো সেল নেই")} hint={phone ? t("Tap New sale, for example 10% off Baby & Mom Care for Eid.", "নতুন সেল চাপুন, যেমন ঈদে বেবি ও মম কেয়ারে ১০% ছাড়।") : t("Add one above, for example 10% off Baby & Mom Care for Eid.", "উপরে একটি যোগ করুন, যেমন ঈদে বেবি কেয়ারে 10% ছাড়।")} />
      ) : (
        data.sales.map((s) => {
          const [color, en, bn] = STATUS[s.status]
          const where = s.scope === "all" ? t("whole shop", "পুরো দোকান") : s.scope === "category" ? catName(s.ids[0]) : s.product_titles.join(", ")
          return (
            <div key={s.id} className="flex items-center gap-4 px-6 py-3 max-md:grid max-md:grid-cols-[minmax(0,1fr)_auto_auto] max-md:gap-x-3 max-md:gap-y-1 max-md:px-4 max-md:py-3.5">
              <span className="txt-compact-medium-plus w-44 truncate text-ui-fg-base max-md:col-start-1 max-md:row-start-1 max-md:w-auto max-md:text-[18px]">{s.name}</span>
              <div className="min-w-0 flex-1 max-md:col-span-3 max-md:row-start-2">
                <Text size="small" className="flex items-center gap-2 truncate tabular-nums"><Badge size="xsmall" color="orange">{off(s)}</Badge><span className="truncate">{where}</span></Text>
                <Text size="xsmall" className="text-ui-fg-muted">{t(`${s.products} products`, `${s.products}টি পণ্য`)}{s.starts_at ? ` · ${t("from", "শুরু")} ${day(s.starts_at)}` : ""}{s.ends_at ? ` · ${t("until", "শেষ")} ${day(s.ends_at)}` : ""}</Text>
              </div>
              <Badge size="2xsmall" color={color} className="max-md:col-start-2 max-md:row-start-1">{t(en, bn)}</Badge>
              <Button size="small" variant="transparent" className="max-md:col-start-1 max-md:row-start-3 max-md:h-11 max-md:justify-self-start" isLoading={reprice.isPending && reprice.variables?.id === s.id} onClick={() => reprice.mutate(s)}><ArrowPath /><T en="Refresh prices" bn="দাম রিফ্রেশ" /></Button>
              <IconButton size="small" variant="transparent" className="max-md:col-start-2 max-md:row-start-3 max-md:!size-11" aria-label={t(`Change ${s.name}`, `${s.name} বদলান`)} onClick={() => { edit(s); setTimeout(() => document.getElementById("s-name")?.scrollIntoView({ block: "center" }), 80) }}><PencilSquare /></IconButton>
              <Switch className="max-md:col-start-3 max-md:row-start-1" checked={s.on} disabled={toggle.isPending} aria-label={t(`${s.name}: switched on`, `${s.name}: চালু`)} onCheckedChange={() => toggle.mutate(s)} />
              <IconButton size="small" variant="transparent" className="max-md:col-start-3 max-md:row-start-3 max-md:!size-11" aria-label={t(`Delete ${s.name}`, `${s.name} মুছুন`)} onClick={() => confirmRemove(s)}><Trash /></IconButton>
            </div>
          )
        })
      )}
    </Container>
  )
}
