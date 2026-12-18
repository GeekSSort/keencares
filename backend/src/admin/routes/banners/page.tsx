import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ArrowUpTray, InformationCircleSolid, Photo, Trash } from "@medusajs/icons"
import { Badge, Button, Container, Input, Label, Switch, Text, toast, usePrompt } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { LoadError, RowsSkeleton } from "../../components/kc"
import { Callout, Hero, Steps } from "../../components/visual"
import { BannerSpotPicker } from "../../components/banner-spot-picker"
import { BannerLayout } from "../../components/banner-layout"
import { HeroSlides, StepNo } from "../../components/hero-slides"
import { hasPhonePicture, placeName, sizeOf, type Place } from "../../lib/banner-places"
import { uploadImage } from "../../lib/blog"
import { imageFiles, useFileDrop } from "../../lib/file-drop"
import { T, useT } from "../../lib/lang"
import { sdk } from "../../lib/sdk"
import { usePhoneStep } from "../../lib/phone-step"
import { numberBox } from "../../lib/number-box.js"

type Banner = {
  id: string; title: string; image: string; image_mobile: string | null; link: string | null; button_label: string | null
  placement: Place; active: boolean; starts_at: string | null; ends_at: string | null; rank: number
}
type Form = Omit<Banner, "id" | "starts_at" | "ends_at"> & { id?: string; starts_at: string; ends_at: string }

// where a banner can go, in plain words, and the picture size each place wants: admin/lib/banner-places.ts (the same list as the API validator)
const sizeHint = (p: Place) => { const { w, h } = sizeOf(p); return `${w === h ? "A square" : "A wide"} picture works best: make it about ${w} wide and ${h} tall.` }
const tap = "outline-hidden transition-[background-color,transform,box-shadow] duration-150 focus-visible:shadow-borders-focus active:scale-[0.98]"
const EMPTY: Form = { title: "", image: "", image_mobile: null, link: "", button_label: "", placement: "after_hero", active: true, starts_at: "", ends_at: "", rank: 0 }

// <input type="datetime-local"> works in local time; the API stores UTC
const toLocal = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 16) : "")
const toIso = (local: string) => (local ? new Date(local).toISOString() : null)

/** What the shop is doing with this banner right now. */
function state(b: Banner): { label: string; color: "green" | "orange" | "grey" | "red" } {
  const now = Date.now()
  if (!b.active) return { label: "Off", color: "grey" }
  if (b.starts_at && new Date(b.starts_at).getTime() > now) return { label: "Scheduled", color: "orange" }
  if (b.ends_at && new Date(b.ends_at).getTime() < now) return { label: "Ended", color: "red" }
  return { label: "Live", color: "green" }
}
/** "eid-offer_final 2.jpg" -> "Eid offer final 2" */
const nameFromFile = (n: string) => { const w = n.replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 60); return w ? w[0].toUpperCase() + w.slice(1) : "Banner" }
const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : null)

