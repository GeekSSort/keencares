// One colour block per category: bright, clear colours with dark text (only supplements uses the brand green with white text).
// Product photos no longer use these: every product photo sits on one colour, `bg-blk-photo` (the Baby & Mom blue, `--kc-photo`).
// `bg` is the block colour, `fg` the text colour that reads on it, `tint` a pale version (hero panels, catalogue pages).
export type CategoryTheme = { bg: string; fg: string; tint: string; accent: string }

const THEMES: Record<string, CategoryTheme> = {
  supplements: { bg: "#00873F", fg: "#FFFFFF", tint: "#E3F4E8", accent: "#E0FA58" },
  "health-care": { bg: "#7FA4FF", fg: "#0E281A", tint: "#E3E7FC", accent: "#FFFFFF" }, // tint measured from the design reference
  beauty: { bg: "#FF8FB8", fg: "#0E281A", tint: "#FDE2EB", accent: "#FFFFFF" }, // tint measured from the design reference
  "baby-mom": { bg: "#7CCBFF", fg: "#0E281A", tint: "#DCEFF8", accent: "#FFFFFF" }, // the live site's Baby & Mom hero panel (rgb 220,239,248), the colour baked into its picture
  "medical-devices": { bg: "#FF9A4D", fg: "#0E281A", tint: "#FFEEDF", accent: "#FFFFFF" },
  nutrition: { bg: "#E0FA58", fg: "#0E281A", tint: "#F4FBD6", accent: "#FFFFFF" },
  "medical-orthopedic-surgical": { bg: "#A98BFF", fg: "#0E281A", tint: "#EEE8FF", accent: "#FFFFFF" },
  "sexual-wellness": { bg: "#DD8BCB", fg: "#0E281A", tint: "#F4E6F1", accent: "#FFFFFF" },
  grocery: { bg: "#FFD04A", fg: "#0E281A", tint: "#FCF4D4", accent: "#FFFFFF" }, // tint measured from the design reference
}

export const DEFAULT_THEME = THEMES.supplements

export const themeFor = (handle?: string | null): CategoryTheme =>
  (handle && THEMES[handle]) || DEFAULT_THEME

// The soft card colours for lists of categories (the home "Shop by category" grid). They go round by position, not by category, so
// neighbours always differ: pink, lavender, cream, mint, blue. Measured from the design reference.
export const CARD_TONES = ["#FCE6F0", "#EAEAFC", "#FEF6DE", "#EAFAEE", "#E6EEFE"] as const
export const cardTone = (index: number) => CARD_TONES[index % CARD_TONES.length]
