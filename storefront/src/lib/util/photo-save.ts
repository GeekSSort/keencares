/**
 * Saving a product photo gives the KeenCares-marked copy; the page itself shows the clean one.
 *
 * On a computer, right-clicking a product photo (any picture inside a `bg-blk-photo` box, the one background every product photo
 * sits on, or a `data-product-photo` box: the product page's gallery) opens the shop's own small menu instead of the browser's; its "Save image" downloads `/api/photo?u=<the photo>`, which
 * returns the photo with the KeenCares pattern on it (`lib/watermark.ts`). Dragging a product photo out of the page is switched off.
 * Phones already have no save menu on pictures (`-webkit-touch-callout: none` in globals.css). A screenshot, the browser's developer
 * tools or a scraper still get the clean photo: this stops the ordinary "Save image as", not a determined copier.
 *
 * Pure helpers, checked by photo-save.check.mts.
 */

export const SAVE_ROUTE = "/api/photo"

/** The photo's own address behind what the browser shows: `/_next/image?url=X&w=..` is unwrapped to X; a plain address stays. */
export function photoSource(shown: string, origin: string): string | null {
  let u: URL
  try {
    u = new URL(shown, origin)
  } catch {
    return null
  }
  if (u.pathname === "/_next/image") {
    const inner = u.searchParams.get("url")
    if (!inner) return null
    try {
      return new URL(inner, origin).href
    } catch {
      return null
    }
  }
  return u.protocol === "http:" || u.protocol === "https:" ? u.href : null
}

/** The address that downloads the marked copy. */
export const saveHref = (source: string) => `${SAVE_ROUTE}?u=${encodeURIComponent(source)}`

/** A tidy file name for the download: the photo's own name (letters, digits, dashes), prefixed with the shop's name. */
export function saveName(source: string): string {
  let base = ""
  try {
    base = new URL(source).pathname.split("/").pop() || ""
  } catch {
    // not an address: the plain name below
  }
  base = base.replace(/\.[a-z0-9]+$/i, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80)
  return `keencares-${base || "photo"}.jpg`
}
