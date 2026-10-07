"use server"

import { sdk } from "@lib/config"
import { getAuthHeaders } from "@lib/data/cookies"

// The signed-in customer's loyalty points, read from the backend's ledger (lib/loyalty.ts there).
export type LoyaltyEntry = {
  id: string
  kind: string
  phone: string
  points: number
  taka: number | null
  code: string | null
  note: string | null
  created_at: string
}

export type Loyalty = {
  on: boolean
  reason?: string
  balance: number
  value_taka: number | null
  can_redeem: boolean
  settings: { earn_per_taka: number; point_taka: number; min_redeem: number }
  entries: LoyaltyEntry[]
}

export const retrieveLoyalty = async (): Promise<Loyalty | null> => {
  const headers = await getAuthHeaders()
  if (!("authorization" in headers)) return null
  return sdk.client
    .fetch<Loyalty>("/store/kc/loyalty", { method: "GET", headers })
    .catch(() => null)
}

export type RedeemResult = { ok: true; code: string; points: number; taka: number } | { ok: false; message: string }

/** Turns the customer's whole balance into one single-use voucher code. The points are spent now. */
export const redeemPoints = async (): Promise<RedeemResult> => {
  const headers = await getAuthHeaders()
  if (!("authorization" in headers)) return { ok: false, message: "Sign in first" }
  try {
    return await sdk.client.fetch<Extract<RedeemResult, { ok: true }>>("/store/kc/loyalty/redeem", { method: "POST", headers })
  } catch (err) {
    // the backend answers { message } for business-rule refusals; anything else is a generic failure
    const message =
      err instanceof Error ? err.message : typeof err === "object" && err !== null && "message" in err ? String((err as { message: unknown }).message) : "The voucher could not be created"
    return { ok: false, message }
  }
}
