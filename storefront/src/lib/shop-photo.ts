import "server-only"
import { canOptimise } from "./util/banner-image"

/**
 * A product picture fetched by the server, for the routes that redraw one (`/api/photo`, `/api/og`). Only the hosts next/image
 * may resize are taken (the shop's API address, the Shopify CDN), so neither route is an open proxy; localhost only while
 * developing, or when the shop's API address itself is on this machine.
 */
const MAX_BYTES = 15 * 1024 * 1024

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

/** The picture's bytes, or the answer to send instead when it may not be, or cannot be, fetched. */
export async function shopPhoto(source: string): Promise<Buffer | Response> {
  if (!/^https?:\/\//.test(source) || !canOptimise(source, hosts())) return new Response("Not a shop photo", { status: 400 })
  try {
    const res = await fetch(source, { redirect: "error", cache: "no-store", signal: AbortSignal.timeout(15_000) })
    const size = Number(res.headers.get("content-length") || 0)
    if (!res.ok || !(res.headers.get("content-type") || "").startsWith("image/") || size > MAX_BYTES) return new Response("Photo not found", { status: 404 })
    const photo = Buffer.from(await res.arrayBuffer())
    return photo.length > MAX_BYTES ? new Response("Photo too large", { status: 413 }) : photo
  } catch {
    return new Response("Photo could not be fetched", { status: 502 })
  }
}

/** The last few dozen finished pictures, so the same one is not drawn again and again. */
export function pictureCache(keep = 40) {
  const made = new Map<string, Buffer>()
  return async (source: string, draw: (photo: Buffer) => Promise<Buffer>): Promise<Buffer | Response> => {
    const kept = made.get(source)
    if (kept) {
      made.delete(source)
      made.set(source, kept) // most recent last
      return kept
    }
    const photo = await shopPhoto(source)
    if (photo instanceof Response) return photo
    let jpeg: Buffer
    try {
      jpeg = await draw(photo)
    } catch {
      return new Response("Not a picture", { status: 415 })
    }
    made.set(source, jpeg)
    if (made.size > keep) made.delete(made.keys().next().value!)
    return jpeg
  }
}
