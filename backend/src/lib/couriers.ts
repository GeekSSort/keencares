import { MedusaError } from "@medusajs/framework/utils"
import { env, normalizeBdPhone } from "./bd"

export type CourierName = "steadfast" | "pathao"
export type Booking = { consignment_id: string; tracking_code: string; tracking_url?: string; raw_status?: string }
export type Unified = "booked" | "in_transit" | "delivered" | "cancelled"
export type Parcel = {
  invoice: string
  name: string
  phone: string
  address: string
  cod: number
  note?: string
  itemCount: number
  description?: string
}

export const courierEnabled = (c: CourierName) =>
  c === "steadfast" ? !!env("STEADFAST_API_KEY") : !!env("PATHAO_CLIENT_ID")

// ---------------- Steadfast (portal.packzy.com/api/v1) ----------------
const sfBase = () => (env("STEADFAST_BASE_URL") || "https://portal.packzy.com/api/v1").replace(/\/$/, "")
async function sf(path: string, init: RequestInit = {}) {
  const res = await fetch(`${sfBase()}${path}`, {
    ...init,
    headers: {
      "Api-Key": env("STEADFAST_API_KEY"),
      "Secret-Key": env("STEADFAST_SECRET_KEY"),
      "Content-Type": "application/json",
      ...(init.headers || {}),
    },
  })
  return (await res.json().catch(() => ({}))) as Record<string, any>
}

// ---------------- Pathao (aladdin API) ----------------
const ptBase = () =>
  (env("PATHAO_BASE_URL") || (env("PATHAO_SANDBOX") === "true" ? "https://courier-api-sandbox.pathao.com" : "https://api-hermes.pathao.com")).replace(/\/$/, "")
let ptToken: { value: string; expires: number } | null = null
async function pathaoToken() {
  if (ptToken && ptToken.expires > Date.now() + 60_000) return ptToken.value
  const res = await fetch(`${ptBase()}/aladdin/api/v1/issue-token`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      client_id: env("PATHAO_CLIENT_ID"),
      client_secret: env("PATHAO_CLIENT_SECRET"),
      username: env("PATHAO_USERNAME"),
      password: env("PATHAO_PASSWORD"),
      grant_type: "password",
    }),
  })
  const json: any = await res.json().catch(() => ({}))
  if (!json.access_token) throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, `Pathao login failed: ${json.message || res.status}`)
  ptToken = { value: json.access_token, expires: Date.now() + (Number(json.expires_in) || 3600) * 1000 }
  return ptToken.value
}
async function pt(path: string, init: RequestInit = {}) {
  const res = await fetch(`${ptBase()}/aladdin/api/v1${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${await pathaoToken()}`, "Content-Type": "application/json", Accept: "application/json", ...(init.headers || {}) },
  })
  return (await res.json().catch(() => ({}))) as Record<string, any>
}

export async function bookParcel(courier: CourierName, p: Parcel): Promise<Booking> {
  if (!courierEnabled(courier)) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, `${courier} is not set up (add its API keys)`)
  const phone = normalizeBdPhone(p.phone)
  if (!phone) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Customer phone number is missing or invalid")

  if (courier === "steadfast") {
    const json = await sf("/create_order", {
      method: "POST",
      body: JSON.stringify({
        invoice: p.invoice,
        recipient_name: p.name.slice(0, 100),
        recipient_phone: phone,
        recipient_address: p.address.slice(0, 250),
        cod_amount: Math.round(p.cod),
        note: p.note || "",
        item_description: p.description?.slice(0, 250),
      }),
    })
    const c = json.consignment
    if (!c?.consignment_id) throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, `Steadfast: ${json.message || "booking failed"}`)
    return {
      consignment_id: String(c.consignment_id),
      tracking_code: String(c.tracking_code),
      tracking_url: `https://steadfast.com.bd/t/${c.tracking_code}`,
      raw_status: c.status,
    }
  }

  const json = await pt("/orders", {
    method: "POST",
    body: JSON.stringify({
      store_id: Number(env("PATHAO_STORE_ID")),
      merchant_order_id: p.invoice,
      recipient_name: p.name.slice(0, 100),
      recipient_phone: phone,
      recipient_address: p.address.slice(0, 220),
      delivery_type: 48, // normal delivery
      item_type: 2, // parcel
      special_instruction: p.note || "",
      item_quantity: p.itemCount,
      item_weight: 0.5,
      amount_to_collect: Math.round(p.cod),
      item_description: p.description?.slice(0, 250),
    }),
  })
  const d = json.data
  if (!d?.consignment_id) throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, `Pathao: ${json.message || "booking failed"}`)
  return {
    consignment_id: String(d.consignment_id),
    tracking_code: String(d.consignment_id),
    tracking_url: `https://merchant.pathao.com/tracking?consignment_id=${d.consignment_id}&phone=${phone}`,
    raw_status: d.order_status,
  }
}

export async function parcelStatus(courier: CourierName, consignmentId: string): Promise<{ status: Unified; raw: string }> {
  if (courier === "steadfast") {
    const json = await sf(`/status_by_cid/${encodeURIComponent(consignmentId)}`)
    const raw = String(json.delivery_status || "unknown")
    return { raw, status: mapSteadfast(raw) }
  }
  const json = await pt(`/orders/${encodeURIComponent(consignmentId)}`)
  const raw = String(json.data?.order_status || "unknown")
  return { raw, status: mapPathao(raw) }
}

export const mapSteadfast = (s: string): Unified =>
  ["delivered", "partial_delivered"].includes(s) ? "delivered" : s === "cancelled" ? "cancelled" : "in_transit"
export const mapPathao = (s: string): Unified => {
  const v = s.toLowerCase()
  if (v.includes("delivered") && !v.includes("partial")) return "delivered"
  if (v.includes("return") || v.includes("cancel")) return "cancelled"
  return "in_transit"
}

/** Pathao's record of how often this phone number accepts deliveries (null when unavailable). */
export async function pathaoSuccessRate(phone: string) {
  if (!courierEnabled("pathao")) return null
  try {
    const json = await pt("/user/success", { method: "POST", body: JSON.stringify({ phone }) })
    const c = json.data?.customer
    if (!c) return null
    return { total: Number(c.total_delivery) || 0, successful: Number(c.successful_delivery) || 0 }
  } catch {
    return null
  }
}
