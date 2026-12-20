import { Text, toast } from "@medusajs/ui"
import { useRef, useState } from "react"
import { uploadImage } from "../lib/blog"
import { prepareCardPicture } from "../lib/card-picture"
import { useFileDrop } from "../lib/file-drop"
import { T, useT } from "../lib/lang"
import { saveCategoryPicture } from "./category-pictures"

/**
 * The "Shop by category" cards as the home page draws them, so the owner sees where a picture goes and drops it straight on its card
 * (or taps the card to choose a file). Any photo works: `prepareCardPicture` cuts a plain backdrop away, trims and sizes it, and
 * "Keep its background" puts the same photo back uncut when the cut went wrong (a white product on white).
 *
 * The colours are the storefront's CARD_TONES (`storefront/src/lib/util/category-theme.ts`), which go round by position; the card's
 * shape is the home card's (453 x 236; the owner's picture is centred in a box from 44% of its width to 2% from the right and 5%
 * from the top and bottom), with the same near-white circle behind the picture (`CategoryCard` in the storefront). `card-picture.unit.spec.ts` fails when the storefront's colours change and these do not.
 */
export const CARD_TONES = ["#FCE6F0", "#EAEAFC", "#FEF6DE", "#EAFAEE", "#E6EEFE"] as const
const INK = "#0E281A"

type Cat = { id: string; name: string; metadata?: Record<string, unknown> | null }

export default function CategoryCardBoard({ cats, onSaved }: { cats: Cat[]; onSaved: () => void }) {
  if (!cats.length) return null
  return (
    <details open className="group/board px-6 py-4 max-md:px-4">
      <summary className="flex cursor-pointer list-none items-start gap-2 [&::-webkit-details-marker]:hidden">
        <span aria-hidden className="mt-0.5 text-ui-fg-muted transition-transform group-open/board:rotate-90">▸</span>
        <span>
          <span className="block txt-compact-medium-plus"><T en="Pictures on the home page cards" bn="হোম পেজের কার্ডের ছবি" /></span>
          <Text size="small" className="text-ui-fg-subtle">
            <T
              en="These are the “Shop by category” cards as the shop shows them. Drop a picture on a card, or tap the card to choose one. Any product photo works: a plain background is cut away and the picture is trimmed and sized for you."
              bn="দোকানে “ক্যাটাগরি দেখে কিনুন” কার্ডগুলো যেমন দেখায়। কার্ডের ওপর একটি ছবি টেনে ছাড়ুন, অথবা কার্ডে চাপ দিয়ে ছবি বেছে নিন। যেকোনো পণ্যের ছবি দিন: সাদা বা এক রঙের পটভূমি কেটে, ছবি ছেঁটে মাপমতো নিজে থেকেই করা হবে।"
            />
          </Text>
        </span>
      </summary>
      <ul className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
        {cats.map((c, n) => <Card key={c.id} cat={c} tone={CARD_TONES[n % CARD_TONES.length]} onSaved={onSaved} />)}
      </ul>
    </details>
  )
}

