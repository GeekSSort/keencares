/**
 * Each member of staff keeps one colour (the lock screen's tile, the till's strip, the back office). The admin has a
 * copy in admin/lib/colors.ts (the admin never imports the server); staff-color.unit.spec.ts keeps them the same.
 */
export const STAFF_COLORS = ["#E0FA58", "#9EE6B8", "#9CCBFF", "#FFC59E", "#FFB3CF", "#C9B8FF", "#F3D98A", "#8EE3E0"] as const

/** Keyed on the login's e-mail (any case): History stores the e-mail too, so a person's lines there match. */
export function staffColor(email: string | null | undefined): string {
  let h = 2166136261
  for (const ch of String(email || "").trim().toLowerCase()) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0 }
  return STAFF_COLORS[h % STAFF_COLORS.length]
}
