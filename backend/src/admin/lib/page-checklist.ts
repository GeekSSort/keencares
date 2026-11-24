/**
 * "Make this page complete": the nine product details the new product page shows (the description and eight facts), so staff can see at a glance which ones are still empty.
 * Each key is a field of product.metadata (see CLAUDE.md "Product extras"). A benefit list counts as done with at least two lines, which is
 * what the "Why people choose it" cards need. Checked in __tests__/page-checklist.unit.spec.ts.
 */
/** `field: "description"` marks the one item kept in the product's description, not in its metadata. */
export type CheckItem = { key: string; field?: "description"; en: string; bn: string; area: boolean; hint: { en: string; bn: string }; example: string; minLines?: number }

// Plain words for people who are not technical: what to write, in a few words, and an example in grey inside the box. The special
// "Title | sentence" and "Name: note" shapes are for the product's own Product page details screen, not this panel.
export const CHECKLIST: CheckItem[] = [
  { key: "description", field: "description", en: "About this product", bn: "পণ্য সম্পর্কে", area: true, hint: { en: "One or two sentences: what it is and what it is for", bn: "এক-দুই বাক্যে: এটি কী এবং কীসের জন্য" }, example: "Vitamin C tablets for daily immune support." },
  { key: "kc_highlights", en: "Why people buy it", bn: "কেন কিনবেন", area: true, minLines: 2, hint: { en: "One reason on each line. Write at least two.", bn: "প্রতি লাইনে একটি কারণ। কমপক্ষে দুটি লিখুন।" }, example: "Supports normal energy\nGentle on the stomach" },
  { key: "kc_how_to_use", en: "How to use it", bn: "কীভাবে খাবেন", area: true, hint: { en: "How much, and how often", bn: "কতটা, কতবার" }, example: "Take 1 tablet daily with a meal." },
  { key: "kc_ingredients", en: "What is inside", bn: "ভেতরে কী আছে", area: true, hint: { en: "One on each line, as printed on the pack", bn: "প্যাকেটে যেমন ছাপা আছে, প্রতি লাইনে একটি" }, example: "Vitamin C 1000 mg\nZinc 10 mg" },
  { key: "kc_who", en: "Who it is for", bn: "কাদের জন্য", area: true, hint: { en: "Who can use it", bn: "কারা খেতে পারবেন" }, example: "Healthy adults. Ask a doctor first if you are pregnant." },
  { key: "kc_warnings", en: "Warnings", bn: "সতর্কতা", area: true, hint: { en: "Copy from the pack", bn: "প্যাকেট থেকে কপি করুন" }, example: "Keep out of reach of children." },
  { key: "kc_origin", en: "Made in", bn: "কোন দেশের", area: false, hint: { en: "Country", bn: "দেশ" }, example: "USA" },
  { key: "kc_net_qty", en: "How much is in the pack", bn: "প্যাকে কতটুকু আছে", area: false, hint: { en: "From the pack", bn: "প্যাকেট থেকে" }, example: "60 tablets" },
  { key: "kc_batch", en: "Batch number", bn: "ব্যাচ নম্বর", area: false, hint: { en: "From the pack", bn: "প্যাকেট থেকে" }, example: "B2409" },
]

const lines = (v: unknown) => String(v ?? "").split("\n").map((s) => s.trim()).filter(Boolean)

/** Is this item filled in? `description` is the product's own description text (it is not part of the metadata). */
export const isDone = (item: CheckItem, metadata: Record<string, unknown> | null | undefined, description?: string | null): boolean =>
  item.field === "description" ? lines(description).length >= 1 : lines(metadata?.[item.key]).length >= (item.minLines ?? 1)

/** How many of the details are filled in, and which are missing. */
export function progress(metadata: Record<string, unknown> | null | undefined, description?: string | null): { done: number; total: number; missing: CheckItem[] } {
  const missing = CHECKLIST.filter((i) => !isDone(i, metadata, description))
  return { done: CHECKLIST.length - missing.length, total: CHECKLIST.length, missing }
}
