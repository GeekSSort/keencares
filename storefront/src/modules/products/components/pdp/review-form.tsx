"use client"

import { submitReview, uploadReviewPhotos } from "@lib/data/pdp"
import { useEffect, useRef, useState } from "react"
import { useFocusTrap } from "@lib/hooks/use-focus-trap"
import { useT } from "@lib/i18n/client"
import { Icon } from "@modules/common/icons/kc-icons"

const LABELS: [string, string][] = [["", ""], ["Poor", "খারাপ"], ["Not great", "ভালো না"], ["Okay", "মোটামুটি"], ["Good", "ভালো"], ["Excellent!", "দারুণ!"]]

/** Shrinks a phone photo to ≤1600px JPEG in the browser so uploads are fast on mobile data. */
async function shrink(file: File): Promise<File> {
  try {
    const bmp = await createImageBitmap(file)
    const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height))
    const c = document.createElement("canvas")
    c.width = Math.round(bmp.width * scale)
    c.height = Math.round(bmp.height * scale)
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height)
    const blob: Blob | null = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.82))
    return blob ? new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : file
  } catch {
    return file // e.g. HEIC on browsers that can't decode it - send as is
  }
}

export default function ReviewForm({ productId, productTitle, onClose }: { productId: string; productTitle: string; onClose: () => void }) {
  const t = useT()
  const [rating, setRating] = useState(0)
  const [hover, setHover] = useState(0)
  const [files, setFiles] = useState<{ file: File; preview: string }[]>([])
  const [state, setState] = useState<"idle" | "sending" | "published" | "pending">("idle")
  const [error, setError] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const trap = useRef<HTMLDivElement>(null)
  useFocusTrap(trap)

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose()
    document.addEventListener("keydown", k)
    document.body.style.overflow = "hidden"
    return () => { document.removeEventListener("keydown", k); document.body.style.overflow = "" }
  }, [onClose])

  const addFiles = async (list: FileList | null) => {
    if (!list) return
    const room = 4 - files.length
    const picked = Array.from(list).filter((f) => f.type.startsWith("image/") || /\.hei[cf]$/i.test(f.name)).slice(0, room)
    const shrunk = await Promise.all(picked.map(shrink))
    setFiles((f) => [...f, ...shrunk.map((file) => ({ file, preview: URL.createObjectURL(file) }))])
  }

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    if (!rating) return setError(t("Tap the stars to rate the product", "রেটিং দিতে স্টারে ট্যাপ করুন"))
    setError(null)
    setState("sending")
    let images: string[] = []
    if (files.length) {
      const up = new FormData()
      files.forEach((f) => up.append("files", f.file))
      const r = await uploadReviewPhotos(up)
      if (r.error) {
        setState("idle")
        return setError(r.error)
      }
      images = r.urls
    }
    const res = await submitReview({
      product_id: productId,
      rating,
      name: String(fd.get("name") || ""),
      phone: String(fd.get("phone") || ""),
      title: String(fd.get("title") || "") || undefined,
      body: String(fd.get("body") || ""),
      images,
    })
    if (!res.ok) {
      setState("idle")
      return setError(res.error)
    }
    setState(res.published ? "published" : "pending")
  }

  const shown = hover || rating
  const input = "h-12 w-full rounded-2xl border-2 border-blk-ink bg-white px-4 text-[16px] outline-none transition-shadow focus:shadow-[0_0_0_4px_rgba(0,135,63,0.25)]"

  return (
    <div ref={trap} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="rv-title" className="fixed inset-0 z-[80] flex items-end justify-center bg-[#0A110D]/70 backdrop-blur-sm small:items-center small:p-6" onClick={onClose}>
      <div className="max-h-[92vh] w-full max-w-[560px] overflow-y-auto rounded-t-[32px] border-2 border-blk-ink bg-white p-6 small:rounded-[32px] motion-safe:animate-[kc-sheet_.45s_cubic-bezier(.2,.9,.25,1.1)]" onClick={(e) => e.stopPropagation()}>
        {state === "published" || state === "pending" ? (
          <div className="py-8 text-center">
            <Icon name={state === "published" ? "check" : "clock"} size={64} className="mx-auto text-blk-leaf motion-safe:animate-kc-pop" />
            <p className="kc-shout mt-2 text-[40px]">{t("Thank you!", "ধন্যবাদ!")}</p>
            <p className="mx-auto mt-2 max-w-sm text-[16px] text-blk-ink/75">
              {state === "published"
                ? t("Your review is live - refresh to see it. It helps other shoppers a lot.", "আপনার রিভিউ প্রকাশ হয়েছে, পাতা রিফ্রেশ করলে দেখতে পাবেন। এটি অন্য ক্রেতাদের অনেক কাজে লাগবে।")
                : t(
                    "We couldn't match your number to an order, so our team will check your review before it appears (usually within a day).",
                    "এই নম্বরে কোনো অর্ডার পাইনি, তাই আমাদের টিম দেখে নিয়ে রিভিউটি প্রকাশ করবে (সাধারণত এক দিনের মধ্যে)।"
                  )}
            </p>
            <button onClick={onClose} className="mt-6 h-12 rounded-full border-2 border-blk-ink bg-blk-lime px-8 font-black">{t("Done", "ঠিক আছে")}</button>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="grid gap-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p id="rv-title" className="kc-shout text-[36px] leading-none">{t("Write a review", "রিভিউ লিখুন")}</p>
                <p className="mt-1 text-[14px] text-blk-ink/70 line-clamp-1">{productTitle}</p>
              </div>
              <button type="button" onClick={onClose} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-blk-ink text-[18px] font-black" aria-label={t("Close", "বন্ধ করুন")}><Icon name="x" size={18} /></button>
            </div>

            <fieldset>
              <legend className="mb-1 text-[14px] font-bold">{t("Your rating", "আপনার রেটিং")}</legend>
              <div className="flex items-center gap-1" onMouseLeave={() => setHover(0)}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setRating(n)}
                    onMouseEnter={() => setHover(n)}
                    aria-label={t(`${n} star${n > 1 ? "s" : ""}`, `${n} স্টার`)}
                    aria-pressed={rating === n}
                    className={`transition-transform duration-200 ${n <= shown ? "scale-110" : "scale-100"} hover:-rotate-12`}
                  >
                    <svg width="40" height="40" viewBox="0 0 20 20" aria-hidden>
                      <path fill={n <= shown ? "#BDEB3B" : "#FFFFFF"} stroke="#10201A" strokeWidth="1.2" strokeLinejoin="round" d="M10 1.8l2.5 5.2 5.7.8-4.1 4 1 5.6L10 14.8l-5.1 2.6 1-5.6-4.1-4 5.7-.8z" />
                    </svg>
                  </button>
                ))}
                <span key={shown} className="ml-2 text-[16px] font-black motion-safe:animate-kc-pop">{t(...LABELS[shown])}</span>
              </div>
            </fieldset>

            <div className="grid gap-4 small:grid-cols-2">
              <label className="grid gap-1 text-[14px] font-bold">{t("Your name", "আপনার নাম")}<input name="name" required minLength={2} maxLength={60} className={input} autoComplete="name" /></label>
              <label className="grid gap-1 text-[14px] font-bold">
                {t("Mobile number", "মোবাইল নম্বর")}
                <input name="phone" required inputMode="tel" placeholder="01XXXXXXXXX" className={input} autoComplete="tel" />
              </label>
            </div>
            <p className="-mt-2 text-[12px] text-blk-ink/70">{t("Use the number you ordered with to get a “Verified buyer” badge. We never show your number.", "যে নম্বর দিয়ে অর্ডার করেছেন সেটি দিন, তাহলে “ভেরিফাইড ক্রেতা” লেখা দেখাবে। আপনার নম্বর কাউকে দেখানো হয় না।")}</p>
            <label className="grid gap-1 text-[14px] font-bold">{t("Title (optional)", "শিরোনাম (না দিলেও চলবে)")}<input name="title" maxLength={120} placeholder={t("Sum it up in a few words", "অল্প কথায় বলুন")} className={input} /></label>
            <label className="grid gap-1 text-[14px] font-bold">
              {t("Your review", "আপনার রিভিউ")}
              <textarea name="body" required minLength={10} maxLength={2000} rows={4} placeholder={t("How was the quality, packaging, delivery? You can write in Bangla too.", "পণ্যের মান, প্যাকেজিং, ডেলিভারি কেমন ছিল?")} className={`${input} h-auto py-3`} />
            </label>

            <div>
              <p className="mb-2 text-[14px] font-bold">{t("Add photos", "ছবি দিন")} <span className="font-normal text-blk-ink/70">{t("(up to 4)", "(৪টি পর্যন্ত)")}</span></p>
              <div className="flex flex-wrap gap-2">
                {files.map((f, i) => (
                  <div key={f.preview} className="group relative h-20 w-20 overflow-hidden rounded-2xl border-2 border-blk-ink motion-safe:animate-kc-pop">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={f.preview} alt="" className="h-full w-full object-cover" />
                    <button type="button" onClick={() => setFiles((s) => s.filter((_, j) => j !== i))} className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-white text-[12px] font-black" aria-label={t("Remove photo", "ছবি সরান")}><Icon name="x" size={12} /></button>
                  </div>
                ))}
                {files.length < 4 && (
                  <button type="button" onClick={() => fileInput.current?.click()} className="flex h-20 w-20 flex-col items-center justify-center rounded-2xl border-2 border-dashed border-blk-ink text-[12px] font-bold transition-colors hover:bg-blk-lime">
                    <Icon name="camera" size={24} />{t("Add", "যোগ")}
                  </button>
                )}
                <input ref={fileInput} type="file" accept="image/*" multiple hidden onChange={(e) => { addFiles(e.target.files); e.target.value = "" }} />
              </div>
            </div>

            {error && <p role="alert" className="rounded-2xl bg-red-50 px-4 py-2 text-[14px] font-semibold text-red-700 motion-safe:animate-kc-wiggle">{error}</p>}
            <button disabled={state === "sending"} className="h-14 rounded-full border-2 border-blk-ink bg-blk-green text-[16px] font-black text-white shadow-[4px_4px_0_rgb(var(--kc-shadow))] transition-all hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none disabled:opacity-60">
              {state === "sending" ? (files.length ? t("Uploading photos…", "ছবি আপলোড হচ্ছে…") : t("Posting…", "পাঠানো হচ্ছে…")) : t("Post review", "রিভিউ দিন")}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
