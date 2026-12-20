import { Button, Checkbox, Drawer, Input, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useMemo, useState } from "react"
import { T, useT } from "../lib/lang"
import { usePhone } from "./kc"
import { sdk } from "../lib/sdk"
import { useProductMatch } from "../lib/product-search"

export type ShopProduct = { id: string; title: string; thumbnail?: string | null; categories?: { id: string; name: string }[] | null }

/** Every product with the categories it is in, read 200 at a time. Shared by the Categories page (the counts) and the picker below. */
export const PRODUCTS_KEY = ["kc-category-products"]
export function useShopProducts() {
  return useQuery({
    queryKey: PRODUCTS_KEY,
    queryFn: async () => {
      const out: ShopProduct[] = []
      for (let offset = 0; ; offset += 200) {
        const r: any = await sdk.admin.product.list({ limit: 200, offset, fields: "id,title,thumbnail,categories.id,categories.name" } as any)
        out.push(...(r.products as ShopProduct[]))
        if (!r.products.length || out.length >= r.count) break
      }
      return out.sort((a, b) => a.title.localeCompare(b.title))
    },
  })
}

/**
 * "Which products go in this category": every product with a tick box, a search box, and Save. A product can be in more than one
 * category, so ticking here never takes it out of another one (the small "Also in" line says where else it is). A category's page on
 * the shop also shows the products of its sub categories, so a product only has to be ticked in the sub category.
 */
