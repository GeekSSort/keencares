import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ArrowUpTray, ReceiptPercent, Trash } from "@medusajs/icons"
import { Badge, Button, Container, Input, Label, Switch, Text, Textarea, toast, usePrompt } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useMemo, useState } from "react"
import { useShopProducts } from "../../components/category-products"
import { Empty, LoadError, RowsSkeleton } from "../../components/kc"
import OfferProducts from "../../components/offer-products"
import { Callout, Hero, Steps } from "../../components/visual"
import { Link } from "react-router-dom"
import { uploadImage } from "../../lib/blog"
import { imageFiles, useFileDrop } from "../../lib/file-drop"
import { handleFor } from "../../lib/handle"
import { T, useT } from "../../lib/lang"
import { usePhoneStep } from "../../lib/phone-step"
import { sdk } from "../../lib/sdk"

type Offer = {
  id: string; title: string; handle: string; intro: string | null; image: string | null; product_ids: string[] | null
  category_id: string | null; in_menu: boolean; active: boolean; starts_at: string | null; ends_at: string | null
}
type Form = { id?: string; handle?: string; title: string; intro: string; image: string; product_ids: string[]; category_id: string; in_menu: boolean; active: boolean; starts_at: string; ends_at: string }
const EMPTY: Form = { title: "", intro: "", image: "", product_ids: [], category_id: "", in_menu: true, active: true, starts_at: "", ends_at: "" }

// <input type="datetime-local"> works in local time; the API stores UTC
const toLocal = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 16) : "")
const toIso = (local: string) => (local ? new Date(local).toISOString() : null)
const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "")
/** the shop's own address (set from STOREFRONT_URL by medusa-config.ts); empty on a laptop without it */
// The shop's address. The server sends it with the list (`shop_url`, read when the server runs); the address baked into the
// admin page (`__KC_SHOP_URL__`) is empty on the live stacks, because the admin is built before STOREFRONT_URL is known,
// so a link made from it alone pointed at the API address and "Copy link" copied only the path.
const shopUrl = (fromServer?: string) => String(fromServer || (window as any).__KC_SHOP_URL__ || "").replace(/\/$/, "")

/** What the shop is doing with the page right now (the same rule as offerState() in lib/offers.ts). */
const stateOf = (o: Offer, now = Date.now()) =>
  !o.active ? "off" : o.starts_at && new Date(o.starts_at).getTime() > now ? "scheduled" : o.ends_at && new Date(o.ends_at).getTime() < now ? "ended" : "live"

/**
 * Offer pages: a page of chosen products at /offers/<address>, made in one form. Name it, add a picture if you like, tick the products
 * (or take a whole category), choose whether it goes in the shop menu and when it runs. The shop draws the page like a category page,
 * with filters and sorting, and takes it down by itself after the end date.
 */
