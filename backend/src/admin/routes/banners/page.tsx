import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Photo, Trash } from "@medusajs/icons"
import { Badge, Button, Container, Input, Label, Select, Switch, Text, toast, usePrompt } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Empty, LoadError, PageHead, RowsSkeleton } from "../../components/kc"
import { uploadImage } from "../../lib/blog"
import { sdk } from "../../lib/sdk"

type Banner = {
  id: string; title: string; image: string; image_mobile: string | null; link: string | null
  placement: Place; active: boolean; starts_at: string | null; ends_at: string | null; rank: number
}
type Form = Omit<Banner, "id" | "starts_at" | "ends_at"> & { id?: string; starts_at: string; ends_at: string }

// home page slots, top to bottom (the same list as the API validator); a banner shows after the named section
const PLACES = {
  after_hero: "After the hero",
  after_best_sellers: "After Best sellers",
  after_why: "After Why KeenCares",
  after_categories: "After Shop by category",
  after_reviews: "After Reviews",
  after_trending: "After Trending now",
  after_shelves: "After the category shelves",
  after_order_story: "After the order story",
  after_new_arrivals: "After New arrivals",
  after_faq: "After Quick answers",
  after_blog: "After the blog (above the footer)",
} as const
type Place = keyof typeof PLACES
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
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => (f ? { ...f, [k]: v } : f))

  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ["kc-banners"], queryFn: () => sdk.client.fetch<{ banners: Banner[] }>("/admin/kc/banners") })
  const done = (msg: string) => { qc.invalidateQueries({ queryKey: ["kc-banners"] }); toast.success(msg) }
  const save = useMutation({
    mutationFn: ({ id, ...f }: Form) =>
      sdk.client.fetch(id ? `/admin/kc/banners/${id}` : "/admin/kc/banners", {
        method: "POST",
        body: { ...f, link: f.link || null, starts_at: toIso(f.starts_at), ends_at: toIso(f.ends_at), rank: Number(f.rank) || 0 },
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
      <Label>{label}</Label>
      {form?.[field] ? (
        <div className="relative overflow-hidden rounded-md border">
          <img src={form[field]!} alt="" className={`w-full object-cover ${field === "image" ? "aspect-[4/1]" : "aspect-[4/3]"}`} />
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

  const banners = data?.banners ?? []
  const badDates = !!form?.starts_at && !!form?.ends_at && new Date(form.ends_at) <= new Date(form.starts_at)

  return (
    <Container className="divide-y p-0">
      <PageHead title="Banners" hint="Promotional images on the shop's home page, placed between any two sections. Set a start and end time and a banner goes live and comes down by itself. The shop updates within a minute.">
        {!form && <Button size="small" onClick={() => setForm(EMPTY)}>Add banner</Button>}
      </PageHead>

      {form && (
        <div className="grid gap-4 px-6 py-5 md:grid-cols-2">
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="b-title">Name</Label>
              <Input id="b-title" value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="Eid sale - 20% off supplements" />
              <Text size="xsmall" className="text-ui-fg-muted">Say what the banner shows. Screen readers read this out in place of the image.</Text>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="b-link">Link (optional)</Label>
              <Input id="b-link" value={form.link ?? ""} onChange={(e) => set("link", e.target.value)} placeholder="/categories/supplements" />
              <Text size="xsmall" className="text-ui-fg-muted">Where a tap goes: a shop path like /categories/beauty or /products/handle, or a full https:// address.</Text>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="b-start">Starts (optional)</Label>
                <Input id="b-start" type="datetime-local" size="small" value={form.starts_at} onChange={(e) => set("starts_at", e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="b-end">Ends (optional)</Label>
                <Input id="b-end" type="datetime-local" size="small" value={form.ends_at} onChange={(e) => set("ends_at", e.target.value)} />
              </div>
            </div>
            {badDates && <Text size="small" className="text-ui-fg-error">The end time must be after the start time.</Text>}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Where</Label>
                <Select size="small" value={form.placement} onValueChange={(v) => set("placement", v as Place)}>
                  <Select.Trigger><Select.Value /></Select.Trigger>
                  <Select.Content>
                    {Object.entries(PLACES).map(([k, v]) => <Select.Item key={k} value={k}>{v}</Select.Item>)}
                  </Select.Content>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="b-rank">Order</Label>
                <Input id="b-rank" type="number" size="small" value={form.rank} onChange={(e) => set("rank", Number(e.target.value))} />
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Switch id="b-active" checked={form.active} onCheckedChange={(on) => set("active", on)} />
              <Label htmlFor="b-active">Switched on</Label>
            </div>
          </div>
          <div className="space-y-4">
            {picker("image", "Banner image", "Wide image, 1600 x 400 px (4:1) works best. It is shown whole, never cropped; banners in the same spot should be the same shape.")}
            {picker("image_mobile", "Phone image (optional)", "About 800 x 600 px. Without it, phones show the whole wide image, just smaller.")}
          </div>
          <div className="flex gap-2 md:col-span-2">
            <Button size="small" isLoading={save.isPending} disabled={!form.title.trim() || !form.image || badDates || !!uploading} onClick={() => save.mutate(form)}>Save banner</Button>
            <Button size="small" variant="secondary" onClick={() => setForm(null)}>Cancel</Button>
          </div>
        </div>
      )}

      {isError && <LoadError what="banners" onRetry={() => refetch()} />}
      {isLoading && <RowsSkeleton rows={3} />}
      {!isLoading && !isError && !banners.length && !form && (
        <Empty title="No banners yet" hint="Add one for your next offer. It can go live and come down on a schedule.">
          <Button size="small" variant="secondary" onClick={() => setForm(EMPTY)}>Add a banner</Button>
        </Empty>
      )}

      {banners.map((b) => {
        const s = state(b)
        return (
          <div key={b.id} className="flex flex-wrap items-center gap-4 px-6 py-4">
            <img src={b.image} alt="" className="aspect-[4/1] w-48 shrink-0 rounded-md border border-ui-border-base object-cover" />
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Text size="small" weight="plus">{b.title}</Text>
                <Badge size="2xsmall" color={s.color}>{s.label}</Badge>
              </div>
              <Text size="xsmall" className="tabular-nums text-ui-fg-muted">
                {PLACES[b.placement] ?? b.placement} · {when(b.starts_at) ? `from ${when(b.starts_at)}` : "from now"} · {when(b.ends_at) ? `until ${when(b.ends_at)}` : "no end date"}
              </Text>
              {b.link && <Text size="xsmall" className="truncate text-ui-fg-subtle">→ {b.link}</Text>}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Switch checked={b.active} onCheckedChange={() => toggle.mutate(b)} aria-label={`${b.title}: switched on`} />
              <Button size="small" variant="secondary" onClick={() => setForm({ ...b, link: b.link ?? "", starts_at: toLocal(b.starts_at), ends_at: toLocal(b.ends_at) })}>Edit</Button>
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
