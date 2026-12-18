import { Text } from "@medusajs/ui"
import { useState } from "react"
import { useLang, useT } from "../lib/lang"
import { OFF_HOME, OTHER_PLACES, PAGE_MAP, SPOTS, drawnAs, hasPhonePicture, sizeOf, type Place } from "../lib/banner-places"

/**
 * "Where does it show?": a small drawing of the home page, top to bottom as the shop builds it. Grey blocks are parts of the page (only there
 * to show where things are); the green dashed boxes are the places a banner can take, drawn in their real shape (four squares, a thin strip,
 * wide posters...). Click one and the panel beside it says in plain words what it looks like and what size to make the picture.
 * The phone app slider and the menu pill are not on the home page, so they are chosen below the drawing.
 */
const dash = "border-2 border-dashed border-[#00873F]/60 bg-[#00873F]/10"
const on = "!border-solid !border-[#00873F] bg-[#00873F]/25 shadow-[0_0_0_2px_#00873F]"

/** the shape of each spot inside the drawing */
function Shape({ place }: { place: keyof typeof SPOTS }) {
  const box = <span className="block rounded-[2px] bg-[#00873F]/45" />
  switch (place) {
    case "deals": return <span className="grid w-full grid-cols-4 gap-[3px]">{[0, 1, 2, 3].map((i) => <span key={i} className="aspect-square rounded-[2px] bg-[#00873F]/45" />)}</span>
    case "offers": return <span className="mx-auto grid w-[46%] grid-cols-2 gap-[3px]">{[0, 1, 2, 3].map((i) => <span key={i} className="aspect-square rounded-[2px] bg-[#00873F]/45" />)}</span>
    case "concerns": return <span className="grid w-full grid-cols-6 gap-[3px]">{[0, 1, 2, 3, 4, 5].map((i) => <span key={i} className="aspect-square rounded-[2px] bg-[#00873F]/45" />)}</span>
    case "brands": return <span className="grid w-full grid-cols-3 gap-[3px]">{[0, 1, 2].map((i) => <span key={i} className="aspect-[1200/520] rounded-[2px] bg-[#00873F]/45" />)}</span>
    case "slide": return (
      <span className="flex w-full items-center gap-2 py-1">
        <span className="flex-1 space-y-[3px]"><span className="block h-[5px] w-[85%] rounded-[2px] bg-[#00873F]/45" /><span className="block h-[5px] w-[60%] rounded-[2px] bg-[#00873F]/45" /><span className="mt-1 block h-[6px] w-[34%] rounded-full bg-[#00873F]/60" /></span>
        <span className="block h-9 w-9 shrink-0 rounded-full bg-[#00873F]/45" />
      </span>
    )
    case "hero": return <span className="block h-[30px] w-full rounded-[2px] bg-[#00873F]/45" />
    case "strip": return <span className="block h-[5px] w-full rounded-[2px] bg-[#00873F]/45" />
    default: return <span className="block h-[10px] w-full rounded-[2px] bg-[#00873F]/45">{box}</span>
  }
}

/** The few places almost every banner goes to, offered first as plain choices; the drawing of every place is one tap away. */
const QUICK: (keyof typeof SPOTS)[] = ["after_hero", "app", "pill"]
const QUICK_WORDS: Record<string, { en: string; bn: string; hintEn: string; hintBn: string }> = {
  after_hero: { en: "Home page, under the big slider", bn: "হোম পেজে, বড় স্লাইডারের নিচে", hintEn: "A wide poster. The most seen place after the slider.", hintBn: "চওড়া পোস্টার। স্লাইডারের পরে সবচেয়ে বেশি দেখা জায়গা।" },
  app: { en: "The phone app", bn: "ফোন অ্যাপে", hintEn: "The slider at the top of the KeenCares phone app.", hintBn: "কিনকেয়ার্স ফোন অ্যাপের ওপরের স্লাইডার।" },
  pill: { en: "A word in the menu", bn: "মেনুতে একটি শব্দ", hintEn: "A coloured word like “Winter”. No picture needed.", hintBn: "“Winter” এর মতো রঙিন শব্দ। ছবি লাগবে না।" },
}

/**
 * "Where does it show?" made easy: three big plain choices, and "Another place on the home page" which opens the drawing of every place.
 * A banner already at another place opens with the drawing.
 */
