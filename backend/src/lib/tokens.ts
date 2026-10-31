import crypto from "crypto"
import { env } from "./urls"

/** Short signed token for links sent by SMS (order confirmation, cart recovery). */
export function signToken(value: string) {
  const secret = env("COOKIE_SECRET", "supersecret")
  return crypto.createHmac("sha256", secret).update(value).digest("base64url").slice(0, 16)
}
export const verifyToken = (value: string, token: string) => {
  const a = Buffer.from(signToken(value))
  const b = Buffer.from(String(token || ""))
  return a.length === b.length && crypto.timingSafeEqual(a, b)
}

export const sha256 = (s: string) => crypto.createHash("sha256").update(s).digest("hex")
