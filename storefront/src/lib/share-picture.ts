import "server-only"
import { readFile } from "node:fs/promises"
import path from "node:path"
import sharp from "sharp"

/**
 * The picture Facebook, WhatsApp, Messenger, X and LinkedIn show for a shared product: 1200 x 630 (the shape they all ask for)
 * JPEG, the whole photo in the middle on white with the KeenCares logo in the corner. In the middle, because WhatsApp often
 * shows only a square cut from the centre.
 */
const W = 1200
const H = 630

let logo: Promise<Buffer> | null = null
const readLogo = () =>
  (logo ??= readFile(path.join(process.cwd(), "public", "keencares-logo.svg")).then((svg) => sharp(svg, { density: 300 }).resize({ width: 210 }).png().toBuffer()))

export async function sharePicture(photo: Buffer): Promise<Buffer> {
  const fitted = await sharp(photo, { failOn: "none" })
    .rotate()
    .resize(W - 100, H - 40, { fit: "inside" })
    .flatten({ background: "#ffffff" })
    .png()
    .toBuffer({ resolveWithObject: true })
  const mark = await sharp(await readLogo()).toBuffer({ resolveWithObject: true })
  return sharp({ create: { width: W, height: H, channels: 3, background: "#ffffff" } })
    .composite([
      { input: fitted.data, left: Math.round((W - fitted.info.width) / 2), top: Math.round((H - fitted.info.height) / 2) },
      // multiply: the logo stays readable and a photo that reaches the corner still shows through it
      { input: mark.data, left: 30, top: H - mark.info.height - 28, blend: "multiply" },
    ])
    .jpeg({ quality: 86, mozjpeg: true })
    .toBuffer()
}
