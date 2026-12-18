import { Trash } from "@medusajs/icons"
import { Badge, Button, Container, Heading, Input, Label, Select, Switch, Text, Textarea, toast, usePrompt } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useMemo, useState } from "react"
import { useNavigate, useParams } from "react-router-dom"
import { Bundle, BundleItem, deleteBundle, getBundle, saveBundle, taka } from "../../../lib/bundles"
import { sdk } from "../../../lib/sdk"
import { numberBox } from "../../../lib/number-box.js"

type Picked = BundleItem & { title: string; variant_title?: string; thumbnail?: string | null; price: number }
// the shop uses four colours, so only these blocks are offered; a bundle saved with an older colour keeps it until changed
const THEMES: Record<string, string> = { green: "Green", lime: "Lime", ink: "Black" }
const priceOf = (v: any) => Number((v?.prices || []).find((p: any) => p.currency_code === "bdt")?.amount ?? 0)
const local = (iso?: string | null) => {
  if (!iso) return ""
  const d = new Date(iso)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

const BundleEditor = () => {
  const { id } = useParams()
  const isNew = id === "new"
  const navigate = useNavigate()
  const qc = useQueryClient()
  const prompt = usePrompt()
  const { data } = useQuery({ queryKey: ["kc-bundle", id], queryFn: () => getBundle(id!), enabled: !isNew })
  const [form, setForm] = useState<Partial<Bundle>>({ title: "", discount_type: "percent", discount_value: 10, active: true, theme: "green", badge: "" })
  const [items, setItems] = useState<Picked[]>([])
  const [q, setQ] = useState("")

  // load the bundle + its products
  useEffect(() => {
    const b = data?.bundle
    if (!b) return
    setForm(b)
    sdk.admin.product
      .list({ id: b.items.map((i) => i.product_id), limit: 50, fields: "id,title,thumbnail,variants.id,variants.title,variants.prices.amount,variants.prices.currency_code" } as any)
      .then(({ products }) =>
        setItems(
          b.items.map((i) => {
            const p: any = products.find((x: any) => x.id === i.product_id)
            const v = p?.variants?.find((x: any) => x.id === i.variant_id)
            return { ...i, title: p?.title || "(deleted product)", variant_title: v?.title, thumbnail: p?.thumbnail, price: priceOf(v) }
          })
        )
      )
  }, [data])

  const search = useQuery({
    queryKey: ["kc-bundle-search", q],
    queryFn: () => sdk.admin.product.list({ q, limit: 8, fields: "id,title,thumbnail,variants.id,variants.title,variants.prices.amount,variants.prices.currency_code" } as any),
    enabled: q.trim().length > 1,
  })

  const original = items.reduce((s, i) => s + i.price * i.quantity, 0)
  const total = useMemo(() => {
    if (!original) return 0
    const f = form.discount_type === "fixed_price" ? Math.min(1, Number(form.discount_value) / original) : 1 - Math.min(90, Number(form.discount_value) || 0) / 100
    return items.reduce((s, i) => s + Math.round(i.price * f) * i.quantity, 0)
  }, [items, form.discount_type, form.discount_value, original])

  const save = useMutation({
    mutationFn: () =>
      saveBundle(isNew ? null : id!, {
        title: form.title,
        description: form.description || null,
        badge: form.badge || null,
        theme: form.theme,
        image: form.image || null,
        discount_type: form.discount_type,
        discount_value: Number(form.discount_value),
        active: !!form.active,
        rank: Number(form.rank) || 0,
        starts_at: form.starts_at || null,
        ends_at: form.ends_at || null,
        items: items.map(({ product_id, variant_id, quantity }) => ({ product_id, variant_id, quantity })),
      }),
    onSuccess: ({ bundle }) => {
      toast.success("Bundle saved")
      qc.invalidateQueries({ queryKey: ["kc-bundles"] })
      if (isNew) navigate(`/bundles/${bundle.id}`, { replace: true })
    },
    onError: (e: any) => toast.error(e.message),
  })
  const remove = useMutation({
    mutationFn: () => deleteBundle(id!),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["kc-bundles"] }); navigate("/bundles") },
    onError: (e: any) => toast.error(e.message),
  })
  const set = (k: keyof Bundle) => (e: any) => setForm((f) => ({ ...f, [k]: e?.target ? e.target.value : e }))

  return (
    <div className="flex flex-col gap-4">
      <Container className="divide-y p-0">
        <div className="flex items-center justify-between px-6 py-4">
          <Heading level="h1">{isNew ? "New bundle" : form.title || "Bundle"}</Heading>
          <div className="flex gap-2">
            {!isNew && <Button size="small" variant="danger" isLoading={remove.isPending} onClick={async () => { if (await prompt({ title: "Delete this bundle?", description: `"${form.title}" will be removed from the shop.`, confirmText: "Delete" })) remove.mutate() }}>Delete</Button>}
            <Button size="small" isLoading={save.isPending} onClick={() => save.mutate()}>Save</Button>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4 px-6 py-4">
          <div className="col-span-2 flex flex-col gap-1"><Label size="small" htmlFor="b-name">Name</Label><Input id="b-name" value={form.title || ""} onChange={set("title")} placeholder="Immunity pack" /></div>
          <div className="col-span-2 flex flex-col gap-1"><Label size="small" htmlFor="b-desc">Short description</Label><Textarea id="b-desc" rows={2} value={form.description || ""} onChange={set("description")} placeholder="Everything you need for the flu season" /></div>
          <div className="flex flex-col gap-1">
            <Label size="small">Discount</Label>
            <Select value={form.discount_type} onValueChange={set("discount_type")}>
              <Select.Trigger><Select.Value /></Select.Trigger>
              <Select.Content>
                <Select.Item value="percent">% off the normal total</Select.Item>
                <Select.Item value="fixed_price">Fixed bundle price (৳)</Select.Item>
              </Select.Content>
            </Select>
          </div>
          <div className="flex flex-col gap-1"><Label size="small" htmlFor="b-value">{form.discount_type === "percent" ? "% off" : "Bundle price (৳)"}</Label><Input id="b-value" min={1} value={String(form.discount_value ?? "")} {...numberBox(set("discount_value"))} /></div>
          <div className="flex flex-col gap-1"><Label size="small" htmlFor="b-badge">Badge (optional)</Label><Input id="b-badge" value={form.badge || ""} onChange={set("badge")} placeholder="Best value" /></div>
          <div className="flex flex-col gap-1">
            <Label size="small">Colour</Label>
            <Select value={form.theme} onValueChange={set("theme")}>
              <Select.Trigger><Select.Value /></Select.Trigger>
              <Select.Content>{[...new Set([...Object.keys(THEMES), form.theme || "green"])].map((t) => <Select.Item key={t} value={t}>{THEMES[t] || `${t} (old colour)`}</Select.Item>)}</Select.Content>
            </Select>
          </div>
          <div className="flex flex-col gap-1"><Label size="small" htmlFor="b-start">Starts (optional)</Label><Input id="b-start" type="datetime-local" value={local(form.starts_at)} onChange={(e) => setForm((f) => ({ ...f, starts_at: e.target.value ? new Date(e.target.value).toISOString() : null }))} /></div>
          <div className="flex flex-col gap-1"><Label size="small" htmlFor="b-end">Ends (optional)</Label><Input id="b-end" type="datetime-local" value={local(form.ends_at)} onChange={(e) => setForm((f) => ({ ...f, ends_at: e.target.value ? new Date(e.target.value).toISOString() : null }))} /></div>
          <div className="col-span-2 flex items-center gap-3"><Switch id="b-active" checked={!!form.active} onCheckedChange={(v) => setForm((f) => ({ ...f, active: v }))} /><Label size="small" htmlFor="b-active">Active (visible in the shop)</Label></div>
        </div>
      </Container>

      <Container className="divide-y p-0">
        <div className="flex items-center justify-between px-6 py-4">
          <Heading level="h2">Products in this bundle</Heading>
          {original > 0 && (
            <div className="text-right">
              <Text size="small" className="tabular-nums text-ui-fg-muted line-through">{taka(original)}</Text>
              <Text size="large" weight="plus" className="tabular-nums">{taka(total)} <Badge size="2xsmall" color="green">save {taka(original - total)}</Badge></Text>
            </div>
          )}
        </div>
        {!items.length && <Text size="small" className="px-6 py-6 text-ui-fg-muted">No products yet. Search below and add at least two.</Text>}
        {items.map((i, n) => (
          <div key={i.variant_id} className="flex items-center gap-3 px-6 py-3">
            {i.thumbnail ? <img src={i.thumbnail} alt="" className="h-10 w-10 rounded-md border border-ui-border-base bg-white object-contain" /> : <div className="h-10 w-10 rounded bg-ui-bg-subtle" />}
            <div className="min-w-0 flex-1">
              <Text size="small" weight="plus" className="truncate">{i.title}</Text>
              <Text size="xsmall" className="text-ui-fg-muted">{i.variant_title && !["Default variant", "Default", i.title].includes(i.variant_title) ? `${i.variant_title} · ` : ""}{taka(i.price)} each</Text>
            </div>
            <Input min={1} max={20} className="w-20 tabular-nums" aria-label={`Quantity of ${i.title}`} value={String(i.quantity)} {...numberBox((e) => setItems((s) => s.map((x, j) => (j === n ? { ...x, quantity: Math.max(1, Number(e.target.value) || 1) } : x))))} />
            <Button size="small" variant="transparent" aria-label={`Remove ${i.title}`} onClick={() => setItems((s) => s.filter((_, j) => j !== n))}><Trash /></Button>
          </div>
        ))}
        <div className="px-6 py-4">
          <Input type="search" placeholder="Search products to add" aria-label="Search products to add" value={q} onChange={(e) => setQ(e.target.value)} />
          {(search.data?.products || []).length > 0 && q.trim().length > 1 && (
            <div className="mt-2 max-h-72 overflow-y-auto rounded-lg border">
              {(search.data!.products as any[]).flatMap((p) =>
                (p.variants || []).map((v: any) => (
                  <button key={v.id} disabled={items.some((i) => i.variant_id === v.id)}
                    onClick={() => { setItems((s) => [...s, { product_id: p.id, variant_id: v.id, quantity: 1, title: p.title, variant_title: v.title, thumbnail: p.thumbnail, price: priceOf(v) }]); setQ("") }}
                    className="flex w-full items-center gap-3 px-3 py-2 text-left outline-hidden transition-colors duration-200 hover:bg-ui-bg-subtle-hover focus-visible:bg-ui-bg-subtle-hover disabled:opacity-40">
                    {p.thumbnail ? <img src={p.thumbnail} alt="" className="h-8 w-8 rounded bg-white object-contain" /> : <div className="h-8 w-8" />}
                    <span className="txt-compact-small flex-1 truncate">{p.title}{p.variants.length > 1 ? ` — ${v.title}` : ""}</span>
                    <span className="txt-compact-small tabular-nums text-ui-fg-muted">{taka(priceOf(v))}</span>
                  </button>
                ))
              )}
            </div>
          )}
          <Text size="xsmall" className="mt-2 text-ui-fg-muted">The shop always uses today's price (including sales) and applies the bundle discount on top.</Text>
        </div>
      </Container>
      <div className="flex items-center justify-end gap-3">
        {(items.length < 2 || !(form.title || "").trim()) && <Text size="small" className="text-ui-fg-muted">{!(form.title || "").trim() ? "Give the bundle a name" : "Add at least two products"} to save.</Text>}
        <Button isLoading={save.isPending} disabled={items.length < 2 || !(form.title || "").trim()} onClick={() => save.mutate()}>Save bundle</Button>
      </div>
    </div>
  )
}

export default BundleEditor
