import { saveCheckoutDetails, type SaveDetailsInput } from "@lib/data/checkout"
import { NextResponse } from "next/server"

/**
 * The checkout's background save (see `saveCheckoutDetails`). A route, not a server action: Next runs a page's server actions one at a time,
 * so a save in flight would hold up the delivery choice and Place order behind it. The bag is the visitor's own (cart cookie); nothing is cached.
 */
export async function POST(req: Request) {
  let body: SaveDetailsInput
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ ok: false }, { status: 400, headers: { "cache-control": "no-store" } })
  }
  const str = (v: unknown) => (typeof v === "string" ? v.slice(0, 400) : "")
  const ok = await saveCheckoutDetails({
    name: str(body.name), phone: str(body.phone), email: str(body.email), district: str(body.district), area: str(body.area),
    address: str(body.address), note: str(body.note), sms_ok: body.sms_ok === true, countryCode: str(body.countryCode) || "bd",
  })
  return NextResponse.json({ ok }, { headers: { "cache-control": "no-store" } })
}
