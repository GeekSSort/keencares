import "server-only"

/**
 * A product picture fetched by the server, for the routes that redraw one (`/api/photo`, `/api/og`). Only the hosts next/image
 * may resize are taken (the shop's API address, the Shopify CDN), so neither route is an open proxy; localhost only while
 * developing, or when the shop's API address itself is on this machine.
 */
const MAX_BYTES = 15 * 1024 * 1024

/** Where the shop's pictures live. The address fetched is always built on one of these, never on the caller's own. */
function origins() {
  const list = ["https://cdn.shopify.com", process.env.NEXT_PUBLIC_API_URL || "", process.env.MEDUSA_IMAGE_HOSTNAME ? `https://${process.env.MEDUSA_IMAGE_HOSTNAME}` : ""]
  if (process.env.NODE_ENV !== "production") list.push("http://localhost:9000")
  return list.flatMap((u) => (URL.canParse(u) ? [new URL(u)] : []))
}

function shopAddress(source: string) {
  if (!URL.canParse(source)) return null
  const asked = new URL(source)
  const origin = /^https?:$/.test(asked.protocol) && origins().find((o) => o.hostname === asked.hostname)
  if (!origin) return null
  const address = new URL(origin.origin)
  address.pathname = asked.pathname
  address.search = asked.search
  return address
}

/** The picture's bytes, or the answer to send instead when it may not be, or cannot be, fetched. */
export async function shopPhoto(source: string): Promise<Buffer | Response> {
  const address = shopAddress(source)
  if (!address) return new Response("Not a shop photo", { status: 400 })
  try {
    const res = await fetch(address, { redirect: "error", cache: "no-store", signal: AbortSignal.timeout(15_000) })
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
