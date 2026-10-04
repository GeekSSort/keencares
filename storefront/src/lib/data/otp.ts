"use server"

import { sdk } from "@lib/config"
import { revalidateTag } from "next/cache"
import { getCacheTag, setAuthToken } from "./cookies"
import { transferCart } from "./customer"
import { getT } from "@lib/i18n/server"

// The backend answers in English. These are its sign-in messages (backend/src/api/store/{otp,phone-auth}, lib/otp.ts);
// ponytail: a message not listed here is shown in English. Add it here when the backend gains one.
const BN: Record<string, string> = {
  "Enter a valid mobile number": "সঠিক মোবাইল নম্বর দিন",
  "Enter a valid mobile number (01XXXXXXXXX)": "সঠিক মোবাইল নম্বর দিন (01XXXXXXXXX)",
  "Please wait a minute before asking for a new code": "নতুন কোডের জন্য এক মিনিট অপেক্ষা করুন",
  "Too many codes requested. Try again in an hour.": "অনেকবার কোড চাওয়া হয়েছে। এক ঘণ্টা পর আবার চেষ্টা করুন।",
  "We couldn't send the SMS. Please try again.": "SMS পাঠানো যায়নি। আবার চেষ্টা করুন।",
  "Password must be at least 6 characters": "পাসওয়ার্ড কমপক্ষে 6 অক্ষরের হতে হবে",
  "Enter your name": "আপনার নাম লিখুন",
  "That email doesn't look right": "ইমেইলটি ঠিক নেই",
  "An account with this number already exists. Please sign in.": "এই নম্বরে আগেই অ্যাকাউন্ট আছে। লগইন করুন।",
  "Wrong mobile number or password": "মোবাইল নম্বর বা পাসওয়ার্ড ভুল",
  "This account has no password yet. Sign in with an SMS code, then set one.": "এই অ্যাকাউন্টে এখনো পাসওয়ার্ড নেই। SMS কোড দিয়ে লগইন করে পাসওয়ার্ড দিন।",
  "No account with this number. Choose Create account to make one.": "এই নম্বরে কোনো অ্যাকাউন্ট নেই। নতুন অ্যাকাউন্ট খুলুন।",
  "No account for this number": "এই নম্বরে কোনো অ্যাকাউন্ট নেই",
  "Enter the 6-digit code": "6 সংখ্যার কোডটি দিন",
  "This code has expired. Ask for a new one.": "কোডের মেয়াদ শেষ। নতুন কোড নিন।",
  "Too many wrong tries. Ask for a new code.": "অনেকবার ভুল হয়েছে। নতুন কোড নিন।",
}

/** The message a failed call shows, in the shopper's language. */
async function say(message: string | undefined, en: string, bn: string) {
  const t = await getT()
  if (!message) return t(en, bn)
  const tries = message.match(/^Wrong code\. (\d+) tries left\.$/)
  return t(message, tries ? `কোড ভুল। আর ${tries[1]} বার চেষ্টা করা যাবে।` : BN[message] || message)
}

export async function requestOtp(phone: string) {
  try {
    const r = await sdk.client.fetch<{ ok: boolean; retry_in: number }>("/store/otp/request", { method: "POST", body: { phone } })
    return { ok: true, retry_in: r.retry_in, error: null as string | null }
  } catch (e: any) {
    return { ok: false, retry_in: 0, error: await say(e?.message, "Couldn't send the code", "কোড পাঠানো যায়নি") }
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
    return { ok: false, created: false, needs_name: false, error: await say(e?.message, "That code didn't work", "কোডটি ঠিক নয়") }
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
    return { ok: false, error: await say(e?.message, "Something went wrong", "কিছু একটা সমস্যা হয়েছে। আবার চেষ্টা করুন।"), code: /already exists/.test(e?.message || "") ? "exists" : undefined }
  }
}

export const phoneLogin = async (phone: string, password: string) => authCall("/store/phone-auth/login", { phone, password })
export const phoneRegister = async (input: { phone: string; code: string; password: string; name: string; email?: string }) =>
  authCall("/store/phone-auth/register", input)
export const phoneReset = async (input: { phone: string; code: string; password: string }) => authCall("/store/phone-auth/reset", input)
