import { Button, Drawer, Input, Label, Select, Text, Textarea, toast } from "@medusajs/ui"
import { useMutation, useQuery } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import { uploadImage } from "../lib/blog"
import { fitSquare } from "../lib/photo-fit"
import { PageChecklistPanel } from "./page-checklist-panel"
import { enterNext, Key } from "./kc"
import { taka } from "../lib/kc"
import PhotoStrip from "./photo-strip"
import { ScanButton } from "./scan-button"
import { T, useT } from "../lib/lang"
import { handleFor } from "../lib/handle"
import { sdk } from "../lib/sdk"
import { usePhoneStep } from "../lib/phone-step"
import { numberBox } from "../lib/number-box.js"

const EMPTY = {
  title: "", price: "", cost: "", quantity: "", barcode: "", category_id: "", expiry: "",
  images: [] as string[], collection_id: "", mrp: "", description: "",
}
const num = (text: string) => (text === "" ? null : Number(text))

/**
 * Add a product on one screen: name, photo, category, selling price, cost price, quantity and barcode.
 * Only the name and the selling price are needed; the rest can be filled in later on the Inventory page.
 */
export type Added = { product_id: string; variant_id: string; title: string; price: number; thumbnail: string | null }

/**
 * `editId`: the same panel changes an existing product's name, photos, category, brand, barcode, old price and text instead of adding one.
 * Its prices, quantity and expiry are not shown then: those are edited in the Inventory row itself.
 */
/** A phone or tablet: never pop the keyboard up on its own. */
const touch = () => typeof window !== "undefined" && !!window.matchMedia?.("(pointer: coarse)").matches

