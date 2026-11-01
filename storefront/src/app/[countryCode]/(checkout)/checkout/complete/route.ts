import { NextRequest, NextResponse } from "next/server"
import { SECURE_COOKIES } from "@lib/data/cookies"
import { publicPath } from "@lib/util/country-path"

/** bKash / SSLCommerz send paid customers here: forget the finished cart, show the order. */
export async function GET(req: NextRequest, ctx: { params: Promise<{ countryCode: string }> }) {
  const raw = await ctx.params
  // the country code becomes part of the redirect path; "%2Fevil.example" would make it an off-site redirect
  // (a fake bKash / SSLCommerz page), so only a real two-letter code is allowed
  const countryCode = /^[a-z]{2}$/.test(raw.countryCode) ? raw.countryCode : "bd"
  const order = req.nextUrl.searchParams.get("order")
  const target = new URL(order && /^order_[\w]+$/.test(order) ? publicPath(countryCode, `/order/${order}/confirmed?paid=1`) : publicPath(countryCode, "/account/orders"), req.url)
  const res = NextResponse.redirect(target, 303)
  const cartId = req.cookies.get("_medusa_cart_id")?.value
  if (order && /^order_[\w]+$/.test(order) && cartId) {
    res.cookies.set(`_kc_order_${order}`, cartId, { maxAge: 60 * 60 * 24 * 7, path: "/", httpOnly: true, sameSite: "lax", secure: SECURE_COOKIES })
  }
  res.cookies.set("_medusa_cart_id", "", { maxAge: -1, path: "/" })
  return res
}
