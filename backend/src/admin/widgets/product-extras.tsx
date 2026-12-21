import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminProduct, DetailWidgetProps } from "@medusajs/framework/types"
import { Plus, Trash } from "@medusajs/icons"
import { Button, Container, Heading, Input, Label, Switch, Text, Textarea, toast } from "@medusajs/ui"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { progress } from "../lib/page-checklist"
import { sdk } from "../lib/sdk"

type Video = { url: string; title?: string }
type Qa = { q: string; a: string }
const MAX_QA = 10
const TEXT_FIELDS = [
  { key: "kc_highlights", label: "Key benefits (one per line)", area: true, hint: "Shown as ticks under the price. Optional: write a line as \"Title | one sentence\" to put a sentence on the big benefit cards" },
  { key: "kc_who", label: "Who can use it", area: true, hint: "Shown as its own part of the product page" },
  { key: "kc_how_to_use", label: "How to use / dosage", area: true },
  { key: "kc_ingredients", label: "Ingredients (one per line)", area: true, hint: "Optional: write a line as \"Name: what it does\" to show a two-column row" },
  { key: "kc_warnings", label: "Warnings", area: true },
] as const
const SHORT_FIELDS = [
  { key: "kc_origin", label: "Country of origin", placeholder: "USA" },
  { key: "kc_importer", label: "Importer", placeholder: "KeenCares Ltd., Dhaka" },
  { key: "kc_net_qty", label: "Net quantity", placeholder: "180 capsules" },
  { key: "kc_mrp", label: "MRP (৳)", placeholder: "3200" },
  { key: "kc_batch", label: "Batch no.", placeholder: "B2409" },
  { key: "kc_expiry", label: "Expiry (YYYY-MM)", placeholder: "2028-03" },
  { key: "kc_refill_days", label: "Lasts about (days)", placeholder: "90", hint: "Used for refill reminder SMS" },
] as const

/** One fold-out group of the card, so the page is not one long wall of boxes. */
const Fold = ({ title, note, open, children }: { title: string; note?: string; open?: boolean; children: React.ReactNode }) => (
  <details open={open} className="group px-6 py-4 [&_summary::-webkit-details-marker]:hidden">
    <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
      <span className="txt-compact-medium-plus">{title}</span>
      <span className="flex items-center gap-2 text-ui-fg-muted">
        {note && <Text size="xsmall">{note}</Text>}
        <span aria-hidden className="transition-transform group-open:rotate-90">›</span>
      </span>
    </summary>
    <div className="mt-4">{children}</div>
  </details>
)