const OffersPage = () => {
  const t = useT()
  const qc = useQueryClient()
  const prompt = usePrompt()
  const [form, setForm] = useState<Form | null>(null)
  const [picking, setPicking] = useState(false)
  const [busy, setBusy] = useState(false)
  const close = () => setForm(null)
  usePhoneStep(!!form, form?.id ? t("Change the offer page", "অফার পেজ বদলান") : t("New offer page", "নতুন অফার পেজ"), close)

  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ["kc-offers"], queryFn: () => sdk.client.fetch<{ offers: Offer[]; shop_url?: string }>("/admin/kc/offers") })
  const offers = data?.offers ?? []
  const { data: products } = useShopProducts()
  const byId = useMemo(() => new Map((products ?? []).map((p) => [p.id, p])), [products])
  const cats = useQuery({ queryKey: ["kc-offer-cats"], queryFn: () => sdk.admin.productCategory.list({ limit: 100, fields: "id,name,parent_category_id" } as any) as Promise<{ product_categories: { id: string; name: string; parent_category_id: string | null }[] }> })
  const catList = cats.data?.product_categories ?? []
  const catName = (id: string | null) => catList.find((c) => c.id === id)?.name

  const done = (msg: string) => { toast.success(msg); qc.invalidateQueries({ queryKey: ["kc-offers"] }) }
  const save = useMutation({
    mutationFn: (f: Form) => sdk.client.fetch<{ offer: Offer }>(f.id ? `/admin/kc/offers/${f.id}` : "/admin/kc/offers", {
      method: "POST",
      body: { title: f.title.trim(), intro: f.intro, image: f.image || null, product_ids: f.product_ids, category_id: f.category_id || null, in_menu: f.in_menu, active: f.active, starts_at: toIso(f.starts_at), ends_at: toIso(f.ends_at) },
    }),
    onSuccess: (r) => { done(t(`“${r.offer.title}” saved. The shop shows it within a minute at /offers/${r.offer.handle}`, `“${r.offer.title}” সেভ হয়েছে। এক মিনিটের মধ্যে /offers/${r.offer.handle} এ দেখাবে`)); close() },
    onError: (e: any) => toast.error(t("Not saved", "সেভ হয়নি"), { description: String(e?.message || "") }),
  })
  const toggle = useMutation({
    mutationFn: (o: Offer) => sdk.client.fetch(`/admin/kc/offers/${o.id}`, { method: "POST", body: { active: !o.active } }),
    onSuccess: (_r, o) => done(o.active ? t(`“${o.title}” switched off`, `“${o.title}” বন্ধ করা হয়েছে`) : t(`“${o.title}” switched on`, `“${o.title}” চালু করা হয়েছে`)),
    onError: (e: any) => toast.error(e.message),
  })
  const remove = useMutation({
    mutationFn: (id: string) => sdk.client.fetch(`/admin/kc/offers/${id}`, { method: "DELETE" }),
    onSuccess: () => done(t("Offer page deleted", "অফার পেজ মুছে ফেলা হয়েছে")),
    onError: (e: any) => toast.error(e.message),
  })

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => (f ? { ...f, [k]: v } : f))
  const open = (o?: Offer) => {
    setForm(o ? { id: o.id, handle: o.handle, title: o.title, intro: o.intro ?? "", image: o.image ?? "", product_ids: o.product_ids ?? [], category_id: o.category_id ?? "", in_menu: o.in_menu, active: o.active, starts_at: toLocal(o.starts_at), ends_at: toLocal(o.ends_at) } : { ...EMPTY })
    window.scrollTo({ top: 0 })
  }
  const upload = async (file?: File) => {
    if (!file) return toast.error(t("That is not a picture. Choose a JPG, PNG or WebP.", "এটি ছবি নয়। JPG, PNG বা WebP বাছুন।"))
    setBusy(true)
    try { set("image", await uploadImage(file)) } catch (e: any) { toast.error(t("The picture did not upload", "ছবি আপলোড হয়নি"), { description: String(e?.message || "") }) } finally { setBusy(false) }
  }

  const address = form ? (form.handle || handleFor(form.title, "offer")) : ""
  const count = form ? form.product_ids.length : 0
  const badDates = !!form?.starts_at && !!form?.ends_at && new Date(form.ends_at) <= new Date(form.starts_at)
  const missing = !form ? "" : !form.title.trim() ? t("Give it a name", "একটি নাম দিন") : !count && !form.category_id ? t("Choose some products", "কিছু পণ্য বাছুন") : badDates ? t("The end is before the start", "শেষের সময় শুরুর আগে") : ""

  /** what the shop does with the page, in plain words */
  const say = (o: Offer) => {
    const s = stateOf(o)
    return s === "live" ? (o.ends_at ? t(`Live until ${when(o.ends_at)}`, `${when(o.ends_at)} পর্যন্ত চালু`) : t("Live now", "এখন চালু"))
      : s === "scheduled" ? t(`Starts ${when(o.starts_at)}`, `${when(o.starts_at)} থেকে শুরু`)
      : s === "ended" ? t("The offer is over", "অফার শেষ") : t("Switched off", "বন্ধ করা")
  }
  const color = (o: Offer) => ({ live: "green", scheduled: "orange", ended: "grey", off: "grey" } as const)[stateOf(o)]

  return (
    <Container className="divide-y p-0">
      <Hero icon={<ReceiptPercent />} title={t("Offer pages", "অফার পেজ")} hint={t("A page of chosen products for a sale or a season, like “Eid sale”. Name it, tick the products, done: the shop makes the page and a word in the menu, and takes them down after the end date.", "সেল বা মৌসুমের জন্য বাছাই করা পণ্যের একটি পেজ, যেমন “ঈদ সেল”। নাম দিন, পণ্যে টিক দিন, ব্যাস: দোকান পেজ ও মেনুর শব্দ বানাবে, আর শেষ তারিখের পর নিজেই সরিয়ে নেবে।")}>
        {!form && <Button onClick={() => open()}><T en="New offer page" bn="নতুন অফার পেজ" /></Button>}
      </Hero>

      {form && (
        <div className="space-y-7 px-6 py-6 max-md:px-4">
          {/* the commonest mistake: expecting the page itself to make things cheaper */}
          <Callout tone="orange" icon={<ReceiptPercent />} title={t("This page does not lower any price", "এই পেজ কোনো দাম কমায় না")}>
            {t("It only shows the products together. To make them cheaper, add an automatic sale on ", "এটি শুধু পণ্যগুলো একসাথে দেখায়। দাম কমাতে অটোমেটিক সেল যোগ করুন: ")}<Link to="/discounts" className="text-ui-fg-interactive underline">{t("Discount codes", "ডিসকাউন্ট কোড")}</Link>
          </Callout>
          <Steps items={[
            { title: <T en="Name the page" bn="পেজের নাম দিন" />, body: (
              <div className="grid max-w-[640px] gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="o-title">{t("Name", "নাম")}</Label>
                  <Input id="o-title" maxLength={80} value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="Eid sale" />
                  <Text size="xsmall" className="text-ui-fg-muted">{t("The big title on the page, and the word in the menu.", "পেজের বড় শিরোনাম, আর মেনুর শব্দ।")} {form.title.trim() && <span className="font-medium text-ui-fg-subtle">{t("Address", "ঠিকানা")}: /offers/{address}</span>}</Text>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="o-intro">{t("A line under the title (optional)", "শিরোনামের নিচে এক লাইন (ঐচ্ছিক)")}</Label>
                  <Textarea id="o-intro" rows={2} maxLength={400} value={form.intro} onChange={(e) => set("intro", e.target.value)} placeholder={t("Up to 20% off supplements, this week only.", "সাপ্লিমেন্টে ২০% পর্যন্ত ছাড়, শুধু এই সপ্তাহে।")} />
                </div>
              </div>
            ) },
            { title: <T en="Choose the products" bn="পণ্য বাছুন" />, body: (
              <div className="max-w-[640px] space-y-3">
                <div className="flex flex-wrap items-center gap-3">
                  <Button variant="secondary" onClick={() => setPicking(true)}>{count ? t(`Change products (${count})`, `পণ্য বদলান (${count})`) : t("Tick products", "পণ্যে টিক দিন")}</Button>
                  {count > 0 && <Button variant="transparent" size="small" onClick={() => set("product_ids", [])}>{t("Clear", "মুছুন")}</Button>}
                </div>
                {count > 0 && (
                  <ul className="flex flex-wrap gap-2" aria-label={t("Chosen products", "বাছাই করা পণ্য")}>
                    {form.product_ids.slice(0, 12).map((id) => {
                      const p = byId.get(id)
                      return <li key={id} title={p?.title}>{p?.thumbnail ? <img src={p.thumbnail} alt={p.title} className="h-12 w-12 rounded-md border border-ui-border-base bg-ui-bg-subtle object-contain" /> : <span className="flex h-12 w-12 items-center justify-center rounded-md border border-ui-border-base bg-ui-bg-subtle text-[10px] text-ui-fg-muted">{p?.title?.slice(0, 8) ?? "…"}</span>}</li>
                    })}
                    {count > 12 && <li className="flex h-12 items-center px-2 text-[13px] text-ui-fg-subtle">+{count - 12}</li>}
                  </ul>
                )}
                <div className="space-y-1.5">
                  <Label htmlFor="o-cat">{t("Or add a whole category too (optional)", "অথবা পুরো একটি ক্যাটাগরিও যোগ করুন (ঐচ্ছিক)")}</Label>
                  <select id="o-cat" className="h-10 w-full max-w-[420px] rounded-lg border border-ui-border-base bg-ui-bg-field px-3 text-[14px] outline-hidden focus-visible:shadow-borders-focus" value={form.category_id} onChange={(e) => set("category_id", e.target.value)}>
                    <option value="">{t("No category", "কোনো ক্যাটাগরি নয়")}</option>
                    {catList.map((c) => <option key={c.id} value={c.id}>{c.parent_category_id ? `— ${c.name}` : c.name}</option>)}
                  </select>
                  <Text size="xsmall" className="text-ui-fg-muted">{t("Every product in it shows too, and new ones join by themselves.", "এর সব পণ্যও দেখাবে, আর নতুন পণ্য নিজেই যোগ হবে।")}</Text>
                </div>
              </div>
            ) },
            { title: <T en="A picture at the top (optional)" bn="ওপরে একটি ছবি (ঐচ্ছিক)" />, body: (
              <div className="max-w-[640px] space-y-2">
                {form.image ? (
                  <div className="space-y-2">
                    <img src={form.image} alt="" className="max-h-44 w-full rounded-lg border border-ui-border-base bg-ui-bg-subtle object-contain" />
                    <div className="flex gap-2">
                      <Button size="small" variant="secondary" onClick={() => set("image", "")}>{t("Remove the picture", "ছবি সরান")}</Button>
                    </div>
                  </div>
                ) : <PictureDrop busy={busy} onFile={upload} />}
                <Text size="xsmall" className="text-ui-fg-muted">{t("A wide picture, about 1600 × 500. Without one the page has a coloured band with the name.", "চওড়া ছবি, প্রায় ১৬০০ × ৫০০। না দিলে নাম সহ রঙিন অংশ দেখাবে।")}</Text>
              </div>
            ) },
            { title: <T en="Where and when" bn="কোথায় ও কখন" />, body: (
              <div className="max-w-[640px] space-y-4">
                <label className="flex items-start gap-3">
                  <Switch checked={form.in_menu} onCheckedChange={(v) => set("in_menu", v)} className="mt-0.5" />
                  <span><Text size="small" weight="plus" as="span" className="block">{t("Show it in the shop menu", "দোকানের মেনুতে দেখান")}</Text><Text size="xsmall" as="span" className="block text-ui-fg-muted">{t(`A coloured word “${form.title.trim() || "Eid sale"}” before the categories, on computers and phones (up to 3 words show).`, `ক্যাটাগরির আগে রঙিন শব্দ “${form.title.trim() || "ঈদ সেল"}”, কম্পিউটার ও ফোনে (সর্বোচ্চ ৩টি দেখায়)।`)}</Text></span>
                </label>
                <label className="flex items-start gap-3">
                  <Switch checked={form.active} onCheckedChange={(v) => set("active", v)} className="mt-0.5" />
                  <span><Text size="small" weight="plus" as="span" className="block">{t("Switched on", "চালু")}</Text><Text size="xsmall" as="span" className="block text-ui-fg-muted">{t("Off keeps the page ready but hidden.", "বন্ধ থাকলে পেজ তৈরি থাকে কিন্তু দেখায় না।")}</Text></span>
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="o-start">{t("Starts (optional)", "শুরু (ঐচ্ছিক)")}</Label>
                    <Input id="o-start" type="datetime-local" value={form.starts_at} onChange={(e) => set("starts_at", e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="o-end">{t("Ends (optional)", "শেষ (ঐচ্ছিক)")}</Label>
                    <Input id="o-end" type="datetime-local" value={form.ends_at} onChange={(e) => set("ends_at", e.target.value)} />
                  </div>
                </div>
                <Text size="xsmall" className="text-ui-fg-muted">{t("Empty start: from now. Empty end: until you switch it off. After the end the page says the offer is over and leaves the menu.", "শুরু খালি: এখন থেকে। শেষ খালি: বন্ধ না করা পর্যন্ত। শেষ হলে পেজে লেখা থাকবে অফার শেষ, আর মেনু থেকে সরে যাবে।")}</Text>
              </div>
            ) },
          ]} />
          <div className="flex flex-wrap items-center justify-end gap-3 border-t pt-4">
            {missing && <Text size="small" className="mr-auto text-ui-fg-muted">{missing}</Text>}
            <Button variant="secondary" onClick={close}><T en="Cancel" bn="বাতিল" /></Button>
            <Button disabled={!!missing || busy} isLoading={save.isPending} onClick={() => save.mutate(form)}>{form.id ? t("Save changes", "পরিবর্তন সেভ করুন") : t("Make the page", "পেজ তৈরি করুন")}</Button>
          </div>
        </div>
      )}
      {form && picking && <OfferProducts chosen={form.product_ids} onClose={() => setPicking(false)} onDone={(ids) => { set("product_ids", ids); setPicking(false) }} />}

      {!form && (
        <div className="space-y-2 px-6 py-5 max-md:px-4">
          {isError && <LoadError what={t("the offer pages", "অফার পেজ")} onRetry={() => refetch()} />}
          {isLoading && <RowsSkeleton rows={3} />}
          {!isLoading && !isError && !offers.length && (
            <Empty title={t("No offer pages yet", "এখনো কোনো অফার পেজ নেই")} hint={t("Make one for your next sale: a name and a few products is enough.", "পরের সেলের জন্য একটি বানান: একটি নাম আর কয়েকটি পণ্যই যথেষ্ট।")}>
              <Button onClick={() => open()}><T en="New offer page" bn="নতুন অফার পেজ" /></Button>
            </Empty>
          )}
          {offers.map((o) => {
            const n = o.product_ids?.length ?? 0
            const link = `${shopUrl(data?.shop_url)}/offers/${o.handle}`
            return (
              <div key={o.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border border-ui-border-base p-3">
                <button type="button" onClick={() => open(o)} className="shrink-0 rounded-md outline-hidden focus-visible:shadow-borders-focus" aria-label={`${t("Change", "বদলান")} ${o.title}`}>
                  {o.image ? <img src={o.image} alt="" className="h-16 w-32 rounded-md border border-ui-border-base bg-ui-bg-subtle object-contain max-md:h-14 max-md:w-28" />
                    : <span className="flex h-16 w-32 items-center justify-center rounded-md bg-[#0D331D] px-2 text-center text-[13px] font-semibold text-[#E0FA58] max-md:h-14 max-md:w-28">{o.title}</span>}
                </button>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <Text size="small" weight="plus" className="truncate">{o.title}</Text>
                  <Text size="xsmall" className="text-ui-fg-subtle">
                    {[n ? t(`${n} products`, `${n}টি পণ্য`) : "", o.category_id ? t(`all of ${catName(o.category_id) ?? "a category"}`, `${catName(o.category_id) ?? "একটি ক্যাটাগরি"}-এর সব`) : "", o.in_menu ? t("in the menu", "মেনুতে") : ""].filter(Boolean).join(" · ")}
                  </Text>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge size="2xsmall" color={color(o)}>{say(o)}</Badge>
                    {stateOf(o) === "live" && <a href={link} target="_blank" rel="noreferrer" className="text-[12px] font-medium text-ui-fg-interactive hover:underline">/offers/{o.handle} ↗</a>}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2 max-md:w-full max-md:justify-between">
                  <div className="flex items-center gap-2">
                    <Switch checked={o.active} onCheckedChange={() => toggle.mutate(o)} aria-label={`${o.title}: ${t("switched on", "চালু")}`} />
                    <Text size="small" className="text-ui-fg-subtle">{o.active ? t("On", "চালু") : t("Off", "বন্ধ")}</Text>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button size="small" variant="secondary" onClick={() => open(o)}>{t("Change", "বদলান")}</Button>
                    <Button size="small" variant="transparent" className="h-8 w-8 p-0" aria-label={`${t("Delete", "মুছুন")} ${o.title}`} onClick={async () => {
                      if (await prompt({ title: t("Delete this offer page?", "এই অফার পেজ মুছবেন?"), description: t(`“${o.title}” and its menu word leave the shop. The products are not deleted.`, `“${o.title}” ও এর মেনুর শব্দ দোকান থেকে সরে যাবে। পণ্যগুলো মুছবে না।`), confirmText: t("Delete", "মুছুন") })) remove.mutate(o.id)
                    }}><Trash /></Button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </Container>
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

export const config = defineRouteConfig({ label: "Offer pages", icon: ReceiptPercent })
export default OffersPage
