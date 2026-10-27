import { defineRouteConfig } from "@medusajs/admin-sdk"
import { PencilSquare, ReceiptPercent, Trash } from "@medusajs/icons"
import { Button, Container, IconButton, Input, Label, Switch, Text, toast, usePrompt } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Link } from "react-router-dom"
import { Empty, LoadError, PageHead, RowsSkeleton } from "../../components/kc"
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
    onSuccess: () => { toast.success(t(`Code ${clean} is live`, `${clean} কোড চালু হয়েছে`), { description: t(`${kind === "fixed" ? taka(n) : `${n}%`} off the products in the bag.`, `ব্যাগের পণ্যে ${kind === "fixed" ? taka(n) : `${n}%`} ছাড়।`) }); setCode(""); setValue(""); refresh() },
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
  const confirmRemove = async (p: Promo) => {
    if (await prompt({ title: t(`Delete the code ${p.code}?`, `${p.code} কোড মুছবেন?`), description: t("Customers can no longer use it. Orders already placed keep their discount.", "ক্রেতারা আর এটা ব্যবহার করতে পারবে না। আগের অর্ডারের ছাড় থাকবে।"), confirmText: t("Delete", "মুছুন"), cancelText: t("Keep", "রাখুন") })) remove.mutate(p.id)
  }

  return (
    <Container className="divide-y p-0">
      <PageHead title={t("Discount codes", "ছাড়ের কোড")} hint={t("A code the customer types at checkout to pay less. Switch a code off to pause it.", "ক্রেতা অর্ডারের সময় এই কোড লিখলে কম দাম দেয়। কোড কিছুদিন বন্ধ রাখতে চাইলে সুইচ বন্ধ করুন।")}>
        <Link to="/promotions" className="txt-compact-small text-ui-fg-subtle outline-none hover:text-ui-fg-base focus-visible:shadow-borders-focus"><T en="More options" bn="আরও অপশন" /></Link>
      </PageHead>
      <form className="flex flex-wrap items-end gap-3 px-6 py-4" onSubmit={(e) => { e.preventDefault(); if (!problem) add.mutate() }}>
        <div className="space-y-1"><Label htmlFor="d-code" size="small"><T en="Code" bn="কোড" /></Label><Input id="d-code" autoComplete="off" maxLength={30} placeholder="EID10" className="w-44 uppercase" value={code} onChange={(e) => setCode(e.target.value)} /></div>
        <div className="space-y-1">
          <Label size="small"><T en="Takes off" bn="ছাড়" /></Label>
          <div className="flex items-center gap-2">
            <Input type="number" min={1} step={1} inputMode="numeric" aria-label={t("How much the code takes off", "কোডে কত ছাড়")} placeholder="10" className="w-24 tabular-nums" value={value} onChange={(e) => setValue(e.target.value)} />
            <div role="radiogroup" aria-label={t("Percent or taka", "শতাংশ না টাকা")} className="inline-flex gap-1 rounded-lg bg-ui-bg-subtle p-1">
              {KINDS.map((k) => (
                <button key={k.key} type="button" role="radio" aria-checked={kind === k.key} onClick={() => setKind(k.key)}
                  className={`txt-compact-small-plus rounded-md px-3 py-1 outline-none transition-colors focus-visible:shadow-borders-focus ${kind === k.key ? "bg-ui-bg-base text-ui-fg-base shadow-elevation-card-rest" : "text-ui-fg-subtle hover:text-ui-fg-base"}`}>{t(k.label, k.bn)}</button>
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
        <Empty title={t("No discount codes yet", "এখনো কোনো ছাড়ের কোড নেই")} hint={t("Add one above, for example EID10 for 10% off.", "উপরে একটি যোগ করুন, যেমন 10% ছাড়ের জন্য EID10।")} />
      ) : (
        data.promotions.map((p) => (
          <div key={p.id} className="flex items-center gap-4 px-6 py-3">
            <span className="txt-compact-medium-plus w-44 truncate font-mono">{p.code}</span>
            {editing?.id === p.id ? (
              <form className="flex flex-1 flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (editOk) edit.mutate() }} onKeyDown={(e) => { if (e.key === "Escape") setEditing(null) }}>
                <Input autoFocus type="number" min={1} step={1} size="small" aria-label={t(`How much ${p.code} takes off`, `${p.code}-এ কত ছাড়`)} className="w-24 tabular-nums" value={editing.value} onChange={(e) => setEditing({ ...editing, value: e.target.value })} />
                <div role="radiogroup" aria-label={t("Percent or taka", "শতাংশ না টাকা")} className="inline-flex gap-1 rounded-lg bg-ui-bg-subtle p-1">
                  {KINDS.map((k) => <button key={k.key} type="button" role="radio" aria-checked={editing.kind === k.key} onClick={() => setEditing({ ...editing, kind: k.key })}
                    className={`txt-compact-small-plus rounded-md px-3 py-1 outline-none focus-visible:shadow-borders-focus ${editing.kind === k.key ? "bg-ui-bg-base text-ui-fg-base shadow-elevation-card-rest" : "text-ui-fg-subtle hover:text-ui-fg-base"}`}>{t(k.label, k.bn)}</button>)}
                </div>
                <Button size="small" type="submit" disabled={!editOk} isLoading={edit.isPending}><T en="Save" bn="সেভ" /></Button>
                <Button size="small" type="button" variant="secondary" onClick={() => setEditing(null)}><T en="Cancel" bn="বাতিল" /></Button>
              </form>
            ) : (
              <Text size="small" className="flex-1 tabular-nums">{off(p)}{p.is_automatic ? t(" · applied without a code", " · কোড ছাড়াই বসে") : ""}</Text>
            )}
            <IconButton size="small" variant="transparent" aria-label={t(`Change what ${p.code} takes off`, `${p.code}-এর ছাড় বদলান`)} onClick={() => setEditing({ id: p.id, value: String(Number(p.application_method?.value || 0)), kind: p.application_method?.type === "fixed" ? "fixed" : "percentage" })}><PencilSquare /></IconButton>
            <Text size="xsmall" className="w-10 text-ui-fg-muted">{p.status === "active" ? t("On", "চালু") : t("Off", "বন্ধ")}</Text>
            <Switch checked={p.status === "active"} disabled={toggle.isPending} aria-label={t(`${p.code}: switched on`, `${p.code}: চালু`)} onCheckedChange={() => toggle.mutate(p)} />
            <IconButton size="small" variant="transparent" aria-label={t(`Delete ${p.code}`, `${p.code} মুছুন`)} onClick={() => confirmRemove(p)}><Trash /></IconButton>
          </div>
        ))
      )}
    </Container>
  )
}

export const config = defineRouteConfig({ label: "Discount codes", icon: ReceiptPercent })
export default DiscountsPage
