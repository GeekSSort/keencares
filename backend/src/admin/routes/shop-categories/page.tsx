import { defineRouteConfig } from "@medusajs/admin-sdk"
import { PencilSquare, Photo, Plus, Tag, Trash } from "@medusajs/icons"
import { Badge, Button, Container, IconButton, Input, Label, Switch, Text, Textarea, toast, usePrompt } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Link } from "react-router-dom"
import CategoryCardBoard from "../../components/category-card-board"
import CategoryPictures from "../../components/category-pictures"
import CategoryProducts, { useShopProducts } from "../../components/category-products"
import { Empty, LoadError, RowsSkeleton } from "../../components/kc"
import { Hero } from "../../components/visual"
import { handleFor } from "../../lib/handle"
import { T, useT } from "../../lib/lang"
import { sdk } from "../../lib/sdk"

type Cat = { id: string; name: string; handle: string; description?: string | null; rank?: number | null; is_active?: boolean; parent_category_id?: string | null; metadata?: Record<string, unknown> | null }
const byRank = (a: Cat, b: Cat) => (a.rank ?? 0) - (b.rank ?? 0)

/**
 * Categories, the short way: the groups products go in, with sub categories inside. Type a name and press Add; no web address, status,
 * visibility or dragging to rank (Medusa's own Create form asks for all of those). Medusa's screens stay under "More options" for
 * the rare case. A category's pictures are set from its row. One level of sub categories only, because that is what the shop shows.
 */
