import "server-only"
import { readFile } from "node:fs/promises"
import path from "node:path"
import sharp from "sharp"

/**
 * The KeenCares mark put on a product photo that is saved (see lib/util/photo-save.ts): the "Medium" sample the owner chose
 * (8 Dec 2026): the logo in dark grey at 16%, repeated on a slant (-30°), with a thin brick-wall grid at 14% between the logos,
 * over the whole picture so it cannot be cropped away. The photo keeps its own size (at most 1600 px on its long side) and the
 * pattern is drawn at a scale that matches it, so a small photo gets the same look as a big one.
 */
const REF = 1200 // the pattern's numbers below are for a 1200 px picture
const LOGO_W = 240
const GAP = 130
const LOGO_OPACITY = 0.16
const LINE_OPACITY = 0.14
const INK = { r: 40, g: 40, b: 40 }
const MAX = 1600

let logoSvg: Promise<Buffer> | null = null
const readLogo = () => (logoSvg ??= readFile(path.join(process.cwd(), "public", "keencares-logo.svg")))

/** The logo's shape filled with one colour, as a PNG at the given width. */
async function inkLogo(width: number) {
  const alpha = await sharp(await readLogo(), { density: 300 }).resize({ width }).ensureAlpha().extractChannel("alpha").raw().toBuffer({ resolveWithObject: true })
  const { width: w, height: h } = alpha.info
  const png = await sharp({ create: { width: w, height: h, channels: 3, background: INK } })
    .joinChannel(alpha.data, { raw: { width: w, height: h, channels: 1 } })
    .png()
    .toBuffer()
  return { b64: png.toString("base64"), w, h }
}

/** The pattern for a picture of width x height, as an SVG (every logo whole: placed one by one on a grid wider than the picture). */
async function pattern(width: number, height: number): Promise<Buffer> {
  const k = Math.max(width, height) / REF
  const logo = await inkLogo(Math.max(40, Math.round(LOGO_W * k)))
  const gap = GAP * k
  const tw = logo.w + gap
  const th = logo.h + gap * 1.6
  const span = Math.max(width, height)
  const from = -span, to = span * 2
  let logos = ""
  let grid = ""
  for (let r = 0, y = from; y < to; r++, y += th) {
    const shift = r % 2 ? tw / 2 : 0
    for (let x = from + shift; x < to; x += tw) {
      logos += `<image href="data:image/png;base64,${logo.b64}" x="${(x + gap / 2).toFixed(1)}" y="${(y + (th - logo.h) / 2).toFixed(1)}" width="${logo.w}" height="${logo.h}" opacity="${LOGO_OPACITY}"/>`
      grid += `M${x.toFixed(1)} ${y.toFixed(1)} V${(y + th).toFixed(1)} `
    }
    grid += `M${from} ${y.toFixed(1)} H${to} `
  }
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><g transform="rotate(-30 ${width / 2} ${height / 2})">` +
      `<path d="${grid}" stroke="rgb(${INK.r},${INK.g},${INK.b})" stroke-width="${Math.max(1, 1.5 * k).toFixed(2)}" opacity="${LINE_OPACITY}" fill="none"/>${logos}</g></svg>`
  )
}

/** The photo with the KeenCares pattern on it, as a JPEG (transparent parts become white, like the shop's photo boxes). */
export async function watermark(photo: Buffer): Promise<Buffer> {
  const flat = await sharp(photo, { failOn: "none" })
    .rotate()
    .resize(MAX, MAX, { fit: "inside", withoutEnlargement: true })
    .flatten({ background: "#ffffff" })
    .png()
    .toBuffer({ resolveWithObject: true })
  const { width, height } = flat.info
  return sharp(flat.data)
    .composite([{ input: await pattern(width, height) }])
    .jpeg({ quality: 88, mozjpeg: true })
    .toBuffer()
}
