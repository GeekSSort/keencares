// One colour block per category, kept soft on the eye: pale mid-tones with dark text (only supplements uses the brand green).
// `bg` is the block colour, `fg` the text colour
// that reads on it, `tint` a pale version for product-card backgrounds.
export type CategoryTheme = { bg: string; fg: string; tint: string; accent: string }

const THEMES: Record<string, CategoryTheme> = {
  supplements: { bg: "#00873F", fg: "#FFFFFF", tint: "#E3F4E8", accent: "#CBEBA4" },
  "health-care": { bg: "#B9CDF7", fg: "#10201A", tint: "#E6EBFF", accent: "#FFFFFF" },
  beauty: { bg: "#F8C3D6", fg: "#10201A", tint: "#FFEAF2", accent: "#FFFFFF" },
  "baby-mom": { bg: "#C3E4F8", fg: "#10201A", tint: "#E6F5FF", accent: "#FFFFFF" },
  "medical-devices": { bg: "#F9CFAB", fg: "#10201A", tint: "#FFEEDF", accent: "#FFFFFF" },
  nutrition: { bg: "#DDEFB4", fg: "#10201A", tint: "#F4FBD6", accent: "#FFFFFF" },
  "medical-orthopedic-surgical": { bg: "#D3C8F6", fg: "#10201A", tint: "#EEE8FF", accent: "#FFFFFF" },
  "sexual-wellness": { bg: "#E2C6DC", fg: "#10201A", tint: "#F4E6F1", accent: "#FFFFFF" },
  grocery: { bg: "#F8E0A3", fg: "#10201A", tint: "#FFF5DA", accent: "#FFFFFF" },
}

export const DEFAULT_THEME = THEMES.supplements

export const themeFor = (handle?: string | null): CategoryTheme =>
  (handle && THEMES[handle]) || DEFAULT_THEME
