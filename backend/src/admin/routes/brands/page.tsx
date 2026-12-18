import { defineRouteConfig } from "@medusajs/admin-sdk"
import { BuildingStorefront, PencilSquare, Trash } from "@medusajs/icons"
import { Button, Container, IconButton, Input, Label, Text, toast, usePrompt } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useMemo, useState } from "react"
import { Link } from "react-router-dom"
import BrandProducts, { BRAND_PRODUCTS_KEY, useBrandProducts } from "../../components/brand-products"
import { Empty, LoadError, RowsSkeleton } from "../../components/kc"
import { Callout, Hero } from "../../components/visual"
import { handleFor } from "../../lib/handle"
import { T, useT } from "../../lib/lang"
import { sdk } from "../../lib/sdk"

type Brand = { id: string; title: string; handle: string }

/**
 * Brands, the short way (a brand is Medusa's "collection"; the shop shows it on the product page and at /collections/<address>):
 * type a name and press Add, rename with the pencil, delete with the bin, and choose a brand's products from its row. Medusa's
 * Collections screens stay under "More options". The web address is made from the name once and kept on a rename, so links hold.
 */
const BrandsPage = () => {
  const qc = useQueryClient()
  const prompt = usePrompt()
  const t = useT()
  const [name, setName] = useState("")
  const [q, setQ] = useState("")
  const [editing, setEditing] = useState<{ id: string; title: string } | null>(null)
  const [picking, setPicking] = useState<string | null>(null) // the brand whose "Products" panel is open
  const [newOpen, setNewOpen] = useState(false)
  const { data: products } = useBrandProducts()
  const counts = useMemo(() => {
    const m = new Map<string, number>()
    for (const p of products ?? []) if (p.collection_id) m.set(p.collection_id, (m.get(p.collection_id) || 0) + 1)
    return m
  }, [products])
  const noBrand = (products ?? []).filter((p) => !p.collection_id).length

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["kc-brands"],
    queryFn: () => sdk.admin.productCollection.list({ limit: 1000, order: "title", fields: "id,title,handle" } as any) as Promise<{ collections: Brand[] }>,
  })
  const all = useMemo(() => [...(data?.collections ?? [])].sort((a, b) => a.title.localeCompare(b.title)), [data])
  const names = useMemo(() => new Map(all.map((b) => [b.id, b.title])), [all])
  const shown = q.trim() ? all.filter((b) => b.title.toLowerCase().includes(q.trim().toLowerCase())) : all
  // the Add product form's brand list shares the "kc-brands" key, so a brand added here shows there at once (and the other way round)
  const refresh = () => { qc.invalidateQueries({ queryKey: ["kc-brands"] }); qc.invalidateQueries({ predicate: (x) => String(x.queryKey[0]).includes("collection") }) }
  const clean = (s: string) => s.trim().replace(/\s+/g, " ")
  const taken = (s: string, except?: string) => all.some((b) => b.id !== except && b.title.toLowerCase() === clean(s).toLowerCase())
  const say = (e: any) => (/handle|already|unique|exists/i.test(String(e?.message)) ? t("There is already a brand with this name or web address. Use another name.", "এই নামে বা ঠিকানায় ব্র্যান্ড আগেই আছে। অন্য নাম দিন।") : String(e?.message || ""))

  const add = useMutation({
    mutationFn: (title: string) => sdk.admin.productCollection.create({ title, handle: handleFor(title, `brand-${Date.now().toString(36)}`) }),
    onSuccess: (_r, title) => { toast.success(t(`"${title}" added`, `"${title}" যোগ হয়েছে`), { description: t("Choose its products from its row.", "এর সারি থেকে পণ্য বেছে নিন।") }); setName(""); refresh() },
    onError: (e: any) => toast.error(t("Not added", "যোগ হয়নি"), { description: say(e) }),
  })
  const rename = useMutation({
    mutationFn: ({ id, title }: { id: string; title: string }) => sdk.admin.productCollection.update(id, { title }),
    onSuccess: () => { setEditing(null); refresh() },
    onError: (e: any) => toast.error(t("Not saved", "সেভ হয়নি"), { description: say(e) }),
  })
  const remove = useMutation({
    // Medusa's delete leaves products pointing at the deleted brand (seen locally), so take it off its products first
    mutationFn: async (id: string) => {
      const ids = (products ?? []).filter((p) => p.collection_id === id).map((p) => p.id)
      if (ids.length) await sdk.admin.productCollection.updateProducts(id, { remove: ids } as any)
      return sdk.admin.productCollection.delete(id)
    },
    onSuccess: () => { toast.success(t("Deleted", "মুছে ফেলা হয়েছে")); refresh(); qc.invalidateQueries({ queryKey: BRAND_PRODUCTS_KEY }) },
    onError: (e: any) => toast.error(t("Could not delete", "মোছা যায়নি"), { description: say(e) }),
  })
  const confirmRemove = async (b: Brand) => {
    const n = counts.get(b.id) || 0
    if (await prompt({
      title: t(`Delete ${b.title}?`, `${b.title} মুছবেন?`),
      description: n
        ? t(n === 1 ? "Its product is not deleted; it just has no brand until you give it one." : `Its ${n} products are not deleted; they just have no brand until you give them one.`, `এর ${n}টি পণ্য মুছবে না; নতুন ব্র্যান্ড না দেওয়া পর্যন্ত সেগুলোর ব্র্যান্ড থাকবে না।`)
        : t("No product has this brand.", "কোনো পণ্যের এই ব্র্যান্ড নেই।"),
      confirmText: t("Delete", "মুছুন"), cancelText: t("Keep", "রাখুন"),
    })) remove.mutate(b.id)
  }

  const pickBrand = all.find((b) => b.id === picking)
  return (
    <Container className="divide-y p-0">
      {pickBrand && <BrandProducts key={pickBrand.id} brand={pickBrand} names={names} onClose={() => setPicking(null)} onSaved={refresh} />}
      <Hero icon={<BuildingStorefront />} title={t("Brands", "ব্র্যান্ড")} hint={t("Who makes each product, like NOW Foods or Himalaya. The shop shows the brand on the product page and lists each brand's products on its own page.", "কোন কোম্পানির পণ্য, যেমন NOW Foods বা Himalaya। দোকান পণ্যের পেজে ব্র্যান্ড দেখায় আর প্রতিটি ব্র্যান্ডের পণ্য আলাদা পেজে দেখায়।")}>
        <Link to="/collections" className="txt-compact-small-plus text-white underline underline-offset-4 outline-hidden [text-shadow:0_1px_3px_rgba(0,0,0,.45)] hover:text-white focus-visible:shadow-borders-focus"><T en="More options" bn="আরও অপশন" /></Link>
      </Hero>
      <button type="button" data-kc-fab className="md:hidden" onClick={() => setNewOpen(!newOpen)}>{newOpen ? t("Close", "বন্ধ") : t("+ New brand", "+ নতুন ব্র্যান্ড")}</button>
      <form className={`kc-form mx-6 my-4 flex flex-wrap items-end gap-3 rounded-2xl border border-ui-tag-green-border bg-ui-tag-green-bg px-5 py-4 max-md:mx-4 max-md:px-4 ${newOpen ? "" : "max-md:hidden"}`} onSubmit={(e) => { e.preventDefault(); const n = clean(name); if (n && !taken(n)) add.mutate(n) }}>
        <div className="space-y-1">
          <Label htmlFor="b-name" size="small"><T en="New brand" bn="নতুন ব্র্যান্ড" /></Label>
          <Input id="b-name" autoComplete="off" maxLength={100} placeholder={t("For example: Himalaya", "যেমন: Himalaya")} className="w-64 max-md:w-full" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <Button type="submit" disabled={!clean(name) || taken(name)} isLoading={add.isPending}><T en="Add brand" bn="ব্র্যান্ড যোগ করুন" /></Button>
        {clean(name) && taken(name) ? <Text size="xsmall" className="basis-full text-ui-fg-error"><T en="There is a brand with this name already." bn="এই নামে একটি ব্র্যান্ড আগেই আছে।" /></Text> : null}
      </form>

      {products && noBrand > 0 && all.length > 0 && (
        <div className="px-6 py-4 max-md:px-4">
          <Callout tone="orange" icon={<BuildingStorefront />} title={t(`${noBrand} products have no brand`, `${noBrand}টি পণ্যের ব্র্যান্ড নেই`)}>
            <p>{t("Open a brand's Products and use \"No brand yet\" to find them and tick the ones it makes.", "কোনো ব্র্যান্ডের \"পণ্য\" খুলে \"ব্র্যান্ড নেই\" বেছে নিন, তারপর ওই ব্র্যান্ডের পণ্যে টিক দিন।")}</p>
          </Callout>
        </div>
      )}

      {all.length > 8 && (
        <div className="px-6 py-3 max-md:px-4">
          <Input type="search" autoComplete="off" placeholder={t(`Search ${all.length} brands`, `${all.length}টি ব্র্যান্ডে খুঁজুন`)} aria-label={t("Search a brand", "ব্র্যান্ড খুঁজুন")} className="w-72 max-md:w-full" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      )}

      {isError ? (
        <LoadError what={t("the brands", "ব্র্যান্ড")} onRetry={() => refetch()} />
      ) : isLoading ? (
        <RowsSkeleton rows={4} />
      ) : !all.length ? (
        <Empty title={t("No brands yet", "এখনো কোনো ব্র্যান্ড নেই")} hint={t("Add one above, for example Himalaya.", "উপরে একটি যোগ করুন, যেমন Himalaya।")} />
      ) : !shown.length ? (
        <Empty title={t("No brand matches", "কোনো ব্র্যান্ড মেলেনি")} hint={t("Check the spelling, or add it above.", "বানান দেখুন, অথবা উপরে যোগ করুন।")} />
      ) : (
        shown.map((b) => {
          const n = counts.get(b.id) || 0
          const isEditing = editing?.id === b.id
          const clash = isEditing && !!clean(editing.title) && taken(editing.title, b.id)
          return (
            <div key={b.id} className="flex flex-wrap items-center gap-3 px-6 py-3 max-md:gap-2 max-md:px-4">
              {isEditing ? (
                <form className="flex min-w-0 flex-1 flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); const n2 = clean(editing.title); if (n2 && !clash) rename.mutate({ id: b.id, title: n2 }) }} onKeyDown={(e) => { if (e.key === "Escape") setEditing(null) }}>
                  <Input autoFocus size="small" aria-label={t(`New name for ${b.title}`, `${b.title}-এর নতুন নাম`)} className="w-64 max-md:w-full" maxLength={100} value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} />
                  <Button size="small" type="submit" disabled={!clean(editing.title) || clash} isLoading={rename.isPending}><T en="Save" bn="সেভ" /></Button>
                  <Button size="small" type="button" variant="secondary" onClick={() => setEditing(null)}><T en="Cancel" bn="বাতিল" /></Button>
                  {clash ? <Text size="xsmall" className="basis-full text-ui-fg-error"><T en="There is a brand with this name already." bn="এই নামে একটি ব্র্যান্ড আগেই আছে।" /></Text> : null}
                </form>
              ) : (
                <>
                  <span className="min-w-0 flex-1 max-md:basis-full">
                    <span className="block truncate txt-compact-medium-plus">{b.title}</span>
                    <span className="block txt-compact-small tabular-nums text-ui-fg-muted">{products ? (n ? t(`${n} product${n === 1 ? "" : "s"}`, `${n}টি পণ্য`) : t("No products yet", "এখনো কোনো পণ্য নেই")) : "…"}</span>
                  </span>
                  <Button size="small" variant="secondary" className="max-md:!h-11 max-md:flex-1" onClick={() => setPicking(b.id)}>{products ? t(`Products (${n})`, `পণ্য (${n})`) : t("Products", "পণ্য")}</Button>
                  <IconButton size="small" variant="transparent" className="max-md:!size-11" aria-label={t(`Rename ${b.title}`, `${b.title}-এর নাম বদলান`)} onClick={() => setEditing({ id: b.id, title: b.title })}><PencilSquare /></IconButton>
                  <IconButton size="small" variant="transparent" className="max-md:!size-11" aria-label={t(`Delete ${b.title}`, `${b.title} মুছুন`)} onClick={() => confirmRemove(b)}><Trash /></IconButton>
                </>
              )}
            </div>
          )
        })
      )}
    </Container>
  )
}

export const config = defineRouteConfig({ label: "Brands", icon: BuildingStorefront })
export default BrandsPage
