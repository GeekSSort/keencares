import { sharePicture } from "@lib/share-picture"
import { pictureCache } from "@lib/shop-photo"

/** GET /api/og?u=<a product photo's address>: the 1200 x 630 picture a shared product link shows (see lib/share-picture.ts). */
const made = pictureCache()

export async function GET(req: Request) {
  const jpeg = await made(new URL(req.url).searchParams.get("u") || "", sharePicture)
  if (jpeg instanceof Response) return jpeg
  return new Response(new Uint8Array(jpeg), { headers: { "content-type": "image/jpeg", "cache-control": "public, max-age=604800" } })
}
