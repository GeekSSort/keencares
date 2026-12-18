import { sdk } from "./sdk"

export type Risk = {
  level: "low" | "medium" | "high" | "new"
  score: number
  orders: number
  delivered: number
  cancelled: number
  courier: { total: number; successful: number } | null
  reasons: string[]
}
export type Courier = "steadfast" | "pathao" | "carrybee"
// every courier the shop knows; which of them it offers comes from the server (bookableCouriers). The names mirror lib/courier-settings.ts
export const COURIERS: Courier[] = ["steadfast", "pathao", "carrybee"]
export const COURIER_NAMES: Record<Courier, string> = { steadfast: "Steadfast", pathao: "Pathao", carrybee: "CarryBee" }
/** A name typed by hand ("RedX") stays as typed; none, or "manual", is "our courier". */
export const courierName = (name?: string | null) => COURIER_NAMES[name as Courier] ?? (name && name !== "manual" ? name : "our courier")
export type CourierInfo = {
  name: Courier
  consignment_id: string
  tracking_code: string
  tracking_url?: string
  status: string
  courier_status?: string
  booked_at?: string
}
export type OrderKc = {
  id: string
  display_id: number
  created_at: string
  stage: "placed" | "confirmed" | "shipped" | "delivered" | "returned" | "cancelled"
  paid: boolean
  payment_label: string
  restocked: number | null
  confirmed_at: string | null
  rider_note: string
  customer: { name: string; phone: string | null; email: string | null; address: string; city: string }
  money: { items: number; delivery: number; discount: number; total: number }
  items: { id: string; title: string; variant: string | null; thumbnail: string | null; quantity: number; unit_price: number; bundle: string | null }[]
  cod: boolean
  confirmation: "pending" | "confirmed" | "cancelled"
  confirmed_by: string | null
  staff_note: string
  courier: CourierInfo | null
  couriers: Partial<Record<Courier, boolean>>
  risk: Risk
  phone: string | null
}
export type QueueRow = {
  id: string
  display_id: number
  created_at: string
  name: string
  phone: string
  city: string
  total: number
  items: string[]
  address: string
  confirmation: string
  payment: string
  source: "web" | "app" | null
  courier: CourierInfo | null
  restocked?: boolean
}

// a returned parcel: put its pieces back on the shelf, or take that back
export type Restock = { display_id: number; pieces: number; uncounted?: string[]; failed?: string[]; short?: number }
export const restock = (id: string, undo = false) => sdk.client.fetch<Restock>(`/admin/kc/orders/${id}/restock`, { method: undo ? "DELETE" : "POST" })
export const getOrderKc = (id: string) => sdk.client.fetch<OrderKc>(`/admin/kc/orders/${id}/risk`)
export const decide = (id: string, decision: "confirmed" | "cancelled", note?: string) =>
  sdk.client.fetch(`/admin/kc/orders/${id}/confirmation`, { method: "POST", body: { decision, note } })
export const bookCourier = (id: string, courier: Courier, note?: string) =>
  sdk.client.fetch<{ courier: CourierInfo }>(`/admin/kc/orders/${id}/courier`, { method: "POST", body: { courier, note } })
export const getQueue = () =>
  sdk.client.fetch<{ couriers?: Partial<Record<Courier, boolean>>; to_confirm: QueueRow[]; to_ship: QueueRow[]; in_transit: QueueRow[]; returned: QueueRow[]; cancelled: QueueRow[] }>(`/admin/kc/cod-queue`)
export const syncCouriers = () => sdk.client.fetch<{ changed: number }>(`/admin/kc/courier-sync`, { method: "POST" })
/** Marks an order delivered by hand, when the courier's own status never arrives (same path, same bookkeeping). */
export const markDeliveredByHand = (id: string, body: { courier?: string; tracking?: string } = {}) => sdk.client.fetch(`/admin/kc/orders/${id}/delivered`, { method: "POST", body })

export const RISK_COLOR = { low: "green", medium: "orange", high: "red", new: "blue" } as const
export const RISK_LABEL = { low: "Low risk", medium: "Medium risk", high: "High risk", new: "New customer" } as const
// whole taka as ৳1,02,640; an amount that carries paisa keeps them (৳544.05), never silently rounded
export const taka = (n: number) => {
  const v = Math.round((Number(n) || 0) * 100) / 100
  return "৳" + v.toLocaleString("en-IN", Number.isInteger(v) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

/** The printable page of one or more orders (the admin session cookie authorises it); with `auto` it opens the printer dialog by itself. */
export const printUrl = (doc: "invoice" | "slip" | "label" | "receipt", ids: string[], auto = true) =>
  `${import.meta.env.VITE_BACKEND_URL || ""}/admin/kc/print?doc=${doc}&ids=${ids.join(",")}${auto ? "&auto=1" : ""}`
/** Opens the printable page in a new tab. */
export const openPrint = (doc: "invoice" | "slip" | "label" | "receipt", ids: string[]) => window.open(printUrl(doc, ids), "_blank", "noopener")

/** A calendar day typed as YYYY-MM-DD (an expense, a purchase), shown as "3 Oct". It has no time of day, so no time zone is applied. */
export const shortDay = (ymd: string) => new Date(ymd + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })
