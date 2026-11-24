import { themeFor } from "@lib/util/category-theme"
import type { CSSProperties } from "react"

/**
 * The colours of a catalogue page, as CSS variables the shared parts read (`--cat-*`). A page sets them once on its catalogue and
 * nothing inside has a colour of its own, so Winter, a category and any new page differ only by the theme they pass.
 *  ink / ink2: text and the dark buttons · accent: the bright colour (Apply, the selected chip) with ink text on it ·
 *  soft: filter chips · line / frame: the thin lines and the boxes' borders · link: links and the slider · muted: small print ·
 *  page: the phone's page colour · hover: a pale hover fill.
 */
export type CatalogTheme = Record<"ink" | "ink2" | "accent" | "accentHover" | "soft" | "softHover" | "line" | "frame" | "link" | "muted" | "page" | "hover", string>

export const themeStyle = (t: CatalogTheme): CSSProperties =>
  ({
    "--cat-ink": t.ink,
    "--cat-ink2": t.ink2,
    "--cat-accent": t.accent,
    "--cat-accent-hover": t.accentHover,
    "--cat-soft": t.soft,
    "--cat-soft-hover": t.softHover,
    "--cat-line": t.line,
    "--cat-frame": t.frame,
    "--cat-link": t.link,
    "--cat-muted": t.muted,
    "--cat-page": t.page,
    "--cat-hover": t.hover,
  }) as CSSProperties

/** the Winter page's blues, exactly as the Figma frames have them */
export const WINTER_THEME: CatalogTheme = {
  ink: "#0b2545",
  ink2: "#0e3a66",
  accent: "#9fdcff",
  accentHover: "#7fcfff",
  soft: "#e1f2fd",
  softHover: "#cfe9fb",
  line: "#d6e7f2",
  frame: "#bebebe",
  link: "#2b86cf",
  muted: "#4d6680",
  page: "#edf3f8",
  hover: "#f4faff",
}

/**
 * A category's colours: the shop's ink for text and buttons, the category's bright colour as the accent (the brand green, which
 * wants white text, uses its lime instead, so the ink text on an accent always reads) and its pale tint for the chips and the
 * phone page.
 */
export function categoryCatalogTheme(handle?: string | null): CatalogTheme {
  const c = themeFor(handle)
  const accent = c.fg.toUpperCase() === "#FFFFFF" ? c.accent : c.bg
  return {
    ink: "#0E281A",
    ink2: "#0E281A",
    accent,
    accentHover: `color-mix(in srgb, ${accent} 80%, #0E281A)`,
    soft: c.tint,
    softHover: `color-mix(in srgb, ${c.tint} 70%, ${accent})`,
    line: "rgb(14 40 26 / 0.15)",
    frame: "rgb(14 40 26 / 0.3)",
    link: "#00873F",
    muted: "rgb(14 40 26 / 0.65)",
    page: c.tint,
    hover: "rgb(14 40 26 / 0.04)",
  }
}
