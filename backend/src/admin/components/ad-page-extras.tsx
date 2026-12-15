import { ArrowDownMini, ArrowUpMini, ArrowUpTray, Trash } from "@medusajs/icons"
import { Button, Input, Label, Text, Textarea, toast } from "@medusajs/ui"
import { uploadImage } from "../lib/blog"
import { imageFiles, useFileDrop } from "../lib/file-drop"
import { useT } from "../lib/lang"

/**
 * The ad page's longer parts, as three steps of its form (components/ad-page-form.tsx): more pictures, information blocks and what
 * customers said. Bangladeshi ad pages are long: big pictures one under another, a few blocks that explain the product, and screenshots of
 * real customers' messages. Every list is optional; the server cleans it (lib/ad-pages.ts) and the page shows only what is filled in.
 */
export type AdPic = { src: string; w: number; h: number }
export type AdBlockForm = { title: string; text: string; image: AdPic | null }
export type AdQuoteForm = { image: AdPic | null; name: string; place: string; text: string }

/** Upload a picture and keep its size, so the page can hold its space before it loads. */
async function uploadPic(file: File): Promise<AdPic> {
  let w = 1080, h = 1080
  try {
    const bmp = await createImageBitmap(file)
    w = bmp.width; h = bmp.height
    bmp.close()
  } catch {
    // a format the browser cannot read (HEIC): uploaded as it is, shown square until it loads
  }
  return { src: await uploadImage(file), w, h }
}

/** Upload several pictures one after another; a failed one is reported and the rest still go up. */
export function usePicUpload(setBusy: (b: boolean) => void) {
  const t = useT()
  return async (files: File[], done: (pics: AdPic[]) => void) => {
    if (!files.length) return toast.error(t("That is not a picture. Choose a JPG, PNG or WebP.", "এটি ছবি নয়। JPG, PNG বা WebP বাছুন।"))
    setBusy(true)
    const pics: AdPic[] = []
    for (const f of files) {
      try { pics.push(await uploadPic(f)) } catch (e: any) { toast.error(t(`${f.name} did not upload`, `${f.name} আপলোড হয়নি`), { description: String(e?.message || "") }) }
    }
    setBusy(false)
    if (pics.length) done(pics)
  }
}

const move = <X,>(list: X[], i: number, by: number) => {
  const j = i + by
  if (j < 0 || j >= list.length) return list
  const next = [...list]
  ;[next[i], next[j]] = [next[j], next[i]]
  return next
}

/** Up, down and remove for one item of a list. */
function ItemTools({ i, count, onMove, onRemove }: { i: number; count: number; onMove: (by: number) => void; onRemove: () => void }) {
  const t = useT()
  return (
    <div className="flex gap-1">
      <Button size="small" variant="transparent" className="h-8 w-8 p-0" disabled={i === 0} aria-label={t("Move up", "উপরে নিন")} onClick={() => onMove(-1)}><ArrowUpMini /></Button>
      <Button size="small" variant="transparent" className="h-8 w-8 p-0" disabled={i === count - 1} aria-label={t("Move down", "নিচে নিন")} onClick={() => onMove(1)}><ArrowDownMini /></Button>
      <Button size="small" variant="transparent" className="h-8 w-8 p-0" aria-label={t("Remove", "সরান")} onClick={onRemove}><Trash /></Button>
    </div>
  )
}

/** A box to drop picture files on, or tap to choose them. */
export function PicsDrop({ busy, multiple, onFiles, label }: { busy: boolean; multiple?: boolean; onFiles: (f: File[]) => void; label?: string }) {
  const t = useT()
  const drop = useFileDrop((files) => onFiles(multiple ? files : files.slice(0, 1)), { disabled: busy })
  return (
    <label {...drop.props} className={`flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed px-3 py-6 text-center transition-colors duration-200 focus-within:shadow-borders-focus ${drop.over ? "border-[#00873F] bg-[#00873F]/10" : "border-ui-border-strong hover:bg-ui-bg-subtle"}`}>
      <ArrowUpTray className={drop.over ? "text-[#00873F]" : "text-ui-fg-muted"} />
      <Text size="small" weight="plus">{busy ? t("Uploading…", "আপলোড হচ্ছে…") : label || (multiple ? t("Drop pictures here, or tap to choose (several at once)", "ছবিগুলো এখানে টেনে আনুন, বা ট্যাপ করে বাছুন (একসাথে কয়েকটি)") : t("Drop a picture here, or tap to choose", "ছবি এখানে টেনে আনুন, বা ট্যাপ করে বাছুন"))}</Text>
      <input type="file" accept="image/*" multiple={multiple} className="sr-only" onChange={(e) => { const f = imageFiles(e.target.files); onFiles(multiple ? f : f.slice(0, 1)); e.target.value = "" }} />
    </label>
  )
}

