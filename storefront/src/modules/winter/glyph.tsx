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
 * Pale snowflakes falling through the product area, behind the cards: [left %, top % (where it rests with reduced motion),
 * size px, seconds to fall]. The first eight are the frame's own, down the two sides; the rest are spread across.
 */
export const CATALOG_GLYPHS: number[][] = [
  [0.4, 7.4, 19, 26], [0.6, 38.2, 16, 31], [0.3, 67.3, 20, 24], [0.8, 92.7, 19, 29],
  [98.2, 4.7, 20, 27], [98.5, 32.9, 17, 33], [98.0, 61.5, 22, 23], [98.6, 89.6, 14, 30],
  [12, 20, 15, 35], [27, 55, 18, 28], [41, 10, 14, 37], [55, 75, 20, 25], [68, 30, 16, 34], [83, 50, 18, 27], [35, 88, 13, 39], [76, 95, 15, 32],
]

/** one falling flake of the product area (the keyframes are in the hero's snow styles) */
export function FallingGlyph({ g: [x, y, s, dur], i }: { g: number[]; i: number }) {
  const style = {
    left: `${x}%`,
    top: `${y}%`,
    "--dur": `${dur}s`,
    "--delay": `-${((y / 100) * dur).toFixed(1)}s`,
    "--sway": `${(i % 2 ? 1 : -1) * (10 + ((i * 7) % 14))}px`,
  } as React.CSSProperties
  return (
    <span aria-hidden className="kc-drop absolute" style={style}>
      <span className="kc-drop-in block">
        <Glyph size={s} color="#bfddf2" opacity={1} />
      </span>
    </span>
  )
}
