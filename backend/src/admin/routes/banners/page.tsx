import { defineRouteConfig } from "@medusajs/admin-sdk"
import { CheckCircle, Clock, InformationCircleSolid, Photo, Trash, XCircle } from "@medusajs/icons"
import { Badge, Button, Container, Input, Label, Switch, Text, toast, usePrompt } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Empty, LoadError, RowsSkeleton } from "../../components/kc"
import { Callout, Hero, StatCard, Steps } from "../../components/visual"
import { uploadImage } from "../../lib/blog"
import { T } from "../../lib/lang"
import { sdk } from "../../lib/sdk"

type Banner = {
  id: string; title: string; image: string; image_mobile: string | null; link: string | null
  placement: Place; active: boolean; starts_at: string | null; ends_at: string | null; rank: number
}
type Form = Omit<Banner, "id" | "starts_at" | "ends_at"> & { id?: string; starts_at: string; ends_at: string }

// where a banner shows, top to bottom (the same list as the API validator): a home page section it follows, or a layout of its own
const PLACES = {
  after_hero: "Near the top, under the big slider: up to 5 posters (also the poster at the top of the phone app)",
  strip: "Thin strip under the big slider (1600 × 160)",
  deals: "Deals row: 4 square posters side by side, with a heading (800 × 800)",
  after_best_sellers: "Under Best sellers",
  after_trending: "Under Trending now",
  after_new_arrivals: "Under New arrivals",
  brands: "Brand posters: 3 or 6 wide posters (1200 × 520)",
  offers: "Offer tiles: 4 squares as 2 by 2, with a heading (800 × 800)",
  after_categories: "Under Shop by category",
  concerns: "Shop by concern: 6 to 8 square tiles (600 × 600)",
  after_why: "Under Why KeenCares",
  after_reviews: "Under Reviews",
  after_shelves: "Under the category shelves",
  after_order_story: "Under the order story",
  after_faq: "Under Quick answers",
  after_blog: "At the bottom, above the footer",
  app: "Phone app only: its own slider, up to 5 posters (800 × 400)",
  pill: "Menu pill: a coloured word in the menu, up to 3 (no picture)",
} as const
type Place = keyof typeof PLACES
// the places most banners go; the full list opens with "more places"
const COMMON: Place[] = ["after_hero", "strip", "deals", "offers", "brands", "concerns", "app", "pill", "after_best_sellers", "after_categories", "after_trending", "after_new_arrivals", "after_blog"]
// the picture each place wants; anything not listed is a wide 1600 × 400 poster
const SIZE: Partial<Record<Place, { w: number; h: number }>> = { strip: { w: 1600, h: 160 }, deals: { w: 800, h: 800 }, brands: { w: 1200, h: 520 }, offers: { w: 800, h: 800 }, concerns: { w: 600, h: 600 }, app: { w: 800, h: 400 } }
const sizeOf = (p: Place) => SIZE[p] ?? { w: 1600, h: 400 }
const sizeHint = (p: Place) => { const { w, h } = sizeOf(p); return `${w === h ? "A square" : "A wide"} picture works best (about ${w} × ${h}).` }
// these show one picture for every screen, so a separate phone picture is not offered
const NO_PHONE: Place[] = ["strip", "deals", "offers", "concerns", "app", "pill"]
const tap = "outline-none transition-[background-color,transform,box-shadow] duration-150 focus-visible:shadow-borders-focus active:scale-[0.98]"
const choice = (on: boolean) => `rounded-xl px-4 py-3 text-left ${tap} ${on ? "bg-ui-bg-highlight shadow-[0_0_0_2px_#00873F]" : "bg-ui-bg-subtle hover:bg-ui-bg-subtle-hover"}`
const EMPTY: Form = { title: "", image: "", image_mobile: null, link: "", placement: "after_hero", active: true, starts_at: "", ends_at: "", rank: 0 }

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
const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : null)

