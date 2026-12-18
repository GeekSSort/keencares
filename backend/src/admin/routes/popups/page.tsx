import { defineRouteConfig } from "@medusajs/admin-sdk"
import { CheckCircle, Clock, ExclamationCircle, InformationCircleSolid, Sparkles, Trash, XCircle } from "@medusajs/icons"
import { Badge, Button, Container, Input, Label, Select, Switch, Text, Textarea, toast, usePrompt } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Link } from "react-router-dom"
import { Empty, LoadError, RowsSkeleton } from "../../components/kc"
import { Callout, Hero, IconChip, StatCard, Steps } from "../../components/visual"
import { uploadImage } from "../../lib/blog"
import { T } from "../../lib/lang"
import { sdk } from "../../lib/sdk"
import { usePhoneStep } from "../../lib/phone-step"
import { numberBox } from "../../lib/number-box.js"

const TRIGGERS = { delay: "After a wait on the page", exit_intent: "When the visitor is about to leave", after_order: "On the thank-you page after an order" } as const
const PAGES = { all: "Every page", home: "Home page", product: "Product pages", category: "Category and shop pages", blog: "Blog" } as const
const THEMES = { green: "Green", lime: "Lime", ink: "Black", white: "White" } as const
const PICTURE = { top: "Above the text", side: "Beside the text (computers)" } as const
const ALIGN = { left: "Left", center: "Centred" } as const
const BUTTON = { filled: "Filled", outline: "Outline" } as const
type Style = { picture: keyof typeof PICTURE; align: keyof typeof ALIGN; button: keyof typeof BUTTON }
const STYLE: Style = { picture: "top", align: "left", button: "filled" }
// the shop's colours for each block, for the preview only
const LOOK = {
  green: { bg: "#00873F", fg: "#FFFFFF", cta: "#BDEB3B", ctaFg: "#10201A" },
  lime: { bg: "#BDEB3B", fg: "#10201A", cta: "#10201A", ctaFg: "#FFFFFF" },
  ink: { bg: "#10201A", fg: "#FFFFFF", cta: "#BDEB3B", ctaFg: "#10201A" },
  white: { bg: "#FFFFFF", fg: "#10201A", cta: "#00873F", ctaFg: "#FFFFFF" },
} as const
type Trigger = keyof typeof TRIGGERS
type Page = keyof typeof PAGES
type Theme = keyof typeof THEMES

type Popup = {
  id: string; name: string; active: boolean; trigger: Trigger; delay_seconds: number; pages: Page[] | null; frequency_days: number
  headline: string; body: string | null; image: string | null; code: string | null; cta_label: string | null; cta_url: string | null
  theme: string; style: Partial<Style> | null; starts_at: string | null; ends_at: string | null
}
type Form = Omit<Popup, "id" | "starts_at" | "ends_at" | "pages" | "theme" | "style"> & { id?: string; starts_at: string; ends_at: string; page: Page; theme: Theme } & Style