const BannersPage = () => {
  const qc = useQueryClient()
  const tt = useT()
  const prompt = usePrompt()
  const [form, setForm] = useState<Form | null>(null)
  usePhoneStep(!!form, form && "id" in form && form.id ? "Edit banner" : "New banner", () => setForm(null))
  const [uploading, setUploading] = useState<"image" | "image_mobile" | null>(null)
  const [more, setMore] = useState(false) // dates, phone picture, every place
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => (f ? { ...f, [k]: v } : f))

  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ["kc-banners"], queryFn: () => sdk.client.fetch<{ banners: Banner[] }>("/admin/kc/banners") })
  const done = (msg: string) => { qc.invalidateQueries({ queryKey: ["kc-banners"] }); toast.success(msg) }
  const save = useMutation({
    mutationFn: ({ id, ...f }: Form) =>
      sdk.client.fetch(id ? `/admin/kc/banners/${id}` : "/admin/kc/banners", {
        method: "POST",
        // only the fields the server accepts: an edited banner also carries id and dates, which it refuses
        body: { title: f.title, image: f.placement === "pill" ? "" : f.image, image_mobile: f.image_mobile || null, link: f.link || null, button_label: f.placement === "slide" ? f.button_label?.trim() || null : null, placement: f.placement, active: f.active, starts_at: toIso(f.starts_at), ends_at: toIso(f.ends_at), rank: Number(f.rank) || 0 },
      }),
    onSuccess: () => { done("Banner saved"); setForm(null) },
    onError: (e: any) => toast.error(e.message),
  })
  const toggle = useMutation({
    mutationFn: (b: Banner) => sdk.client.fetch(`/admin/kc/banners/${b.id}`, { method: "POST", body: { active: !b.active } }),
    onSuccess: () => done("Saved"),
    onError: (e: any) => toast.error(e.message),
  })
  const relocate = useMutation({
    mutationFn: ({ id, placement }: { id: string; placement: Place }) => sdk.client.fetch(`/admin/kc/banners/${id}`, { method: "POST", body: { placement } }),
    onSuccess: (_r, v) => done(tt(`Moved to “${placeName(v.placement)}”. The shop shows it there within a minute.`, `“${placeName(v.placement, "bn")}” এ সরানো হয়েছে। এক মিনিটের মধ্যে দোকানে দেখাবে।`)),
    onError: (e: any) => toast.error(e.message),
  })
  const remove = useMutation({
    mutationFn: (id: string) => sdk.client.fetch(`/admin/kc/banners/${id}`, { method: "DELETE" }),
    onSuccess: () => done("Banner deleted"),
    onError: (e: any) => toast.error(e.message),
  })

  const upload = async (field: "image" | "image_mobile", file?: File) => {
    if (!file) return toast.error(tt("That is not a picture. Use a JPG, PNG or WebP file.", "এটি ছবি নয়। JPG, PNG বা WebP ফাইল দিন।"))
    setUploading(field)
    try {
      set(field, await uploadImage(file))
      // a name is needed only to find the banner in the list: take it from the file name unless one is typed
      if (field === "image") setForm((f) => (f && !f.title.trim() ? { ...f, title: nameFromFile(file.name) } : f))
    } catch (e: any) {
      toast.error("Upload failed", { description: e?.message })
    } finally {
      setUploading(null)
    }
  }
  const picker = (field: "image" | "image_mobile", label: string, hint: string) => (
    <div className="space-y-1.5">
      {label && <Label>{label}</Label>}
      {form?.[field] ? (
        <div className="relative overflow-hidden rounded-md border">
          <img src={form[field]!} alt="" style={{ aspectRatio: field === "image" ? `${sizeOf(form.placement).w} / ${sizeOf(form.placement).h}` : "2 / 1" }} className={`object-cover ${field === "image" && sizeOf(form.placement).w === sizeOf(form.placement).h ? "mx-auto max-h-64" : "w-full"}`} />
          <Button size="small" variant="secondary" className="absolute right-2 top-2" aria-label="Remove image" onClick={() => set(field, field === "image" ? "" : null)}><Trash /></Button>
        </div>
      ) : (
        <PictureDrop busy={uploading === field} hint={hint} onFile={(f) => upload(field, f)} />
      )}
    </div>
  )

  // the shop's categories, so "a tap goes to a category" is a choice, not a typed address
  const categories = useQuery({ queryKey: ["kc-banner-cats"], queryFn: () => sdk.admin.productCategory.list({ limit: 100, fields: "id,name,handle,parent_category_id" } as any), enabled: !!form })
  const cats = ((categories.data?.product_categories || []) as any[]).filter((c) => !c.parent_category_id).map((c) => ({ name: c.name as string, handle: c.handle as string }))
  const link = form?.link || ""
  const goes = !link ? "none" : link === "/store" || link.startsWith("/categories/") ? "listed" : "other"
  const banners = data?.banners ?? []
  const badDates = !!form?.starts_at && !!form?.ends_at && new Date(form.ends_at) <= new Date(form.starts_at)
  // the one thing still missing, said in plain words beside the Save button
  const pill = form?.placement === "pill"
  const slide = form?.placement === "slide"
  const missing = !form ? "" : !pill && !form.image ? "Choose the picture first" : !form.title.trim() ? (pill ? "Type the word" : "Give it a name") : pill && goes === "none" ? "Choose where the word goes" : goes === "other" && link.trim().length < 2 ? "Type where a tap goes" : badDates ? "Check the dates" : ""

  const open = (b?: Banner) => {
    if (!b) { setMore(false); setForm(EMPTY); return }
    setMore(!!(b.starts_at || b.ends_at || b.image_mobile))
    setForm({ ...b, link: b.link ?? "", starts_at: toLocal(b.starts_at), ends_at: toLocal(b.ends_at) })
    window.scrollTo({ top: 0 })
  }
  const addAt = (placement: Place, file?: File) => {
    setMore(false)
    setForm({ ...EMPTY, placement })
    window.scrollTo({ top: 0 })
    if (file) upload("image", file)
  }
  // the slider's pictures have their own card above; everything else is listed here, what shows first
  const others = banners.filter((b) => b.placement !== "hero")
  const showing = others.filter((b) => ["Live", "Scheduled"].includes(state(b).label))
  const resting = others.filter((b) => !["Live", "Scheduled"].includes(state(b).label))

  const row = (b: Banner) => {
    const s = state(b)
    return (
      <div key={b.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border border-ui-border-base p-3">
        <button type="button" onClick={() => open(b)} className={`shrink-0 rounded-md ${tap}`} aria-label={`${tt("Change", "বদলান")} ${b.title}`}>
          {b.image
            ? <img src={b.image} alt="" className="h-16 w-32 rounded-md border border-ui-border-base bg-ui-bg-subtle object-contain max-md:h-14 max-md:w-28" />
            : <span className="inline-flex h-8 items-center rounded-full border border-ui-border-base bg-[#BDEB3B] px-4 text-[13px] font-medium text-[#10201A]">{b.title}</span>}
        </button>
        <div className="min-w-0 flex-1 space-y-0.5">
          <Text size="small" weight="plus" className="truncate">{b.title}</Text>
          <Text size="xsmall" className="text-ui-fg-subtle">{placeName(b.placement)}</Text>
          <Badge size="2xsmall" color={s.color}>{say(b)}</Badge>
        </div>
        <div className="flex shrink-0 items-center gap-2 max-md:w-full max-md:justify-between">
          <div className="flex items-center gap-2">
            <Switch checked={b.active} onCheckedChange={() => toggle.mutate(b)} aria-label={`${b.title}: ${tt("showing", "দেখাচ্ছে")}`} />
            <Text size="small" className="text-ui-fg-subtle">{b.active ? tt("On", "চালু") : tt("Off", "বন্ধ")}</Text>
          </div>
          <div className="flex items-center gap-1">
            <Button size="small" variant="secondary" onClick={() => open(b)}>{tt("Change", "বদলান")}</Button>
            <Button size="small" variant="transparent" className="h-8 w-8 p-0" aria-label={`${tt("Delete", "মুছুন")} ${b.title}`} onClick={async () => {
              if (await prompt({ title: tt("Delete this banner?", "এই ব্যানার মুছবেন?"), description: tt(`"${b.title}" will be removed from the shop.`, `"${b.title}" দোকান থেকে সরে যাবে।`), confirmText: tt("Delete", "মুছুন") })) remove.mutate(b.id)
            }}><Trash /></Button>
          </div>
        </div>
      </div>
    )
  }
  /** what the shop does with it, in plain words */
  const say = (b: Banner) => {
    const s = state(b).label
    return s === "Live" ? (b.ends_at ? tt(`Showing until ${when(b.ends_at)}`, `${when(b.ends_at)} পর্যন্ত দেখাবে`) : tt("Showing now", "এখন দেখাচ্ছে"))
      : s === "Scheduled" ? tt(`Starts ${when(b.starts_at)}`, `${when(b.starts_at)} থেকে দেখাবে`)
      : s === "Ended" ? tt("Its dates are over", "সময় শেষ") : tt("Switched off", "বন্ধ করা")
  }

  return (
    <Container className="divide-y p-0">
      <Hero icon={<Photo />} title={tt("Banners", "ব্যানার")} hint={tt("Pictures on your shop. Add a picture, choose where a tap goes, done. Changes show in about a minute.", "আপনার দোকানের ছবি। ছবি দিন, ট্যাপ করলে কোথায় যাবে বেছে নিন, ব্যাস। এক মিনিটের মধ্যে দেখাবে।")} />

      {form && (
        <div className="space-y-7 px-6 py-6">
          <Steps items={[
            { title: <T en="Where does it show?" bn="কোথায় দেখাবে?" />, body: <BannerSpotPicker value={form.placement} onChange={(p) => set("placement", p)} image={form.image} title={form.title} /> },
            pill
              ? { title: <T en="What does the pill say?" bn="পিলে কী লেখা থাকবে?" />, body: (
                <div className="max-w-[360px] space-y-1.5">
                  <Input id="b-title" value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="Winter" />
                  <Text size="xsmall" className="text-ui-fg-muted">One or two words. It shows as a coloured pill in the menu.</Text>
                </div>
              ) }
              : { title: <T en="Choose the picture" bn="ছবি দিন" />, body: (
              <div className="space-y-3">
            <div className="grid gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
              {picker("image", "", sizeHint(form.placement))}
              <div className="space-y-1.5">
                <Label htmlFor="b-title">{slide ? tt("Headline", "শিরোনাম") : tt("Name (only you see it)", "নাম (শুধু আপনি দেখবেন)")}</Label>
                <Input id="b-title" value={form.title} onChange={(e) => set("title", e.target.value)} placeholder={slide ? "Eid sale: up to 20% off" : "Eid sale: 20% off supplements"} />
                <Text size="xsmall" className="text-ui-fg-muted">{slide ? tt("The big words on the slide. Keep it short: a few words.", "স্লাইডের বড় লেখা। ছোট রাখুন।") : tt("Filled in from the picture's file name. Change it if you like.", "ছবির ফাইলের নাম থেকে বসানো হয়েছে। চাইলে বদলান।")}</Text>
                {slide && (
                  <div className="space-y-1.5 pt-2">
                    <Label htmlFor="b-button">Button words (optional)</Label>
                    <Input id="b-button" maxLength={40} value={form.button_label ?? ""} onChange={(e) => set("button_label", e.target.value)} placeholder="Shop now" />
                    <Text size="xsmall" className="text-ui-fg-muted">The words on the button. Leave empty for “Shop now”. The button only shows when you choose where it goes below.</Text>
                  </div>
                )}
              </div>
            </div>
              </div>
            ) },
            { title: slide ? <T en="Where does the button take the shopper?" bn="বোতামে ক্লিক করলে কোথায় যাবে?" /> : <T en="Where does a tap take the shopper?" bn="ট্যাপ করলে কোথায় যাবে?" />, body: (
              <div className="space-y-3">
            <select aria-label={tt("Where a tap goes", "ট্যাপ করলে কোথায় যাবে")} className="h-10 w-full max-w-[420px] rounded-lg border border-ui-border-base bg-ui-bg-field px-3 text-[14px] outline-hidden focus-visible:shadow-borders-focus"
              value={goes === "other" ? "__other" : form.link || ""}
              onChange={(e) => set("link", e.target.value === "__other" ? "/products/" : e.target.value)}>
              <option value="">{tt("Nothing (just a picture)", "কিছু না (শুধু ছবি)")}</option>
              <option value="/store">{tt("All products", "সব পণ্য")}</option>
              {cats.map((c) => <option key={c.handle} value={`/categories/${c.handle}`}>{c.name}</option>)}
              <option value="__other">{tt("A product or another page…", "একটি পণ্য বা অন্য পেজ…")}</option>
            </select>
            {goes === "other" && (
              <div className="max-w-[520px] space-y-1.5">
                <Input id="b-link" aria-label="Link" value={form.link ?? ""} onChange={(e) => set("link", e.target.value)} placeholder="/products/vitamin-c-1000" />
                <Text size="xsmall" className="text-ui-fg-muted">Open the product or page on the website and copy the end of its address, from the / onwards. A full https:// address also works.</Text>
              </div>
            )}
              </div>
            ) },
          ]} />

{/* the rest is rarely needed: dates, a separate phone picture, the order among banners in the same place */}
          {!more ? (
            <Callout tone="blue" icon={<InformationCircleSolid />}>Shows from now until you switch it off. <button type="button" className="text-ui-fg-interactive outline-hidden hover:underline focus-visible:underline" onClick={() => setMore(true)}>Set dates{hasPhonePicture(form.placement) ? " or add a phone picture" : ""}</button></Callout>
          ) : (
            <section className="space-y-4 rounded-2xl border border-ui-tag-blue-border bg-ui-tag-blue-bg p-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1.5"><Label htmlFor="b-start">Start showing on</Label><Input id="b-start" type="datetime-local" size="small" value={form.starts_at} onChange={(e) => set("starts_at", e.target.value)} /></div>
                <div className="space-y-1.5"><Label htmlFor="b-end">Stop showing on</Label><Input id="b-end" type="datetime-local" size="small" value={form.ends_at} onChange={(e) => set("ends_at", e.target.value)} /></div>
                <div className="space-y-1.5"><Label htmlFor="b-rank">Position among banners here</Label><Input id="b-rank" size="small" value={form.rank} {...numberBox((e) => set("rank", Number(e.target.value)))} /><Text size="xsmall" className="text-ui-fg-muted">1 shows first.</Text></div>
              </div>
              {badDates && <Text size="small" className="text-ui-fg-error">The stop time must be after the start time.</Text>}
              {hasPhonePicture(form.placement) && <div className="max-w-[320px]">{picker("image_mobile", "A different picture for phones (optional)", "About 800 × 400. Without it, phones show the wide picture, smaller.")}</div>}
            </section>
          )}

          <div className="flex flex-wrap items-center gap-3 border-t border-ui-border-base pt-4">
            <Button isLoading={save.isPending} disabled={!!missing || !!uploading} onClick={() => save.mutate(form)}><T en="Save banner" bn="সেভ" /></Button>
            <Button variant="secondary" onClick={() => setForm(null)}>Cancel</Button>
            <div className="flex items-center gap-2"><Switch id="b-active" checked={form.active} onCheckedChange={(on) => set("active", on)} /><Label htmlFor="b-active">{form.active ? "Showing in the shop" : "Hidden for now"}</Label></div>
            {missing && <Badge size="xsmall" color="orange">{missing}</Badge>}
          </div>
        </div>
      )}


      {!form && <HeroSlides />}

      {!form && (
        <section className="space-y-3 px-6 pb-6 pt-5 max-md:px-4">
          <div className="flex flex-wrap items-start gap-3">
            <StepNo n={2} />
            <div className="min-w-0 flex-1">
              <Text weight="plus">{tt("Other pictures on the shop", "দোকানের অন্য ছবি")}</Text>
              <Text size="small" className="mt-0.5 text-ui-fg-subtle">{tt("Posters between the home page sections, the phone app and words in the menu. Drag a banner on the page to move it, drop a picture on a place to add one there.", "হোম পেজের অংশগুলোর মাঝে পোস্টার, ফোন অ্যাপ ও মেনুর শব্দ। সরাতে ব্যানার টেনে নিন, নতুন যোগ করতে কোনো জায়গায় ছবি টেনে আনুন।")}</Text>
            </div>
            <Button size="small" onClick={() => open()}>{tt("Add a banner", "ব্যানার যোগ করুন")}</Button>
          </div>

          {isError && <LoadError what="banners" onRetry={() => refetch()} />}
          {isLoading && <RowsSkeleton rows={3} />}
          <div className="grid items-start gap-5 lg:grid-cols-[380px_minmax(0,1fr)]">
          {!isLoading && !isError && (
            <BannerLayout banners={showing} onOpen={(b) => open(b as Banner)} onAddAt={addAt}
              onMove={(b, to) => relocate.mutate({ id: b.id, placement: to })} />
          )}
          <div className="min-w-0 space-y-3">
          {!isLoading && !isError && !showing.length && (
            <button type="button" onClick={() => open()} className={`flex w-full flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-ui-border-strong px-4 py-8 text-center hover:bg-ui-bg-subtle ${tap}`}>
              <Photo className="text-ui-fg-muted" />
              <Text size="small" weight="plus">{tt("Nothing showing here yet", "এখানে এখনো কিছু দেখাচ্ছে না")}</Text>
              <Text size="xsmall" className="text-ui-fg-muted">{tt("Tap to add a banner. You choose where it shows on the next screen.", "ব্যানার যোগ করতে ট্যাপ করুন। কোথায় দেখাবে পরের পাতায় বেছে নেবেন।")}</Text>
            </button>
          )}
          {!!showing.length && <div className="space-y-2">{showing.map(row)}</div>}

          {!!resting.length && (
            <details className="group rounded-xl bg-ui-bg-subtle">
              <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-[13px] font-medium text-ui-fg-subtle outline-hidden focus-visible:shadow-borders-focus [&::-webkit-details-marker]:hidden">
                <span className="transition-transform group-open:rotate-90">›</span>
                {tt(`Switched off or finished (${resting.length})`, `বন্ধ বা শেষ (${resting.length})`)}
                <span className="font-normal text-ui-fg-muted max-md:hidden">{tt("· not on the shop; switch one on to show it again", "· দোকানে নেই; আবার দেখাতে চালু করুন")}</span>
              </summary>
              <div className="space-y-2 px-3 pb-3">{resting.map(row)}</div>
            </details>
          )}
          </div>
          </div>
        </section>
      )}
    </Container>
  )
}

