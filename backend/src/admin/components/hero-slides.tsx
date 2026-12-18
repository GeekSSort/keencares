import { ArrowLongLeft, ArrowLongRight, ArrowUpTray, DotsSix, Trash } from "@medusajs/icons"
import { Badge, Button, Input, Switch, Text, toast, usePrompt } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react"
import { uploadImage } from "../lib/blog"
import { imageFiles, useFileDrop } from "../lib/file-drop"
import { useT } from "../lib/lang"
import { tooTallForSlider } from "../lib/checks.js"
import { sdk } from "../lib/sdk"

type Slide = { id: string; title: string; image: string; image_mobile: string | null; link: string | null; placement: string; active: boolean; rank: number }
type Category = { name: string; handle: string }
const MAX = 6
const SELECT = "h-8 w-full rounded-md border border-ui-border-base bg-ui-bg-field px-2 text-[13px] outline-hidden focus-visible:shadow-borders-focus"
const FILE_BTN = "inline-flex h-8 cursor-pointer items-center rounded-md bg-ui-button-neutral px-3 text-[13px] font-medium shadow-buttons-neutral hover:bg-ui-button-neutral-hover focus-within:shadow-borders-focus"
const still = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches

/** a card being dragged by its grip: where it started, where it would land, how far the pointer moved */
type Drag = { id: string; from: number; to: number; x: number; y: number; dx: number; dy: number; pointer: number }

/**
 * The easy way to fill the whole big slider at the top of the home page: up to six finished pictures.
 * Add them by tapping "Add a picture" or by dropping picture files on it (several at once); drop a picture on a card to replace it;
 * drag a card by its grip to change the order (the arrows do the same from the keyboard). Saves banners of the place "hero".
 * (Admin > Banners keeps the full form, which can also edit these, for dates and the like.)
 */