const BannersPage = () => {
  const qc = useQueryClient()
  const prompt = usePrompt()
  const [form, setForm] = useState<Form | null>(null)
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
        body: { title: f.title, image: f.placement === "pill" ? "" : f.image, image_mobile: f.image_mobile || null, link: f.link || null, placement: f.placement, active: f.active, starts_at: toIso(f.starts_at), ends_at: toIso(f.ends_at), rank: Number(f.rank) || 0 },
      }),
    onSuccess: () => { done("Banner saved"); setForm(null) },
    onError: (e: any) => toast.error(e.message),
  })
  const toggle = useMutation({
    mutationFn: (b: Banner) => sdk.client.fetch(`/admin/kc/banners/${b.id}`, { method: "POST", body: { active: !b.active } }),
    onSuccess: () => done("Saved"),
    onError: (e: any) => toast.error(e.message),
  })
  const remove = useMutation({
    mutationFn: (id: string) => sdk.client.fetch(`/admin/kc/banners/${id}`, { method: "DELETE" }),
    onSuccess: () => done("Banner deleted"),
    onError: (e: any) => toast.error(e.message),
  })

  const upload = async (field: "image" | "image_mobile", file?: File) => {
    if (!file) return
    setUploading(field)
    try {
      set(field, await uploadImage(file))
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
        <label className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-md border border-dashed border-ui-border-strong px-3 py-6 text-center transition-colors duration-200 focus-within:shadow-borders-focus hover:bg-ui-bg-subtle">
          <Text size="small" weight="plus">{uploading === field ? "Uploading…" : "Choose an image"}</Text>
          <Text size="xsmall" className="text-ui-fg-muted">{hint}</Text>
          <input type="file" accept="image/*" className="sr-only" onChange={(e) => upload(field, e.target.files?.[0])} />
        </label>
      )}
    </div>
  )

  // the shop's categories, so "a tap goes to a category" is a choice, not a typed address
  const categories = useQuery({ queryKey: ["kc-banner-cats"], queryFn: () => sdk.admin.productCategory.list({ limit: 100, fields: "id,name,handle,parent_category_id" } as any), enabled: !!form })
  const cats = ((categories.data?.product_categories || []) as any[]).filter((c) => !c.parent_category_id).map((c) => ({ name: c.name as string, handle: c.handle as string }))
  const link = form?.link || ""
  const goes = !link ? "none" : link === "/store" ? "store" : link.startsWith("/categories/") ? "category" : "other"
  const banners = data?.banners ?? []
  const badDates = !!form?.starts_at && !!form?.ends_at && new Date(form.ends_at) <= new Date(form.starts_at)
  // the one thing still missing, said in plain words beside the Save button
  const pill = form?.placement === "pill"
  const missing = !form ? "" : !pill && !form.image ? "Choose the picture first" : !form.title.trim() ? (pill ? "Type the pill's word" : "Say what the picture shows") : pill && goes === "none" ? "Choose where the pill goes" : goes === "other" && link.trim().length < 2 ? "Type where a tap goes" : badDates ? "Check the dates" : ""

  return (
    <Container className="divide-y p-0">
      <Hero icon={<Photo />} title="Banners" hint="Pictures for the shop's home page and the phone app, and coloured words in the menu. Changes show within a minute.">
        {!form && <Button size="small" variant="secondary" onClick={() => { setMore(false); setForm(EMPTY) }}>Add banner</Button>}
      </Hero>
      {!form && !!banners.length && (
        <div className="grid grid-cols-3 gap-3 px-6 pb-4 max-md:px-4">
          <StatCard tone="green" icon={<CheckCircle />} label="Live" value={banners.filter((b) => state(b).label === "Live").length} hint="showing in the shop now" />
          <StatCard tone="orange" icon={<Clock />} label="Scheduled" value={banners.filter((b) => state(b).label === "Scheduled").length} hint="start on their own" />
          <StatCard tone="grey" icon={<XCircle />} label="Off or ended" value={banners.filter((b) => ["Off", "Ended"].includes(state(b).label)).length} hint="not showing" />
        </div>
      )}

      {form && (
        <div className="space-y-7 px-6 py-6">
          <Steps items={[
            { title: <T en="Where does it show?" bn="কোথায় দেখাবে?" />, body: (
              <div className="space-y-3">
            <div role="radiogroup" aria-label="Where it shows" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {(more ? Object.entries(PLACES) : Object.entries(PLACES).filter(([k]) => COMMON.includes(k as Place) || k === form.placement)).map(([k, v]) => (
                <button key={k} type="button" role="radio" aria-checked={form.placement === k} onClick={() => set("placement", k as Place)} className={choice(form.placement === k)}>
                  <span className="txt-compact-small-plus text-ui-fg-base">{v}</span>
                </button>
              ))}
            </div>
              </div>
            ) },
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
                <Label htmlFor="b-title">What does it say?</Label>
                <Input id="b-title" value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="Eid sale: 20% off supplements" />
                <Text size="xsmall" className="text-ui-fg-muted">A short name for the picture, so you can find it in the list.</Text>
              </div>
            </div>
              </div>
            ) },
            { title: <T en="Where does a tap take the shopper?" bn="ট্যাপ করলে কোথায় যাবে?" />, body: (
              <div className="space-y-3">
            <div role="radiogroup" aria-label="Where a tap goes" className="grid gap-2 sm:grid-cols-4">
              {([["none", "Nowhere", "Just a picture"], ["store", "All products", "The shop page"], ["category", "A category", "Pick one below"], ["other", "Something else", "A product or web page"]] as const).map(([key, title, hint]) => (
                <button key={key} type="button" role="radio" aria-checked={goes === key} className={choice(goes === key)}
                  onClick={() => set("link", key === "none" ? "" : key === "store" ? "/store" : key === "category" ? `/categories/${cats[0]?.handle || ""}` : "/products/")}>
                  <span className="txt-compact-medium-plus block text-ui-fg-base">{title}</span><span className="txt-compact-small text-ui-fg-subtle">{hint}</span>
                </button>
              ))}
            </div>
            {goes === "category" && (
              <div className="flex flex-wrap gap-2">
                {cats.map((c) => <button key={c.handle} type="button" aria-pressed={form.link === `/categories/${c.handle}`} onClick={() => set("link", `/categories/${c.handle}`)} className={`txt-compact-small-plus h-9 rounded-full px-4 ${tap} ${form.link === `/categories/${c.handle}` ? "bg-[#10201A] text-white" : "bg-ui-bg-subtle text-ui-fg-base hover:bg-ui-bg-subtle-hover"}`}>{c.name}</button>)}
              </div>
            )}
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
            <Callout tone="blue" icon={<InformationCircleSolid />}>Shows from now until you switch it off. <button type="button" className="text-ui-fg-interactive outline-none hover:underline focus-visible:underline" onClick={() => setMore(true)}>Set dates{NO_PHONE.includes(form.placement) ? "" : ", a phone picture"} or see more places</button></Callout>
          ) : (
            <section className="space-y-4 rounded-2xl border border-ui-tag-blue-border bg-ui-tag-blue-bg p-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1.5"><Label htmlFor="b-start">Start showing on</Label><Input id="b-start" type="datetime-local" size="small" value={form.starts_at} onChange={(e) => set("starts_at", e.target.value)} /></div>
                <div className="space-y-1.5"><Label htmlFor="b-end">Stop showing on</Label><Input id="b-end" type="datetime-local" size="small" value={form.ends_at} onChange={(e) => set("ends_at", e.target.value)} /></div>
                <div className="space-y-1.5"><Label htmlFor="b-rank">Position among banners here</Label><Input id="b-rank" type="number" size="small" value={form.rank} onChange={(e) => set("rank", Number(e.target.value))} /><Text size="xsmall" className="text-ui-fg-muted">1 shows first.</Text></div>
              </div>
              {badDates && <Text size="small" className="text-ui-fg-error">The stop time must be after the start time.</Text>}
              {!NO_PHONE.includes(form.placement) && <div className="max-w-[320px]">{picker("image_mobile", "A different picture for phones (optional)", "About 800 × 400. Without it, phones show the wide picture, smaller.")}</div>}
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

      {isError && <LoadError what="banners" onRetry={() => refetch()} />}
      {isLoading && <RowsSkeleton rows={3} />}
      {!isLoading && !isError && !banners.length && !form && (
        <Empty title="No banners yet" hint="Add one for your next offer. It can go live and come down on a schedule.">
          <Button size="small" variant="secondary" onClick={() => { setMore(false); setForm(EMPTY) }}>Add a banner</Button>
        </Empty>
      )}

      {banners.map((b) => {
        const s = state(b)
        return (
          <div key={b.id} className="flex flex-wrap items-center gap-4 px-6 py-4">
            {b.image
              ? <img src={b.image} alt="" className="h-14 max-w-48 shrink-0 rounded-md border border-ui-border-base object-cover" />
              : <span className="inline-flex h-8 shrink-0 items-center rounded-full border border-ui-border-base bg-[#BDEB3B] px-4 text-[13px] font-medium text-[#10201A]">{b.title}</span>}
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Text size="small" weight="plus">{b.title}</Text>
                <Badge size="2xsmall" color={s.color}>{s.label}</Badge>
              </div>
              <Text size="xsmall" className="tabular-nums text-ui-fg-muted">
                {PLACES[b.placement] ?? b.placement} · {when(b.starts_at) ? `from ${when(b.starts_at)}` : "from now"} · {when(b.ends_at) ? `until ${when(b.ends_at)}` : "no end date"}
              </Text>
              {b.link && <Text size="xsmall" className="truncate text-ui-fg-subtle max-md:whitespace-normal max-md:break-all">→ {b.link}</Text>}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Switch checked={b.active} onCheckedChange={() => toggle.mutate(b)} aria-label={`${b.title}: switched on`} />
              <Button size="small" variant="secondary" onClick={() => { setMore(!!(b.starts_at || b.ends_at || b.image_mobile || !COMMON.includes(b.placement))); setForm({ ...b, link: b.link ?? "", starts_at: toLocal(b.starts_at), ends_at: toLocal(b.ends_at) }); window.scrollTo({ top: 0 }) }}>Edit</Button>
              <Button size="small" variant="transparent" className="h-8 w-8 p-0" aria-label={`Delete ${b.title}`} onClick={async () => {
                if (await prompt({ title: "Delete this banner?", description: `"${b.title}" will be removed from the shop.`, confirmText: "Delete" })) remove.mutate(b.id)
              }}><Trash /></Button>
            </div>
          </div>
        )
      })}
    </Container>
  )
}

export const config = defineRouteConfig({ label: "Banners", icon: Photo })
export default BannersPage