/** "Choose an image": tap to pick a file, or drop one on it from the computer */
function PictureDrop({ busy, hint, onFile }: { busy: boolean; hint: string; onFile: (f?: File) => void }) {
  const tt = useT()
  const drop = useFileDrop((files) => onFile(files[0]), { disabled: busy })
  return (
    <label {...drop.props} className={`flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed px-3 py-8 text-center transition-colors duration-200 focus-within:shadow-borders-focus ${drop.over ? "border-[#00873F] bg-[#00873F]/10" : "border-ui-border-strong hover:bg-ui-bg-subtle"}`}>
      <ArrowUpTray className={drop.over ? "text-[#00873F]" : "text-ui-fg-muted"} />
      <Text size="small" weight="plus">{busy ? tt("Uploading…", "আপলোড হচ্ছে…") : drop.over ? tt("Let go to use this picture", "ছেড়ে দিন, এই ছবি বসবে") : tt("Drop a picture here, or tap to choose", "ছবি এখানে টেনে আনুন, বা ট্যাপ করে বাছুন")}</Text>
      <Text size="xsmall" className="text-ui-fg-muted">{hint}</Text>
      <input type="file" accept="image/*" className="sr-only" onChange={(e) => { onFile(imageFiles(e.target.files)[0]); e.target.value = "" }} />
    </label>
  )
}

export const config = defineRouteConfig({ label: "Banners", icon: Photo })
export default BannersPage
