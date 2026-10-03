import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ChatBubbleLeftRight, Trash } from "@medusajs/icons"
import { Badge, Button, Container, Heading, Input, Label, Select, Switch, Text, Textarea, toast, usePrompt } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { uploadImage } from "../../lib/blog"
import { sdk } from "../../lib/sdk"

const TRIGGERS = { delay: "After a wait on the page", exit_intent: "When the visitor is about to leave", after_order: "On the thank-you page after an order" } as const
const PAGES = { all: "Every page", home: "Home page", product: "Product pages", category: "Category and shop pages", blog: "Blog" } as const
const THEMES = { green: "Green", lime: "Lime", ink: "Black" } as const
type Trigger = keyof typeof TRIGGERS
type Page = keyof typeof PAGES
type Theme = keyof typeof THEMES

type Popup = {
  id: string; name: string; active: boolean; trigger: Trigger; delay_seconds: number; pages: Page[] | null; frequency_days: number
  headline: string; body: string | null; image: string | null; code: string | null; cta_label: string | null; cta_url: string | null
  theme: string; starts_at: string | null; ends_at: string | null
}
type Form = Omit<Popup, "id" | "starts_at" | "ends_at" | "pages" | "theme"> & { id?: string; starts_at: string; ends_at: string; page: Page; theme: Theme }

// 30 seconds: long enough that the visitor is reading, not just arriving
const EMPTY: Form = {
  name: "", active: false, trigger: "delay", delay_seconds: 30, page: "all", frequency_days: 7,
  headline: "", body: "", image: null, code: "", cta_label: "", cta_url: "", theme: "green", starts_at: "", ends_at: "",
}

// <input type="datetime-local"> works in local time; the API stores UTC
const toLocal = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 16) : "")
const toIso = (local: string) => (local ? new Date(local).toISOString() : null)

function state(p: Popup): { label: string; color: "green" | "orange" | "grey" | "red" } {
  const now = Date.now()
  if (!p.active) return { label: "Off", color: "grey" }
  if (p.starts_at && new Date(p.starts_at).getTime() > now) return { label: "Scheduled", color: "orange" }
  if (p.ends_at && new Date(p.ends_at).getTime() < now) return { label: "Ended", color: "red" }
  return { label: "Live", color: "green" }
}

