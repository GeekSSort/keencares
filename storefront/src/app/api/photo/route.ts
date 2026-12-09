import { canOptimise } from "@lib/util/banner-image"
import { saveName } from "@lib/util/photo-save"
import { watermark } from "@lib/watermark"

/**
 * GET /api/photo?u=<a product photo's address>: the photo with the KeenCares pattern on it, as a download. What a shopper gets
 * from "Save image" on a product photo (see lib/util/photo-save.ts); the page itself shows the clean photo.
 *
 * Only pictures from the hosts next/image may resize (the shop's API address, the Shopify CDN) are taken, so this is not an
 * open proxy; localhost only while developing. The finished pictures are kept in memory (a few dozen, the most recent) and the
 * browser and Cloudflare may keep them for a day: saving is rare, so the server marks each photo about once.
 */
const MAX_BYTES = 15 * 1024 * 1024
const KEEP = 40
const made = new Map<string, Buffer>()

function hosts() {
  const host = (u: string) => {
    try {
      return new URL(u).hostname
    } catch {
      return ""
    }
  }
  const list = ["cdn.shopify.com", host(process.env.NEXT_PUBLIC_API_URL || ""), process.env.MEDUSA_IMAGE_HOSTNAME || ""]
  if (process.env.NODE_ENV !== "production") list.push("localhost")
  return list.filter(Boolean)
}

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
  if (!/^https?:\/\//.test(source) || !canOptimise(source, hosts())) return new Response("Not a shop photo", { status: 400 })

  const kept = made.get(source)
  if (kept) {
    made.delete(source)
    made.set(source, kept) // most recent last
    return reply(kept, source)
  }

  let photo: Buffer
  try {
    const res = await fetch(source, { redirect: "error", cache: "no-store", signal: AbortSignal.timeout(15_000) })
    const size = Number(res.headers.get("content-length") || 0)
    if (!res.ok || !(res.headers.get("content-type") || "").startsWith("image/") || size > MAX_BYTES) return new Response("Photo not found", { status: 404 })
    photo = Buffer.from(await res.arrayBuffer())
    if (photo.length > MAX_BYTES) return new Response("Photo too large", { status: 413 })
  } catch {
    return new Response("Photo could not be fetched", { status: 502 })
  }

  let jpeg: Buffer
  try {
    jpeg = await watermark(photo)
  } catch {
    return new Response("Not a picture", { status: 415 })
  }
  made.set(source, jpeg)
  if (made.size > KEEP) made.delete(made.keys().next().value!)
  return reply(jpeg, source)
}
