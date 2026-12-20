import { CONSENT_COOKIE, parseConsent } from "@lib/tracking/consent"
import { FB_COOKIE_DAYS, fbCookies } from "@lib/tracking/fb-cookies"
import { relay } from "@lib/tracking/relay"
import { cookies } from "next/headers"

/**
 * POST /api/ev: the browser's copy of a Meta event (lib/tracking/track.ts `mirror`), passed to the backend, which sends it to Meta's
 * Conversions API with the same event_id (Meta keeps one) and the shopper's IP and browser. Same address as the shop, so ad blockers
 * and Safari leave it alone. It also writes Meta's `_fbp` / `_fbc` as long-lived first-party cookies (fb-cookies.ts).
 * Never Purchase or Subscribe: the backend sends those from the order itself and refuses them here. Outside `proxy.ts` (`/api` is excluded).
 */
export async function POST(req: Request) {
  const jar = await cookies()
  if (!parseConsent(jar.get(CONSENT_COOKIE)?.value).marketing) return new Response(null, { status: 204 })
  const text = await req.text()
  if (text.length > 16_000) return new Response(null, { status: 413 })
  let ev: Record<string, unknown>
  try { ev = JSON.parse(text) } catch { return new Response(null, { status: 400 }) }
  if (!ev || typeof ev.event_name !== "string" || typeof ev.event_id !== "string") return new Response(null, { status: 400 })

  const fb = fbCookies({ fbp: jar.get("_fbp")?.value, fbc: jar.get("_fbc")?.value, url: typeof ev.url === "string" ? ev.url : "", now: Date.now(), random: String(Math.floor(Math.random() * 1e10)) })
  await relay("/store/kc/ad-events", req, { ...ev, fbp: fb.fbp, fbc: fb.fbc })

  const res = new Response(null, { status: 204, headers: { "cache-control": "no-store" } })
  const secure = new URL(req.url).protocol === "https:" || req.headers.get("x-forwarded-proto") === "https"
  for (const [name, value] of Object.entries(fb.set)) {
    res.headers.append("set-cookie", `${name}=${value}; Max-Age=${FB_COOKIE_DAYS * 86400}; Path=/; SameSite=Lax${secure ? "; Secure" : ""}`)
  }
  return res
}
