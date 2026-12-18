import { pictureCache } from "@lib/shop-photo"
import { saveName } from "@lib/util/photo-save"
import { watermark } from "@lib/watermark"

/**
 * GET /api/photo?u=<a product photo's address>: the photo with the KeenCares pattern on it, as a download. What a shopper gets
 * from "Save image" on a product photo (see lib/util/photo-save.ts); the page itself shows the clean photo.
 *
 * Only the shop's own pictures are taken (`shopPhoto` in lib/shop-photo.ts). The finished pictures are kept in memory (a few dozen, the most recent) and the
 * browser and Cloudflare may keep them for a day: saving is rare, so the server marks each photo about once.
 */
const marked = pictureCache()

const reply = (jpeg: Buffer, source: string) =>
  new Response(new Uint8Array(jpeg), {
    headers: {
      "content-type": "image/jpeg",
      "content-disposition": `attachment; filename="${saveName(source)}"`,
      "cache-control": "public, max-age=86400",
      "x-robots-tag": "noindex",
    },
  })

export async function GET(req: Request) {
  const source = new URL(req.url).searchParams.get("u") || ""
  const jpeg = await marked(source, watermark)
  return jpeg instanceof Response ? jpeg : reply(jpeg, source)
}
