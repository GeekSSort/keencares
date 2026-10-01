import { NextRequest, NextResponse } from "next/server"

/** bKash / SSLCommerz send paid customers here: forget the finished cart, show the order. */
export async function GET(req: NextRequest, ctx: { params: Promise<{ countryCode: string }> }) {
  const { countryCode } = await ctx.params
  const order = req.nextUrl.searchParams.get("order")
  const target = new URL(order && /^order_[\w]+$/.test(order) ? `/${countryCode}/order/${order}/confirmed?paid=1` : `/${countryCode}/account/orders`, req.url)
  const res = NextResponse.redirect(target, 303)
  res.cookies.set("_medusa_cart_id", "", { maxAge: -1, path: "/" })
  return res
}