function Card({ cat, tone, onSaved }: { cat: Cat; tone: string; onSaved: () => void }) {
  const t = useT()
  const [url, setUrl] = useState(typeof cat.metadata?.kc_image === "string" ? cat.metadata.kc_image : "")
  const [busy, setBusy] = useState(false)
  const [original, setOriginal] = useState<File | null>(null) // the photo as it was, while its background is cut away
  const pick = useRef<HTMLInputElement>(null)

  const save = async (next: string, said: string) => {
    await saveCategoryPicture(cat.id, "kc_image", next)
    setUrl(next)
    toast.success(said, { description: t("The shop shows it within a minute.", "দোকানে এক মিনিটের মধ্যে দেখা যাবে।") })
    onSaved()
  }
  const run = async (work: () => Promise<void>) => {
    setBusy(true)
    try {
      await work()
    } catch (e: any) {
      toast.error(t("Not saved", "সেভ হয়নি"), { description: String(e?.message || "") })
    } finally {
      setBusy(false)
    }
  }
  const put = (f: File, keepBackdrop = false) =>
    run(async () => {
      const { file, cut } = await prepareCardPicture(f, { keepBackdrop })
      await save(await uploadImage(file), t(`Picture saved on ${cat.name}`, `${cat.name}-এ ছবি সেভ হয়েছে`))
      setOriginal(cut ? f : null)
    })
  const drop = useFileDrop((files) => { if (files[0]) put(files[0]) }, { disabled: busy })

  return (
    <li className="min-w-0">
      <button
        type="button"
        {...drop.props}
        disabled={busy}
        onClick={() => pick.current?.click()}
        aria-label={url ? t(`Change the picture on the ${cat.name} card`, `${cat.name} কার্ডের ছবি বদলান`) : t(`Add a picture to the ${cat.name} card`, `${cat.name} কার্ডে ছবি দিন`)}
        className={`relative block aspect-[453/236] w-full overflow-hidden rounded-[18px] text-left outline-hidden transition-shadow focus-visible:shadow-borders-focus ${drop.over ? "ring-2 ring-ui-fg-interactive ring-offset-2" : ""}`}
        style={{ background: tone, color: INK, containerType: "inline-size" }}
      >
        <span aria-hidden className="absolute left-[51%] top-1/2 aspect-square w-[70%] -translate-y-1/2 rounded-full" style={{ background: `color-mix(in srgb, ${tone} 20%, #fff)` }} />
        <span className="absolute left-[6.2%] top-1/2 z-10 block max-w-[40%] -translate-y-1/2 font-extrabold leading-[1.05]" style={{ fontSize: "5.6cqw" }}>{cat.name}</span>
        <span className="absolute bottom-[5%] left-[44%] right-[2%] top-[5%] flex items-center justify-center">
          {url ? (
            <img src={url} alt="" className="max-h-full max-w-full object-contain" />
          ) : (
            <span className="flex h-full w-full flex-col items-center justify-center rounded-xl border-2 border-dashed text-center font-semibold" style={{ borderColor: `${INK}40`, fontSize: "3.6cqw" }}>
              <span aria-hidden style={{ fontSize: "7cqw" }}>+</span>
              <T en="Add a picture" bn="ছবি দিন" />
            </span>
          )}
        </span>
        {(busy || drop.over) && (
          <span className="absolute inset-0 flex items-center justify-center bg-white/70 font-semibold" style={{ fontSize: "4.4cqw" }}>
            {busy ? t("Getting it ready…", "তৈরি হচ্ছে…") : t("Drop to use this picture", "ছেড়ে দিন, এই ছবি বসবে")}
          </span>
        )}
      </button>
      <input ref={pick} type="file" accept="image/*" className="sr-only" tabIndex={-1} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) put(f) }} />
      <div className="mt-1.5 flex min-h-6 flex-wrap items-center gap-x-3 gap-y-1 txt-compact-xsmall">
        {!url && <span className="text-ui-fg-muted"><T en="Now: product photos" bn="এখন: পণ্যের ছবি" /></span>}
        {url && <button type="button" disabled={busy} className="text-ui-fg-interactive hover:underline" onClick={() => pick.current?.click()}><T en="Change" bn="বদলান" /></button>}
        {url && <button type="button" disabled={busy} className="text-ui-fg-subtle hover:underline" onClick={() => run(async () => { await save("", t(`Picture removed from ${cat.name}`, `${cat.name} থেকে ছবি সরানো হয়েছে`)); setOriginal(null) })}><T en="Remove" bn="সরান" /></button>}
        {original && <button type="button" disabled={busy} className="text-ui-fg-subtle hover:underline" onClick={() => put(original, true)}><T en="Keep its background" bn="পটভূমি রাখুন" /></button>}
      </div>
    </li>
  )
}
