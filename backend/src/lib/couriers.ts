import { MedusaContainer } from "@medusajs/framework/types"
import { MedusaError } from "@medusajs/framework/utils"
import { normalizeBdPhone } from "./phone"
import { flag, realBaseUrl } from "./flags"
import { isTimeout, timeoutSignal } from "./http-timeout"
import { bookableCouriers, Config, courierConfig, courierLabel, CourierName } from "./courier-settings"
import { carrybeeBase, carrybeeHeaders, carrybeeOrderBody, carrybeeProblem, carrybeeStoreCheck, mapCarrybee } from "./carrybee"

export type { CourierName }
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

/** Keys come from admin Courier settings, else the server's .env (lib/courier-settings.ts). */
export const courierEnabled = async (container: MedusaContainer, c: CourierName) => (await courierConfig(container))[c].on
/** For the booking buttons: only the couriers the shop offers, each true when it is switched on and has its keys. */
export async function offeredCouriers(container: MedusaContainer) {
  const config = await courierConfig(container)
  return Object.fromEntries(bookableCouriers().map((c) => [c, config[c].on])) as Partial<Record<CourierName, boolean>>
}
const cfgOf = async (container: MedusaContainer, c: CourierName) => (await courierConfig(container))[c].values

// ---------------- Steadfast (portal.packzy.com/api/v1) ----------------
/** A courier that does not answer in time. For a booking the parcel may still exist at the courier: check its panel before booking again. */
const noAnswer = (who: string) => new MedusaError(MedusaError.Types.UNEXPECTED_STATE, `${who} did not answer in time. If you were booking a parcel, check ${who}'s panel before booking again`)

/** `fetch` with the provider time limit; a timeout becomes a message staff can act on. A caller's own `signal` wins. */
async function courierFetch(who: string, url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, { signal: timeoutSignal(), ...init })
  } catch (e) {
    if (isTimeout(e)) throw noAnswer(who)
    throw e
  }
}

async function sf(k: Config["values"], path: string, init: RequestInit = {}) {
  const res = await courierFetch("Steadfast", `${(realBaseUrl("Steadfast base_url", k.base_url) || "https://portal.packzy.com/api/v1").replace(/\/$/, "")}${path}`, {
    ...init,
    headers: {
      "Api-Key": k.api_key,
      "Secret-Key": k.secret_key,
      "Content-Type": "application/json",
      ...(init.headers || {}),
    },
  })
  return (await res.json().catch(() => ({}))) as Record<string, any>
}

// ---------------- Pathao (aladdin API) ----------------
const ptBase = (k: Config["values"]) =>
  (realBaseUrl("Pathao base_url", k.base_url) || (flag("PATHAO_SANDBOX") ? "https://courier-api-sandbox.pathao.com" : "https://api-hermes.pathao.com")).replace(/\/$/, "")
// one token per set of keys, so new keys saved in the admin log in afresh
let ptToken: { who: string; value: string; expires: number } | null = null
async function pathaoToken(k: Config["values"]) {
  const who = [ptBase(k), k.client_id, k.username, k.password].join("|")
  if (ptToken && ptToken.who === who && ptToken.expires > Date.now() + 60_000) return ptToken.value
  const res = await courierFetch("Pathao", `${ptBase(k)}/aladdin/api/v1/issue-token`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      client_id: k.client_id,
      client_secret: k.client_secret,
      username: k.username,
      password: k.password,
      grant_type: "password",
    }),
  })
  const json: any = await res.json().catch(() => ({}))
  if (!json.access_token) throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, `Pathao login failed: ${json.message || res.status}`)
  ptToken = { who, value: json.access_token, expires: Date.now() + (Number(json.expires_in) || 3600) * 1000 }
  return ptToken.value
}
async function pt(k: Config["values"], path: string, init: RequestInit = {}) {
  const res = await courierFetch("Pathao", `${ptBase(k)}/aladdin/api/v1${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${await pathaoToken(k)}`, "Content-Type": "application/json", Accept: "application/json", ...(init.headers || {}) },
  })
  return (await res.json().catch(() => ({}))) as Record<string, any>
}

// ---------------- CarryBee (Delivery API v2.0; the pure parts are in carrybee.ts) ----------------
async function cb(k: Config["values"], path: string, init: RequestInit = {}) {
  const res = await courierFetch("CarryBee", `${carrybeeBase(k)}${path}`, { ...init, headers: carrybeeHeaders(k) })
  const json: any = await res.json().catch(() => null)
  return { status: res.status, ok: res.ok && !json?.error, json }
}

/** One harmless signed-in call (Steadfast balance, Pathao login, CarryBee's store list), for "Test connection". Throws with the courier's message. */
export async function testCourier(container: MedusaContainer, courier: CourierName) {
  const k = await cfgOf(container, courier)
  if (courier === "steadfast") {
    if (!k.api_key || !k.secret_key) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Enter the API key and the secret key first")
    const json = await sf(k, "/get_balance")
    if (Number(json.status) !== 200) throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, `Steadfast: ${json.message || json.error || "the keys were not accepted"}`)
    return { balance: Number(json.current_balance) || 0 }
  }
  if (courier === "carrybee") {
    if (!k.client_id || !k.client_secret || !k.client_context) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Enter the client ID, client secret and client context first")
    const r = await cb(k, "/api/v2/stores")
    const stores = r.json?.data?.stores
    if (!r.ok || !Array.isArray(stores)) throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, `CarryBee: ${carrybeeProblem(r.json, r.status)}`)
    return carrybeeStoreCheck(stores, k.store_id)
  }
  if (!k.client_id || !k.client_secret || !k.username || !k.password) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Enter the client id, client secret, username and password first")
  ptToken = null // log in afresh, so the test checks the keys and not a saved token
  await pathaoToken(k)
  return { no_store_id: !k.store_id }
}

