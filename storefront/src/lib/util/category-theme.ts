// One colour block per category. `bg` is the block colour, `fg` the text colour
// that reads on it, `tint` a pale version for product-card backgrounds.
export type CategoryTheme = { bg: string; fg: string; tint: string; accent: string }

const THEMES: Record<string, CategoryTheme> = {
  supplements: { bg: "#009245", fg: "#FFFFFF", tint: "#E3F4E8", accent: "#D4F53C" },
  "health-care": { bg: "#2447F5", fg: "#FFFFFF", tint: "#E6EBFF", accent: "#FFC93C" },
  beauty: { bg: "#FF7EB0", fg: "#10201A", tint: "#FFEAF2", accent: "#10201A" },
  "baby-mom": { bg: "#8FD3FF", fg: "#10201A", tint: "#E6F5FF", accent: "#FF7EB0" },
  "medical-devices": { bg: "#FF7A1A", fg: "#10201A", tint: "#FFEEDF", accent: "#FFFFFF" },
  nutrition: { bg: "#D4F53C", fg: "#10201A", tint: "#F4FBD6", accent: "#009245" },
  "medical-orthopedic-surgical": { bg: "#7C4DFF", fg: "#FFFFFF", tint: "#EEE8FF", accent: "#D4F53C" },
  "sexual-wellness": { bg: "#5B1A4F", fg: "#FFFFFF", tint: "#F4E6F1", accent: "#FF7EB0" },
  grocery: { bg: "#FFC93C", fg: "#10201A", tint: "#FFF5DA", accent: "#009245" },
}

export const DEFAULT_THEME = THEMES.supplements

export const themeFor = (handle?: string | null): CategoryTheme =>
  (handle && THEMES[handle]) || DEFAULT_THEME
