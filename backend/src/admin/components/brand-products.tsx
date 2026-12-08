import { Badge, Button, Checkbox, Drawer, Input, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useMemo, useState } from "react"
import { T, useT } from "../lib/lang"
import { sdk } from "../lib/sdk"
import { usePhone } from "./kc"

export type BrandProduct = { id: string; title: string; thumbnail?: string | null; collection_id?: string | null }

/** Every product with its brand (Medusa's "collection"), read 200 at a time. Shared by the Brands page (the counts) and the picker below. */
export const BRAND_PRODUCTS_KEY = ["kc-brand-products"]
export function useBrandProducts() {
  return useQuery({
    queryKey: BRAND_PRODUCTS_KEY,
    queryFn: async () => {
      const out: BrandProduct[] = []
      for (let offset = 0; ; offset += 200) {
        const r: any = await sdk.admin.product.list({ limit: 200, offset, fields: "id,title,thumbnail,collection_id" } as any)
        out.push(...(r.products as BrandProduct[]))
        if (!r.products.length || out.length >= r.count) break
      }
      return out.sort((a, b) => a.title.localeCompare(b.title))
    },
  })
}

/**
 * "Which products are this brand": every product with a tick box, a search box and Save. A product has one brand, so ticking a product
 * that has another brand moves it here (its row says from which), and unticking leaves it with no brand. Same layout and phone
 * behaviour as the category picker (components/category-products.tsx).
 */