export function HeroSlides() {
  const t = useT()
  const qc = useQueryClient()
  const [busy, setBusy] = useState<string | null>(null)
  const [order, setOrder] = useState<string[] | null>(null) // the order shown while a new one is being saved
  const [drag, setDrag] = useState<Drag | null>(null)
  const cards = useRef(new Map<string, HTMLDivElement>())
  const { data } = useQuery({ queryKey: ["kc-banners"], queryFn: () => sdk.client.fetch<{ banners: Slide[] }>("/admin/kc/banners") })
  const cats = useQuery({ queryKey: ["kc-banner-cats"], queryFn: () => sdk.admin.productCategory.list({ limit: 100, fields: "id,name,handle,parent_category_id" } as any) })
  const categories: Category[] = ((cats.data?.product_categories || []) as any[]).filter((c) => !c.parent_category_id).map((c) => ({ name: c.name, handle: c.handle }))
  const saved = (data?.banners ?? []).filter((b) => b.placement === "hero")
  const slides = order ? order.flatMap((id) => saved.filter((s) => s.id === id)) : saved
  const refresh = () => qc.invalidateQueries({ queryKey: ["kc-banners"] })
  const ask = usePrompt()
  /** a square or tall picture is cut badly by the wide slider, so say so before it goes on the shop */
  const fits = async (file: File) => {
    const picture = await createImageBitmap(file).catch(() => null)
    if (!picture || !tooTallForSlider(picture.width, picture.height)) return true
    return ask({ title: t("This picture is not wide", "ছবিটি চওড়া নয়"), description: t(`It is ${picture.width} x ${picture.height}. The slider is wide (about 1600 x 600), so much of it will be cut off or left empty. Use it anyway?`, `ছবিটি ${picture.width} x ${picture.height}। স্লাইডার চওড়া (প্রায় 1600 x 600), তাই অনেকটা কাটা বা ফাঁকা থাকবে। তবু দেবেন?`), confirmText: t("Use it", "হ্যাঁ, দিন"), cancelText: t("No", "না") })
  }
  const fail = (e: any) => toast.error(e?.message || t("Something went wrong", "কিছু ভুল হয়েছে"))

  const patch = (id: string, body: Record<string, unknown>) => sdk.client.fetch(`/admin/kc/banners/${id}`, { method: "POST", body })
  const change = useMutation({ mutationFn: ({ id, body }: { id: string; body: Record<string, unknown> }) => patch(id, body), onSuccess: refresh, onError: fail })
  const remove = useMutation({ mutationFn: (id: string) => sdk.client.fetch(`/admin/kc/banners/${id}`, { method: "DELETE" }), onSuccess: () => { refresh(); toast.success(t("Picture removed", "ছবি সরানো হয়েছে")) }, onError: fail })

  /** new pictures (chosen or dropped, one or several): each becomes a slide at the end, as many as still fit */
  const add = async (files: File[]) => {
    if (!files.length) return toast.error(t("That is not a picture. Use a JPG, PNG or WebP file.", "এটি ছবি নয়। JPG, PNG বা WebP ফাইল দিন।"))
    const room = MAX - saved.length
    const take = files.slice(0, room)
    if (files.length > room) toast.warning(t(`Only ${room} more fit (the slider takes ${MAX}). The first ${room} are added.`, `আর ${room}টি জায়গা আছে (স্লাইডারে ${MAX}টি)। প্রথম ${room}টি যোগ হচ্ছে।`))
    // the first picture takes over the whole slider: the shop's own slides stop showing
    if (!saved.some((s) => s.active) && !(await ask({ title: t("Replace the whole slider?", "পুরো স্লাইডার বদলাবেন?"), description: t("Your picture will be shown instead of the shop's own slides (the categories and offers). Remove or switch off your pictures to get them back.", "দোকানের নিজের স্লাইডের (ক্যাটাগরি ও অফার) জায়গায় আপনার ছবি দেখাবে। ফিরে পেতে আপনার ছবি বন্ধ করুন বা সরান।"), confirmText: t("Yes, show my picture", "হ্যাঁ, আমার ছবি দেখান"), cancelText: t("No", "না") }))) return
    for (const file of take) if (!(await fits(file))) return
    setBusy("new")
    let done = 0
    try {
      for (const file of take) {
        const url = await uploadImage(file)
        const n = saved.length + done + 1
        await sdk.client.fetch("/admin/kc/banners", { method: "POST", body: { title: `Slide ${n}`, image: url, link: null, placement: "hero", active: true, rank: n } })
        done += 1
      }
      toast.success(done > 1 ? t(`${done} pictures added. They show on the shop within a minute.`, `${done}টি ছবি যোগ হয়েছে। এক মিনিটের মধ্যে দোকানে দেখাবে।`) : t("Added. It shows on the shop within a minute.", "যোগ হয়েছে। এক মিনিটের মধ্যে দোকানে দেখাবে।"))
    } catch (e: any) {
      toast.error(t("A picture did not upload", "একটি ছবি আপলোড হয়নি"), { description: e?.message })
    } finally {
      refresh()
      setBusy(null)
    }
  }

  /** a new picture for one slide (its picture or its phone picture) */
  const replace = async (id: string, field: "image" | "image_mobile", file?: File) => {
    if (!file) return toast.error(t("That is not a picture. Use a JPG, PNG or WebP file.", "এটি ছবি নয়। JPG, PNG বা WebP ফাইল দিন।"))
    if (field === "image" && !(await fits(file))) return
    setBusy(`${id}:${field}`)
    try {
      await patch(id, { [field]: await uploadImage(file) })
      refresh()
      toast.success(t("Picture changed", "ছবি বদলানো হয়েছে"))
    } catch (e: any) {
      toast.error(t("The picture did not upload", "ছবি আপলোড হয়নি"), { description: e?.message })
    } finally {
      setBusy(null)
    }
  }

  /** put the slide at `from` at `to`; the new order shows at once and every slide gets its number in it */
  const reorder = async (from: number, to: number) => {
    if (from === to || to < 0 || to >= slides.length) return
    const next = [...slides]
    const [s] = next.splice(from, 1)
    next.splice(to, 0, s)
    setOrder(next.map((b) => b.id))
    setBusy("move")
    try {
      await Promise.all(next.flatMap((b, n) => (b.rank === n + 1 ? [] : [patch(b.id, { rank: n + 1 })])))
      await refresh()
    } catch (e) {
      fail(e)
    } finally {
      setOrder(null)
      setBusy(null)
    }
  }

  // ---- dragging a card by its grip (pointer events: mouse, finger and pen alike) ----
  /** the card whose middle is nearest the pointer: the grid wraps, so the nearest centre is the spot */
  const spotAt = (x: number, y: number) => {
    let best = 0
    let dist = Infinity
    slides.forEach((s, n) => {
      const r = cards.current.get(s.id)?.getBoundingClientRect()
      if (!r) return
      const d = Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2))
      if (d < dist) { dist = d; best = n }
    })
    return best
  }
  const grab = (e: RPointerEvent<HTMLButtonElement>, id: string, from: number) => {
    if (e.button !== 0 || drag || busy) return
    e.currentTarget.setPointerCapture(e.pointerId)
    setDrag({ id, from, to: from, x: e.clientX, y: e.clientY, dx: 0, dy: 0, pointer: e.pointerId })
  }
  const follow = (e: RPointerEvent) => {
    if (!drag || e.pointerId !== drag.pointer) return
    setDrag({ ...drag, dx: e.clientX - drag.x, dy: e.clientY - drag.y, to: spotAt(e.clientX, e.clientY) })
  }
  const letGo = (e: RPointerEvent) => {
    if (!drag || e.pointerId !== drag.pointer) return
    const { from, to } = drag
    setDrag(null)
    reorder(from, to)
  }
  // Esc puts the card back; the whole page shows the grabbing hand while a card is held
  useEffect(() => {
    if (!drag) return
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setDrag(null) }
    document.addEventListener("keydown", esc)
    document.documentElement.style.cursor = "grabbing"
    return () => { document.removeEventListener("keydown", esc); document.documentElement.style.cursor = "" }
  }, [!!drag])

  const addDrop = useFileDrop(add, { disabled: busy === "new" || saved.length >= MAX })
  const anyOn = saved.some((s) => s.active)

  return (
    <section className="space-y-4 px-6 pb-6 pt-5 max-md:px-4">
      <div className="flex items-start gap-3">
        <StepNo n={1} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Text weight="plus">{t("The big slider at the top of the home page", "হোম পেজের ওপরের বড় স্লাইডার")}</Text>
            <Badge size="2xsmall" color={anyOn ? "green" : "grey"}>{anyOn ? t("Your pictures are showing", "আপনার ছবি দেখাচ্ছে") : t("Showing the shop's own slides", "দোকানের নিজের স্লাইড দেখাচ্ছে")}</Badge>
          </div>
          <Text size="small" className="mt-0.5 text-ui-fg-subtle">
            {t(
              `The first thing shoppers see. Add up to ${MAX} ready-made posters (about 1600 × 600, with your words already on them); they take turns. Drag a card by its dots to change the order.`,
              `ক্রেতারা প্রথমেই এটা দেখেন। সর্বোচ্চ ${MAX}টি তৈরি পোস্টার দিন (প্রায় ১৬০০ × ৬০০, লেখা ছবির ভেতরেই); পালা করে দেখাবে। ক্রম বদলাতে কার্ডের বিন্দুগুলো ধরে টেনে নিন।`
            )}
          </Text>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" onPointerMove={follow} onPointerUp={letGo} onPointerCancel={() => setDrag(null)}>
        {slides.map((s, n) => (
          <SlideCard
            key={s.id}
            slide={s}
            n={n}
            last={n === slides.length - 1}
            categories={categories}
            busy={busy}
            lifted={drag?.id === s.id ? { dx: drag.dx, dy: drag.dy } : null}
            target={!!drag && drag.to === n && drag.from !== n}
            cardRef={(el) => { if (el) cards.current.set(s.id, el); else cards.current.delete(s.id) }}
            onGrab={(e) => grab(e, s.id, n)}
            onMove={(d) => reorder(n, n + d)}
            onChange={(body) => change.mutate({ id: s.id, body })}
            onReplace={(field, file) => replace(s.id, field, file)}
            onRemove={() => remove.mutate(s.id)}
          />
        ))}

        {saved.length < MAX && (
          <label {...addDrop.props} className={`flex min-h-[170px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed px-4 py-6 text-center transition-colors focus-within:shadow-borders-focus ${addDrop.over ? "border-[#00873F] bg-[#00873F]/10" : "border-ui-border-strong hover:bg-ui-bg-subtle"}`}>
            <ArrowUpTray className={addDrop.over ? "text-[#00873F]" : "text-ui-fg-muted"} />
            <Text size="small" weight="plus">{busy === "new" ? t("Uploading…", "আপলোড হচ্ছে…") : addDrop.over ? t("Let go to add", "ছেড়ে দিন, যোগ হবে") : t("Drop pictures here, or tap to choose", "ছবি এখানে টেনে আনুন, বা ট্যাপ করে বাছুন")}</Text>
            <Text size="xsmall" className="text-ui-fg-muted">{t(`${saved.length} of ${MAX} used. You can add several at once. Wide picture, about 1600 × 600.`, `${MAX}টির মধ্যে ${saved.length}টি ব্যবহৃত। একসাথে কয়েকটি দিতে পারেন। চওড়া ছবি, প্রায় ১৬০০ × ৬০০।`)}</Text>
            <input type="file" accept="image/*" multiple className="sr-only" disabled={busy === "new"} onChange={(e) => { add(imageFiles(e.target.files)); e.target.value = "" }} />
          </label>
        )}
      </div>
      {!!slides.length && <Text size="xsmall" className="text-ui-fg-muted">{t("Pictures are shown in this order. Drop a picture on a card to replace it. Switch them all off to bring back the shop's own slides.", "ছবিগুলো এই ক্রমে দেখাবে। কার্ডের ওপর ছবি টেনে আনলে সেটি বদলে যাবে। সব বন্ধ করলে দোকানের নিজের স্লাইড ফিরে আসবে।")}</Text>}
    </section>
  )
}

