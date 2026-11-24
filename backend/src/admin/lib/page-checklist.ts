/**
 * "Make this page complete": the product details the new product page shows, so staff can see at a glance which ones are still empty.
 * Each key is a field of product.metadata (see CLAUDE.md "Product extras"). A benefit list counts as done with at least two lines, which is
 * what the "Why people choose it" cards need. Checked in __tests__/page-checklist.unit.spec.ts.
 */
export type CheckItem = { key: string; en: string; bn: string; area: boolean; hint: { en: string; bn: string }; minLines?: number }

export const CHECKLIST: CheckItem[] = [
  { key: "kc_highlights", en: "Key benefits", bn: "মূল সুবিধা", area: true, minLines: 2, hint: { en: "One per line, at least two. Optional: Title | one sentence", bn: "প্রতি লাইনে একটি, কমপক্ষে দুটি। চাইলে: শিরোনাম | একটি বাক্য" } },
  { key: "kc_how_to_use", en: "How to use", bn: "ব্যবহারের নিয়ম", area: true, hint: { en: "Dosage or directions", bn: "মাত্রা বা নির্দেশনা" } },
  { key: "kc_ingredients", en: "Ingredients", bn: "উপাদান", area: true, hint: { en: "One per line. Optional: Name: what it does", bn: "প্রতি লাইনে একটি। চাইলে: নাম: কী কাজ করে" } },
  { key: "kc_who", en: "Who can use it", bn: "কারা ব্যবহার করবেন", area: true, hint: { en: "Who it suits, and who should ask a doctor first", bn: "কাদের জন্য, আর কারা আগে ডাক্তারকে জিজ্ঞেস করবেন" } },
  { key: "kc_warnings", en: "Warnings", bn: "সতর্কতা", area: true, hint: { en: "Cautions printed on the pack", bn: "প্যাকেটে ছাপা সতর্কতা" } },
  { key: "kc_origin", en: "Country of origin", bn: "প্রস্তুতকারী দেশ", area: false, hint: { en: "USA", bn: "USA" } },
  { key: "kc_net_qty", en: "Pack size", bn: "প্যাকের পরিমাণ", area: false, hint: { en: "60 capsules", bn: "60 capsules" } },
  { key: "kc_batch", en: "Batch no.", bn: "ব্যাচ নং", area: false, hint: { en: "From the pack", bn: "প্যাকেট থেকে" } },
]

const lines = (v: unknown) => String(v ?? "").split("\n").map((s) => s.trim()).filter(Boolean)

/** Is this item filled in? */
export const isDone = (item: CheckItem, metadata: Record<string, unknown> | null | undefined): boolean => lines(metadata?.[item.key]).length >= (item.minLines ?? 1)

/** How many of the details are filled in, and which are missing. */
export function progress(metadata: Record<string, unknown> | null | undefined): { done: number; total: number; missing: CheckItem[] } {
  const missing = CHECKLIST.filter((i) => !isDone(i, metadata))
  return { done: CHECKLIST.length - missing.length, total: CHECKLIST.length, missing }
}
