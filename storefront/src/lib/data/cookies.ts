import "server-only"
import { cookies as nextCookies } from "next/headers"

// Secure cookies in production, except when the shop is served over plain http (an IP and port,
// no certificate): browsers drop a Secure cookie there, so the bag and sign-in would never stick.
export const SECURE_COOKIES =
  process.env.NODE_ENV === "production" &&
  !process.env.NEXT_PUBLIC_BASE_URL?.startsWith("http://")

export const getAuthHeaders = async (): Promise<
  { authorization: string } | Record<string, never>
> => {
  try {
    const cookies = await nextCookies()
    const token = cookies.get("_medusa_jwt")?.value

    if (!token) {
      return {}
    }

    return { authorization: `Bearer ${token}` }
  } catch {
    return {}
  }
}

export const getCacheTag = async (tag: string): Promise<string> => {
  try {
    const cookies = await nextCookies()
    // a visitor with no `_medusa_cache_id` cookie (the shop no longer sets it, so pages can be cached) shares the tag "<tag>-all"
    const cacheId = cookies.get("_medusa_cache_id")?.value || "all"

    return `${tag}-${cacheId}`
  } catch {
    return ""
  }
}

export const getCacheOptions = async (
  tag: string
): Promise<{ tags: string[] } | Record<string, never>> => {
  if (typeof window !== "undefined") {
    return {}
  }

  const cacheTag = await getCacheTag(tag)

  if (!cacheTag) {
    return {}
  }

  return { tags: [`${cacheTag}`] }
}

export const setAuthToken = async (token: string) => {
  const cookies = await nextCookies()
  cookies.set("_medusa_jwt", token, {
    maxAge: 60 * 60 * 24 * 7,
    httpOnly: true,
    sameSite: "lax",
    secure: SECURE_COOKIES,
  })
}

export const removeAuthToken = async () => {
  const cookies = await nextCookies()
  cookies.set("_medusa_jwt", "", {
    maxAge: -1,
  })
}

export const getCartId = async () => {
  const cookies = await nextCookies()
  return cookies.get("_medusa_cart_id")?.value
}

export const setCartId = async (cartId: string) => {
  const cookies = await nextCookies()
  cookies.set("_medusa_cart_id", cartId, {
    maxAge: 60 * 60 * 24 * 7,
    httpOnly: true,
    // "lax" (not "strict") so the bag survives the round trip through bKash / SSLCommerz
    sameSite: "lax",
    secure: SECURE_COOKIES,
  })
}

export const removeCartId = async () => {
  const cookies = await nextCookies()
  cookies.set("_medusa_cart_id", "", {
    maxAge: -1,
  })
}

/** Keep guest confirmation and invoice access separate from the next shopping cart. */
export const setOrderAccess = async (orderId: string, cartId: string) => {
  const cookies = await nextCookies()
  cookies.set(`_kc_order_${orderId}`, cartId, {
    maxAge: 60 * 60 * 24 * 7,
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: SECURE_COOKIES,
  })
}

export const getOrderAccessHeaders = async (orderId: string) => {
  const cookies = await nextCookies()
  const cartId = cookies.get(`_kc_order_${orderId}`)?.value
  return { ...(await getAuthHeaders()), ...(cartId ? { "x-kc-order-cart": cartId } : {}) }
}
