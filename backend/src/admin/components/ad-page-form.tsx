import { ArrowUpTray, MagnifyingGlass, Trash } from "@medusajs/icons"
import { digitsOnly } from "../lib/digits.js"
import { Button, Input, Label, Switch, Text, Textarea, toast } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { useMemo, useState } from "react"
import { type AdBlockForm, type AdPic, type AdQuoteForm, BlocksStep, GalleryStep, TestimonialsStep } from "./ad-page-extras"
import { useShopProducts } from "./category-products"
import { Steps } from "./visual"
import { uploadImage } from "../lib/blog"
import { imageFiles, useFileDrop } from "../lib/file-drop"
import { handleFor } from "../lib/handle"
import { T, useT } from "../lib/lang"
import { sdk } from "../lib/sdk"

export type AdPack = { qty: number; price: number | null; label: string | null }
export type AdForm = {
  id?: string; handle?: string; title: string; subline: string; product_id: string; variant_id: string; image: string; video_url: string
  points: string; packs: { qty: number; price: string; label: string }[]; sections: string[]; lang: "bn" | "en"; active: boolean
  gallery: AdPic[]; blocks: AdBlockForm[]; testimonials: AdQuoteForm[]
}
export const EMPTY_AD: AdForm = { title: "", subline: "", product_id: "", variant_id: "", image: "", video_url: "", points: "", packs: [{ qty: 1, price: "", label: "" }], sections: ["how_to_use", "reviews", "faq"], lang: "bn", active: true, gallery: [], blocks: [], testimonials: [] }

const SECTIONS = [
  { key: "how_to_use", en: "How to use", bn: "ব্যবহারের নিয়ম" },
  { key: "ingredients", en: "Ingredients", bn: "উপাদান" },
  { key: "reviews", en: "Customer reviews", bn: "ক্রেতাদের রিভিউ" },
  { key: "faq", en: "Questions and answers", bn: "প্রশ্ন ও উত্তর" },
]

type Detail = { id: string; title: string; thumbnail: string | null; metadata: Record<string, any> | null; variants: { id: string; title: string; prices?: { amount: number; currency_code: string }[] }[] }

/** "Title | one sentence" shows only the title on the ad page's ticks; a plain line is kept as it is (the product page's own shape). */
const pointsFrom = (highlights: unknown) => String(highlights || "").split("\n").map((l) => l.split(" | ")[0].trim()).filter(Boolean).slice(0, 8).join("\n")
const money = (n: number) => `৳${Math.round(n).toLocaleString("en-IN")}`

/**
 * The form for one ad page, as numbered steps: the product, the words, the packs, a picture or video, what else shows. Choosing a product
 * fills the headline and the points from what its product page already says, so a page can be made in a minute and changed later.
 */