export function BannerSpotPicker({ value, onChange, image, title }: { value: Place; onChange: (p: Place) => void; image?: string; title?: string }) {
  const t = useT()
  const quick = QUICK.includes(drawnAs(value) as any)
  const [all, setAll] = useState(!quick)
  const card = (on: boolean) => `flex w-full items-start gap-3 rounded-xl px-4 py-3 text-left outline-hidden transition-[background-color,box-shadow,transform] duration-150 focus-visible:shadow-borders-focus active:scale-[0.99] ${on ? "bg-ui-bg-highlight shadow-[0_0_0_2px_#00873F]" : "bg-ui-bg-subtle hover:bg-ui-bg-subtle-hover"}`
  const dot = (on: boolean) => <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${on ? "border-[#00873F]" : "border-ui-border-strong"}`}>{on && <span className="h-2.5 w-2.5 rounded-full bg-[#00873F]" />}</span>
  if (!all) {
    return (
      <div className="grid items-start gap-5 md:grid-cols-[minmax(0,1fr)_280px]">
      <div className="grid gap-2" role="radiogroup" aria-label={t("Where it shows", "কোথায় দেখাবে")}>
        {QUICK.map((p) => {
          const w = QUICK_WORDS[p]
          const on = drawnAs(value) === p
          return (
            <button key={p} type="button" role="radio" aria-checked={on} onClick={() => onChange(p)} className={card(on)}>
              {dot(on)}
              <span className="min-w-0">
                <span className="txt-compact-medium-plus block text-ui-fg-base">{t(w.en, w.bn)}</span>
                <span className="txt-compact-small block text-ui-fg-subtle">{t(w.hintEn, w.hintBn)}</span>
              </span>
            </button>
          )
        })}
        <button type="button" onClick={() => setAll(true)} className={card(false)}>
          {dot(false)}
          <span className="min-w-0">
            <span className="txt-compact-medium-plus block text-ui-fg-base">{t("Another place on the home page…", "হোম পেজের অন্য জায়গা…")}</span>
            <span className="txt-compact-small block text-ui-fg-subtle">{t("See the whole page and pick a spot.", "পুরো পেজ দেখে জায়গা বেছে নিন।")}</span>
          </span>
        </button>
      </div>
      <Preview place={value} image={image} title={title} />
      </div>
    )
  }
  return <Drawing value={value} onChange={onChange} onBack={() => { setAll(false); if (!QUICK.includes(drawnAs(value) as any)) onChange("after_hero") }} />
}

/** the drawing of the home page with every place */
function Drawing({ value, onChange, onBack }: { value: Place; onChange: (p: Place) => void; onBack: () => void }) {
  const t = useT()
  const lang = useLang()
  const chosen = drawnAs(value)
  const spot = chosen ? SPOTS[chosen] : null
  // a saved banner that sits at one of the three places right under Top products shows as that one spot, but keeps its own value until another is chosen
  const pick = (p: Place) => onChange(chosen === p ? value : p)
  const size = sizeOf(value)
  const wideShape = size.w / size.h
  const label = (w: { en: string; bn: string }) => (lang === "bn" ? w.bn : w.en)

  return (
    <div className="space-y-4">
      <button type="button" onClick={onBack} className="txt-compact-small-plus text-ui-fg-interactive outline-hidden hover:underline focus-visible:underline">← {t("Back to the usual places", "সাধারণ জায়গাগুলোতে ফিরুন")}</button>
      {OFF_HOME.includes(value) && (
        <Text size="small" className="rounded-md bg-ui-tag-orange-bg px-3 py-2 text-ui-tag-orange-text">
          {t("This banner sits at a place that is no longer on the home page, so it shows nowhere. Choose a place below to show it.", "এই ব্যানারটি এমন জায়গায় আছে যা এখন হোম পেজে নেই, তাই কোথাও দেখাচ্ছে না। দেখাতে নিচে একটি জায়গা বেছে নিন।")}
        </Text>
      )}
      <div className="grid gap-6 md:grid-cols-[300px_minmax(0,1fr)]">
        <div className="rounded-xl border border-ui-border-base bg-ui-bg-subtle p-3" role="radiogroup" aria-label={t("Where it shows", "কোথায় দেখাবে")}>
          <p className="mb-2 text-center text-[11px] font-medium uppercase tracking-wide text-ui-fg-muted"><span>{t("The home page, top to bottom", "হোম পেজ, ওপর থেকে নিচে")}</span></p>
          <div className="space-y-[5px]">
            {PAGE_MAP.map((b, i) =>
              b.kind === "section" ? (
                <div key={i} className="flex items-center justify-center rounded-md bg-ui-bg-base text-[10px] text-ui-fg-muted shadow-borders-base" style={{ height: b.h }} aria-hidden>{label(b.label)}</div>
              ) : (
                <button
                  key={i}
                  type="button"
                  role="radio"
                  aria-checked={chosen === b.place}
                  aria-label={label(SPOTS[b.place].name)}
                  title={label(SPOTS[b.place].name)}
                  onClick={() => pick(b.place)}
                  className={`group flex w-full flex-col items-center gap-1 rounded-md px-2 py-1.5 text-left outline-hidden transition-[background-color,box-shadow] duration-150 focus-visible:shadow-borders-focus ${dash} ${chosen === b.place ? on : "hover:bg-[#00873F]/20"}`}
                >
                  <span className="w-full truncate text-center text-[10px] font-semibold leading-none text-[#0D331D]">{label(SPOTS[b.place].name)}</span>
                  <Shape place={b.place} />
                </button>
              )
            )}
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-xl border border-ui-border-base p-4" aria-live="polite">
            {spot ? (
              <>
                <Text size="xsmall" className="uppercase tracking-wide text-ui-fg-muted"><span>{t("You chose", "আপনি বেছেছেন")}</span></Text>
                <Text weight="plus" className="mt-0.5"><span>{label(spot.name)}</span></Text>
                <Text size="small" className="mt-1 text-ui-fg-subtle"><span>{label(spot.what)}</span></Text>
                <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[13px]">
                  <dt className="text-ui-fg-muted">{t("Pictures", "ছবি")}</dt><dd className="font-medium">{label(spot.count)}</dd>
                  {spot.size ? (
                    <>
                      <dt className="text-ui-fg-muted">{t("Picture size", "ছবির মাপ")}</dt>
                      <dd className="font-medium">{t(`Make it about ${size.w} wide and ${size.h} tall`, `প্রায় ${size.w} চওড়া আর ${size.h} লম্বা করুন`)}</dd>
                    </>
                  ) : null}
                  {hasPhonePicture(value) && (
                    <>
                      <dt className="text-ui-fg-muted">{t("On a phone", "ফোনে")}</dt>
                      <dd className="font-medium">{t("You can add a separate phone picture (about 800 × 400): use “Set dates or add a phone picture” below", "আলাদা ফোনের ছবি (প্রায় 800 × 400) দিতে পারবেন: নিচে “Set dates or add a phone picture” বোতামে যান")}</dd>
                    </>
                  )}
                </dl>
                {spot.size && (
                  <div className="mt-3">
                    <div className="mx-auto max-w-[240px] rounded-md border-2 border-dashed border-[#00873F]/60 bg-[#00873F]/10" style={{ aspectRatio: String(wideShape) }} aria-hidden />
                    <Text size="xsmall" className="mt-1 text-center text-ui-fg-muted"><span>{t("The shape of the picture", "ছবির আকৃতি")}</span></Text>
                  </div>
                )}
              </>
            ) : (
              <Text size="small" className="text-ui-fg-subtle"><span>{t("Click a green box in the drawing to choose where the banner shows.", "ব্যানার কোথায় দেখাবে তা বাছতে ড্রয়িংয়ের একটি সবুজ বাক্সে ক্লিক করুন।")}</span></Text>
            )}
          </div>

          <div>
            <Text size="xsmall" className="mb-1.5 uppercase tracking-wide text-ui-fg-muted"><span>{t("Not on the home page", "হোম পেজে নয়")}</span></Text>
            <div className="grid gap-2 sm:grid-cols-2">
              {OTHER_PLACES.map((p) => (
                <button key={p} type="button" role="radio" aria-checked={value === p} onClick={() => onChange(p)} className={`rounded-xl px-4 py-3 text-left outline-hidden transition-[background-color,box-shadow] duration-150 focus-visible:shadow-borders-focus ${value === p ? "bg-ui-bg-highlight shadow-[0_0_0_2px_#00873F]" : "bg-ui-bg-subtle hover:bg-ui-bg-subtle-hover"}`}>
                  <span className="txt-compact-small-plus block text-ui-fg-base">{label(SPOTS[p].name)}</span>
                  <span className="txt-compact-small text-ui-fg-subtle">{label(SPOTS[p].what)}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

/**
 * A small picture of where the banner will be: the home page from top to bottom with this place lit up (and the chosen picture in it once there
 * is one), the phone app's screen, or the shop menu with the word in it. Only the parts of the page are drawn, not other empty places.
 */
export function Preview({ place, image, title }: { place: Place; image?: string; title?: string }) {
  const t = useT()
  const lang = useLang()
  const d = drawnAs(place)
  const size = sizeOf(place)
  const label = (w: { en: string; bn: string }) => (lang === "bn" ? w.bn : w.en)
  const here = <span className="absolute -right-1.5 -top-2.5 z-10 rounded-full bg-[#00873F] px-2 py-0.5 text-[10px] font-semibold text-white shadow">{t("Your banner", "আপনার ব্যানার")}</span>
  const pic = (ratio: string, cls = "") => image
    ? <img src={image} alt="" className={`block w-full rounded-[3px] object-cover ${cls}`} style={{ aspectRatio: ratio }} />
    : <span className={`flex w-full items-center justify-center rounded-[3px] border-2 border-dashed border-[#00873F] bg-[#00873F]/15 text-[10px] font-medium text-[#0D331D] ${cls}`} style={{ aspectRatio: ratio }}>{t("Your picture", "আপনার ছবি")}</span>
  const grey = (h: number, text?: string) => <span className="flex items-center justify-center rounded-[3px] bg-[#0D331D]/[0.09] text-[9px] text-ui-fg-subtle" style={{ height: h }}>{text}</span>

  let body
  if (place === "app") {
    body = (
      <div className="mx-auto w-[150px] rounded-[26px] border-[5px] border-[#0D331D] bg-ui-bg-base p-2">
        <span className="mx-auto mb-2 block h-1.5 w-12 rounded-full bg-[#0D331D]/70" />
        <div className="relative mb-2 rounded-[4px] ring-2 ring-[#00873F] ring-offset-2">{here}{pic("2 / 1")}</div>
        <div className="space-y-1.5">{grey(16)}<span className="grid grid-cols-2 gap-1.5">{grey(40)}{grey(40)}</span><span className="grid grid-cols-2 gap-1.5">{grey(40)}{grey(40)}</span>{grey(14)}</div>
      </div>
    )
  } else if (place === "pill") {
    body = (
      <div className="overflow-hidden rounded-lg border border-ui-border-base bg-ui-bg-base">
        <div className="flex items-center gap-1.5 border-b border-ui-border-base px-2 py-2">
          <span className="h-3 w-10 rounded-[3px] bg-[#00873F]/70" /><span className="h-3 flex-1 rounded-full bg-ui-bg-component" />
        </div>
        <div className="flex items-center gap-1.5 px-2 py-2.5 text-[9px] text-ui-fg-muted">
          <span>{t("Home", "হোম")}</span>
          <span className="relative">{here}<span className="rounded-full bg-[#E0FA58] px-2 py-0.5 text-[10px] font-semibold text-[#0E281A] ring-2 ring-[#00873F] ring-offset-1">{title?.trim() || "Winter"}</span></span>
          <span>{t("Supplements", "সাপ্লিমেন্ট")}</span><span>{t("Beauty", "বিউটি")}</span>
        </div>
        <div className="space-y-1.5 px-2 pb-2">{grey(60)}{grey(24)}</div>
      </div>
    )
  } else {
    const square = size.w === size.h
    body = (
      <div className="overflow-hidden rounded-lg border border-ui-border-base bg-ui-bg-base">
        <div className="flex items-center gap-1 border-b border-ui-border-base bg-ui-bg-subtle px-2 py-1.5"><span className="h-1.5 w-1.5 rounded-full bg-ui-fg-muted/40" /><span className="h-1.5 w-1.5 rounded-full bg-ui-fg-muted/40" /><span className="h-1.5 w-1.5 rounded-full bg-ui-fg-muted/40" /><span className="ml-1 text-[9px] text-ui-fg-muted">keencares.com</span></div>
        <div className="space-y-1.5 p-2">
          {PAGE_MAP.map((b, i) => {
            if (b.kind === "section") return <div key={i}>{grey(Math.max(12, b.h - 4), label(b.label))}</div>
            if (b.place === d) return (
              <div key={i} className="relative rounded-[4px] ring-2 ring-[#00873F] ring-offset-2">
                {here}
                {square ? <span className="grid grid-cols-4 gap-1">{pic("1 / 1")}{[0, 1, 2].map((k) => <span key={k} className="aspect-square rounded-[3px] bg-[#00873F]/15" />)}</span> : pic(`${size.w} / ${size.h}`)}
              </div>
            )
            // the big slider is always there: draw it as part of the page
            if (b.place === "hero") return <div key={i}>{grey(52, t("Big slider", "বড় স্লাইডার"))}</div>
            return null
          })}
        </div>
      </div>
    )
  }
  return (
    <figure className="space-y-2 md:sticky md:top-4">
      <figcaption className="text-center text-[11px] font-medium uppercase tracking-wide text-ui-fg-muted">{t("Where it goes", "কোথায় যাবে")}</figcaption>
      {body}
    </figure>
  )
}
