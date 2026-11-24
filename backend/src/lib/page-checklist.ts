/**
 * How many of the product page's details a product has filled in (the server's copy of admin/lib/page-checklist.ts, which the admin keeps
 * because it never imports the server; __tests__/page-checklist-drift.unit.spec.ts fails if the two lists differ). Used by Inventory's
 * "Page details missing" filter and the "Page 3/8" note on a row. A benefit list counts as done with two lines or more, as the "Why people
 * choose it" cards need.
 */
const DETAILS: { key: string; minLines: number }[] = [
  { key: "kc_highlights", minLines: 2 },
  { key: "kc_how_to_use", minLines: 1 },
  { key: "kc_ingredients", minLines: 1 },
  { key: "kc_who", minLines: 1 },
  { key: "kc_warnings", minLines: 1 },
  { key: "kc_origin", minLines: 1 },
  { key: "kc_net_qty", minLines: 1 },
  { key: "kc_batch", minLines: 1 },
]

export const PAGE_DETAIL_KEYS = DETAILS.map((d) => d.key)

const lines = (v: unknown) => String(v ?? "").split("\n").map((s) => s.trim()).filter(Boolean).length

export function pageDetails(metadata: Record<string, unknown> | null | undefined): { done: number; total: number } {
  const done = DETAILS.filter((d) => lines(metadata?.[d.key]) >= d.minLines).length
  return { done, total: DETAILS.length }
}