export default function BrandProducts({ brand, names, onClose, onSaved }: { brand: { id: string; title: string }; names: Map<string, string>; onClose: () => void; onSaved: () => void }) {
  const t = useT()
  const qc = useQueryClient()
  const phone = usePhone()
  // on a phone the panel is its own step: the tab bar steps aside, and the top bar's arrow and the phone's Back button close it
  useEffect(() => {
    if (!phone) return
    const w = window as any
    history.pushState({ kcBrandProducts: true }, "")
    const onPop = () => onClose()
    window.addEventListener("popstate", onPop)
    w.__KC_BACK__ = () => history.back()
    w.__KC_TITLE__ = t(`${brand.title} products`, `${brand.title}-এর পণ্য`)
    return () => { window.removeEventListener("popstate", onPop); w.__KC_BACK__ = null; w.__KC_TITLE__ = null }
  }, [phone])
  const close = () => { if (phone && (history.state as any)?.kcBrandProducts) history.back(); else onClose() }

  const { data, isLoading } = useBrandProducts()
  const products = data ?? []
  const was = useMemo(() => new Set(products.filter((p) => p.collection_id === brand.id).map((p) => p.id)), [products, brand.id])
  const [picked, setPicked] = useState<Set<string> | null>(null) // null until the first tick: the box then follows `was`
  const now = picked ?? was
  const [q, setQ] = useState("")
  const [show, setShow] = useState<"all" | "here" | "none">("all")
  const add = products.filter((p) => now.has(p.id) && !was.has(p.id)).map((p) => p.id)
  const remove = products.filter((p) => !now.has(p.id) && was.has(p.id)).map((p) => p.id)
  const moving = products.filter((p) => add.includes(p.id) && p.collection_id).length
  const shown = products.filter((p) =>
    (!q.trim() || p.title.toLowerCase().includes(q.trim().toLowerCase())) &&
    (show === "all" || (show === "here" ? now.has(p.id) : !p.collection_id)))

  const save = useMutation({
    mutationFn: () => sdk.admin.productCollection.updateProducts(brand.id, { add, remove } as any),
    onSuccess: () => {
      toast.success(t(`${brand.title} saved`, `${brand.title} সেভ হয়েছে`), { description: t(`${add.length} added, ${remove.length} taken out. The shop shows it within a minute.`, `${add.length}টি যোগ, ${remove.length}টি বাদ। দোকানে এক মিনিটের মধ্যে দেখা যাবে।`) })
      qc.invalidateQueries({ queryKey: BRAND_PRODUCTS_KEY })
      onSaved()
      close()
    },
    onError: (e: any) => toast.error(t("Not saved", "সেভ হয়নি"), { description: String(e?.message || "") }),
  })
  const toggle = (id: string, on: boolean) => {
    const next = new Set(now)
    if (on) next.add(id)
    else next.delete(id)
    setPicked(next)
  }
  const filters: { key: typeof show; en: string; bn: string }[] = [
    { key: "all", en: "All", bn: "সব" },
    { key: "here", en: `Only ${brand.title} (${now.size})`, bn: `শুধু ${brand.title} (${now.size})` },
    { key: "none", en: "No brand yet", bn: "ব্র্যান্ড নেই" },
  ]

  return (
    <Drawer open onOpenChange={(open) => { if (!open) close() }}>
      <Drawer.Content>
        <Drawer.Header>
          <Drawer.Title>{t(`${brand.title} products`, `${brand.title}-এর পণ্য`)}</Drawer.Title>
          <Drawer.Description>
            <T en="Tick the products made by this brand, then Save. A product has one brand: ticking one that has another brand moves it here." bn="এই ব্র্যান্ডের পণ্যগুলোতে টিক দিন, তারপর সেভ করুন। একটি পণ্যের একটিই ব্র্যান্ড: অন্য ব্র্যান্ডের পণ্যে টিক দিলে সেটি এখানে চলে আসবে।" />
          </Drawer.Description>
        </Drawer.Header>
        <Drawer.Body className="flex min-h-0 flex-col gap-3">
          <Input type="search" autoComplete="off" placeholder={t("Search a product", "পণ্য খুঁজুন")} aria-label={t("Search a product", "পণ্য খুঁজুন")} value={q} onChange={(e) => setQ(e.target.value)} />
          <div role="radiogroup" aria-label={t("Which products", "কোন পণ্য")} className="flex flex-wrap gap-2">
            {filters.map((f) => (
              <button key={f.key} type="button" role="radio" aria-checked={show === f.key} onClick={() => setShow(f.key)}
                className={`txt-compact-small min-h-8 rounded-full border px-3 max-md:min-h-11 ${show === f.key ? "border-ui-border-interactive bg-ui-bg-highlight text-ui-fg-interactive" : "border-ui-border-base text-ui-fg-subtle hover:bg-ui-bg-base-hover"}`}>
                {t(f.en, f.bn)}
              </button>
            ))}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto rounded-lg border">
            {isLoading ? (
              <Text size="small" className="p-4 text-ui-fg-muted"><T en="Loading the products…" bn="পণ্য আনা হচ্ছে…" /></Text>
            ) : !shown.length ? (
              <Text size="small" className="p-4 text-ui-fg-muted"><T en="No product found." bn="কোনো পণ্য পাওয়া যায়নি।" /></Text>
            ) : (
              <ul className="divide-y">
                {shown.map((p) => {
                  const other = p.collection_id && p.collection_id !== brand.id ? names.get(p.collection_id) : null
                  return (
                    <li key={p.id}>
                      <label className="flex min-h-12 cursor-pointer items-center gap-3 px-3 py-2 hover:bg-ui-bg-base-hover">
                        <Checkbox checked={now.has(p.id)} onCheckedChange={(v) => toggle(p.id, v === true)} />
                        {p.thumbnail ? <img src={p.thumbnail} alt="" className="h-10 w-10 shrink-0 rounded-md bg-ui-bg-subtle object-contain" /> : <span aria-hidden className="h-10 w-10 shrink-0 rounded-md bg-ui-bg-subtle" />}
                        <span className="min-w-0 flex-1">
                          <span className="block truncate txt-compact-medium">{p.title}</span>
                          {other && (now.has(p.id)
                            ? <span className="block truncate txt-compact-xsmall text-ui-fg-interactive">{t(`Moves here from ${other}`, `${other} থেকে এখানে আসবে`)}</span>
                            : <span className="block truncate txt-compact-xsmall text-ui-fg-muted">{t(`Brand now: ${other}`, `এখনকার ব্র্যান্ড: ${other}`)}</span>)}
                        </span>
                        {!p.collection_id && !now.has(p.id) && <Badge size="2xsmall" color="grey">{t("No brand", "ব্র্যান্ড নেই")}</Badge>}
                      </label>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </Drawer.Body>
        <Drawer.Footer>
          <Text size="small" className="mr-auto text-ui-fg-subtle">
            {add.length || remove.length
              ? t(`${add.length} to add${moving ? ` (${moving} from another brand)` : ""}, ${remove.length} to take out`, `${add.length}টি যোগ হবে${moving ? ` (${moving}টি অন্য ব্র্যান্ড থেকে)` : ""}, ${remove.length}টি বাদ যাবে`)
              : t("No changes yet", "এখনো কোনো বদল নেই")}
          </Text>
          <Button variant="secondary" onClick={close}><T en="Cancel" bn="বাতিল" /></Button>
          <Button disabled={!add.length && !remove.length} isLoading={save.isPending} onClick={() => save.mutate()}><T en="Save" bn="সেভ" /></Button>
        </Drawer.Footer>
      </Drawer.Content>
    </Drawer>
  )
}