const CategoriesPage = () => {
  const qc = useQueryClient()
  const prompt = usePrompt()
  const t = useT()
  const [name, setName] = useState("")
  const [adding, setAdding] = useState<string | null>(null) // the category whose "Add sub category" box is open
  const [subName, setSubName] = useState("")
  const [editing, setEditing] = useState<{ id: string; name: string; description: string } | null>(null)
  const [picking, setPicking] = useState<string | null>(null) // the category whose "Products" panel is open
  const [picturing, setPicturing] = useState<string | null>(null) // the category whose pictures are open
  // a phone: a category is one line, and a tap opens its buttons (a computer always shows them)
  const [openRow, setOpenRow] = useState<string | null>(null)
  const [newOpen, setNewOpen] = useState(false)
  const { data: products } = useShopProducts()
  const count = (id: string) => (products ?? []).filter((p) => p.categories?.some((x) => x.id === id)).length

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["kc-shop-categories"],
    queryFn: () => sdk.admin.productCategory.list({ limit: 200, fields: "id,name,handle,description,rank,is_active,parent_category_id,metadata" } as any) as Promise<{ product_categories: Cat[] }>,
  })
  const all = data?.product_categories ?? []
  const tops = all.filter((c) => !c.parent_category_id).sort(byRank)
  const kidsOf = (id: string) => all.filter((c) => c.parent_category_id === id).sort(byRank)
  // Medusa's own category list and category pages share this prefix, so they refresh too
  const refresh = () => qc.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).includes("categor") })
  const say = (e: any) => (/handle|already|unique|exists/i.test(String(e?.message)) ? t("There is already a category with this name. Use another name.", "এই নামে ক্যাটাগরি আগেই আছে। অন্য নাম দিন।") : String(e?.message || ""))
  const clean = (s: string) => s.trim().replace(/\s+/g, " ")
  const taken = (s: string, parent: string | null) => (parent ? kidsOf(parent) : tops).some((c) => c.name.toLowerCase() === clean(s).toLowerCase())

  const add = useMutation({
    mutationFn: ({ n, parent }: { n: string; parent: string | null }) =>
      sdk.admin.productCategory.create({ name: n, handle: handleFor(n, `${parent ? "sub" : "cat"}-${Date.now().toString(36)}`), ...(parent ? { parent_category_id: parent } : {}), is_active: true, is_internal: false } as any),
    onSuccess: (_r, v) => {
      const under = v.parent ? all.find((c) => c.id === v.parent)?.name : ""
      toast.success(under ? t(`"${v.n}" added under ${under}`, `${under}-এর নিচে "${v.n}" যোগ হয়েছে`) : t(`"${v.n}" added`, `"${v.n}" যোগ হয়েছে`), { description: t("The shop shows it within a minute.", "দোকানে এক মিনিটের মধ্যে দেখা যাবে।") })
      if (v.parent) { setSubName(""); setAdding(null) } else setName("")
      refresh()
    },
    onError: (e: any) => toast.error(t("Not added", "যোগ হয়নি"), { description: say(e) }),
  })
  const update = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Record<string, unknown> }) => sdk.admin.productCategory.update(id, body as any),
    onSuccess: () => { setEditing(null); refresh() },
    onError: (e: any) => toast.error(t("Not saved", "সেভ হয়নি"), { description: say(e) }),
  })
  const remove = useMutation({
    mutationFn: (id: string) => sdk.admin.productCategory.delete(id),
    onSuccess: () => { toast.success(t("Deleted", "মুছে ফেলা হয়েছে")); refresh() },
    onError: (e: any) => toast.error(t("Could not delete", "মোছা যায়নি"), { description: say(e) }),
  })
  const confirmRemove = async (c: Cat) => {
    if (await prompt({ title: t(`Delete ${c.name}?`, `${c.name} মুছবেন?`), description: t("The products in it are not deleted; they just have no category until you put them in another.", "এর পণ্যগুলো মুছবে না; অন্য ক্যাটাগরিতে না রাখা পর্যন্ত সেগুলোর ক্যাটাগরি থাকবে না।"), confirmText: t("Delete", "মুছুন"), cancelText: t("Keep", "রাখুন") })) remove.mutate(c.id)
  }

  // one row: a category or a sub category
  const Row = ({ c, sub }: { c: Cat; sub?: boolean }) => {
    const kids = sub ? [] : kidsOf(c.id)
    const isEditing = editing?.id === c.id
    return (
      <div className={`flex flex-wrap items-center gap-3 px-6 py-3 max-md:gap-2 max-md:px-4 ${sub ? "ml-6 border-l border-ui-border-base bg-ui-bg-subtle max-md:ml-3" : ""}`}>
        {isEditing ? (
          <form className="flex min-w-0 flex-1 flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); const n = clean(editing.name); if (n && !(n.toLowerCase() !== c.name.toLowerCase() && taken(n, c.parent_category_id ?? null))) update.mutate({ id: c.id, body: { name: n, description: editing.description.trim() } }) }} onKeyDown={(e) => { if (e.key === "Escape") setEditing(null) }}>
            <Input autoFocus size="small" aria-label={t(`New name for ${c.name}`, `${c.name}-এর নতুন নাম`)} className="w-56 max-md:w-full" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
            <div className="w-full space-y-1">
              <Label size="small" htmlFor={`desc-${c.id}`}><T en="Description (shown on the shop: this category's page and the menu)" bn="বর্ণনা (দোকানে দেখায়: ক্যাটাগরির পেজে আর মেনুতে)" /></Label>
              <Textarea id={`desc-${c.id}`} rows={2} maxLength={500} placeholder={t("For example: Vitamins, minerals and daily supplements.", "যেমন: ভিটামিন, মিনারেল আর প্রতিদিনের সাপ্লিমেন্ট।")} value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
            </div>
            <Button size="small" type="submit" disabled={!clean(editing.name)} isLoading={update.isPending}><T en="Save" bn="সেভ" /></Button>
            <Button size="small" type="button" variant="secondary" onClick={() => setEditing(null)}><T en="Cancel" bn="বাতিল" /></Button>
          </form>
        ) : (
          <>
          <span className={`min-w-0 flex-1 truncate max-md:hidden ${sub ? "txt-compact-medium" : "txt-compact-medium-plus"}`}>{c.name}{!sub && kids.length > 0 ? <span className="ml-2 txt-compact-small text-ui-fg-muted">{t(`${kids.length} sub categor${kids.length === 1 ? "y" : "ies"}`, `${kids.length}টি সাব ক্যাটাগরি`)}</span> : null}</span>
          <button type="button" aria-expanded={openRow === c.id} onClick={() => setOpenRow(openRow === c.id ? null : c.id)} className="flex min-h-11 basis-full items-center gap-2 text-left md:hidden">
            <span className={`min-w-0 flex-1 ${sub ? "txt-compact-medium" : "txt-compact-medium-plus"}`}>{c.name}</span>
            {c.is_active === false && <Badge size="2xsmall" color="grey">{t("Hidden", "লুকানো")}</Badge>}
            <span className="txt-compact-small tabular-nums text-ui-fg-muted">{products ? t(`${count(c.id)} products`, `${count(c.id)}টি পণ্য`) : ""}</span>
            <span aria-hidden className="w-4 text-center text-ui-fg-muted">{openRow === c.id ? "▴" : "▾"}</span>
          </button>
          </>
        )}
        {!isEditing && (
          <div className={`contents ${openRow === c.id ? "" : "max-md:hidden"}`}>
            <Button size="small" variant="secondary" className="max-md:!h-11" onClick={() => setPicking(c.id)}>{products ? t(`Products (${count(c.id)})`, `পণ্য (${count(c.id)})`) : t("Products", "পণ্য")}</Button>
            {/* only a top category has a card and a banner slide on the home page */}
            {!sub && <Button size="small" variant="secondary" className="max-md:!h-11" aria-expanded={picturing === c.id} onClick={() => setPicturing(picturing === c.id ? null : c.id)}><Photo />{t("Pictures", "ছবি")}</Button>}
            {!sub && <Button size="small" variant="secondary" className="max-md:!h-11" onClick={() => { setAdding(adding === c.id ? null : c.id); setSubName("") }}><Plus /><T en="Add sub category" bn="সাব ক্যাটাগরি যোগ" /></Button>}
            <Badge size="2xsmall" color={c.is_active === false ? "grey" : "green"} className={c.is_active === false ? "" : "max-md:hidden"}>{c.is_active === false ? t("Hidden", "লুকানো") : t("On the shop", "দোকানে আছে")}</Badge>
            <Switch checked={c.is_active !== false} disabled={update.isPending} aria-label={t(`Show ${c.name} on the shop`, `${c.name} দোকানে দেখান`)} onCheckedChange={(on) => update.mutate({ id: c.id, body: { is_active: on } })} />
            <IconButton size="small" variant="transparent" className="max-md:!size-11" aria-label={t(`Edit the name and description of ${c.name}`, `${c.name}-এর নাম ও বর্ণনা বদলান`)} onClick={() => setEditing({ id: c.id, name: c.name, description: c.description || "" })}><PencilSquare /></IconButton>
            <IconButton size="small" variant="transparent" className="max-md:!size-11" disabled={kids.length > 0} title={kids.length > 0 ? t("Delete its sub categories first", "আগে এর সাব ক্যাটাগরি মুছুন") : undefined} aria-label={t(`Delete ${c.name}`, `${c.name} মুছুন`)} onClick={() => confirmRemove(c)}><Trash /></IconButton>
          </div>
        )}
      </div>
    )
  }

  const subClash = adding ? taken(subName, adding) : false
  const pickCat = all.find((c) => c.id === picking)
  return (
    <Container className="divide-y p-0">
      {pickCat && <CategoryProducts key={pickCat.id} cat={pickCat} hasSubs={kidsOf(pickCat.id).length > 0} onClose={() => setPicking(null)} onSaved={refresh} />}
      <Hero icon={<Tag />} title={t("Categories", "ক্যাটাগরি")} hint={t("The groups your products go in, like Supplements or Beauty. Put a sub category inside one when it helps, for example Vitamins inside Supplements.", "যে ভাগে আপনার পণ্য থাকে, যেমন সাপ্লিমেন্টস বা বিউটি। দরকার হলে এর ভেতরে সাব ক্যাটাগরি রাখুন, যেমন সাপ্লিমেন্টসের ভেতরে ভিটামিন।")}>
        <Link to="/categories" className="txt-compact-small-plus text-white underline underline-offset-4 outline-hidden [text-shadow:0_1px_3px_rgba(0,0,0,.45)] hover:text-white focus-visible:shadow-borders-focus"><T en="More options" bn="আরও অপশন" /></Link>
      </Hero>
      <button type="button" data-kc-fab className="md:hidden" onClick={() => setNewOpen(!newOpen)}>{newOpen ? t("Close", "বন্ধ") : t("+ New category", "+ নতুন ক্যাটাগরি")}</button>
      <form className={`kc-form mx-6 my-4 flex flex-wrap items-end gap-3 rounded-2xl border border-ui-tag-green-border bg-ui-tag-green-bg px-5 py-4 max-md:mx-4 max-md:px-4 ${newOpen ? "" : "max-md:hidden"}`} onSubmit={(e) => { e.preventDefault(); const n = clean(name); if (n && !taken(n, null)) add.mutate({ n, parent: null }) }}>
        <div className="space-y-1">
          <Label htmlFor="c-name" size="small"><T en="New category" bn="নতুন ক্যাটাগরি" /></Label>
          <Input id="c-name" autoComplete="off" maxLength={60} placeholder={t("For example: Skin care", "যেমন: স্কিন কেয়ার")} className="w-64 max-md:w-full" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <Button type="submit" disabled={!clean(name) || taken(name, null)} isLoading={add.isPending && !add.variables?.parent}><T en="Add category" bn="ক্যাটাগরি যোগ করুন" /></Button>
        {clean(name) && taken(name, null) ? <Text size="xsmall" className="basis-full text-ui-fg-error"><T en="There is a category with this name already." bn="এই নামে একটি ক্যাটাগরি আগেই আছে।" /></Text> : null}
      </form>

      {isError ? (
        <LoadError what={t("the categories", "ক্যাটাগরি")} onRetry={() => refetch()} />
      ) : isLoading ? (
        <RowsSkeleton rows={4} />
      ) : !tops.length ? (
        <Empty title={t("No categories yet", "এখনো কোনো ক্যাটাগরি নেই")} hint={t("Add one above, for example Supplements.", "উপরে একটি যোগ করুন, যেমন সাপ্লিমেন্টস।")} />
      ) : (
        <>
        {/* the home page shows the categories that are on the shop, in this order */}
        <CategoryCardBoard cats={tops.filter((c) => c.is_active !== false)} onSaved={refresh} />
        {tops.map((c) => (
          <div key={c.id}>
            <Row c={c} />
            {/* outside Row: Row is remade on every draw, which would forget a picture just chosen */}
            {picturing === c.id && (
              <div className="space-y-3 bg-ui-bg-subtle px-6 py-4 max-md:px-3">
                <CategoryPictures key={c.id} category={c} onSaved={refresh} />
              </div>
            )}
            {kidsOf(c.id).map((k) => <Row key={k.id} c={k} sub />)}
            {adding === c.id && (
              <form className="kc-form ml-6 flex flex-wrap items-end gap-3 border-l border-ui-border-base bg-ui-bg-subtle px-6 py-3 max-md:ml-3 max-md:px-4" onSubmit={(e) => { e.preventDefault(); const n = clean(subName); if (n && !subClash) add.mutate({ n, parent: c.id }) }} onKeyDown={(e) => { if (e.key === "Escape") setAdding(null) }}>
                <div className="space-y-1">
                  <Label htmlFor="sub-name" size="small"><T en={`Sub category inside ${c.name}`} bn={`${c.name}-এর ভেতরের সাব ক্যাটাগরি`} /></Label>
                  <Input id="sub-name" autoFocus autoComplete="off" maxLength={60} placeholder={t("For example: Vitamins", "যেমন: ভিটামিন")} className="w-64 max-md:w-full" value={subName} onChange={(e) => setSubName(e.target.value)} />
                </div>
                <Button type="submit" size="small" disabled={!clean(subName) || subClash} isLoading={add.isPending && add.variables?.parent === c.id}><T en="Add" bn="যোগ করুন" /></Button>
                <Button type="button" size="small" variant="secondary" onClick={() => setAdding(null)}><T en="Cancel" bn="বাতিল" /></Button>
                {subClash ? <Text size="xsmall" className="basis-full text-ui-fg-error"><T en="There is a sub category with this name already." bn="এই নামে একটি সাব ক্যাটাগরি আগেই আছে।" /></Text> : null}
              </form>
            )}
          </div>
        ))}
        </>
      )}
    </Container>
  )
}

export const config = defineRouteConfig({ label: "Categories", icon: Tag })
export default CategoriesPage