export default function AdPageForm({ form, setForm, busy, setBusy }: { form: AdForm; setForm: (f: (x: AdForm) => AdForm) => void; busy: boolean; setBusy: (b: boolean) => void }) {
  const t = useT()
  const set = <K extends keyof AdForm>(k: K, v: AdForm[K]) => setForm((f) => ({ ...f, [k]: v }))
  const [q, setQ] = useState("")
  const { data: products } = useShopProducts()
  const detail = useQuery({
    queryKey: ["kc-ad-product", form.product_id],
    enabled: !!form.product_id,
    queryFn: async () => ((await sdk.admin.product.retrieve(form.product_id, { fields: "id,title,thumbnail,metadata,variants.id,variants.title,variants.prices.amount,variants.prices.currency_code" } as any)) as any).product as Detail,
  })
  const product = detail.data
  const variant = product?.variants.find((v) => v.id === form.variant_id) || product?.variants[0]
  const price = Number(variant?.prices?.find((p) => p.currency_code === "bdt")?.amount ?? 0)

  const found = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean)
    if (!words.length) return []
    return (products ?? []).filter((p) => words.every((w) => p.title.toLowerCase().includes(w))).slice(0, 8)
  }, [products, q])

  const choose = async (id: string) => {
    setQ("")
    setForm((f) => ({ ...f, product_id: id, variant_id: "" }))
    try {
      const p = ((await sdk.admin.product.retrieve(id, { fields: "id,title,metadata" } as any)) as any).product as Detail
      // fill only what is still empty: a headline or points already written are kept
      setForm((f) => ({ ...f, title: f.title || p.title, points: f.points || pointsFrom(p.metadata?.kc_highlights) }))
    } catch {
      // the words can still be typed by hand
    }
  }
  const upload = async (file?: File) => {
    if (!file) return toast.error(t("That is not a picture. Choose a JPG, PNG or WebP.", "এটি ছবি নয়। JPG, PNG বা WebP বাছুন।"))
    setBusy(true)
    try { set("image", await uploadImage(file)) } catch (e: any) { toast.error(t("The picture did not upload", "ছবি আপলোড হয়নি"), { description: String(e?.message || "") }) } finally { setBusy(false) }
  }
  const setPack = (i: number, patch: Partial<AdForm["packs"][number]>) => set("packs", form.packs.map((p, j) => (j === i ? { ...p, ...patch } : p)))
  const freeQty = [1, 2, 3, 4, 5, 6, 8, 10].find((n) => !form.packs.some((p) => p.qty === n)) ?? 1
  const address = form.handle || handleFor(form.title, "page")
  const field = "h-10 rounded-lg border border-ui-border-base bg-ui-bg-field px-3 text-[14px] outline-hidden focus-visible:shadow-borders-focus"

  return (
    <Steps items={[
      { title: <T en="Choose the product" bn="পণ্য বাছুন" />, body: (
        <div className="max-w-[640px] space-y-3">
          {form.product_id && !product ? (
            <Text size="small" className="text-ui-fg-muted">{detail.isError ? t("This product could not be read. Choose it again.", "পণ্যটি পড়া যায়নি। আবার বাছুন।") : t("Loading the product…", "পণ্য আসছে…")}</Text>
          ) : product ? (
            <div className="flex items-center gap-3 rounded-xl border border-ui-border-base p-3">
              {product.thumbnail ? <img src={product.thumbnail} alt="" className="h-14 w-14 rounded-md bg-ui-bg-subtle object-contain" /> : <span className="h-14 w-14 rounded-md bg-ui-bg-subtle" />}
              <div className="min-w-0 flex-1">
                <Text size="small" weight="plus" className="truncate">{product.title}</Text>
                <Text size="xsmall" className="text-ui-fg-subtle">{price ? t(`Normal price ${money(price)}`, `সাধারণ দাম ${money(price)}`) : t("No price set", "দাম দেওয়া নেই")}</Text>
              </div>
              <Button size="small" variant="secondary" onClick={() => set("product_id", "")}>{t("Change", "বদলান")}</Button>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="relative">
                <MagnifyingGlass className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ui-fg-muted" />
                <Input className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Type the product's name", "পণ্যের নাম লিখুন")} aria-label={t("Find the product", "পণ্য খুঁজুন")} autoFocus={!form.id} />
              </div>
              {found.length > 0 && (
                <ul className="divide-y overflow-hidden rounded-xl border border-ui-border-base">
                  {found.map((p) => (
                    <li key={p.id}>
                      <button type="button" onClick={() => choose(p.id)} className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-ui-bg-subtle focus-visible:bg-ui-bg-subtle focus-visible:outline-hidden">
                        {p.thumbnail ? <img src={p.thumbnail} alt="" className="h-10 w-10 rounded-md bg-ui-bg-subtle object-contain" /> : <span className="h-10 w-10 rounded-md bg-ui-bg-subtle" />}
                        <Text size="small" className="truncate">{p.title}</Text>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {q.trim() && !found.length && <Text size="small" className="text-ui-fg-muted">{t("No product with that name.", "এই নামে কোনো পণ্য নেই।")}</Text>}
            </div>
          )}
          {product && product.variants.length > 1 && (
            <div className="space-y-1.5">
              <Label htmlFor="ad-variant">{t("Which one", "কোনটি")}</Label>
              <select id="ad-variant" className={`${field} w-full max-w-[420px]`} value={form.variant_id || product.variants[0].id} onChange={(e) => set("variant_id", e.target.value)}>
                {product.variants.map((v) => <option key={v.id} value={v.id}>{v.title}</option>)}
              </select>
            </div>
          )}
        </div>
      ) },
      { title: <T en="The words on the page" bn="পেজের লেখা" />, body: (
        <div className="grid max-w-[640px] gap-3">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t("Language of the page", "পেজের ভাষা")}>
            {(["bn", "en"] as const).map((l) => (
              <button key={l} type="button" aria-pressed={form.lang === l} onClick={() => set("lang", l)} className={`h-9 rounded-full border px-4 text-[13px] font-medium ${form.lang === l ? "border-ui-fg-base bg-ui-fg-base text-ui-bg-base" : "border-ui-border-base text-ui-fg-subtle hover:bg-ui-bg-subtle"}`}>{l === "bn" ? "বাংলা" : "English"}</button>
            ))}
            <Text size="xsmall" className="text-ui-fg-muted">{t("The page's buttons and labels follow it.", "পেজের বোতাম ও লেখা এই ভাষায় হবে।")}</Text>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ad-title">{t("Headline (the same words as the ad)", "শিরোনাম (বিজ্ঞাপনের কথাই)")}</Label>
            <Input id="ad-title" maxLength={120} value={form.title} onChange={(e) => set("title", e.target.value)} placeholder={t("Pure Sundarban honey, straight to your door", "খাঁটি সুন্দরবনের মধু, সরাসরি আপনার দরজায়")} />
            {form.title.trim() && <Text size="xsmall" className="text-ui-fg-muted">{t("Address", "ঠিকানা")}: <span className="font-medium text-ui-fg-subtle">/lp/{address}</span></Text>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ad-sub">{t("A line under it (optional)", "নিচে এক লাইন (ঐচ্ছিক)")}</Label>
            <Input id="ad-sub" maxLength={300} value={form.subline} onChange={(e) => set("subline", e.target.value)} placeholder={t("100% original. Cash on delivery all over Bangladesh.", "১০০% অরিজিনাল। সারা বাংলাদেশে ক্যাশ অন ডেলিভারি।")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ad-points">{t("Why buy it: one point per line (up to 8)", "কেন কিনবেন: প্রতি লাইনে একটি কথা (সর্বোচ্চ ৮)")}</Label>
            <Textarea id="ad-points" rows={5} value={form.points} onChange={(e) => set("points", e.target.value)} placeholder={t("Boosts energy\nMade in the USA\n60 days' supply", "শক্তি বাড়ায়\nআমেরিকায় তৈরি\n৬০ দিনের ডোজ")} />
            <Text size="xsmall" className="text-ui-fg-muted">{t("Filled from the product page when you choose the product. Short and true: no promises the product cannot keep.", "পণ্য বাছলে পণ্যের পেজ থেকে ভরে যায়। ছোট ও সত্য কথা লিখুন: পণ্য যা পারে না তার প্রতিশ্রুতি নয়।")}</Text>
          </div>
        </div>
      ) },
      { title: <T en="Packs and prices" bn="প্যাক ও দাম" />, body: (
        <div className="max-w-[640px] space-y-2">
          {form.packs.map((p, i) => {
            const normal = price * p.qty
            const typed = Math.round(Number(p.price))
            // the order is charged exactly the typed price when it is below the normal one (lib/ad-pages.ts packDeal)
            const deal = typed >= p.qty && typed < normal ? typed : 0
            const each = deal ? Math.round(deal / p.qty) : 0
            return (
              <div key={i} className="grid grid-cols-[88px_minmax(0,1fr)_minmax(0,1fr)_32px] items-end gap-2 max-md:grid-cols-[80px_minmax(0,1fr)_32px]">
                <div className="space-y-1">
                  {i === 0 && <Label htmlFor={`ad-qty-${i}`} className="text-[12px]">{t("Pieces", "পিস")}</Label>}
                  <select id={`ad-qty-${i}`} aria-label={t("Pieces", "পিস")} className={`${field} w-full`} value={p.qty} onChange={(e) => setPack(i, { qty: Number(e.target.value) })}>
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].filter((n) => n === p.qty || !form.packs.some((x) => x.qty === n)).map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </div>
                <div className="space-y-1">
                  {i === 0 && <Label htmlFor={`ad-price-${i}`} className="text-[12px]">{t("Pack price, ৳", "প্যাকের দাম, ৳")}</Label>}
                  <Input id={`ad-price-${i}`} aria-label={t("Pack price", "প্যাকের দাম")} inputMode="numeric" value={p.price} onChange={(e) => setPack(i, { price: digitsOnly(e.target.value) })} placeholder={normal ? `${normal}` : t("Normal price", "সাধারণ দাম")} />
                </div>
                <div className="space-y-1 max-md:col-span-2 max-md:col-start-1 max-md:row-start-2">
                  {i === 0 && <Label htmlFor={`ad-label-${i}`} className="text-[12px] max-md:hidden">{t("Tag (optional)", "ট্যাগ (ঐচ্ছিক)")}</Label>}
                  <Input id={`ad-label-${i}`} aria-label={t("Tag", "ট্যাগ")} maxLength={24} value={p.label} onChange={(e) => setPack(i, { label: e.target.value })} placeholder={t("Best value", "সবচেয়ে লাভ")} />
                </div>
                <Button size="small" variant="transparent" className="h-10 w-8 p-0" disabled={form.packs.length === 1} aria-label={t("Remove this pack", "এই প্যাক সরান")} onClick={() => set("packs", form.packs.filter((_, j) => j !== i))}><Trash /></Button>
                {price > 0 && (
                  <Text size="xsmall" className="col-span-full -mt-1 text-ui-fg-muted">
                    {deal ? t(`${money(deal)} for ${p.qty} (${deal % p.qty ? "about " : ""}${money(each)} each), saves ${money(normal - deal)}`, `${p.qty}টি ${money(deal)} (প্রতিটি ${deal % p.qty ? "প্রায় " : ""}${money(each)}), ${money(normal - deal)} সাশ্রয়`)
                      : typed > 0 ? t(`Not below the normal price (${money(normal)}): the normal price applies`, `সাধারণ দামের (${money(normal)}) চেয়ে কম নয়: সাধারণ দামই থাকবে`)
                      : t(`Normal price: ${money(normal)}`, `সাধারণ দাম: ${money(normal)}`)}
                  </Text>
                )}
              </div>
            )
          })}
          {form.packs.length < 4 && <Button size="small" variant="secondary" onClick={() => set("packs", [...form.packs, { qty: freeQty, price: "", label: "" }])}>{t("Add a pack", "প্যাক যোগ করুন")}</Button>}
          <Text size="xsmall" className="block text-ui-fg-muted">{t("Leave the price empty for the normal price (a running sale applies). A pack price is shared per piece in whole taka.", "সাধারণ দামের জন্য দাম খালি রাখুন (চলমান সেল থাকলে সেটা)। প্যাকের দাম প্রতি পিসে পুরো টাকায় ভাগ হয়।")}</Text>
        </div>
      ) },
      { title: <T en="Picture and video (optional)" bn="ছবি ও ভিডিও (ঐচ্ছিক)" />, body: (
        <div className="max-w-[640px] space-y-3">
          {form.image ? (
            <div className="space-y-2">
              <img src={form.image} alt="" className="max-h-56 rounded-lg border border-ui-border-base bg-ui-bg-subtle object-contain" />
              <Button size="small" variant="secondary" onClick={() => set("image", "")}>{t("Remove the picture", "ছবি সরান")}</Button>
            </div>
          ) : <PictureDrop busy={busy} onFile={upload} />}
          <Text size="xsmall" className="block text-ui-fg-muted">{t("A square picture (1080 × 1080, like the ad's) shows first. Without one the product's own photos show.", "বর্গাকার ছবি (১০৮০ × ১০৮০, বিজ্ঞাপনের মতো) প্রথমে দেখাবে। না দিলে পণ্যের নিজের ছবি দেখাবে।")}</Text>
          <div className="space-y-1.5">
            <Label htmlFor="ad-video">{t("Video link (YouTube or Facebook)", "ভিডিও লিংক (YouTube বা Facebook)")}</Label>
            <Input id="ad-video" value={form.video_url} onChange={(e) => set("video_url", e.target.value.trim())} placeholder="https://www.youtube.com/watch?v=…" />
          </div>
        </div>
      ) },
      { title: <T en="More information (optional)" bn="আরও তথ্য (ঐচ্ছিক)" />, body: <BlocksStep blocks={form.blocks} set={(v) => set("blocks", v)} busy={busy} setBusy={setBusy} /> },
      { title: <T en="More pictures (optional)" bn="আরও ছবি (ঐচ্ছিক)" />, body: <GalleryStep gallery={form.gallery} set={(v) => set("gallery", v)} busy={busy} setBusy={setBusy} /> },
      { title: <T en="What customers said (optional)" bn="ক্রেতাদের মতামত (ঐচ্ছিক)" />, body: <TestimonialsStep items={form.testimonials} set={(v) => set("testimonials", v)} busy={busy} setBusy={setBusy} /> },
      { title: <T en="What else shows" bn="আর কী দেখাবে" />, body: (
        <div className="max-w-[640px] space-y-3">
          <div className="flex flex-wrap gap-2">
            {SECTIONS.map((s) => {
              const on = form.sections.includes(s.key)
              return <button key={s.key} type="button" aria-pressed={on} onClick={() => set("sections", on ? form.sections.filter((x) => x !== s.key) : [...form.sections, s.key])} className={`h-9 rounded-full border px-4 text-[13px] font-medium ${on ? "border-[#00873F] bg-[#00873F]/10 text-[#00873F]" : "border-ui-border-base text-ui-fg-subtle hover:bg-ui-bg-subtle"}`}>{on ? "✓ " : ""}{form.lang === "bn" ? s.bn : s.en}</button>
            })}
          </div>
          <Text size="xsmall" className="block text-ui-fg-muted">{t("Taken from the product page; a part the product does not have is left out.", "পণ্যের পেজ থেকে নেওয়া; পণ্যে যে অংশ নেই তা দেখাবে না।")}</Text>
          <label className="flex items-start gap-3">
            <Switch checked={form.active} onCheckedChange={(v) => set("active", v)} className="mt-0.5" />
            <span><Text size="small" weight="plus" as="span" className="block">{t("Switched on", "চালু")}</Text><Text size="xsmall" as="span" className="block text-ui-fg-muted">{t("Off: an ad still pointing at it says the offer has ended.", "বন্ধ: বিজ্ঞাপন এখনো চললে পেজে লেখা থাকবে অফার শেষ।")}</Text></span>
          </label>
        </div>
      ) },
    ]} />
  )
}

/** the picture box: drop a picture file on it, or tap to choose one */
function PictureDrop({ busy, onFile }: { busy: boolean; onFile: (f?: File) => void }) {
  const t = useT()
  const drop = useFileDrop((files) => onFile(files[0]), { disabled: busy })
  return (
    <label {...drop.props} className={`flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed px-3 py-8 text-center transition-colors duration-200 focus-within:shadow-borders-focus ${drop.over ? "border-[#00873F] bg-[#00873F]/10" : "border-ui-border-strong hover:bg-ui-bg-subtle"}`}>
      <ArrowUpTray className={drop.over ? "text-[#00873F]" : "text-ui-fg-muted"} />
      <Text size="small" weight="plus">{busy ? t("Uploading…", "আপলোড হচ্ছে…") : drop.over ? t("Let go to use this picture", "ছেড়ে দিন, এই ছবি বসবে") : t("Drop a picture here, or tap to choose", "ছবি এখানে টেনে আনুন, বা ট্যাপ করে বাছুন")}</Text>
      <input type="file" accept="image/*" className="sr-only" onChange={(e) => { onFile(imageFiles(e.target.files)[0]); e.target.value = "" }} />
    </label>
  )
}
