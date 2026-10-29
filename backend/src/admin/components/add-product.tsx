import { Button, Drawer, Input, Label, Select, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import { uploadImage } from "../lib/blog"
import { enterNext, Key } from "./kc"
import { taka } from "../lib/kc"
import { ScanButton } from "./scan-button"
import { T, useT } from "../lib/lang"
import { sdk } from "../lib/sdk"

const EMPTY = { title: "", price: "", cost: "", quantity: "", barcode: "", category_id: "", image: "", expiry: "" }
const num = (text: string) => (text === "" ? null : Number(text))

/**
 * Add a product on one screen: name, photo, category, selling price, cost price, quantity and barcode.
 * Only the name and the selling price are needed; the rest can be filled in later on the Inventory page.
 */
export type Added = { product_id: string; variant_id: string; title: string; price: number; thumbnail: string | null }

/**
 * `editId`: the same panel changes an existing product's name, photo, category and barcode instead of adding one.
 * Its prices, quantity and expiry are not shown then: those are edited in the Inventory row itself.
 */
export function AddProduct({ open, onClose, onAdded, barcode = "", editId = null }: { open: boolean; onClose: () => void; onAdded: (p: Added) => void; barcode?: string; editId?: string | null }) {
  const t = useT()
  const [f, setF] = useState(EMPTY)
  const [uploading, setUploading] = useState(false)
  // opened from a scan of an unknown pack: the barcode is already filled in, so typing starts at the name
  useEffect(() => { if (open) setF({ ...EMPTY, barcode }) }, [open, barcode, editId])
  const editing = !!editId
  const current = useQuery({
    queryKey: ["kc-product-edit", editId],
    queryFn: () => sdk.client.fetch<{ title: string; image: string | null; category_id: string | null; barcode: string | null }>(`/admin/kc/products/${editId}`),
    enabled: open && editing, staleTime: 0, gcTime: 0,
  })
  useEffect(() => { if (open && editing && current.data) setF({ ...EMPTY, title: current.data.title, image: current.data.image || "", category_id: current.data.category_id || "", barcode: current.data.barcode || "" }) }, [current.data, open, editing])
  // a scan from the serial scanner while this panel is open lands in the barcode box (see lib/scanner.ts)
  useEffect(() => {
    if (!open) return
    const onScan = (e: Event) => { setF((x) => ({ ...x, barcode: String((e as CustomEvent).detail) })); document.getElementById("ap-title")?.focus() }
    window.addEventListener("kc-scan", onScan)
    return () => window.removeEventListener("kc-scan", onScan)
  }, [open])
  // a barcode that a product already has: say which one, instead of failing at Save
  const code = f.barcode.trim()
  const known = useQuery({
    queryKey: ["kc-barcode-owner", code],
    queryFn: () => sdk.client.fetch<{ exact: boolean; items: { title: string }[] }>("/admin/kc/counter/items", { query: { q: code } }),
    enabled: open && code.length >= 4,
    // always asked afresh: a barcode that was free a minute ago may have just been given to a product
    staleTime: 0,
    gcTime: 0,
  })
  // while editing, the product's own barcode is of course already "taken": by itself
  const owner = known.data?.exact && !(editing && code === (current.data?.barcode || "")) ? known.data.items[0]?.title : null
  const cats = useQuery({ queryKey: ["kc-counter-cats"], queryFn: () => sdk.admin.productCategory.list({ limit: 100, fields: "id,name,rank,parent_category_id" } as any), enabled: open })
  const price = num(f.price), cost = num(f.cost), quantity = num(f.quantity)
  const shortCode = t("A barcode has at least 4 characters", "বারকোড কমপক্ষে 4 অক্ষরের হয়")
  const taken = t("This barcode already belongs to a product", "এই বারকোড আগে থেকেই একটি পণ্যের")
  const problem = f.title.trim().length < 2 ? t("Type the product's name", "পণ্যের নাম লিখুন")
    : editing ? (f.barcode && f.barcode.trim().length < 4 ? shortCode : owner ? taken : "")
    : price === null || !Number.isInteger(price) || price < 1 ? t("Type the selling price in whole taka", "বিক্রি দাম পুরো টাকায় লিখুন")
    : cost !== null && !(cost >= 0) ? t("The cost price cannot be below 0", "কেনা দাম 0-এর কম হয় না")
    : quantity !== null && (!Number.isInteger(quantity) || quantity < 0) ? t("The quantity is a whole number", "পরিমাণ পুরো সংখ্যায় লিখুন")
    : f.barcode && f.barcode.trim().length < 4 ? shortCode
    : owner ? taken
    : ""
  const gain = price !== null && cost !== null ? price - cost : null
  const save = useMutation({
    mutationFn: (again: boolean) => (editing
      ? sdk.client.fetch<{ product_id: string; title: string }>(`/admin/kc/products/${editId}`, { method: "POST", body: { title: f.title.trim(), barcode: f.barcode.trim() || null, category_id: f.category_id || null, image: f.image || null } }).then((r) => ({ ...r, variant_id: "" }))
      : sdk.client.fetch<{ product_id: string; variant_id: string; title: string }>("/admin/kc/products", { method: "POST", body: {
        title: f.title.trim(), price, cost, quantity, barcode: f.barcode.trim() || null, category_id: f.category_id || null, image: f.image || null, expiry: f.expiry || null,
      } })).then((r) => ({ again, r })),
    onSuccess: ({ again, r }) => {
      if (editing) toast.success(t("Product changed", "পণ্য বদলানো হয়েছে"), { description: f.title.trim() })
      else toast.success(t("Product added", "পণ্য যোগ হয়েছে"), { description: t(`${f.title.trim()} is now on the website and at the till.`, `${f.title.trim()} এখন ওয়েবসাইটে ও কাউন্টারে আছে।`) })
      onAdded({ ...r, price: price ?? 0, thumbnail: f.image || null })
      // "Save and add another" keeps the drawer open, and the category, for a whole delivery of new products
      if (again) setF({ ...EMPTY, category_id: f.category_id }); else onClose()
    },
    onError: (e: any) => toast.error(t("Product not added", "পণ্য সেভ হয়নি"), { description: e.message }),
  })
  const photo = async (file?: File) => {
    if (!file) return
    setUploading(true)
    try { const url = await uploadImage(file); setF((x) => ({ ...x, image: url })) } catch (e: any) { toast.error(t("Photo not uploaded", "ছবি আপলোড হয়নি"), { description: e.message }) } finally { setUploading(false) }
  }

  return (
    <Drawer open={open} onOpenChange={(o) => { if (!o) onClose() }}>
      <Drawer.Content>
        <Drawer.Header><Drawer.Title>{editing ? t("Edit product", "পণ্য বদলান") : t("Add a product", "নতুন পণ্য যোগ করুন")}</Drawer.Title></Drawer.Header>
        <Drawer.Body className="flex flex-col gap-4 overflow-y-auto" onKeyDown={(e) => enterNext(e, () => { if (!problem && !uploading && !save.isPending) save.mutate(false) })}>
          {/* Barcode first: scan the pack, the scanner's Enter moves on to the name */}
          <div className="space-y-1">
            <Label htmlFor="ap-barcode" size="small"><T en="Barcode: scan the pack" bn="বারকোড: প্যাকেট স্ক্যান করুন" /></Label>
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1"><Input id="ap-barcode" autoFocus={!barcode} autoComplete="off" maxLength={64} placeholder={t("Scan now, or leave empty", "এখন স্ক্যান করুন, অথবা খালি রাখুন")} className="tabular-nums" value={f.barcode} onChange={(e) => setF({ ...f, barcode: e.target.value })}
                /></div>
              <ScanButton onCode={(code) => { setF((x) => ({ ...x, barcode: code })); document.getElementById("ap-title")?.focus() }} />
            </div>
            {owner && <Text size="xsmall" className="text-ui-fg-error">{t(`Already in the shop: ${owner}. Find it on the Inventory page instead.`, `দোকানে আগে থেকেই আছে: ${owner}। স্টক পাতায় খুঁজে নিন।`)}</Text>}
          </div>
          <div className="space-y-1"><Label htmlFor="ap-title" size="small"><T en="Name" bn="নাম" /></Label><Input id="ap-title" autoFocus={!!barcode} maxLength={200} placeholder="Vitamin C 1000 mg, 100 tablets" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></div>
          <div className="flex items-center gap-3">
            <label className="flex h-20 w-20 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-xl bg-ui-bg-subtle shadow-borders-base hover:bg-ui-bg-subtle-hover">
              {f.image ? <img src={f.image} alt="" className="h-full w-full object-contain" /> : <Text size="xsmall" className="px-1 text-center text-ui-fg-muted">{uploading ? t("Uploading", "আপলোড হচ্ছে") : t("Add photo", "ছবি দিন")}</Text>}
              <input type="file" accept="image/*" className="sr-only" aria-label={t("Product photo", "পণ্যের ছবি")} onChange={(e) => photo(e.target.files?.[0])} />
            </label>
            <div className="flex-1 space-y-1">
              <Label htmlFor="ap-cat" size="small"><T en="Category" bn="ক্যাটাগরি" /></Label>
              <Select value={f.category_id} onValueChange={(category_id) => setF({ ...f, category_id })}>
                <Select.Trigger id="ap-cat"><Select.Value placeholder={t("Choose", "বেছে নিন")} /></Select.Trigger>
                <Select.Content>{((cats.data?.product_categories || []) as any[]).filter((c) => !c.parent_category_id).map((c) => <Select.Item key={c.id} value={c.id}>{c.name}</Select.Item>)}</Select.Content>
              </Select>
            </div>
          </div>
          {!editing && (<>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1"><Label htmlFor="ap-price" size="small"><T en="Selling price (৳)" bn="বিক্রি দাম (৳)" /></Label><Input id="ap-price" type="number" min={1} step={1} inputMode="numeric" className="tabular-nums" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} /></div>
            <div className="space-y-1"><Label htmlFor="ap-cost" size="small"><T en="Cost price (৳)" bn="কেনা দাম (৳)" /></Label><Input id="ap-cost" type="number" min={0} step="any" inputMode="decimal" className="tabular-nums" value={f.cost} onChange={(e) => setF({ ...f, cost: e.target.value })} /></div>
            <div className="space-y-1"><Label htmlFor="ap-qty" size="small"><T en="Quantity" bn="পরিমাণ" /></Label><Input id="ap-qty" type="number" min={0} step={1} inputMode="numeric" className="tabular-nums" value={f.quantity} onChange={(e) => setF({ ...f, quantity: e.target.value })} /></div>
          </div>
          {gain !== null && price !== null && price > 0 && (
            <Text size="small" className={`tabular-nums ${gain < 0 ? "text-ui-fg-error" : "text-ui-fg-subtle"}`}>{gain < 0 ? t(`Costs ${taka(-gain)} more than it sells for`, `বিক্রি দামের চেয়ে কেনা দাম ${taka(-gain)} বেশি`) : t(`${taka(gain)} profit on each (${Math.round((gain / price) * 100)}%)`, `প্রতিটিতে লাভ ${taka(gain)} (${Math.round((gain / price) * 100)}%)`)}</Text>
          )}
          <div className="space-y-1"><Label htmlFor="ap-expiry" size="small"><T en="Expiry month on the pack (optional)" bn="প্যাকেটে লেখা মেয়াদের মাস (চাইলে)" /></Label><Input id="ap-expiry" type="month" className="w-48" value={f.expiry} onChange={(e) => setF({ ...f, expiry: e.target.value })} /></div>
          <Text size="xsmall" className="text-ui-fg-muted"><T en="Only the name and selling price are needed. Leave the quantity empty and the product sells without a limit until you count it." bn="শুধু নাম আর বিক্রি দাম লাগবে। পরিমাণ খালি রাখলে গোনার আগ পর্যন্ত পণ্যটি যত খুশি বিক্রি হবে।" /></Text>
          </>)}
          {editing && <Text size="xsmall" className="text-ui-fg-muted"><T en="Prices, quantity and expiry are changed in the product's row on the Inventory page." bn="দাম, পরিমাণ ও মেয়াদ স্টক পাতায় পণ্যের সারিতে বদলানো যায়।" /></Text>}
        </Drawer.Body>
        <Drawer.Footer>
          {problem && (f.title || f.price) ? <Text size="xsmall" className="mr-auto text-ui-fg-error">{problem}</Text> : null}
          {!editing && <Button variant="secondary" disabled={!!problem || uploading || save.isPending} onClick={() => save.mutate(true)}><T en="Save and add another" bn="সেভ করে আরেকটি যোগ করুন" /></Button>}
          <Button disabled={!!problem || uploading || save.isPending || (editing && !current.data)} isLoading={save.isPending} onClick={() => save.mutate(false)}>{editing ? t("Save changes", "সেভ") : t("Add product", "পণ্য যোগ করুন")} <Key>Enter</Key></Button>
        </Drawer.Footer>
      </Drawer.Content>
    </Drawer>
  )
}