/** one slide: its picture (a drop target that replaces it), where a tap goes, on/off, order, phone picture, remove */
function SlideCard(p: {
  slide: Slide; n: number; last: boolean; categories: Category[]; busy: string | null
  lifted: { dx: number; dy: number } | null; target: boolean
  cardRef: (el: HTMLDivElement | null) => void; onGrab: (e: RPointerEvent<HTMLButtonElement>) => void
  onMove: (d: -1 | 1) => void; onChange: (body: Record<string, unknown>) => void
  onReplace: (field: "image" | "image_mobile", file?: File) => void; onRemove: () => void
}) {
  const t = useT()
  const prompt = usePrompt()
  const { slide: s, n, busy } = p
  const drop = useFileDrop((files) => p.onReplace("image", files[0]), { disabled: !!busy })
  const goes = !s.link ? "" : s.link === "/store" || s.link.startsWith("/categories/") ? s.link : "__other"
  const lift = p.lifted
    ? { translate: `${p.lifted.dx}px ${p.lifted.dy}px`, scale: still() ? "1" : "1.02", zIndex: 20, pointerEvents: "none" as const, boxShadow: "0 18px 40px -12px rgba(13,51,29,.35)" }
    : undefined

  return (
    <div ref={p.cardRef} style={lift} className={`relative space-y-2.5 rounded-xl border bg-ui-bg-base p-3 ${p.target ? "border-[#00873F] shadow-[0_0_0_2px_#00873F]" : "border-ui-border-base"} ${s.active || p.lifted ? "" : "opacity-70"}`}>
      {p.target && <span className="absolute -top-2.5 left-1/2 z-10 -translate-x-1/2 rounded-full bg-[#00873F] px-2.5 py-0.5 text-[11px] font-semibold text-white">{t("Moves here", "এখানে যাবে")}</span>}
      <div {...drop.props} className="relative overflow-hidden rounded-lg bg-ui-bg-subtle">
        <img src={s.image} alt="" draggable={false} className="aspect-[8/3] w-full object-cover" />
        <span className="absolute left-2 top-2 flex h-6 min-w-6 items-center justify-center rounded-full bg-white/90 px-1.5 text-[12px] font-semibold text-[#0D331D] shadow-borders-base">{n + 1}</span>
        <button
          type="button"
          onPointerDown={p.onGrab}
          aria-label={t(`Drag picture ${n + 1} to change the order (or use the arrows)`, `ক্রম বদলাতে ছবি ${n + 1} টেনে নিন (বা তীর ব্যবহার করুন)`)}
          title={t("Drag to change the order", "ক্রম বদলাতে টেনে নিন")}
          className="absolute right-2 top-2 flex h-8 w-8 cursor-grab touch-none select-none items-center justify-center rounded-md bg-white/90 text-[#0D331D] shadow-borders-base outline-hidden [-webkit-user-select:none] hover:bg-white focus-visible:shadow-borders-focus active:cursor-grabbing"
        ><DotsSix /></button>
        {drop.over && <span className="absolute inset-0 flex items-center justify-center border-2 border-dashed border-[#00873F] bg-[#00873F]/20 text-[13px] font-semibold text-[#0D331D]">{t("Let go to replace this picture", "ছেড়ে দিন, ছবিটি বদলে যাবে")}</span>}
        {busy === `${s.id}:image` && <span className="absolute inset-0 flex items-center justify-center bg-white/70 text-[13px] font-medium">{t("Uploading…", "আপলোড হচ্ছে…")}</span>}
      </div>

      <label className="block space-y-1">
        <span className="text-[12px] text-ui-fg-muted">{t("When someone taps the picture, it opens", "ছবিতে ট্যাপ করলে খুলবে")}</span>
        <select className={SELECT} value={goes} onChange={(e) => p.onChange({ link: e.target.value === "__other" ? "/products/" : e.target.value || null })}>
          <option value="">{t("Nothing (just a picture)", "কিছু না (শুধু ছবি)")}</option>
          <option value="/store">{t("All products", "সব পণ্য")}</option>
          {p.categories.map((c) => <option key={c.handle} value={`/categories/${c.handle}`}>{c.name}</option>)}
          <option value="__other">{t("A product or another page…", "একটি পণ্য বা অন্য পেজ…")}</option>
        </select>
      </label>
      {goes === "__other" && (
        <div className="space-y-1">
          <Input size="small" aria-label={t("Address", "ঠিকানা")} defaultValue={s.link ?? ""} placeholder="/products/vitamin-c-1000" onBlur={(e) => e.target.value !== s.link && p.onChange({ link: e.target.value.trim() || null })} />
          <span className="block text-[12px] text-ui-fg-muted">{t("Copy the end of the page's address, from the / onwards.", "পেজের ঠিকানার শেষ অংশ, / থেকে কপি করুন।")}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className="flex items-center gap-2">
          <Switch checked={s.active} onCheckedChange={(on) => p.onChange({ active: on })} aria-label={t("Showing", "দেখাচ্ছে")} />
          <Text size="small">{s.active ? t("Showing", "দেখাচ্ছে") : t("Hidden", "লুকানো")}</Text>
        </div>
        <div className="ml-auto flex items-center gap-1">
          <Button size="small" variant="transparent" className="h-8 w-8 p-0" disabled={n === 0 || !!busy} aria-label={t("Move earlier", "আগে আনুন")} onClick={() => p.onMove(-1)}><ArrowLongLeft /></Button>
          <Button size="small" variant="transparent" className="h-8 w-8 p-0" disabled={p.last || !!busy} aria-label={t("Move later", "পরে নিন")} onClick={() => p.onMove(1)}><ArrowLongRight /></Button>
          <Button size="small" variant="transparent" className="h-8 w-8 p-0" aria-label={t("Delete this picture", "এই ছবি মুছুন")} onClick={async () => {
            if (await prompt({ title: t("Remove this picture?", "এই ছবি সরাবেন?"), description: t("It will be taken off the home page slider.", "এটি হোম পেজের স্লাইডার থেকে সরে যাবে।"), confirmText: t("Remove", "সরান") })) p.onRemove()
          }}><Trash /></Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-t border-ui-border-base pt-2.5">
        <label className={FILE_BTN}>
          {t("Change picture", "ছবি বদলান")}
          <input type="file" accept="image/*" className="sr-only" onChange={(e) => { p.onReplace("image", imageFiles(e.target.files)[0]); e.target.value = "" }} />
        </label>
        {s.image_mobile ? (
          <Button size="small" variant="secondary" onClick={() => p.onChange({ image_mobile: null })}>{t("Remove phone picture", "ফোনের ছবি সরান")}</Button>
        ) : (
          <label className={FILE_BTN}>
            {busy === `${s.id}:image_mobile` ? t("Uploading…", "আপলোড হচ্ছে…") : t("Add a phone picture (optional)", "ফোনের ছবি দিন (ঐচ্ছিক)")}
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => { p.onReplace("image_mobile", imageFiles(e.target.files)[0]); e.target.value = "" }} />
          </label>
        )}
      </div>
    </div>
  )
}

/** the big round number before each part of the Banners page */
export const StepNo = ({ n }: { n: number }) => (
  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#00873F] text-[14px] font-semibold text-white">{n}</span>
)