/** More pictures: shown big, one under another, in this order. */
export function GalleryStep({ gallery, set, busy, setBusy }: { gallery: AdPic[]; set: (g: AdPic[]) => void; busy: boolean; setBusy: (b: boolean) => void }) {
  const t = useT()
  const upload = usePicUpload(setBusy)
  return (
    <div className="max-w-[640px] space-y-3">
      {gallery.length > 0 && (
        <ul className="grid grid-cols-3 gap-2 max-md:grid-cols-2">
          {gallery.map((p, i) => (
            <li key={p.src} className="space-y-1 rounded-xl border border-ui-border-base p-2">
              <img src={p.src} alt="" className="aspect-square w-full rounded-md bg-ui-bg-subtle object-contain" />
              <div className="flex items-center justify-between gap-1">
                <Text size="xsmall" className="text-ui-fg-muted">{i + 1}</Text>
                <ItemTools i={i} count={gallery.length} onMove={(by) => set(move(gallery, i, by))} onRemove={() => set(gallery.filter((_, j) => j !== i))} />
              </div>
            </li>
          ))}
        </ul>
      )}
      {gallery.length < 12 && <PicsDrop busy={busy} multiple onFiles={(f) => upload(f.slice(0, 12 - gallery.length), (pics) => set([...gallery, ...pics]))} />}
      <Text size="xsmall" className="block text-ui-fg-muted">{t("Up to 12. Each shows the full width of the page, so posters made for the ad work well (1080 wide, any height). Show the real product: no pictures of results it cannot promise.", "সর্বোচ্চ ১২টি। প্রতিটি পেজের পুরো চওড়ায় দেখাবে, তাই বিজ্ঞাপনের জন্য বানানো পোস্টার ভালো মানায় (১০৮০ চওড়া, উচ্চতা যেকোনো)। আসল পণ্যের ছবি দিন: পণ্য যা পারে না এমন ফলাফলের ছবি নয়।")}</Text>
    </div>
  )
}

/** Information blocks: a heading, a few lines and a picture each. */
export function BlocksStep({ blocks, set, busy, setBusy }: { blocks: AdBlockForm[]; set: (b: AdBlockForm[]) => void; busy: boolean; setBusy: (b: boolean) => void }) {
  const t = useT()
  const upload = usePicUpload(setBusy)
  const patch = (i: number, p: Partial<AdBlockForm>) => set(blocks.map((b, j) => (j === i ? { ...b, ...p } : b)))
  return (
    <div className="max-w-[640px] space-y-3">
      {blocks.map((b, i) => (
        <div key={i} className="space-y-2 rounded-xl border border-ui-border-base p-3">
          <div className="flex items-center justify-between gap-2">
            <Text size="small" weight="plus">{t(`Block ${i + 1}`, `ব্লক ${i + 1}`)}</Text>
            <ItemTools i={i} count={blocks.length} onMove={(by) => set(move(blocks, i, by))} onRemove={() => set(blocks.filter((_, j) => j !== i))} />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`ad-block-title-${i}`} className="text-[12px]">{t("Heading", "শিরোনাম")}</Label>
            <Input id={`ad-block-title-${i}`} maxLength={120} value={b.title} onChange={(e) => patch(i, { title: e.target.value })} placeholder={i === 0 ? t("Is your baby's skin dry in winter?", "শীতে শিশুর ত্বক শুষ্ক হয়ে যায়?") : t("How it works", "কীভাবে কাজ করে")} />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`ad-block-text-${i}`} className="text-[12px]">{t("Text (a new line is a new line on the page; start a line with - for a list)", "লেখা (নতুন লাইন পেজেও নতুন লাইন; তালিকার জন্য লাইনের শুরুতে - দিন)")}</Label>
            <Textarea id={`ad-block-text-${i}`} rows={4} maxLength={2000} value={b.text} onChange={(e) => patch(i, { text: e.target.value })} />
          </div>
          {b.image ? (
            <div className="flex items-center gap-3">
              <img src={b.image.src} alt="" className="h-20 w-20 rounded-md bg-ui-bg-subtle object-contain" />
              <Button size="small" variant="secondary" onClick={() => patch(i, { image: null })}>{t("Remove the picture", "ছবি সরান")}</Button>
            </div>
          ) : <PicsDrop busy={busy} label={t("A picture for this block (optional)", "এই ব্লকের ছবি (ঐচ্ছিক)")} onFiles={(f) => upload(f, ([pic]) => patch(i, { image: pic }))} />}
        </div>
      ))}
      {blocks.length < 8 && <Button size="small" variant="secondary" onClick={() => set([...blocks, { title: "", text: "", image: null }])}>{t("Add a block", "ব্লক যোগ করুন")}</Button>}
      <Text size="xsmall" className="block text-ui-fg-muted">{t("For example: the problem it solves, how it works, how it is different, who it is for. Up to 8. On a computer the picture sits beside the text.", "যেমন: কোন সমস্যার সমাধান, কীভাবে কাজ করে, অন্যদের থেকে কী আলাদা, কাদের জন্য। সর্বোচ্চ ৮টি। কম্পিউটারে ছবি লেখার পাশে বসে।")}</Text>
    </div>
  )
}

