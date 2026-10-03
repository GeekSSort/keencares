// One colour block per category: bright, clear colours with dark text (only supplements uses the brand green with white text).
// Product photos sit on the pale `tint`, never on the bright block, so the colour does not fight the image.
// `bg` is the block colour, `fg` the text colour
// that reads on it, `tint` a pale version for product-card backgrounds.
export type CategoryTheme = { bg: string; fg: string; tint: string; accent: string }

const THEMES: Record<string, CategoryTheme> = {
  supplements: { bg: "#00873F", fg: "#FFFFFF", tint: "#E3F4E8", accent: "#BDEB3B" },
  "health-care": { bg: "#7FA4FF", fg: "#10201A", tint: "#E6EBFF", accent: "#FFFFFF" },
  beauty: { bg: "#FF8FB8", fg: "#10201A", tint: "#FFEAF2", accent: "#FFFFFF" },
  "baby-mom": { bg: "#7CCBFF", fg: "#10201A", tint: "#E6F5FF", accent: "#FFFFFF" },
  "medical-devices": { bg: "#FF9A4D", fg: "#10201A", tint: "#FFEEDF", accent: "#FFFFFF" },
  nutrition: { bg: "#BDEB3B", fg: "#10201A", tint: "#F4FBD6", accent: "#FFFFFF" },
  "medical-orthopedic-surgical": { bg: "#A98BFF", fg: "#10201A", tint: "#EEE8FF", accent: "#FFFFFF" },
  "sexual-wellness": { bg: "#DD8BCB", fg: "#10201A", tint: "#F4E6F1", accent: "#FFFFFF" },
  grocery: { bg: "#FFD04A", fg: "#10201A", tint: "#FFF5DA", accent: "#FFFFFF" },
}

export const DEFAULT_THEME = THEMES.supplements

export const themeFor = (handle?: string | null): CategoryTheme =>
  (handle && THEMES[handle]) || DEFAULT_THEME
