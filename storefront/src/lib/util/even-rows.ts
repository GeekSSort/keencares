// Desktop tiles on a 12-col grid, laid out in rows that always fill the width (no orphan tile).
// Rows hold 4 (or 3 when that leaves a single tile alone); a short last row stretches evenly.
// Class names are written out in full so Tailwind can see them.
const SPAN: Record<number, string> = {
  1: "small:col-span-12",
  2: "small:col-span-6",
  3: "small:col-span-4",
  4: "small:col-span-3",
}

export function evenRowSpans(n: number): string[] {
  const perRow = n % 4 === 0 ? 4 : n % 3 === 0 ? 3 : n % 4 === 1 ? 3 : 4
  return Array.from({ length: n }, (_, i) => {
    const rowStart = Math.floor(i / perRow) * perRow
    return SPAN[Math.min(perRow, n - rowStart)]
  })
}
