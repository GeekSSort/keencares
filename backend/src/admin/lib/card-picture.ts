/**
 * The picture on a category's card under "Shop by category" on the home page, made ready in the browser before it is uploaded, so
 * staff can use any photo: a plain backdrop (white, or any one even colour) is cut away, the empty edges are trimmed and the rest is
 * sized to fit CARD_W x CARD_H. The shop draws it whole (contained) at the bottom of a 216 x 196 box on a pastel card, so a
 * transparent picture with no margin is what it wants; 440 x 400 is that box twice over, sharp on a high-density screen.
 * The decisions are plain functions, checked in __tests__/card-picture.unit.spec.ts; `prepareCardPicture` is the browser part.
 */
export const CARD_W = 440
export const CARD_H = 400
/** a small picture is enlarged at most this much (more only makes it blurry) */
const MAX_UPSCALE = 2
/** the photo is worked on at most this size (a 12-megapixel phone photo would be slow for nothing) */
const WORK = 1600

export type RGB = [number, number, number]
export type Box = { x: number; y: number; w: number; h: number }

/** corners this alike count as one backdrop colour */
const AGREE = 24
/** a pixel this close to the backdrop (the largest difference of its three colours) is backdrop... */
const SOLID = 16
/** ...and up to this close it is an edge, partly see-through, so the product's outline is not jagged */
const EDGE = 48

const diff = (d: Uint8ClampedArray, i: number, bg: RGB) => Math.max(Math.abs(d[i] - bg[0]), Math.abs(d[i + 1] - bg[1]), Math.abs(d[i + 2] - bg[2]))

/**
 * The backdrop colour, read from the four corners (RGBA): when they are opaque and alike, their average; otherwise null (a picture that
 * is already transparent, or a photo whose corners differ, keeps what it has).
 */
export function backdropOf(corners: [number, number, number, number][]): RGB | null {
  if (corners.length !== 4 || corners.some((c) => c[3] < 250)) return null
  const mean = [0, 1, 2].map((c) => corners.reduce((s, k) => s + k[c], 0) / 4)
  const spread = Math.max(...corners.flatMap((k) => [0, 1, 2].map((c) => Math.abs(k[c] - mean[c]))))
  return spread > AGREE ? null : (mean.map(Math.round) as RGB)
}

/** How see-through a backdrop pixel becomes: 0 (gone) when it is the backdrop, rising to 255 (kept) at the edge limit. */
export function alphaFor(d: number): number {
  if (d <= SOLID) return 0
  if (d >= EDGE) return 255
  return Math.round(((d - SOLID) / (EDGE - SOLID)) * 255)
}

/**
 * Cuts the backdrop away in place: every pixel joined to the picture's border by pixels close to `bg` (a flood from the edges, so a
 * white label inside a product that is enclosed by its outline is left alone) is made see-through. Returns how many pixels changed.
 */
export function cutBackdrop(d: Uint8ClampedArray, w: number, h: number, bg: RGB): number {
  const seen = new Uint8Array(w * h)
  const queue = new Int32Array(w * h)
  let head = 0
  let tail = 0
  const push = (p: number) => {
    if (seen[p]) return
    seen[p] = 1
    if (diff(d, p * 4, bg) < EDGE) queue[tail++] = p
  }
  for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x) }
  for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1) }
  let changed = 0
  while (head < tail) {
    const p = queue[head++]
    const i = p * 4
    const a = Math.min(d[i + 3], alphaFor(diff(d, i, bg)))
    if (a !== d[i + 3]) { d[i + 3] = a; changed++ }
    // an edge pixel stops the flood: only the backdrop itself spreads it, so it does not leak into a product of a similar colour
    if (diff(d, i, bg) > SOLID) continue
    const x = p % w
    if (x > 0) push(p - 1)
    if (x < w - 1) push(p + 1)
    if (p >= w) push(p - w)
    if (p < w * (h - 1)) push(p + w)
  }
  return changed
}

/** The smallest box holding every pixel that can be seen (alpha above 8); null for a picture with nothing left in it. */
export function trimBox(d: Uint8ClampedArray, w: number, h: number): Box | null {
  let x0 = w, y0 = h, x1 = -1, y1 = -1
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3] > 8) {
        if (x < x0) x0 = x
        if (x > x1) x1 = x
        if (y < y0) y0 = y
        if (y > y1) y1 = y
      }
    }
  }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 }
}

/** The size a w x h picture is drawn at: as large as fits inside CARD_W x CARD_H, never stretched, enlarged at most twice. */
export function fitCard(w: number, h: number): { w: number; h: number } {
  const scale = Math.min(CARD_W / w, CARD_H / h, MAX_UPSCALE)
  return { w: Math.max(1, Math.round(w * scale)), h: Math.max(1, Math.round(h * scale)) }
}

/**
 * The picture ready to upload, and whether its backdrop was cut away (so the page can offer to keep it). With `keepBackdrop` only the
 * size is changed. A file the browser cannot read (an iPhone HEIC, say) is returned as it was.
 */
export async function prepareCardPicture(file: File, { keepBackdrop = false } = {}): Promise<{ file: File; cut: boolean }> {
  if (!file.type.startsWith("image/") || file.type === "image/svg+xml") return { file, cut: false }
  try {
    const bmp = await createImageBitmap(file)
    const s = Math.min(1, WORK / Math.max(bmp.width, bmp.height))
    const w = Math.max(1, Math.round(bmp.width * s))
    const h = Math.max(1, Math.round(bmp.height * s))
    const work = document.createElement("canvas")
    work.width = w
    work.height = h
    const wc = work.getContext("2d", { willReadFrequently: true })!
    wc.imageSmoothingQuality = "high"
    wc.drawImage(bmp, 0, 0, w, h)
    const img = wc.getImageData(0, 0, w, h)
    const d = img.data
    const px = (x: number, y: number): [number, number, number, number] => { const i = (y * w + x) * 4; return [d[i], d[i + 1], d[i + 2], d[i + 3]] }
    const bg = keepBackdrop ? null : backdropOf([px(0, 0), px(w - 1, 0), px(0, h - 1), px(w - 1, h - 1)])
    const cut = bg ? cutBackdrop(d, w, h, bg) > 0 : false
    if (cut) wc.putImageData(img, 0, 0)
    const box = trimBox(d, w, h) ?? { x: 0, y: 0, w, h }
    const size = fitCard(box.w, box.h)
    const out = document.createElement("canvas")
    out.width = size.w
    out.height = size.h
    const oc = out.getContext("2d")!
    oc.imageSmoothingQuality = "high"
    oc.drawImage(work, box.x, box.y, box.w, box.h, 0, 0, size.w, size.h)
    // WebP keeps the see-through parts and is small; a browser that cannot write it (older Safari) hands back a PNG instead
    const blob: Blob | null = await new Promise((done) => out.toBlob(done, "image/webp", 0.9))
    if (!blob) return { file, cut: false }
    const ext = blob.type === "image/webp" ? "webp" : "png"
    return { file: new File([blob], `${file.name.replace(/\.\w+$/, "") || "category"}.${ext}`, { type: blob.type }), cut }
  } catch {
    return { file, cut: false }
  }
}
