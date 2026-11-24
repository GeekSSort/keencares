/**
 * Product photos are fitted into a 1200 x 1200 square before they are uploaded, so staff can use a phone photo as it is.
 * The shop draws a product photo whole (contained) in a square and blends it into the page colour, so a square canvas with a plain
 * background and a little margin is what it wants. The two decisions (where the photo goes, what colour the empty space is) are plain
 * functions, checked in __tests__/photo-fit.unit.spec.ts; `fitSquare` is the browser part.
 */
export const SQUARE = 1200
const MARGIN = 0.04
/** a small photo is enlarged at most this much (more only makes it blurry) */
const MAX_UPSCALE = 2

export type Rect = { x: number; y: number; w: number; h: number }
export type RGB = [number, number, number]

/** Where a w x h photo goes inside a size x size square: as large as fits inside the margin, never stretched, centred. */
export function fitRect(w: number, h: number, size = SQUARE, margin = MARGIN): Rect {
  const box = size * (1 - 2 * margin)
  const scale = Math.min(box / w, box / h, MAX_UPSCALE)
  const rw = Math.round(w * scale)
  const rh = Math.round(h * scale)
  return { x: Math.round((size - rw) / 2), y: Math.round((size - rh) / 2), w: rw, h: rh }
}

const WHITE: RGB = [255, 255, 255]
const AGREE = 24
const NEAR_WHITE = 235

/**
 * The colour of the empty space around the photo. The four corners (already shown over white, so a transparent corner counts as white)
 * decide: when they are alike the space takes their colour, so a photo on a grey or coloured backdrop has no frame; when they differ, or
 * are close to white, it is pure white (which the shop's blend makes disappear).
 */
export function pickBackground(corners: RGB[]): RGB {
  if (corners.length !== 4) return WHITE
  const mean = [0, 1, 2].map((c) => corners.reduce((s, k) => s + k[c], 0) / 4)
  const spread = Math.max(...corners.flatMap((k) => [0, 1, 2].map((c) => Math.abs(k[c] - mean[c]))))
  if (spread > AGREE || Math.min(...mean) >= NEAR_WHITE) return WHITE
  return mean.map(Math.round) as RGB
}

/** A photo as a 1200 x 1200 JPEG with its empty space filled; a file the browser cannot read (an iPhone HEIC, say) is returned as it was. */
export async function fitSquare(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/svg+xml") return file
  try {
    const bmp = await createImageBitmap(file)
    // read the four corners from a tiny copy, composited over white
    const probe = document.createElement("canvas")
    probe.width = probe.height = 32
    const pc = probe.getContext("2d", { willReadFrequently: true })!
    pc.fillStyle = "#fff"
    pc.fillRect(0, 0, 32, 32)
    pc.drawImage(bmp, 0, 0, 32, 32)
    const px = (x: number, y: number): RGB => { const d = pc.getImageData(x, y, 1, 1).data; return [d[0], d[1], d[2]] }
    const [r, g, b] = pickBackground([px(0, 0), px(31, 0), px(0, 31), px(31, 31)])
    const out = document.createElement("canvas")
    out.width = out.height = SQUARE
    const oc = out.getContext("2d")!
    oc.fillStyle = `rgb(${r},${g},${b})`
    oc.fillRect(0, 0, SQUARE, SQUARE)
    const at = fitRect(bmp.width, bmp.height)
    oc.imageSmoothingQuality = "high"
    oc.drawImage(bmp, at.x, at.y, at.w, at.h)
    const blob: Blob | null = await new Promise((done) => out.toBlob(done, "image/jpeg", 0.88))
    return blob ? new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : file
  } catch {
    return file
  }
}