// 30 seconds: long enough that the visitor is reading, not just arriving
const EMPTY: Form = {
  name: "", active: false, trigger: "delay", delay_seconds: 30, page: "all", frequency_days: 7,
  headline: "", body: "", image: null, code: "", cta_label: "", cta_url: "", theme: "green", starts_at: "", ends_at: "", ...STYLE,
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

const tap = "outline-hidden transition-[background-color,transform,box-shadow] duration-150 focus-visible:shadow-borders-focus active:scale-[0.98]"
const choice = (on: boolean) => `rounded-xl px-4 py-3 text-left ${tap} ${on ? "bg-ui-bg-highlight shadow-[0_0_0_2px_#00873F]" : "bg-ui-bg-subtle hover:bg-ui-bg-subtle-hover"}`
const chip = (on: boolean) => `txt-compact-small-plus h-9 rounded-full px-4 ${tap} ${on ? "bg-[#10201A] text-white" : "bg-ui-bg-subtle text-ui-fg-base hover:bg-ui-bg-subtle-hover"}`
const Pick = ({ label, value, options, onChange }: { label: string; value: string; options: Record<string, string>; onChange: (v: string) => void }) => (
  <div className="w-44 space-y-1.5">
    <Label>{label}</Label>
    <Select size="small" value={value} onValueChange={onChange}>
      <Select.Trigger><Select.Value /></Select.Trigger>
      <Select.Content>{Object.entries(options).map(([k, v]) => <Select.Item key={k} value={k}>{v}</Select.Item>)}</Select.Content>
    </Select>
  </div>
)

/** The popup as shoppers on a computer will see it, drawn from the form as it is typed. */
const Preview = ({ f }: { f: Form }) => {
  const c = LOOK[f.theme]
  const side = f.picture === "side" && !!f.image
  return (
    <div className="rounded-lg bg-[#0A110D]/50 p-6">
      <div className={`mx-auto overflow-hidden rounded-[28px] border-2 border-[#10201A] shadow-[6px_6px_0_#10201A] ${side ? "flex max-w-[640px]" : "max-w-[440px]"}`} style={{ background: c.bg, color: c.fg }}>
        {f.image && <img src={f.image} alt="" className={`border-[#10201A] object-cover ${side ? "w-2/5 border-r-2" : "max-h-[200px] w-full border-b-2"}`} />}
        <div className={`min-w-0 flex-1 p-6 ${f.align === "center" ? "text-center" : ""}`}>
          <p className="text-[32px] font-black leading-none tracking-tight">{f.headline || "Your headline"}</p>
          {f.body && <p className="mt-3 text-[14px] font-medium leading-relaxed">{f.body}</p>}
          {f.code && (
            <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border-2 border-dashed border-current px-4 py-2 text-left">
              <span>
                <span className="block text-[11px] font-bold uppercase tracking-widest">Your code</span>
                <span className="block text-[20px] font-black tracking-wider">{f.code.toUpperCase()}</span>
              </span>
              <span className="rounded-full border-2 border-current px-3 py-0.5 text-[13px] font-bold">Copy</span>
            </div>
          )}
          <div className="mt-4 flex h-11 items-center justify-center rounded-full border-2 px-6 text-[15px] font-black"
            style={f.button === "outline" ? { borderColor: "currentColor" } : { background: c.cta, color: c.ctaFg, borderColor: "#10201A" }}>{f.cta_label || "Shop now"}</div>
          <p className="mt-3 text-[14px] font-bold underline underline-offset-4">No thanks</p>
        </div>
      </div>
    </div>
  )
}

const PopupsPage = () => {
  const qc = useQueryClient()
  const prompt = usePrompt()
  const [form, setForm] = useState<Form | null>(null)
  usePhoneStep(!!form, form && "id" in form && form.id ? "Edit popup" : "New popup", () => setForm(null))
  const [uploading, setUploading] = useState(false)
  const [more, setMore] = useState(false) // button, picture, pages, dates: all have sensible answers already
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => (f ? { ...f, [k]: v } : f))

  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ["kc-popups"], queryFn: () => sdk.client.fetch<{ popups: Popup[] }>("/admin/kc/popups") })
  const done = (msg: string) => { qc.invalidateQueries({ queryKey: ["kc-popups"] }); toast.success(msg) }
  const save = useMutation({
    // only the fields the API knows: it rejects extras such as created_at, which come along when editing
    mutationFn: (f: Form) =>
      sdk.client.fetch(f.id ? `/admin/kc/popups/${f.id}` : "/admin/kc/popups", {
        method: "POST",
        body: {
          name: f.name, active: f.active, trigger: f.trigger, pages: [f.page], delay_seconds: Number(f.delay_seconds) || 0, frequency_days: Number(f.frequency_days) || 0,
          headline: f.headline, body: f.body, image: f.image, code: f.code, cta_label: f.cta_label, cta_url: f.cta_url, theme: f.theme,
          style: { picture: f.picture, align: f.align, button: f.button }, starts_at: toIso(f.starts_at), ends_at: toIso(f.ends_at),
        },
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

  // the shop's discount codes that are switched on, to pick from
  const promos = useQuery({ queryKey: ["kc-discounts"], queryFn: () => sdk.client.fetch<{ promotions: { code: string; status: string }[] }>("/admin/promotions", { query: { limit: 100, order: "-created_at", fields: "id,code,status,is_automatic,*application_method" } }), enabled: !!form })
  const codes = (promos.data?.promotions || []).filter((x) => x.status === "active").map((x) => x.code)
  const popups = data?.popups ?? []
  const badDates = !!form?.starts_at && !!form?.ends_at && new Date(form.ends_at) <= new Date(form.starts_at)
  const missing = !form ? "" : !form.headline.trim() ? "Type what the popup says" : badDates ? "Check the dates" : ""
  const edit = (p: Popup): Form => ({
    ...p, ...STYLE, ...(p.style || {}), page: (p.pages?.[0] as Page) || "all", theme: (p.theme in THEMES ? p.theme : "green") as Theme,
    body: p.body ?? "", code: p.code ?? "", cta_label: p.cta_label ?? "", cta_url: p.cta_url ?? "", starts_at: toLocal(p.starts_at), ends_at: toLocal(p.ends_at),
  })

  return (
    <Container className="divide-y p-0">
      <Hero icon={<Sparkles />} title="Popups" hint="A small offer that pops up for shoppers. They see one per visit at most, and never while paying.">
        {!form && <Button size="small" variant="secondary" data-kc-fab onClick={() => { setMore(false); setForm(EMPTY) }}>Add popup</Button>}
      </Hero>
      {!form && !!popups.length && (
        <div className="grid grid-cols-3 gap-3 px-6 pb-4 max-md:px-4">
          <StatCard tone="green" icon={<CheckCircle />} label="Live" value={popups.filter((p) => state(p).label === "Live").length} hint="showing to shoppers now" />
          <StatCard tone="orange" icon={<Clock />} label="Scheduled" value={popups.filter((p) => state(p).label === "Scheduled").length} hint="start on their own" />
          <StatCard tone="grey" icon={<XCircle />} label="Off or ended" value={popups.filter((p) => ["Off", "Ended"].includes(state(p).label)).length} hint="not showing" />
        </div>
      )}

      {form && (
        <div className="grid items-start gap-6 px-6 py-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,460px)]">
          <div className="space-y-7">
                        <Steps items={[
              { title: <T en="What does it say?" bn="কী লেখা থাকবে?" />, body: (
                <div className="space-y-3">
              <Input id="p-headline" aria-label="Headline" className="max-w-[520px]" value={form.headline} onChange={(e) => set("headline", e.target.value)} placeholder="৳100 off your first order" />
              <Textarea id="p-body" aria-label="A line or two under the headline (optional)" rows={2} className="max-w-[520px]" value={form.body ?? ""} onChange={(e) => set("body", e.target.value)} placeholder="A line or two more, if you want. Cash on delivery works too." />
            
                </div>
              ) },
              { title: <T en="Give a discount code?" bn="ডিসকাউন্ট কোড দেবেন?" />, body: (
                <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                <button type="button" aria-pressed={!form.code} onClick={() => set("code", "")} className={chip(!form.code)}>No code</button>
                {codes.map((c) => <button key={c} type="button" aria-pressed={form.code === c} onClick={() => set("code", c)} className={`font-mono ${chip(form.code === c)}`}>{c}</button>)}
                {!!form.code && !codes.includes(form.code) && <button type="button" aria-pressed className={`font-mono ${chip(true)}`}>{form.code}</button>}
              </div>
              <Text size="xsmall" className="text-ui-fg-muted">{codes.length ? "These are your codes that are switched on." : "You have no discount codes yet."} <Link to="/discounts" className="text-ui-fg-interactive">Make a new code</Link></Text>
            
                </div>
              ) },
              { title: <T en="When should it appear?" bn="কখন দেখাবে?" />, body: (
                <div className="space-y-3">
              <div role="radiogroup" aria-label="When the popup appears" className="grid gap-2 sm:grid-cols-3">
                {([["delay", "After a short wait", "While they are browsing"], ["exit_intent", "When they are leaving", "A last offer before they go"], ["after_order", "After they order", "On the thank-you page"]] as const).map(([key, title, hint]) => (
                  <button key={key} type="button" role="radio" aria-checked={form.trigger === key} onClick={() => set("trigger", key)} className={choice(form.trigger === key)}>
                    <span className="txt-compact-medium-plus block text-ui-fg-base">{title}</span><span className="txt-compact-small text-ui-fg-subtle">{hint}</span>
                  </button>
                ))}
              </div>
            
                </div>
              ) },
              { title: <T en="Choose a colour" bn="রঙ বাছুন" />, body: (
                <div className="space-y-3">
              <div role="radiogroup" aria-label="Colour" className="flex flex-wrap gap-2">
                {(Object.keys(THEMES) as Theme[]).map((k) => (
                  <button key={k} type="button" role="radio" aria-checked={form.theme === k} aria-label={THEMES[k]} onClick={() => set("theme", k)}
                    className={`h-11 w-11 rounded-full border border-ui-border-strong ${tap} ${form.theme === k ? "shadow-[0_0_0_2px_var(--bg-base),0_0_0_4px_#00873F]" : ""}`} style={{ background: LOOK[k].bg }} />
                ))}
              </div>
            
                </div>
              ) },
            ]} />

{/* everything else has a sensible answer already */}
            {!more ? (
              <Callout tone="blue" icon={<InformationCircleSolid />}>The button says "{form.cta_label || "Shop now"}" and opens the shop. <button type="button" className="text-ui-fg-interactive outline-hidden hover:underline focus-visible:underline" onClick={() => setMore(true)}>Change the button, add a picture, set dates or pages</button></Callout>
            ) : (
              <section className="space-y-4 rounded-2xl border border-ui-tag-blue-border bg-ui-tag-blue-bg p-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5"><Label htmlFor="p-cta">Words on the button</Label><Input id="p-cta" size="small" value={form.cta_label ?? ""} onChange={(e) => set("cta_label", e.target.value)} placeholder="Shop now" /></div>
                  <div className="space-y-1.5">
                    <Label>The button opens</Label>
                    <Select size="small" value={["/store", "/", "/bundles"].includes(form.cta_url || "/store") ? form.cta_url || "/store" : "other"} onValueChange={(v) => set("cta_url", v === "other" ? "/products/" : v)}>
                      <Select.Trigger><Select.Value /></Select.Trigger>
                      <Select.Content><Select.Item value="/store">All products</Select.Item><Select.Item value="/">The home page</Select.Item><Select.Item value="/bundles">Bundles</Select.Item><Select.Item value="other">Something else</Select.Item></Select.Content>
                    </Select>
                    {!["/store", "/", "/bundles", ""].includes(form.cta_url || "") && <Input size="small" aria-label="Address the button opens" value={form.cta_url ?? ""} onChange={(e) => set("cta_url", e.target.value)} placeholder="/products/vitamin-c-1000" />}
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  {form.trigger === "delay" && <div className="space-y-1.5"><Label htmlFor="p-delay">Wait this many seconds</Label><Input id="p-delay" min={0} size="small" value={form.delay_seconds} {...numberBox((e) => set("delay_seconds", Number(e.target.value)))} /></div>}
                  {form.trigger !== "after_order" && (
                    <div className="space-y-1.5">
                      <Label>Show it on</Label>
                      <Select size="small" value={form.page} onValueChange={(v) => set("page", v as Page)}>
                        <Select.Trigger><Select.Value /></Select.Trigger>
                        <Select.Content>{Object.entries(PAGES).map(([k, v]) => <Select.Item key={k} value={k}>{v}</Select.Item>)}</Select.Content>
                      </Select>
                    </div>
                  )}
                  <div className="space-y-1.5"><Label htmlFor="p-freq">After closing, stay away (days)</Label><Input id="p-freq" min={0} size="small" value={form.frequency_days} {...numberBox((e) => set("frequency_days", Number(e.target.value)))} /></div>
                </div>
                {form.trigger === "delay" && form.delay_seconds < 20 && <Callout tone="orange" icon={<ExclamationCircle />}>Under 20 seconds interrupts people who have only just arrived. 30 or more works better.</Callout>}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5"><Label htmlFor="p-start">Start showing on</Label><Input id="p-start" type="datetime-local" size="small" value={form.starts_at} onChange={(e) => set("starts_at", e.target.value)} /></div>
                  <div className="space-y-1.5"><Label htmlFor="p-end">Stop showing on</Label><Input id="p-end" type="datetime-local" size="small" value={form.ends_at} onChange={(e) => set("ends_at", e.target.value)} /></div>
                </div>
                {badDates && <Text size="small" className="text-ui-fg-error">The stop time must be after the start time.</Text>}
                <div className="flex flex-wrap items-end gap-4">
                  <div className="space-y-1.5">
                    <Label>Picture (optional)</Label>
                    {form.image ? (
                      <div className="relative w-28 overflow-hidden rounded-md border">
                        <img src={form.image} alt="" className="aspect-square w-full object-cover" />
                        <Button size="small" variant="secondary" className="absolute right-1 top-1" aria-label="Remove picture" onClick={() => set("image", null)}><Trash /></Button>
                      </div>
                    ) : (
                      <label className="flex h-28 w-28 cursor-pointer flex-col items-center justify-center gap-1 rounded-md border border-dashed border-ui-border-strong text-center transition-colors duration-200 focus-within:shadow-borders-focus hover:bg-ui-bg-base">
                        <Text size="small" weight="plus">{uploading ? "Uploading" : "Add a picture"}</Text>
                        <input type="file" accept="image/*" className="sr-only" onChange={(e) => upload(e.target.files?.[0])} />
                      </label>
                    )}
                  </div>
                  {form.image && <Pick label="Picture goes" value={form.picture} options={PICTURE} onChange={(v) => set("picture", v as Style["picture"])} />}
                  <Pick label="Text" value={form.align} options={ALIGN} onChange={(v) => set("align", v as Style["align"])} />
                  <Pick label="Button" value={form.button} options={BUTTON} onChange={(v) => set("button", v as Style["button"])} />
                </div>
              </section>
            )}

            <div className="flex flex-wrap items-center gap-3 border-t border-ui-border-base pt-4">
              <Button isLoading={save.isPending} disabled={!!missing || uploading} onClick={() => save.mutate({ ...form, name: form.name.trim() || form.headline.trim().slice(0, 60) })}><T en="Save popup" bn="সেভ" /></Button>
              <Button variant="secondary" onClick={() => setForm(null)}>Cancel</Button>
              <div className="flex items-center gap-2"><Switch id="p-active" checked={form.active} onCheckedChange={(on) => set("active", on)} /><Label htmlFor="p-active">{form.active ? "Showing in the shop" : "Hidden for now"}</Label></div>
              {missing && <Badge size="xsmall" color="orange">{missing}</Badge>}
            </div>
          </div>

          {/* what the shopper will see, updated as you type */}
          <div className="space-y-1.5 xl:sticky xl:top-3">
            <Text size="small" weight="plus">This is what shoppers see</Text>
            <Preview f={form} />
          </div>
        </div>
      )}

      {isError && <LoadError what="popups" onRetry={() => refetch()} />}
      {isLoading && <RowsSkeleton rows={3} />}
      {!isLoading && !isError && !popups.length && !form && (
        <Empty title="No popups yet" hint="Show a discount code to new visitors, or thank people after they order.">
          <Button size="small" variant="secondary" onClick={() => { setMore(false); setForm(EMPTY) }}>Add a popup</Button>
        </Empty>
      )}

      {popups.map((p) => {
        const s = state(p)
        return (
          <div key={p.id} className="flex flex-wrap items-center gap-4 px-6 py-4">
            <IconChip tone={s.color === "green" ? "green" : s.color === "orange" ? "orange" : s.color === "red" ? "red" : "grey"}><Sparkles /></IconChip>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Text size="small" weight="plus">{p.name}</Text>
                <Badge size="2xsmall" color={s.color}>{s.label}</Badge>
              </div>
              <Text size="small">{p.headline}{p.code ? ` · code ${p.code}` : ""}</Text>
              <Text size="xsmall" className="tabular-nums text-ui-fg-muted">
                {TRIGGERS[p.trigger]}{p.trigger === "delay" ? ` (${p.delay_seconds}s)` : ""}{p.trigger !== "after_order" ? ` · ${PAGES[(p.pages?.[0] as Page) || "all"]}` : ""} · again after {p.frequency_days} days
              </Text>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Switch checked={p.active} onCheckedChange={() => toggle.mutate(p)} aria-label={`${p.name}: switched on`} />
              <Button size="small" variant="secondary" onClick={() => { setMore(false); setForm(edit(p)); window.scrollTo({ top: 0 }) }}>Edit</Button>
              <Button size="small" variant="transparent" className="h-8 w-8 p-0" aria-label={`Delete ${p.name}`} onClick={async () => {
                if (await prompt({ title: "Delete this popup?", description: `"${p.name}" will stop showing in the shop.`, confirmText: "Delete" })) remove.mutate(p.id)
              }}><Trash /></Button>
            </div>
          </div>
        )
      })}
    </Container>
  )
}

export const config = defineRouteConfig({ label: "Popups", icon: Sparkles })
export default PopupsPage