const PopupsPage = () => {
  const qc = useQueryClient()
  const prompt = usePrompt()
  const [form, setForm] = useState<Form | null>(null)
  const [uploading, setUploading] = useState(false)
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => (f ? { ...f, [k]: v } : f))

  const { data, isLoading } = useQuery({ queryKey: ["kc-popups"], queryFn: () => sdk.client.fetch<{ popups: Popup[] }>("/admin/kc/popups") })
  const done = (msg: string) => { qc.invalidateQueries({ queryKey: ["kc-popups"] }); toast.success(msg) }
  const save = useMutation({
    mutationFn: ({ id, page, ...f }: Form) =>
      sdk.client.fetch(id ? `/admin/kc/popups/${id}` : "/admin/kc/popups", {
        method: "POST",
        body: { ...f, pages: [page], delay_seconds: Number(f.delay_seconds) || 0, frequency_days: Number(f.frequency_days) || 0, starts_at: toIso(f.starts_at), ends_at: toIso(f.ends_at) },
      }),
    onSuccess: () => { done("Popup saved"); setForm(null) },
    onError: (e: any) => toast.error(e.message),
  })
  const toggle = useMutation({
    mutationFn: (p: Popup) => sdk.client.fetch(`/admin/kc/popups/${p.id}`, { method: "POST", body: { active: !p.active } }),
    onSuccess: () => done("Saved"),
    onError: (e: any) => toast.error(e.message),
  })
  const remove = useMutation({
    mutationFn: (id: string) => sdk.client.fetch(`/admin/kc/popups/${id}`, { method: "DELETE" }),
    onSuccess: () => done("Popup deleted"),
    onError: (e: any) => toast.error(e.message),
  })
  const upload = async (file?: File) => {
    if (!file) return
    setUploading(true)
    try {
      set("image", await uploadImage(file))
    } catch (e: any) {
      toast.error("Upload failed", { description: e?.message })
    } finally {
      setUploading(false)
    }
  }

  const popups = data?.popups ?? []
  const badDates = !!form?.starts_at && !!form?.ends_at && new Date(form.ends_at) <= new Date(form.starts_at)
  const edit = (p: Popup): Form => ({
    ...p, page: (p.pages?.[0] as Page) || "all", theme: (p.theme in THEMES ? p.theme : "green") as Theme,
    body: p.body ?? "", code: p.code ?? "", cta_label: p.cta_label ?? "", cta_url: p.cta_url ?? "", starts_at: toLocal(p.starts_at), ends_at: toLocal(p.ends_at),
  })

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between gap-4 px-6 py-4">
        <div>
          <Heading level="h1">Popups</Heading>
          <Text size="small" className="text-ui-fg-subtle">A small offer that slides in for shoppers. A visitor sees at most one popup per visit, never during checkout, and a closed popup stays away for the number of days you set.</Text>
        </div>
        {!form && <Button size="small" onClick={() => setForm(EMPTY)}>Add popup</Button>}
      </div>

      {form && (
        <div className="grid gap-4 px-6 py-5 md:grid-cols-2">
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="p-name">Name (only you see this)</Label>
              <Input id="p-name" value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="First order 10% off" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="p-headline">Headline</Label>
              <Input id="p-headline" value={form.headline} onChange={(e) => set("headline", e.target.value)} placeholder="৳100 off your first order" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="p-body">Text (optional)</Label>
              <Textarea id="p-body" rows={2} value={form.body ?? ""} onChange={(e) => set("body", e.target.value)} placeholder="Use the code at checkout. Cash on delivery works too." />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="p-code">Discount code (optional)</Label>
                <Input id="p-code" size="small" value={form.code ?? ""} onChange={(e) => set("code", e.target.value)} placeholder="WELCOME100" />
              </div>
              <div className="space-y-1.5">
                <Label>Colour</Label>
                <Select size="small" value={form.theme} onValueChange={(v) => set("theme", v as Theme)}>
                  <Select.Trigger><Select.Value /></Select.Trigger>
                  <Select.Content>{Object.entries(THEMES).map(([k, v]) => <Select.Item key={k} value={k}>{v}</Select.Item>)}</Select.Content>
                </Select>
              </div>
            </div>
            <Text size="xsmall" className="text-ui-fg-muted">The code must already exist in Promotions; the popup only shows it and lets the shopper copy it.</Text>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="p-cta">Button text (optional)</Label>
                <Input id="p-cta" size="small" value={form.cta_label ?? ""} onChange={(e) => set("cta_label", e.target.value)} placeholder="Shop best sellers" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-url">Button goes to</Label>
                <Input id="p-url" size="small" value={form.cta_url ?? ""} onChange={(e) => set("cta_url", e.target.value)} placeholder="/store" />
              </div>
            </div>
          </div>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>When it shows</Label>
                <Select size="small" value={form.trigger} onValueChange={(v) => set("trigger", v as Trigger)}>
                  <Select.Trigger><Select.Value /></Select.Trigger>
                  <Select.Content>{Object.entries(TRIGGERS).map(([k, v]) => <Select.Item key={k} value={k}>{v}</Select.Item>)}</Select.Content>
                </Select>
              </div>
              {form.trigger === "delay" && (
                <div className="space-y-1.5">
                  <Label htmlFor="p-delay">Wait (seconds)</Label>
                  <Input id="p-delay" type="number" min={0} size="small" value={form.delay_seconds} onChange={(e) => set("delay_seconds", Number(e.target.value))} />
                </div>
              )}
              {form.trigger !== "after_order" && (
                <div className="space-y-1.5">
                  <Label>On which pages</Label>
                  <Select size="small" value={form.page} onValueChange={(v) => set("page", v as Page)}>
                    <Select.Trigger><Select.Value /></Select.Trigger>
                    <Select.Content>{Object.entries(PAGES).map(([k, v]) => <Select.Item key={k} value={k}>{v}</Select.Item>)}</Select.Content>
                  </Select>
                </div>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="p-freq">Show again after (days)</Label>
                <Input id="p-freq" type="number" min={0} size="small" value={form.frequency_days} onChange={(e) => set("frequency_days", Number(e.target.value))} />
              </div>
            </div>
            {form.trigger === "delay" && form.delay_seconds < 20 && <Text size="xsmall" className="text-ui-fg-muted">Under 20 seconds interrupts people who have only just arrived. 30 or more works better.</Text>}
            {form.trigger === "exit_intent" && <Text size="xsmall" className="text-ui-fg-muted">On a computer this is the mouse heading for the tab bar. Phones have no such signal, so there it shows when the visitor scrolls back up after reading half the page.</Text>}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="p-start">Starts (optional)</Label>
                <Input id="p-start" type="datetime-local" size="small" value={form.starts_at} onChange={(e) => set("starts_at", e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-end">Ends (optional)</Label>
                <Input id="p-end" type="datetime-local" size="small" value={form.ends_at} onChange={(e) => set("ends_at", e.target.value)} />
              </div>
            </div>
            {badDates && <Text size="small" className="text-ui-fg-error">The end time must be after the start time.</Text>}
            <div className="space-y-1.5">
              <Label>Picture (optional)</Label>
              {form.image ? (
                <div className="relative w-40 overflow-hidden rounded-md border">
                  <img src={form.image} alt="" className="aspect-square w-full object-cover" />
                  <Button size="small" variant="secondary" className="absolute right-2 top-2" onClick={() => set("image", null)}><Trash /></Button>
                </div>
              ) : (
                <label className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-md border border-dashed px-3 py-4 text-center hover:bg-ui-bg-subtle">
                  <Text size="small" weight="plus">{uploading ? "Uploading…" : "Choose an image"}</Text>
                  <Text size="xsmall" className="text-ui-fg-muted">Square, about 600 x 600 px.</Text>
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => upload(e.target.files?.[0])} />
                </label>
              )}
            </div>
            <div className="flex items-center gap-3">
              <Switch id="p-active" checked={form.active} onCheckedChange={(on) => set("active", on)} />
              <Label htmlFor="p-active">Switched on</Label>
            </div>
          </div>
          <div className="flex gap-2 md:col-span-2">
            <Button size="small" isLoading={save.isPending} disabled={!form.name.trim() || !form.headline.trim() || badDates || uploading} onClick={() => save.mutate(form)}>Save popup</Button>
            <Button size="small" variant="secondary" onClick={() => setForm(null)}>Cancel</Button>
          </div>
        </div>
      )}

      {!isLoading && !popups.length && !form && <Text size="small" className="px-6 py-10 text-center text-ui-fg-muted">No popups yet.</Text>}

      {popups.map((p) => {
        const s = state(p)
        return (
          <div key={p.id} className="flex flex-wrap items-center gap-4 px-6 py-4">
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Text size="small" weight="plus">{p.name}</Text>
                <Badge size="2xsmall" color={s.color}>{s.label}</Badge>
              </div>
              <Text size="small">{p.headline}{p.code ? ` · code ${p.code}` : ""}</Text>
              <Text size="xsmall" className="text-ui-fg-muted">
                {TRIGGERS[p.trigger]}{p.trigger === "delay" ? ` (${p.delay_seconds}s)` : ""}{p.trigger !== "after_order" ? ` · ${PAGES[(p.pages?.[0] as Page) || "all"]}` : ""} · again after {p.frequency_days} days
              </Text>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Switch checked={p.active} onCheckedChange={() => toggle.mutate(p)} aria-label={`${p.name}: switched on`} />
              <Button size="small" variant="secondary" onClick={() => setForm(edit(p))}>Edit</Button>
              <Button size="small" variant="transparent" aria-label={`Delete ${p.name}`} onClick={async () => {
                if (await prompt({ title: "Delete this popup?", description: `"${p.name}" will stop showing in the shop.`, confirmText: "Delete" })) remove.mutate(p.id)
              }}><Trash /></Button>
            </div>
          </div>
        )
      })}
    </Container>
  )
}

export const config = defineRouteConfig({ label: "Popups", icon: ChatBubbleLeftRight })
export default PopupsPage
