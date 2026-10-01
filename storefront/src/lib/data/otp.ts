"use server"

import { sdk } from "@lib/config"
import { revalidateTag } from "next/cache"
import { getCacheTag, setAuthToken } from "./cookies"
import { transferCart } from "./customer"

export async function requestOtp(phone: string) {
  try {
    const r = await sdk.client.fetch<{ ok: boolean; retry_in: number }>("/store/otp/request", { method: "POST", body: { phone } })
    return { ok: true, retry_in: r.retry_in, error: null as string | null }
  } catch (e: any) {
    return { ok: false, retry_in: 0, error: e?.message || "Couldn't send the code" }
  }
}

export async function verifyOtp(phone: string, code: string, name?: string) {
  try {
    const r = await sdk.client.fetch<{ token: string; created: boolean; needs_name: boolean }>("/store/otp/verify", {
      method: "POST",
      body: { phone, code, name },
    })
    await setAuthToken(r.token)
    revalidateTag(await getCacheTag("customers"), { expire: 0 })
    await transferCart().catch(() => null)
    return { ok: true, created: r.created, needs_name: r.needs_name, error: null as string | null }
  } catch (e: any) {
    return { ok: false, created: false, needs_name: false, error: e?.message || "That code didn't work" }
  }
}

async function signIn(token: string) {
  await setAuthToken(token)
  revalidateTag(await getCacheTag("customers"), { expire: 0 })
  await transferCart().catch(() => null)
}

type AuthResult = { ok: boolean; error: string | null; code?: string }
async function authCall(path: string, body: Record<string, unknown>): Promise<AuthResult> {
  try {
    const r = await sdk.client.fetch<{ token: string }>(path, { method: "POST", body })
    await signIn(r.token)
    return { ok: true, error: null }
  } catch (e: any) {
    return { ok: false, error: e?.message || "Something went wrong" }
  }
}

export const phoneLogin = async (phone: string, password: string) => authCall("/store/phone-auth/login", { phone, password })
export const phoneRegister = async (input: { phone: string; code: string; password: string; name: string; email?: string }) =>
  authCall("/store/phone-auth/register", input)
export const phoneReset = async (input: { phone: string; code: string; password: string }) => authCall("/store/phone-auth/reset", input)