export async function bookParcel(container: MedusaContainer, courier: CourierName, p: Parcel): Promise<Booking> {
  if (!bookableCouriers().includes(courier)) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, `${courierLabel(courier)} is not offered for new parcels`)
  const k = await cfgOf(container, courier)
  if (!(await courierEnabled(container, courier))) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, `${courierLabel(courier)} is switched off or has no keys (admin Courier settings)`)
  const phone = normalizeBdPhone(p.phone)
  if (!phone) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Customer phone number is missing or invalid")

  if (courier === "steadfast") {
    const json = await sf(k, "/create_order", {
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

  if (courier === "carrybee") {
    if (!k.client_secret || !k.client_context || !k.store_id) throw new MedusaError(MedusaError.Types.INVALID_DATA, "CarryBee needs the client secret, client context and Store ID (admin Courier settings)")
    const r = await cb(k, "/api/v2/orders", { method: "POST", body: JSON.stringify(carrybeeOrderBody(k.store_id, { ...p, phone })) })
    const id = r.json?.data?.order?.consignment_id
    if (!id) {
      // anything but a clear refusal (a server error, an unreadable answer, "success" with no ID): the parcel may have been made all the same,
      // and CarryBee has no "same request" key, so a second press could send a second rider for the same cash
      if (r.status >= 500 || !r.json || r.ok) throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, `CarryBee gave no clear answer (HTTP ${r.status}). Look for ${p.invoice} in CarryBee's panel before booking again`)
      throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, `CarryBee: ${carrybeeProblem(r.json, r.status)}`)
    }
    // CarryBee publishes no tracking page for customers, so no link is made up
    return { consignment_id: String(id), tracking_code: String(id) }
  }

  const json = await pt(k, "/orders", {
    method: "POST",
    body: JSON.stringify({
      store_id: Number(k.store_id),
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

/**
 * The parcel's status as the courier says it. `status` is `null` when the courier does not know (its own word "unknown", or nothing): that is
 * "no news", never "in transit". A reply with no status field at all (a wrong key, a 429, an HTML error page) throws, so the sync counts it as a
 * failure instead of moving every booked parcel to "in transit" on garbage.
 */
export async function parcelStatus(container: MedusaContainer, courier: CourierName, consignmentId: string): Promise<{ status: Unified | null; raw: string }> {
  const k = await cfgOf(container, courier)
  if (courier === "steadfast") {
    const json = await sf(k, `/status_by_cid/${encodeURIComponent(consignmentId)}`)
    if (json?.delivery_status === undefined || json?.delivery_status === null) throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, `Steadfast: no status in the reply (${String(json?.message || "empty reply").slice(0, 80)})`)
    const raw = String(json.delivery_status)
    return { raw, status: mapSteadfast(raw) }
  }
  if (courier === "carrybee") {
    const r = await cb(k, `/api/v2/orders/${encodeURIComponent(consignmentId)}/details`)
    const raw = r.json?.data?.transfer_status
    if (!r.ok || typeof raw !== "string") throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, `CarryBee: no status in the reply (${carrybeeProblem(r.json, r.status).slice(0, 80)})`)
    return { raw, status: mapCarrybee(raw) }
  }
  const json = await pt(k, `/orders/${encodeURIComponent(consignmentId)}`)
  if (json?.data?.order_status === undefined || json?.data?.order_status === null) throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, `Pathao: no status in the reply (${String(json?.message || "empty reply").slice(0, 80)})`)
  const raw = String(json.data.order_status)
  return { raw, status: mapPathao(raw) }
}

export const mapSteadfast = (s: string): Unified | null => {
  if (!s || s === "unknown") return null
  return ["delivered", "partial_delivered"].includes(s) ? "delivered" : s === "cancelled" ? "cancelled" : "in_transit"
}
export const mapPathao = (s: string): Unified | null => {
  const v = (s || "").toLowerCase()
  if (!v || v === "unknown") return null
  if (v.includes("delivered") && !v.includes("partial")) return "delivered"
  if (v.includes("return") || v.includes("cancel")) return "cancelled"
  return "in_transit"
}

/** Pathao's record of how often this phone number accepts deliveries (null when unavailable). */
export async function pathaoSuccessRate(container: MedusaContainer, phone: string) {
  if (!(await courierEnabled(container, "pathao"))) return null
  try {
    const json = await pt(await cfgOf(container, "pathao"), "/user/success", { method: "POST", body: JSON.stringify({ phone }) })
    const c = json.data?.customer
    if (!c) return null
    return { total: Number(c.total_delivery) || 0, successful: Number(c.successful_delivery) || 0 }
  } catch {
    return null
  }
}
