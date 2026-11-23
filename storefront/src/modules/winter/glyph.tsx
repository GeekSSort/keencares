/** A snowflake glyph as drawn in the Figma winter frames (white at 55% on the hero, pale blue #BFDDF2 beside the products). */
export default function Glyph({ size, color = "white", opacity = 0.55 }: { size: number; color?: string; opacity?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 25 25" fill="none" stroke={color} strokeWidth="1.6" strokeLinecap="round" opacity={opacity} aria-hidden>
      <path d="M8.48 6.11L16.52 18.89M4.93 12.8L20.07 12.2M8.95 19.2L16.05 5.8" />
      <path d="M7.6 8.26L10.21 8.86L10.8 6.25M14.2 18.75L14.79 16.14L17.4 16.74M6.64 14.67L8.45 12.73L6.51 10.92M18.36 10.33L16.55 12.27L18.49 14.08M8.01 16.85L10.54 16.05L11.33 18.59M16.99 8.15L14.46 8.95L13.67 6.41" />
    </svg>
  )
}

/**
 * the pale snowflakes down the sides of the product area, from the frame: [side, top %, size px]. They sit in the page's
 * 24 px side gutter (the frame's margins are wider than the site's), so they never touch the filters or the products.
 */
export const CATALOG_GLYPHS: ["left" | "right", number, number][] = [
  ["left", 7.4, 19], ["left", 38.2, 16], ["left", 67.3, 20], ["left", 92.7, 19], ["right", 4.7, 20], ["right", 32.9, 17], ["right", 61.5, 22], ["right", 89.6, 14],
]
