import "server-only"

/** Sends a relayed event to the backend, which holds the Conversions API token (backend/src/api/store/kc/ad-events). Never throws. */
const BACKEND = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"

export function shopperIp(req: Request) {
  const h = req.headers
  return (h.get("cf-connecting-ip") || h.get("x-forwarded-for")?.split(",")[0] || h.get("x-real-ip") || "").trim().slice(0, 64)
}

export async function relay(path: string, req: Request, body: unknown) {
  const ip = shopperIp(req)
  try {
    const r = await fetch(`${BACKEND}${path}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-publishable-api-key": process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY || "",
        ...(ip ? { "x-forwarded-for": ip } : {}),
        "user-agent": req.headers.get("user-agent")?.slice(0, 400) || "",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(4000),
      cache: "no-store",
    })
    return r.ok
  } catch {
    return false
  }
}
