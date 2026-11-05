const hostOf = (url: string) => {
  try {
    return new URL(url).hostname
  } catch {
    return ""
  }
}

/**
 * Hosts `next/image` may resize pictures from (the `remotePatterns` in next.config.js): this shop's API address, the Shopify CDN
 * the catalogue came from, and localhost while developing. The shop's own address is read at run time from NEXT_PUBLIC_API_URL.
 */
const optimisable = () => ["localhost", "cdn.shopify.com", hostOf(process.env.NEXT_PUBLIC_API_URL || ""), process.env.MEDUSA_IMAGE_HOSTNAME || ""].filter(Boolean)

/**
 * A banner picture can be uploaded or pasted from any address. One on an allowed host is resized and sent as WebP / AVIF through
 * /_next/image (cached at Cloudflare for 30 days); any other address is shown as it is, because /_next/image would refuse it.
 */
export function canOptimise(src: string, hosts: string[] = optimisable()): boolean {
  const host = hostOf(src)
  return !!host && hosts.includes(host)
}
