import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminProduct, DetailWidgetProps } from "@medusajs/framework/types"
import { Plus, Trash } from "@medusajs/icons"
import { Button, Container, Heading, Input, Label, Switch, Text, Textarea, toast } from "@medusajs/ui"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { sdk } from "../lib/sdk"

type Video = { url: string; title?: string }
const TEXT_FIELDS = [
  { key: "kc_highlights", label: "Key benefits (one per line)", area: true, hint: "Shown as ticks under the price" },
  { key: "kc_how_to_use", label: "How to use / dosage", area: true },
  { key: "kc_ingredients", label: "Ingredients", area: true },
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

/** Product page extras: facts, benefits, videos and the restricted-medicine switch — stored in product metadata. */
const ProductExtras = ({ data: product }: DetailWidgetProps<AdminProduct>) => {
  const qc = useQueryClient()
  const m = (product.metadata || {}) as Record<string, any>
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries([...TEXT_FIELDS, ...SHORT_FIELDS].map((f) => [f.key, m[f.key] != null ? String(m[f.key]) : ""]))
  )
  const [videos, setVideos] = useState<Video[]>(() => (Array.isArray(m.kc_videos) ? m.kc_videos : []))
  const [restricted, setRestricted] = useState<boolean>(m.kc_restricted === true || m.kc_restricted === "true")

  const save = useMutation({
    mutationFn: () => {
      const clean: Record<string, any> = {}
      for (const [k, v] of Object.entries(values)) clean[k] = v.trim() || null
      clean.kc_videos = videos.filter((v) => v.url.trim()).map((v) => ({ url: v.url.trim(), title: v.title?.trim() || "" }))
      clean.kc_restricted = restricted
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
          <Text size="small" className="text-ui-fg-subtle">Facts, benefits and videos shown on the shop's product page.</Text>
        </div>
        <Button size="small" isLoading={save.isPending} onClick={() => save.mutate()}>Save</Button>
      </div>

      <div className="grid grid-cols-2 gap-4 px-6 py-4">
        {SHORT_FIELDS.map((f) => (
          <div key={f.key} className="flex flex-col gap-1">
            <Label size="small" htmlFor={f.key}>{f.label}</Label>
            <Input id={f.key} size="small" placeholder={f.placeholder} value={values[f.key]} onChange={set(f.key)} />
            {"hint" in f && <Text size="xsmall" className="text-ui-fg-muted">{f.hint}</Text>}
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-4 px-6 py-4">
        {TEXT_FIELDS.map((f) => (
          <div key={f.key} className="flex flex-col gap-1">
            <Label size="small" htmlFor={f.key}>{f.label}</Label>
            <Textarea id={f.key} rows={3} value={values[f.key]} onChange={set(f.key)} />
            {"hint" in f && <Text size="xsmall" className="text-ui-fg-muted">{f.hint}</Text>}
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-3 px-6 py-4">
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

      <div className="flex items-center justify-between px-6 py-4">
        <div>
          <Label size="small">Prescription / restricted medicine</Label>
          <Text size="xsmall" className="text-ui-fg-muted">Hides "Add to cart" and blocks online ordering; customers are asked to contact you instead.</Text>
        </div>
        <Switch checked={restricted} onCheckedChange={setRestricted} />
      </div>
    </Container>
  )
}

export const config = defineWidgetConfig({ zone: "product.details.after" })
export default ProductExtras
