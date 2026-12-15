import { ArrowLongLeft, ArrowLongRight, Photo, Trash } from "@medusajs/icons"
import { Badge, Button, Input, Switch, Text, toast, usePrompt } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { uploadImage } from "../lib/blog"
import { useT } from "../lib/lang"
import { sdk } from "../lib/sdk"

type Slide = { id: string; title: string; image: string; image_mobile: string | null; link: string | null; placement: string; active: boolean; rank: number }
const MAX = 6
const SELECT = "h-8 w-full rounded-md border border-ui-border-base bg-ui-bg-field px-2 text-[13px] outline-none focus-visible:shadow-borders-focus"

/**
 * The easy way to fill the whole big slider at the top of the home page: up to six finished pictures, each added with one tap on
 * "Add a picture". No place to choose, no headline to type; where a tap goes is one drop-down. Saves banners of the place "hero".
 * (Admin > Banners keeps the full form, which can also edit these, for dates and the like.)
 */
export function HeroSlides() {
  const t = useT()
  const qc = useQueryClient()
  const prompt = usePrompt()
  const [busy, setBusy] = useState<string | null>(null)
  const { data } = useQuery({ queryKey: ["kc-banners"], queryFn: () => sdk.client.fetch<{ banners: Slide[] }>("/admin/kc/banners") })
  const cats = useQuery({ queryKey: ["kc-banner-cats"], queryFn: () => sdk.admin.productCategory.list({ limit: 100, fields: "id,name,handle,parent_category_id" } as any) })
  const categories = ((cats.data?.product_categories || []) as any[]).filter((c) => !c.parent_category_id).map((c) => ({ name: c.name as string, handle: c.handle as string }))
  const slides = (data?.banners ?? []).filter((b) => b.placement === "hero")
  const refresh = () => qc.invalidateQueries({ queryKey: ["kc-banners"] })
  const fail = (e: any) => toast.error(e?.message || t("Something went wrong", "কিছু ভুল হয়েছে"))

  const patch = (id: string, body: Record<string, unknown>) => sdk.client.fetch(`/admin/kc/banners/${id}`, { method: "POST", body })
  const change = useMutation({ mutationFn: ({ id, body }: { id: string; body: Record<string, unknown> }) => patch(id, body), onSuccess: refresh, onError: fail })
  const remove = useMutation({ mutationFn: (id: string) => sdk.client.fetch(`/admin/kc/banners/${id}`, { method: "DELETE" }), onSuccess: () => { refresh(); toast.success(t("Picture removed", "ছবি সরানো হয়েছে")) }, onError: fail })

  /** a picture chosen: upload it, then either make a new slide or change one */
  const pick = async (file: File | undefined, target: { id: string; field: "image" | "image_mobile" } | null) => {
    if (!file) return
    const key = target ? `${target.id}:${target.field}` : "new"
    setBusy(key)
    try {
      const url = await uploadImage(file)
      if (target) await patch(target.id, { [target.field]: url })
      else await sdk.client.fetch("/admin/kc/banners", { method: "POST", body: { title: `Slide ${slides.length + 1}`, image: url, link: null, placement: "hero", active: true, rank: slides.length + 1 } })
      refresh()
      toast.success(target ? t("Picture changed", "ছবি বদলানো হয়েছে") : t("Added. It shows on the shop within a minute.", "যোগ হয়েছে। এক মিনিটের মধ্যে দোকানে দেখাবে।"))
    } catch (e: any) {
      toast.error(t("The picture did not upload", "ছবি আপলোড হয়নি"), { description: e?.message })
    } finally {
      setBusy(null)
    }
  }

  /** move a slide one place: every slide gets its number in the new order */
  const move = async (from: number, d: -1 | 1) => {
    const order = [...slides]
    const [s] = order.splice(from, 1)
    order.splice(from + d, 0, s)
    setBusy("move")
    try {
      await Promise.all(order.flatMap((b, n) => (b.rank === n + 1 ? [] : [patch(b.id, { rank: n + 1 })])))
      refresh()
    } catch (e) {
      fail(e)
    } finally {
      setBusy(null)
    }
  }

  const goes = (link: string | null) => (!link ? "" : link === "/store" || link.startsWith("/categories/") ? link : "__other")

  return (
    <section className="space-y-4 px-6 pb-6 pt-5 max-md:px-4">
      <div className="flex items-start gap-3">
        <StepNo n={1} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Text weight="plus">{t("The big slider at the top of the home page", "হোম পেজের ওপরের বড় স্লাইডার")}</Text>
            <Badge size="2xsmall" color={slides.some((s) => s.active) ? "green" : "grey"}>{slides.some((s) => s.active) ? t("Your pictures are showing", "আপনার ছবি দেখাচ্ছে") : t("Showing the shop's own slides", "দোকানের নিজের স্লাইড দেখাচ্ছে")}</Badge>
          </div>
          <Text size="small" className="mt-0.5 text-ui-fg-subtle">
            {t(
              `The first thing shoppers see. Add up to ${MAX} ready-made posters (about 1600 × 600, with your words already on them); they take turns.`,
              `ক্রেতারা প্রথমেই এটা দেখেন। সর্বোচ্চ ${MAX}টি তৈরি পোস্টার দিন (প্রায় ১৬০০ × ৬০০, লেখা ছবির ভেতরেই); পালা করে দেখাবে।`
            )}
          </Text>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {slides.map((s, n) => (
          <div key={s.id} className={`space-y-2.5 rounded-xl border border-ui-border-base p-3 ${s.active ? "" : "opacity-70"}`}>
            <div className="relative overflow-hidden rounded-lg bg-ui-bg-subtle">
              <img src={s.image} alt="" className="aspect-[8/3] w-full object-cover" />
              <span className="absolute left-2 top-2 flex h-6 min-w-6 items-center justify-center rounded-full bg-white/90 px-1.5 text-[12px] font-semibold text-[#0D331D] shadow-borders-base">{n + 1}</span>
              {busy === `${s.id}:image` && <span className="absolute inset-0 flex items-center justify-center bg-white/70 text-[13px] font-medium">{t("Uploading…", "আপলোড হচ্ছে…")}</span>}
            </div>

            <label className="block space-y-1">
              <span className="text-[12px] text-ui-fg-muted">{t("When someone taps the picture, it opens", "ছবিতে ট্যাপ করলে খুলবে")}</span>
              <select className={SELECT} value={goes(s.link)} onChange={(e) => change.mutate({ id: s.id, body: { link: e.target.value === "__other" ? "/products/" : e.target.value || null } })}>
                <option value="">{t("Nothing (just a picture)", "কিছু না (শুধু ছবি)")}</option>
                <option value="/store">{t("All products", "সব পণ্য")}</option>
                {categories.map((c) => <option key={c.handle} value={`/categories/${c.handle}`}>{c.name}</option>)}
                <option value="__other">{t("A product or another page…", "একটি পণ্য বা অন্য পেজ…")}</option>
              </select>
            </label>
            {goes(s.link) === "__other" && (
              <div className="space-y-1">
                <Input size="small" aria-label={t("Address", "ঠিকানা")} defaultValue={s.link ?? ""} placeholder="/products/vitamin-c-1000" onBlur={(e) => e.target.value !== s.link && change.mutate({ id: s.id, body: { link: e.target.value.trim() || null } })} />
                <span className="block text-[12px] text-ui-fg-muted">{t("Copy the end of the page's address, from the / onwards.", "পেজের ঠিকানার শেষ অংশ, / থেকে কপি করুন।")}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <div className="flex items-center gap-2">
                <Switch checked={s.active} onCheckedChange={(on) => change.mutate({ id: s.id, body: { active: on } })} aria-label={t("Showing", "দেখাচ্ছে")} />
                <Text size="small">{s.active ? t("Showing", "দেখাচ্ছে") : t("Hidden", "লুকানো")}</Text>
              </div>
              <div className="ml-auto flex items-center gap-1">
                <Button size="small" variant="transparent" className="h-8 w-8 p-0" disabled={n === 0 || busy === "move"} aria-label={t("Move earlier", "আগে আনুন")} onClick={() => move(n, -1)}><ArrowLongLeft /></Button>
                <Button size="small" variant="transparent" className="h-8 w-8 p-0" disabled={n === slides.length - 1 || busy === "move"} aria-label={t("Move later", "পরে নিন")} onClick={() => move(n, 1)}><ArrowLongRight /></Button>
                <Button size="small" variant="transparent" className="h-8 w-8 p-0" aria-label={t("Delete this picture", "এই ছবি মুছুন")} onClick={async () => {
                  if (await prompt({ title: t("Remove this picture?", "এই ছবি সরাবেন?"), description: t("It will be taken off the home page slider.", "এটি হোম পেজের স্লাইডার থেকে সরে যাবে।"), confirmText: t("Remove", "সরান") })) remove.mutate(s.id)
                }}><Trash /></Button>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 border-t border-ui-border-base pt-2.5">
              <label className="inline-flex h-8 cursor-pointer items-center rounded-md bg-ui-button-neutral px-3 text-[13px] font-medium shadow-buttons-neutral hover:bg-ui-button-neutral-hover focus-within:shadow-borders-focus">
                {t("Change picture", "ছবি বদলান")}
                <input type="file" accept="image/*" className="sr-only" onChange={(e) => { pick(e.target.files?.[0], { id: s.id, field: "image" }); e.target.value = "" }} />
              </label>
              {s.image_mobile ? (
                <Button size="small" variant="secondary" onClick={() => change.mutate({ id: s.id, body: { image_mobile: null } })}>{t("Remove phone picture", "ফোনের ছবি সরান")}</Button>
              ) : (
                <label className="inline-flex h-8 cursor-pointer items-center rounded-md bg-ui-button-neutral px-3 text-[13px] font-medium shadow-buttons-neutral hover:bg-ui-button-neutral-hover focus-within:shadow-borders-focus">
                  {busy === `${s.id}:image_mobile` ? t("Uploading…", "আপলোড হচ্ছে…") : t("Add a phone picture (optional)", "ফোনের ছবি দিন (ঐচ্ছিক)")}
                  <input type="file" accept="image/*" className="sr-only" onChange={(e) => { pick(e.target.files?.[0], { id: s.id, field: "image_mobile" }); e.target.value = "" }} />
                </label>
              )}
            </div>
          </div>
        ))}

        {slides.length < MAX && (
          <label className="flex min-h-[170px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-ui-border-strong px-4 py-6 text-center transition-colors hover:bg-ui-bg-subtle focus-within:shadow-borders-focus">
            <Photo className="text-ui-fg-muted" />
            <Text size="small" weight="plus">{busy === "new" ? t("Uploading…", "আপলোড হচ্ছে…") : t("Add a picture", "ছবি যোগ করুন")}</Text>
            <Text size="xsmall" className="text-ui-fg-muted">{t(`${slides.length} of ${MAX} used. Wide picture, about 1600 × 600.`, `${MAX}টির মধ্যে ${slides.length}টি ব্যবহৃত। চওড়া ছবি, প্রায় ১৬০০ × ৬০০।`)}</Text>
            <input type="file" accept="image/*" className="sr-only" disabled={busy === "new"} onChange={(e) => { pick(e.target.files?.[0], null); e.target.value = "" }} />
          </label>
        )}
      </div>
      {!!slides.length && <Text size="xsmall" className="text-ui-fg-muted">{t("Pictures are shown in this order. Switch them all off to bring back the shop's own slides.", "ছবিগুলো এই ক্রমে দেখাবে। সব বন্ধ করলে দোকানের নিজের স্লাইড ফিরে আসবে।")}</Text>}
    </section>
  )
}

/** the big round number before each part of the Banners page */
export const StepNo = ({ n }: { n: number }) => (
  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#00873F] text-[14px] font-semibold text-white">{n}</span>
)
