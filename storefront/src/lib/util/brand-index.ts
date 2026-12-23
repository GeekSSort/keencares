export type BrandRow = { handle: string; title: string; count: number }

/**
 * The brands in A to Z groups for the brands page: sorted without regard to case, grouped by first letter, and anything that does not start
 * with a Latin letter ("21st Century", a Bangla name) under "#", which comes last.
 */
export function groupBrands(brands: BrandRow[]): { letter: string; brands: BrandRow[] }[] {
  const letterOf = (title: string) => {
    const c = title.trim().charAt(0).toUpperCase()
    return /[A-Z]/.test(c) ? c : "#"
  }
  const sorted = [...brands].sort((a, b) => a.title.trim().localeCompare(b.title.trim(), "en", { sensitivity: "base" }))
  const groups = new Map<string, BrandRow[]>()
  for (const b of sorted) {
    const l = letterOf(b.title)
    groups.set(l, [...(groups.get(l) ?? []), b])
  }
  return [...groups.entries()].sort(([a], [b]) => (a === "#" ? 1 : b === "#" ? -1 : a.localeCompare(b))).map(([letter, list]) => ({ letter, brands: list }))
}
