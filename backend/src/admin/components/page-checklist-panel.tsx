import { Button, Input, Label, Text, Textarea, toast } from "@medusajs/ui"
import { useMutation, useQuery } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import { CHECKLIST, isDone, progress } from "../lib/page-checklist"
import { T, useLang, useT } from "../lib/lang"
import { sdk } from "../lib/sdk"

/**
 * Step 2 of adding a product (Inventory page only): "Make this page complete". The product is already saved and live; this lists the page
 * details that are still empty, with a box for each, so the page is full on the first day. What the pasted description already sorted into
 * the right places is counted and not asked for again. Everything can be skipped; the same boxes are on the product's own page later.
 */
export function PageChecklistPanel({ productId, title, onDone }: { productId: string; title: string; onDone: () => void }) {
  const t = useT()
  const lang = useLang()
  const meta = useQuery({
    queryKey: ["kc-page-checklist", productId],
    queryFn: () => sdk.admin.product.retrieve(productId, { fields: "id,description,metadata" } as any),
    staleTime: 0,
    gcTime: 0,
  })
  const [values, setValues] = useState<Record<string, string>>({})
  const stored = ((meta.data?.product as any)?.metadata || {}) as Record<string, unknown>
  const storedAbout = String((meta.data?.product as any)?.description || "")
  const before = progress(stored, storedAbout)
  useEffect(() => { setValues({}) }, [productId])

  // what the owner has typed counts at once, so the progress moves as they go
  const typed = { ...stored, ...Object.fromEntries(Object.entries(values).filter(([k, v]) => k !== "description" && v.trim())) }
  const now = progress(typed, values.description?.trim() ? values.description : storedAbout)

  const save = useMutation({
    mutationFn: () => {
      const patch: Record<string, string> = {}
      for (const [k, v] of Object.entries(values)) if (k !== "description" && v.trim()) patch[k] = v.trim()
      const about = (values.description || "").trim()
      // Medusa merges metadata, so only what was typed is sent and nothing already saved is touched
      const body: Record<string, unknown> = {}
      if (Object.keys(patch).length) body.metadata = patch
      if (about) body.description = about
      return Object.keys(body).length ? sdk.admin.product.update(productId, body) : Promise.resolve(null)
    },
    onSuccess: () => {
      toast.success(t("Page details saved", "পেজের তথ্য সেভ হয়েছে"), { description: t(`${now.done} of ${now.total} filled in for ${title}`, `${title}: ${now.total}টির মধ্যে ${now.done}টি পূরণ হয়েছে`) })
      onDone()
    },
    onError: (e: any) => toast.error(t("Not saved", "সেভ হয়নি"), { description: e.message }),
  })

  const missing = CHECKLIST.filter((i) => !isDone(i, stored, storedAbout))
  return (
    <>
      <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-6">
        <div className="space-y-1">
          <Text weight="plus"><T en="Added" bn="যোগ হয়েছে" />: {title}</Text>
          <Text size="small" className="text-ui-fg-subtle"><T en="It is on the website now. Fill in what you know to make its page complete; skip anything you do not have." bn="পণ্যটি এখন ওয়েবসাইটে আছে। যা জানেন তা লিখে পেজটি সম্পূর্ণ করুন; যা নেই তা বাদ দিন।" /></Text>
        </div>
        <div>
          <div className="mb-1 flex items-center justify-between">
            <Text size="small" weight="plus"><T en="Page complete" bn="পেজ সম্পূর্ণ" /></Text>
            <Text size="small" className="tabular-nums text-ui-fg-subtle" data-testid="checklist-progress">{now.done} / {now.total}</Text>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-ui-bg-subtle" role="progressbar" aria-valuemin={0} aria-valuemax={now.total} aria-valuenow={now.done}>
            <div className="h-full rounded-full bg-ui-tag-green-icon transition-[width] duration-300" style={{ width: `${(now.done / now.total) * 100}%` }} />
          </div>
          {before.done > 0 && (
            <Text size="xsmall" className="mt-1.5 text-ui-fg-muted">
              <T en={`Already filled in: ${CHECKLIST.filter((i) => isDone(i, stored, storedAbout)).map((i) => i.en).join(", ")}.`} bn={`আগেই পূরণ হয়েছে: ${CHECKLIST.filter((i) => isDone(i, stored, storedAbout)).map((i) => i.bn).join(", ")}।`} />
            </Text>
          )}
        </div>
        {meta.isLoading ? <Text size="small" className="text-ui-fg-subtle"><T en="Loading…" bn="লোড হচ্ছে…" /></Text> : missing.length === 0 ? (
          <Text size="small" className="text-ui-fg-subtle"><T en="Every detail is filled in. Nothing more to do." bn="সব তথ্য পূরণ হয়ে গেছে।" /></Text>
        ) : (
          <div className="grid gap-3">
            {missing.map((i) => (
              <div key={i.key} className="space-y-1">
                <Label htmlFor={`cl-${i.key}`} size="small">{lang === "bn" ? i.bn : i.en} <span className="text-ui-fg-muted">· {lang === "bn" ? i.hint.bn : i.hint.en}</span></Label>
                {i.area
                  ? <Textarea id={`cl-${i.key}`} rows={3} maxLength={4000} placeholder={i.example} value={values[i.key] || ""} onChange={(e) => setValues((v) => ({ ...v, [i.key]: e.target.value }))} />
                  : <Input id={`cl-${i.key}`} size="small" maxLength={120} placeholder={i.example} value={values[i.key] || ""} onChange={(e) => setValues((v) => ({ ...v, [i.key]: e.target.value }))} />}
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="flex items-center justify-end gap-2 border-t p-4">
        <Button variant="secondary" onClick={onDone}><T en="Skip for now" bn="এখন থাক" /></Button>
        <Button isLoading={save.isPending} disabled={meta.isLoading} onClick={() => save.mutate()}><T en="Save details" bn="তথ্য সেভ করুন" /></Button>
      </div>
    </>
  )
}