/** Product page extras: facts, benefits, videos and the restricted-medicine switch — stored in product metadata. */
const ProductExtras = ({ data: product }: DetailWidgetProps<AdminProduct>) => {
  const qc = useQueryClient()
  const m = (product.metadata || {}) as Record<string, any>
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries([...TEXT_FIELDS, ...SHORT_FIELDS].map((f) => [f.key, m[f.key] != null ? String(m[f.key]) : ""]))
  )
  const [videos, setVideos] = useState<Video[]>(() => (Array.isArray(m.kc_videos) ? m.kc_videos : []))
  const [faq, setFaq] = useState<Qa[]>(() => (Array.isArray(m.kc_faq) ? m.kc_faq.map((x: any) => ({ q: String(x?.q ?? ""), a: String(x?.a ?? "") })) : []))
  const [restricted, setRestricted] = useState<boolean>(m.kc_restricted === true || m.kc_restricted === "true")
  // ads: "auto" = sensitive when restricted or in Sexual Wellness (storefront lib/tracking/item.ts isSensitive, backend lib/ad-events.ts)
  const [adSensitive, setAdSensitive] = useState<"auto" | "yes" | "no">(m.kc_ad_sensitive === true || m.kc_ad_sensitive === "true" ? "yes" : m.kc_ad_sensitive === false || m.kc_ad_sensitive === "false" ? "no" : "auto")

  const save = useMutation({
    mutationFn: () => {
      const clean: Record<string, any> = {}
      for (const [k, v] of Object.entries(values)) clean[k] = v.trim() || null
      clean.kc_videos = videos.filter((v) => v.url.trim()).map((v) => ({ url: v.url.trim(), title: v.title?.trim() || "" }))
      clean.kc_faq = faq.filter((x) => x.q.trim() && x.a.trim()).map((x) => ({ q: x.q.trim(), a: x.a.trim() }))
      clean.kc_restricted = restricted
      clean.kc_ad_sensitive = adSensitive === "yes" ? true : adSensitive === "no" ? false : null
      return sdk.admin.product.update(product.id, { metadata: { ...m, ...clean } })
    },
    onSuccess: () => { toast.success("Product page details saved"); qc.invalidateQueries({ queryKey: ["products"] }) },
    onError: (e: any) => toast.error(e.message),
  })
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setValues((s) => ({ ...s, [k]: e.target.value }))

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between px-6 py-4">
        <div>
          <Heading level="h2">Product page details</Heading>
          <Text size="small" className="text-ui-fg-subtle">Facts, benefits, questions and videos shown on the shop's product page.</Text>
          <Text size="xsmall" className="tabular-nums text-ui-fg-muted" data-testid="page-progress">{(() => { const p = progress(values, product.description); return `${p.done} of ${p.total} page details filled in${p.missing.length ? `. Missing: ${p.missing.map((i) => i.en).join(", ")}` : ""}` })()}</Text>
        </div>
        <Button size="small" isLoading={save.isPending} onClick={() => save.mutate()}>Save</Button>
      </div>

      <Fold title="What the page says" note="Who, how to use, ingredients, warnings" open>
        <div className="flex flex-col gap-4">
        {TEXT_FIELDS.map((f) => (
          <div key={f.key} className="flex flex-col gap-1">
            <Label size="small" htmlFor={f.key}>{f.label}</Label>
            <Textarea id={f.key} rows={3} value={values[f.key]} onChange={set(f.key)} />
            {"hint" in f && <Text size="xsmall" className="text-ui-fg-muted">{f.hint}</Text>}
          </div>
        ))}
        </div>
      </Fold>
      <Fold title="Facts and numbers" note="Origin, MRP, batch, expiry">
        <div className="grid grid-cols-2 gap-4">
        {SHORT_FIELDS.map((f) => (
          <div key={f.key} className="flex flex-col gap-1">
            <Label size="small" htmlFor={f.key}>{f.label}</Label>
            <Input id={f.key} size="small" placeholder={f.placeholder} value={values[f.key]} onChange={set(f.key)} />
            {"hint" in f && <Text size="xsmall" className="text-ui-fg-muted">{f.hint}</Text>}
          </div>
        ))}
        </div>
      </Fold>
      <Fold title="Questions and answers" note={faq.length ? `${faq.length} written` : "none yet"}>
        <div className="flex flex-col gap-3">
        <div>
          <Label size="small">Questions and answers</Label>
          <Text size="xsmall" className="text-ui-fg-muted">
            Shown under "Questions about this product", before the standard ones. Write only what is special to this product (is it vegan? can children take it? how is it different from the 60 ml?). Is it original, the price, cash on delivery, delivery time, how to use it, its expiry and returns are answered for you.
          </Text>
        </div>
        {faq.map((x, i) => (
          <div key={i} className="flex gap-2">
            <div className="flex flex-1 flex-col gap-2">
              <Input size="small" placeholder="Question, for example: Can I take it with other vitamins?" value={x.q}
                onChange={(e) => setFaq((s) => s.map((y, j) => (j === i ? { ...y, q: e.target.value } : y)))} />
              <Textarea rows={2} placeholder="Answer" value={x.a}
                onChange={(e) => setFaq((s) => s.map((y, j) => (j === i ? { ...y, a: e.target.value } : y)))} />
            </div>
            <Button size="small" variant="transparent" aria-label="Remove this question" onClick={() => setFaq((s) => s.filter((_, j) => j !== i))}><Trash /></Button>
          </div>
        ))}
        {faq.length < MAX_QA && (
          <Button size="small" variant="secondary" className="self-start" onClick={() => setFaq((s) => [...s, { q: "", a: "" }])}>
            <Plus /> Add a question
          </Button>
        )}
        </div>
      </Fold>
      <Fold title="Videos" note={videos.length ? `${videos.length} added` : "none yet"}>
        <div className="flex flex-col gap-3">
        <div>
          <Label size="small">Videos</Label>
          <Text size="xsmall" className="text-ui-fg-muted">YouTube / YouTube Shorts / Facebook links or a direct .mp4 URL. Shown in the gallery and the "Watch" carousel.</Text>
        </div>
        {videos.map((v, i) => (
          <div key={i} className="flex gap-2">
            <Input size="small" className="flex-[2]" placeholder="https://youtube.com/shorts/…" value={v.url}
              onChange={(e) => setVideos((s) => s.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} />
            <Input size="small" className="flex-1" placeholder="Title (optional)" value={v.title || ""}
              onChange={(e) => setVideos((s) => s.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} />
            <Button size="small" variant="transparent" onClick={() => setVideos((s) => s.filter((_, j) => j !== i))}><Trash /></Button>
          </div>
        ))}
        <Button size="small" variant="secondary" className="self-start" onClick={() => setVideos((s) => [...s, { url: "", title: "" }])}>
          <Plus /> Add video
        </Button>
        </div>
      </Fold>
      <div className="flex items-center justify-between px-6 py-4">
        <div>
          <Label size="small">Prescription / restricted medicine</Label>
          <Text size="xsmall" className="text-ui-fg-muted">Hides "Add to cart" and blocks online ordering; customers are asked to contact you instead.</Text>
        </div>
        <Switch checked={restricted} onCheckedChange={setRestricted} />
      </div>
      <div className="flex items-center justify-between gap-4 px-6 py-4">
        <div>
          <Label size="small" htmlFor="kc-ad-sensitive">Name it to ad platforms?</Label>
          <Text size="xsmall" className="text-ui-fg-muted">Facebook and Google refuse ads that reveal a health condition or an intimate product. A sensitive product is sent to them as "Product" with no name or category. Automatic: sensitive when it is restricted or in Sexual Wellness.</Text>
        </div>
        <select id="kc-ad-sensitive" value={adSensitive} onChange={(e) => setAdSensitive(e.target.value as "auto" | "yes" | "no")} className="txt-compact-small h-9 shrink-0 rounded-md border border-ui-border-base bg-ui-bg-field px-2">
          <option value="auto">Automatic</option>
          <option value="yes">Sensitive: never name it</option>
          <option value="no">Fine to name</option>
        </select>
      </div>
    </Container>
  )
}

export const config = defineWidgetConfig({ zone: "product.details.after" })
export default ProductExtras
