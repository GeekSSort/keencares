"use server"

import { sdk } from "@lib/config"

export type ConfirmView = {
  id: string
  display_id: number
  status: string
  confirmation: "pending" | "confirmed" | "cancelled"
  total: number
  currency_code: string
  name?: string
  address?: string
  items: { title: string; quantity: number; thumbnail?: string }[]
  shipped: boolean
}

export async function getConfirmation(id: string, t: string) {
  return sdk.client
    .fetch<{ order: ConfirmView }>(`/store/order-confirmations/${id}`, { query: { t }, cache: "no-store" })
    .then((r) => r.order)
    .catch(() => null)
}

export async function answerConfirmation(id: string, t: string, decision: "confirm" | "cancel") {
  try {
    const r = await sdk.client.fetch<{ order: ConfirmView }>(`/store/order-confirmations/${id}`, {
      method: "POST",
      body: { t, decision },
    })
    return { order: r.order, error: null as string | null }
  } catch (e: any) {
    return { order: null, error: e?.message || "Something went wrong" }
  }
}

export type TrackView = {
  display_id: number
  name?: string
  city?: string
  total: number
  currency_code: string
  cancelled: boolean
  steps: { key: string; label: string; at: string | null; done: boolean }[]
  courier: { name: string; tracking_code: string; tracking_url?: string; status: string } | null
  items: { title: string; quantity: number; thumbnail?: string }[]
}

export async function trackOrder(phone: string, order: string) {
  try {
    const r = await sdk.client.fetch<{ order: TrackView }>("/store/kc/track", { method: "POST", body: { phone, order } })
    return { order: r.order, error: null as string | null }
  } catch (e: any) {
    return { order: null, error: e?.message || "No order found" }
  }
}