export function AddProduct({ open, onClose, onAdded, barcode = "", editId = null, checklist = false }: { open: boolean; onClose: () => void; onAdded: (p: Added) => void; barcode?: string; editId?: string | null; /** after "Add product", ask for the page details that are still empty (the Inventory page turns this on; the till and Purchases do not, they must stay quick) */ checklist?: boolean }) {
  const t = useT()
  const [f, setF] = useState(EMPTY)
  const [uploading, setUploading] = useState(false)
  // after a plain "Add product" on a screen that asks for the page details: the product just saved
  const [after, setAfter] = useState<{ id: string; title: string } | null>(null)
  useEffect(() => { if (!open) setAfter(null) }, [open])
  // Inventory only (the till and Purchases have a step of their own around this panel)
  usePhoneStep(open && checklist, editId ? t("Edit product", "পণ্য বদলান") : t("Add a product", "নতুন পণ্য যোগ করুন"), onClose)
  // opened from a scan of an unknown pack: the barcode is already filled in, so typing starts at the name
  useEffect(() => { if (open) setF({ ...EMPTY, barcode }) }, [open, barcode, editId])
  const editing = !!editId
  const current = useQuery({
    queryKey: ["kc-product-edit", editId],
    queryFn: () => sdk.client.fetch<{ title: string; images: string[]; category_id: string | null; collection_id: string | null; barcode: string | null; description: string; mrp: number | null; }>(`/admin/kc/products/${editId}`),
    enabled: open && editing, staleTime: 0, gcTime: 0,
  })
  useEffect(() => { if (open && editing && current.data) { const c = current.data; setF({ ...EMPTY, title: c.title, images: c.images, category_id: c.category_id || "", collection_id: c.collection_id || "", barcode: c.barcode || "", mrp: c.mrp ? String(c.mrp) : "", description: c.description }) } }, [current.data, open, editing])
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
  const price = num(f.price), cost = num(f.cost), quantity = num(f.quantity), mrp = num(f.mrp)
  const shortCode = t("A barcode has at least 4 characters", "বারকোড কমপক্ষে 4 অক্ষরের হয়")
  const taken = t("This barcode already belongs to a product", "এই বারকোড আগে থেকেই একটি পণ্যের")
  const problem = f.title.trim().length < 2 ? t("Type the product's name", "পণ্যের নাম লিখুন")
    : editing ? (f.barcode && f.barcode.trim().length < 4 ? shortCode : owner ? taken : "")
    : price === null || !Number.isInteger(price) || price < 1 ? t("Type the selling price in whole taka", "বিক্রি দাম পুরো টাকায় লিখুন")
    : cost !== null && !(cost >= 0) ? t("The cost price cannot be below 0", "কেনা দাম 0-এর কম হয় না")
    : checklist && quantity === null ? t("Type how many you have (0 if none)", "কয়টি আছে লিখুন (না থাকলে 0)")
    : quantity !== null && (!Number.isInteger(quantity) || quantity < 0) ? t("The quantity is a whole number", "পরিমাণ পুরো সংখ্যায় লিখুন")
    : f.barcode && f.barcode.trim().length < 4 ? shortCode
    : owner ? taken
    : ""
  const gain = price !== null && cost !== null ? price - cost : null
  // what the add and the edit form send alike: photos (the first is the main one), brand, old price and the text
  const body = {
    images: f.images.length ? f.images : null, collection_id: f.collection_id || null, mrp: mrp && mrp > 0 && (editing || (price !== null && mrp > price)) ? mrp : null,
    description: editing ? f.description.trim() || null : null,
  }
  const save = useMutation({
    mutationFn: (again: boolean) => (editing
      ? sdk.client.fetch<{ product_id: string; variant_id: string; title: string }>(`/admin/kc/products/${editId}`, { method: "POST", body: { title: f.title.trim(), barcode: f.barcode.trim() || null, category_id: f.category_id || null, ...body } }).then((r) => ({ again, r }))
      : sdk.client.fetch<{ product_id: string; variant_id: string; title: string; organised?: string[]; hidden_no_photo?: boolean }>("/admin/kc/products", { method: "POST", body: {
        title: f.title.trim(), price, cost, quantity, hide_without_photo: true, barcode: f.barcode.trim() || null, category_id: f.category_id || null, expiry: f.expiry || null, ...body,
      } }).then((r) => ({ again, r }))),
    onSuccess: ({ again, r }) => {
      if (editing) toast.success(t("Product changed", "পণ্য বদলানো হয়েছে"), { description: f.title.trim() })
      else toast.success(t("Product added", "পণ্য যোগ হয়েছে"), { description: ((r as any).hidden_no_photo ? t(`${f.title.trim()} is at the till. It shows on the website once you add a photo.`, `${f.title.trim()} এখন কাউন্টারে আছে। ছবি দিলে ওয়েবসাইটে দেখা যাবে।`) : t(`${f.title.trim()} is now on the website and at the till.`, `${f.title.trim()} এখন ওয়েবসাইটে ও কাউন্টারে আছে।`)) + ((r as any).organised?.length ? " " + t(`Organised from the description: ${(r as any).organised.join(", ")}.`, `বিবরণ থেকে সাজানো হয়েছে: ${(r as any).organised.join(", ")}।`) : "") })
      onAdded({ ...r, price: price ?? 0, thumbnail: f.images[0] || null })
      // "Save and add another" keeps the drawer open, and the category, for a whole delivery of new products
      if (again) setF({ ...EMPTY, category_id: f.category_id, collection_id: f.collection_id })
      else if (!editing && checklist) setAfter({ id: r.product_id, title: f.title.trim() })
      else onClose()
    },
    onError: (e: any) => toast.error(t("Product not added", "পণ্য সেভ হয়নি"), { description: e.message }),
  })
  // several photos at once; the first one is the main photo
  const addPhotos = async (files: File[]) => {
    if (!files.length) return
    setUploading(true)
    try {
      const urls: string[] = []
      // every photo is fitted to a 1200 x 1200 square first (see lib/photo-fit.ts), so a phone photo can be used as it is
      for (const file of files) urls.push(await uploadImage(await fitSquare(file)))
      setF((x) => ({ ...x, images: [...x.images, ...urls].slice(0, 6) }))
    } catch (e: any) { toast.error(t("Photo not uploaded", "ছবি আপলোড হয়নি"), { description: e.message }) } finally { setUploading(false) }
  }
  const brands = useQuery({ queryKey: ["kc-brands"], queryFn: () => sdk.admin.productCollection.list({ limit: 1000, order: "title" } as any), enabled: open })
  // the brand box: type to search; when no brand has that exact name, "Add as a new brand" is offered and made right here
  const brandList = (brands.data?.collections || []) as { id: string; title: string }[]
  const [brandText, setBrandText] = useState<string | null>(null) // null = not typing: the box shows the chosen brand
  const [brandOpen, setBrandOpen] = useState(false)
  useEffect(() => { if (!open) { setBrandText(null); setBrandOpen(false) } }, [open])
  const chosenBrand = brandList.find((b) => b.id === f.collection_id)?.title || ""
  const typed = (brandText ?? "").trim()
  const low = typed.toLowerCase()
  const brandMatches = brandList.filter((b) => !low || b.title.toLowerCase().includes(low)).slice(0, 8)
  const exactBrand = low ? brandList.find((b) => b.title.trim().toLowerCase() === low) : undefined
  const offerNew = !!typed && !exactBrand
  const pickBrand = (id: string) => { setF((x) => ({ ...x, collection_id: id })); setBrandText(null); setBrandOpen(false) }
  const addBrand = useMutation({
    mutationFn: async (title: string) => (await sdk.admin.productCollection.create({ title, handle: handleFor(title, `brand-${Date.now().toString(36)}`) })).collection.id,
    onSuccess: async (id) => { await brands.refetch(); pickBrand(id); toast.success(t("Brand added", "ব্র্যান্ড যোগ হয়েছে")) },
    onError: (e: any) => toast.error(t("Brand not added", "ব্র্যান্ড যোগ হয়নি"), { description: e.message }),
  })
  const brandEnter = () => {
    if (exactBrand) pickBrand(exactBrand.id)
    else if (brandMatches.length === 1 && !offerNew) pickBrand(brandMatches[0].id)
    else if (offerNew && !addBrand.isPending) addBrand.mutate(typed)
  }
  return (
    <Drawer open={open} onOpenChange={(o) => { if (!o) onClose() }}>
      <Drawer.Content>
        <Drawer.Header><Drawer.Title>{after ? t("Make the page complete", "পেজটি সম্পূর্ণ করুন") : editing ? t("Edit product", "পণ্য বদলান") : t("Add a product", "নতুন পণ্য যোগ করুন")}</Drawer.Title></Drawer.Header>
        {after ? <PageChecklistPanel productId={after.id} title={after.title} onDone={onClose} /> : (<>
        <Drawer.Body className="flex flex-col gap-4 overflow-y-auto" onKeyDown={(e) => enterNext(e, () => { if (!problem && !uploading && !save.isPending) save.mutate(false) })}>
          {/* Barcode first: scan the pack, the scanner's Enter moves on to the name */}
          <div className="space-y-1">
            <Label htmlFor="ap-barcode" size="small"><T en="Barcode: scan the pack" bn="বারকোড: প্যাকেট স্ক্যান করুন" /></Label>
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1"><Input id="ap-barcode" autoFocus={!touch() && !barcode} autoComplete="off" maxLength={64} placeholder={t("Scan now, or leave empty", "এখন স্ক্যান করুন, অথবা খালি রাখুন")} className="tabular-nums" value={f.barcode} onChange={(e) => setF({ ...f, barcode: e.target.value })}
                /></div>
              <ScanButton onCode={(code) => { setF((x) => ({ ...x, barcode: code })); document.getElementById("ap-title")?.focus() }} />
            </div>
            {owner && <Text size="xsmall" className="text-ui-fg-error">{t(`Already in the shop: ${owner}. Find it on the Inventory page instead.`, `দোকানে আগে থেকেই আছে: ${owner}। স্টক পাতায় খুঁজে নিন।`)}</Text>}
          </div>
          <div className="space-y-1"><Label htmlFor="ap-title" size="small"><T en="Name" bn="নাম" /></Label><Input id="ap-title" autoFocus={!touch() && !!barcode} maxLength={200} placeholder="Vitamin C 1000 mg, 100 tablets" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></div>
          <PhotoStrip photos={f.images} busy={uploading} onAdd={addPhotos} onChange={(images) => setF({ ...f, images })} />
          {!editing && !f.images.length && !!f.title && <Text size="xsmall" className="text-ui-tag-orange-text"><T en="Without a photo it is sold at the till only. Add a photo to show it on the website." bn="ছবি না দিলে শুধু কাউন্টারে বিক্রি হবে। ওয়েবসাইটে দেখাতে ছবি দিন।" /></Text>}
          <div className="flex items-center gap-3">
            <div className="flex-1 space-y-1">
              <Label htmlFor="ap-cat" size="small"><T en="Category" bn="ক্যাটাগরি" /></Label>
              <Select value={f.category_id} onValueChange={(category_id) => setF({ ...f, category_id })}>
                <Select.Trigger id="ap-cat"><Select.Value placeholder={t("Choose", "বেছে নিন")} /></Select.Trigger>
                <Select.Content>{((cats.data?.product_categories || []) as any[]).filter((c) => !c.parent_category_id).map((c) => <Select.Item key={c.id} value={c.id}>{c.name}</Select.Item>)}</Select.Content>
              </Select>
            </div>
            <div className="flex-1 space-y-1">
                <Label htmlFor="ap-brand" size="small"><T en="Brand (optional)" bn="ব্র্যান্ড (চাইলে)" /></Label>
                <div className="relative">
                  <Input id="ap-brand" role="combobox" aria-expanded={brandOpen} aria-controls="ap-brand-list" autoComplete="off" maxLength={100}
                    placeholder={t("Type to search", "লিখে খুঁজুন")} value={brandText ?? chosenBrand} disabled={addBrand.isPending}
                    onFocus={() => setBrandOpen(true)}
                    onChange={(e) => { setBrandText(e.target.value); setBrandOpen(true); if (!e.target.value) setF((x) => ({ ...x, collection_id: "" })) }}
                    onBlur={() => setTimeout(() => { setBrandOpen(false); setBrandText(null) }, 150)}
                    onKeyDown={(e) => { if (e.key === "Enter" && brandOpen && typed) { e.preventDefault(); e.stopPropagation(); brandEnter() } }} />
                  {brandOpen && (brandMatches.length > 0 || offerNew) && (
                    <ul id="ap-brand-list" role="listbox" className="absolute left-0 right-0 top-full z-50 mt-1 max-h-60 overflow-y-auto rounded-md border border-ui-border-base bg-ui-bg-base p-1 shadow-elevation-flyout">
                      {brandMatches.map((b) => (
                        <li key={b.id} role="option" aria-selected={b.id === f.collection_id}>
                          <button type="button" className="w-full rounded px-2 py-1.5 text-left txt-compact-small hover:bg-ui-bg-base-hover" onMouseDown={(e) => e.preventDefault()} onClick={() => pickBrand(b.id)}>{b.title}</button>
                        </li>
                      ))}
                      {offerNew && (
                        <li role="option" aria-selected={false}>
                          <button type="button" className="w-full rounded px-2 py-1.5 text-left txt-compact-small-plus text-ui-fg-interactive hover:bg-ui-bg-base-hover" onMouseDown={(e) => e.preventDefault()} onClick={() => addBrand.mutate(typed)}>
                            {t(`+ Add "${typed}" as a new brand`, `+ "${typed}" নতুন ব্র্যান্ড হিসেবে যোগ করুন`)}
                          </button>
                        </li>
                      )}
                    </ul>
                  )}
                </div>
              </div>
          </div>
          {!editing && (<>
          <div className="grid grid-cols-3 gap-3 max-md:grid-cols-2">
            <div className="space-y-1"><Label htmlFor="ap-price" size="small"><T en="Selling price (৳)" bn="বিক্রি দাম (৳)" /></Label><Input id="ap-price" min={1} step={1} className="tabular-nums" value={f.price} {...numberBox((e) => setF({ ...f, price: e.target.value }))} /></div>
            <div className="space-y-1"><Label htmlFor="ap-cost" size="small"><T en="Cost price (৳)" bn="কেনা দাম (৳)" /></Label><Input id="ap-cost" min={0} step="any" className="tabular-nums" value={f.cost} {...numberBox((e) => setF({ ...f, cost: e.target.value }), { decimal: true })} /></div>
            <div className="space-y-1 max-md:col-span-2"><Label htmlFor="ap-qty" size="small"><T en="Quantity" bn="পরিমাণ" /></Label><Input id="ap-qty" min={0} step={1} className="tabular-nums" value={f.quantity} {...numberBox((e) => setF({ ...f, quantity: e.target.value }))} /></div>
          </div>
          {gain !== null && price !== null && price > 0 && (
            <Text size="small" className={`tabular-nums ${gain < 0 ? "text-ui-fg-error" : "text-ui-fg-subtle"}`}>{gain < 0 ? t(`Costs ${taka(-gain)} more than it sells for`, `বিক্রি দামের চেয়ে কেনা দাম ${taka(-gain)} বেশি`) : t(`${taka(gain)} profit on each (${Math.round((gain / price) * 100)}%)`, `প্রতিটিতে লাভ ${taka(gain)} (${Math.round((gain / price) * 100)}%)`)}</Text>
          )}
          </>)}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1"><Label htmlFor="ap-mrp" size="small"><T en="Old price (৳, crossed out)" bn="আগের দাম (৳, কাটা)" /></Label><Input id="ap-mrp" min={1} step={1} className="tabular-nums" placeholder={t("Optional", "চাইলে")} value={f.mrp} {...numberBox((e) => setF({ ...f, mrp: e.target.value }))} /></div>
            {!editing && <div className="space-y-1"><Label htmlFor="ap-expiry" size="small"><T en="Expiry month (optional)" bn="মেয়াদের মাস (চাইলে)" /></Label><Input id="ap-expiry" type="month" value={f.expiry} onChange={(e) => setF({ ...f, expiry: e.target.value })} /></div>}
          </div>
          {mrp !== null && price !== null && mrp <= price && <Text size="xsmall" className="text-ui-fg-error"><T en="The old price must be higher than the selling price, or it is left out." bn="আগের দাম বিক্রি দামের চেয়ে বেশি হতে হবে, না হলে বাদ যাবে।" /></Text>}
          {/* only when editing: a new product is not asked for a description here (the page-details step after saving asks "About this product" in plain words) */}
          {editing && (
            <div className="space-y-1">
              <Label htmlFor="ap-about" size="small"><T en="About this product (optional)" bn="পণ্য সম্পর্কে (চাইলে)" /></Label>
              <Textarea id="ap-about" rows={4} maxLength={20000} placeholder={t("One or two sentences: what it is and what it is for.", "এক-দুই বাক্যে: এটি কী এবং কীসের জন্য।")} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
            </div>
          )}
          {!editing && <Text size="xsmall" className="text-ui-fg-muted">{checklist ? t("Name, selling price and quantity are needed. After you save, a few questions about the product follow.", "নাম, বিক্রি দাম আর পরিমাণ লাগবে।") : t("Only the name and selling price are needed. Leave the quantity empty and the product sells without a limit until you count it.", "শুধু নাম আর বিক্রি দাম লাগবে। পরিমাণ খালি রাখলে গোনার আগ পর্যন্ত পণ্যটি যত খুশি বিক্রি হবে।")}</Text>}
          {editing && <Text size="xsmall" className="text-ui-fg-muted"><T en="Prices, quantity and expiry are changed in the product's row on the Inventory page. Photos, brand, old price and description are changed here." bn="দাম, পরিমাণ ও মেয়াদ স্টক পাতায় পণ্যের সারিতে বদলানো যায়। ছবি, ব্র্যান্ড, আগের দাম ও বিবরণ এখানে বদলানো যায়।" /></Text>}
        </Drawer.Body>
        <Drawer.Footer>
          {problem && (f.title || f.price) ? <Text size="xsmall" className="mr-auto text-ui-fg-error">{problem}</Text> : null}
          {!editing && <Button variant="secondary" disabled={!!problem || uploading || save.isPending} onClick={() => save.mutate(true)}><T en="Save and add another" bn="সেভ করে আরেকটি যোগ করুন" /></Button>}
          <Button disabled={!!problem || uploading || save.isPending || (editing && !current.data)} isLoading={save.isPending} onClick={() => save.mutate(false)}>{editing ? t("Save changes", "সেভ") : t("Add product", "পণ্য যোগ করুন")} <Key>Enter</Key></Button>
        </Drawer.Footer>
        </>)}
      </Drawer.Content>
    </Drawer>
  )
}
