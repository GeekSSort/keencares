import { canOptimise } from "./banner-image"
import { getBaseURL } from "./env"

/**
 * The `og:image` of a page about one picture. A shop photo goes through `/api/og`, which draws it 1200 x 630; a picture from any
 * other address (the route would refuse it) is named as it is.
 */
export function shareImage(src: string, alt: string) {
  if (!canOptimise(src)) return { url: src, alt }
  return { url: `${getBaseURL()}/api/og?u=${encodeURIComponent(src)}`, width: 1200, height: 630, type: "image/jpeg", alt }
}