/** What customers said: screenshots of their messages, or their words typed in. */
export function TestimonialsStep({ items, set, busy, setBusy }: { items: AdQuoteForm[]; set: (x: AdQuoteForm[]) => void; busy: boolean; setBusy: (b: boolean) => void }) {
  const t = useT()
  const upload = usePicUpload(setBusy)
  const patch = (i: number, p: Partial<AdQuoteForm>) => set(items.map((x, j) => (j === i ? { ...x, ...p } : x)))
  return (
    <div className="max-w-[640px] space-y-3">
      {items.map((x, i) => (
        <div key={i} className="flex gap-3 rounded-xl border border-ui-border-base p-3 max-md:flex-col">
          {x.image && <img src={x.image.src} alt="" className="h-36 w-28 shrink-0 rounded-md bg-ui-bg-subtle object-contain" />}
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Text size="small" weight="plus">{x.image ? t("Screenshot", "স্ক্রিনশট") : t("Their words", "তাদের কথা")} {i + 1}</Text>
              <ItemTools i={i} count={items.length} onMove={(by) => set(move(items, i, by))} onRemove={() => set(items.filter((_, j) => j !== i))} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Input aria-label={t("Name", "নাম")} maxLength={60} value={x.name} onChange={(e) => patch(i, { name: e.target.value })} placeholder={t("Name (optional)", "নাম (ঐচ্ছিক)")} />
              <Input aria-label={t("Place", "এলাকা")} maxLength={60} value={x.place} onChange={(e) => patch(i, { place: e.target.value })} placeholder={t("Place, e.g. Mirpur (optional)", "এলাকা, যেমন মিরপুর (ঐচ্ছিক)")} />
            </div>
            <Textarea aria-label={t("What they said", "তারা যা বলেছেন")} rows={x.image ? 2 : 3} maxLength={600} value={x.text} onChange={(e) => patch(i, { text: e.target.value })} placeholder={x.image ? t("A line under the screenshot (optional)", "স্ক্রিনশটের নিচে এক লাইন (ঐচ্ছিক)") : t("What the customer said, in their words", "ক্রেতা যা বলেছেন, তাঁর কথাতেই")} />
          </div>
        </div>
      ))}
      {items.length < 20 && (
        <div className="space-y-2">
          <PicsDrop busy={busy} multiple label={t("Drop screenshots of customers' messages here, or tap to choose", "ক্রেতাদের মেসেজের স্ক্রিনশট এখানে টেনে আনুন, বা ট্যাপ করে বাছুন")} onFiles={(f) => upload(f.slice(0, 20 - items.length), (pics) => set([...items, ...pics.map((image) => ({ image, name: "", place: "", text: "" }))]))} />
          <Button size="small" variant="secondary" onClick={() => set([...items, { image: null, name: "", place: "", text: "" }])}>{t("Type one in instead", "হাতে লিখে যোগ করুন")}</Button>
        </div>
      )}
      <Text size="xsmall" className="block text-ui-fg-muted">{t("Only real messages from real customers, and ask them first. Hide their phone number and photo in the screenshot unless they agree. Never write one yourself.", "শুধু আসল ক্রেতার আসল মেসেজ, আর আগে তাঁর অনুমতি নিন। তিনি রাজি না হলে স্ক্রিনশটে ফোন নম্বর ও ছবি ঢেকে দিন। নিজে বানিয়ে কখনো লিখবেন না।")}</Text>
    </div>
  )
}
