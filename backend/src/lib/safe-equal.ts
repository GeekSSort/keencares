import crypto from "crypto"

/**
 * Constant-time string compare, for secrets such as a webhook token. A plain `a === b` stops at the first byte that differs, so the
 * time it takes leaks how much of a guess was right and a token can be found a byte at a time. `timingSafeEqual` always looks at every
 * byte. The length is compared first (and that does leak the length), because `timingSafeEqual` throws on buffers of different sizes.
 */
export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(String(a))
  const bb = Buffer.from(String(b))
  if (ab.length !== bb.length) return false
  return crypto.timingSafeEqual(ab, bb)
}
