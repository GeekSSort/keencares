import { useState } from "react"
import { T } from "../../lib/lang"
import { LOW } from "./types"
import { STATUS } from "../../lib/colors"

/**
 * Product photos come with different amounts of white space around the product, so a tube looks tiny next to a box.
 * This finds the product inside the photo (everything that is not near-white) and zooms so each one fills the same
 * share of the tile. If the photo cannot be read (no CORS), it is shown as it is.
 */
export function Photo({ src }: { src: string }) {
  const [transform, setTransform] = useState<string>()
  const measure = (img: HTMLImageElement) => {
    try {
      const N = 48
      const c = document.createElement("canvas")
      c.width = c.height = N
      const ctx = c.getContext("2d")!
      ctx.fillStyle = "#fff"
      ctx.fillRect(0, 0, N, N)
      const k = N / Math.max(img.naturalWidth, img.naturalHeight)
      const w = img.naturalWidth * k, h = img.naturalHeight * k
      ctx.drawImage(img, (N - w) / 2, (N - h) / 2, w, h)
      const d = ctx.getImageData(0, 0, N, N).data
      let x0 = N, y0 = N, x1 = -1, y1 = -1
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const i = (y * N + x) * 4
        if (d[i] < 235 || d[i + 1] < 235 || d[i + 2] < 235) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
      }
      if (x1 < 0) return
      const bw = (x1 - x0 + 1) / N, bh = (y1 - y0 + 1) / N
      const scale = Math.min(0.8 / bw, 0.8 / bh, 4)
      const cx = (x0 + x1 + 1) / 2 / N, cy = (y0 + y1 + 1) / 2 / N
      setTransform(`scale(${scale.toFixed(3)}) translate(${((0.5 - cx) * 100).toFixed(1)}%, ${((0.5 - cy) * 100).toFixed(1)}%)`)
    } catch { /* tainted canvas: leave the photo as it is */ }
  }
  return <img src={src} alt="" loading="lazy" crossOrigin="anonymous" onLoad={(e) => measure(e.currentTarget)} style={{ transform }} className="h-full w-full object-contain mix-blend-multiply" />
}

/** How many are on the shelf, as a solid coloured pill: green is fine, amber is running out, red is gone. Quiet text when not counted yet. */
export function StockPill({ available }: { available: number | null }) {
  if (available === null) return <span className="txt-compact-xsmall whitespace-nowrap text-ui-fg-muted"><T en="Not counted" bn="গোনা হয়নি" /></span>
  // the traffic-light status colours (lib/colors.ts): red gone, amber running out (dark words), green fine
  const style = available <= 0 ? { backgroundColor: STATUS.bad, color: "#fff" } : available <= LOW ? { backgroundColor: STATUS.warn, color: "#10201A" } : { backgroundColor: STATUS.ok, color: "#fff" }
  return (
    <span style={style} className="txt-compact-small-plus inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2.5 py-0.5 tabular-nums shadow-xs">
      {available <= 0 ? <T en="Out of stock" bn="স্টক শেষ" /> : available <= LOW ? <T en={`Only ${available} left`} bn={`মাত্র ${available}টি বাকি`} /> : <T en={`${available} in stock`} bn={`${available}টি আছে`} />}
    </span>
  )
}