export default function CategoryProducts({ cat, hasSubs, onClose, onSaved }: { cat: { id: string; name: string }; hasSubs: boolean; onClose: () => void; onSaved: () => void }) {
  const t = useT()
  const qc = useQueryClient()
  const phone = usePhone()
  // on a phone the panel is a step of its own, like the till's payment screen: the bottom tab bar steps aside (so Save is in reach), the
  // top bar's arrow and the phone's Back button close it, and it gets a history entry so Back never leaves the page (theme/mobile-shell.js)
  useEffect(() => {
    if (!phone) return
    const w = window as any
    history.pushState({ kcCategoryProducts: true }, "")
    const onPop = () => onClose()
    window.addEventListener("popstate", onPop)
    w.__KC_BACK__ = () => history.back()
    w.__KC_TITLE__ = t(`Products in ${cat.name}`, `${cat.name}-এর পণ্য`)
    return () => { window.removeEventListener("popstate", onPop); w.__KC_BACK__ = null; w.__KC_TITLE__ = null }
  }, [phone])
  const close = () => { if (phone && (history.state as any)?.kcCategoryProducts) history.back(); else onClose() }
  const { data, isLoading } = useShopProducts()
  const products = data ?? []
  const was = useMemo(() => new Set(products.filter((p) => p.categories?.some((c) => c.id === cat.id)).map((p) => p.id)), [products, cat.id])
  const [picked, setPicked] = useState<Set<string> | null>(null) // null until the first tick: the box then follows `was`
  const now = picked ?? was
  const [q, setQ] = useState("")
  const [onlyHere, setOnlyHere] = useState(false)
  const add = products.filter((p) => now.has(p.id) && !was.has(p.id)).map((p) => p.id)
  const remove = products.filter((p) => !now.has(p.id) && was.has(p.id)).map((p) => p.id)
  const shown = useProductMatch(products, q).filter((p) => !onlyHere || now.has(p.id))

  const save = useMutation({
    mutationFn: () => sdk.admin.productCategory.updateProducts(cat.id, { add, remove } as any),
    onSuccess: () => {
      toast.success(t(`${cat.name} saved`, `${cat.name} সেভ হয়েছে`), { description: t(`${add.length} added, ${remove.length} taken out. The shop shows it within a minute.`, `${add.length}টি যোগ, ${remove.length}টি বাদ। দোকানে এক মিনিটের মধ্যে দেখা যাবে।`) })
      qc.invalidateQueries({ queryKey: PRODUCTS_KEY })
      qc.invalidateQueries({ predicate: (x) => String(x.queryKey[0]).includes("categor") })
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

  return (
    <Drawer open onOpenChange={(open) => { if (!open) close() }}>
      <Drawer.Content>
        <Drawer.Header>
          <Drawer.Title>{t(`Products in ${cat.name}`, `${cat.name}-এর পণ্য`)}</Drawer.Title>
          <Drawer.Description>
            <T en="Tick the products that belong here, then Save. A product can be in more than one category." bn="যে পণ্য এখানে থাকবে সেগুলোতে টিক দিন, তারপর সেভ করুন। একটি পণ্য একাধিক ক্যাটাগরিতে থাকতে পারে।" />
            {hasSubs ? <> <T en="Products in its sub categories show here too, so tick them in the sub category." bn="এর সাব ক্যাটাগরির পণ্যও এখানে দেখায়, তাই সাব ক্যাটাগরিতে টিক দিলেই হবে।" /></> : null}
          </Drawer.Description>
        </Drawer.Header>
        <Drawer.Body className="flex min-h-0 flex-col gap-3">
          <Input type="search" autoComplete="off" placeholder={t("Search a product", "পণ্য খুঁজুন")} aria-label={t("Search a product", "পণ্য খুঁজুন")} value={q} onChange={(e) => setQ(e.target.value)} />
          <label className="flex items-center gap-2 txt-compact-small">
            <Checkbox checked={onlyHere} onCheckedChange={(v) => setOnlyHere(v === true)} />
            <T en={`Show only the ${now.size} in ${cat.name}`} bn={`শুধু ${cat.name}-এর ${now.size}টি দেখান`} />
          </label>
          <div className="min-h-0 flex-1 overflow-y-auto rounded-lg border">
            {isLoading ? (
              <Text size="small" className="p-4 text-ui-fg-muted"><T en="Loading the products…" bn="পণ্য আনা হচ্ছে…" /></Text>
            ) : !shown.length ? (
              <Text size="small" className="p-4 text-ui-fg-muted"><T en="No product found." bn="কোনো পণ্য পাওয়া যায়নি।" /></Text>
            ) : (
              <ul className="divide-y">
                {shown.map((p) => {
                  const elsewhere = (p.categories ?? []).filter((c) => c.id !== cat.id).map((c) => c.name)
                  return (
                    <li key={p.id}>
                      <label className="flex min-h-12 cursor-pointer items-center gap-3 px-3 py-2 hover:bg-ui-bg-base-hover">
                        <Checkbox checked={now.has(p.id)} onCheckedChange={(v) => toggle(p.id, v === true)} />
                        {p.thumbnail ? <img src={p.thumbnail} alt="" className="h-10 w-10 shrink-0 rounded-md bg-ui-bg-subtle object-contain" /> : <span aria-hidden className="h-10 w-10 shrink-0 rounded-md bg-ui-bg-subtle" />}
                        <span className="min-w-0 flex-1">
                          <span className="block truncate txt-compact-medium">{p.title}</span>
                          {elsewhere.length > 0 && <span className="block truncate txt-compact-xsmall text-ui-fg-muted">{t("Also in", "আরও আছে")}: {elsewhere.join(", ")}</span>}
                        </span>
                      </label>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </Drawer.Body>
        <Drawer.Footer>
          <Text size="small" className="mr-auto text-ui-fg-subtle">{add.length || remove.length ? t(`${add.length} to add, ${remove.length} to take out`, `${add.length}টি যোগ হবে, ${remove.length}টি বাদ যাবে`) : t("No changes yet", "এখনো কোনো বদল নেই")}</Text>
          <Button variant="secondary" onClick={close}><T en="Cancel" bn="বাতিল" /></Button>
          <Button disabled={!add.length && !remove.length} isLoading={save.isPending} onClick={() => save.mutate()}><T en="Save" bn="সেভ" /></Button>
        </Drawer.Footer>
      </Drawer.Content>
    </Drawer>
  )
}
