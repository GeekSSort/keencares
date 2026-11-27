import { APIRequestContext, expect } from "@playwright/test"
import { ENV } from "../config/env"

type LogEntry = { at: number; method: string; path: string; query: Record<string, string>; body: Record<string, any> }

/** Client for tools/mock-gateways (fake SMS, couriers and payment gateways). */
export class Mocks {
  constructor(private request: APIRequestContext) {}

  async log(path: string): Promise<LogEntry[]> {
    const res = await this.request.get(`${ENV.mocksUrl}/_log`, { params: { path } })
    expect(res.ok(), "mock gateway server is not reachable - run: node tools/mock-gateways/server.js").toBeTruthy()
    return res.json()
  }

  /** Every SMS text the backend sent to this phone, oldest first. */
  async smsTo(phone: string): Promise<string[]> {
    const entries = await this.log("sms")
    return entries
      .map((e) => ({ ...e.query, ...e.body }))
      .filter((f) => JSON.stringify(f).includes(phone.slice(1))) // matches 01…, 8801…, +8801…
      .map((f) => String(f.message ?? f.msg ?? f.text ?? JSON.stringify(f)))
  }

  /** SMS texts to this phone that match `pattern`. */
  async smsMatching(phone: string, pattern: RegExp): Promise<string[]> {
    return (await this.smsTo(phone)).filter((t) => pattern.test(t))
  }

  /** Waits for an SMS to this phone matching `pattern` and returns its text. */
  async waitForSms(phone: string, pattern: RegExp, what: string): Promise<string> {
    let text = ""
    await expect
      .poll(
        async () => {
          text = (await this.smsTo(phone)).filter((t) => pattern.test(t)).pop() || ""
          return text
        },
        { message: `no ${what} SMS reached the mock server for ${phone}`, timeout: 25_000 }
      )
      .toMatch(pattern)
    return text
  }

  /** The "order received" SMS: order number and the customer's confirm link. */
  async orderSms(phone: string): Promise<{ displayId: number; confirmUrl: string | null; text: string }> {
    const text = await this.waitForSms(phone, /অর্ডার #\d+ পেয়েছি/, "order-placed")
    return { displayId: Number(text.match(/#(\d+)/)![1]), confirmUrl: text.match(/https?:\/\/\S+/)?.[0] ?? null, text }
  }

  /** Tells the mock courier that a parcel was delivered (see tools/mock-gateways/README.md). */
  async markDelivered(courier: "steadfast" | "pathao" | "carrybee", consignmentId: string) {
    const status = courier === "steadfast" ? "delivered" : "Delivered"
    const res = await this.request.get(`${ENV.mocksUrl}/_set/${courier}/${consignmentId}/${status}`)
    expect(res.ok()).toBeTruthy()
  }

  /** Waits for the 6-digit code texted to this phone. */
  async otpFor(phone: string): Promise<string> {
    let code = ""
    await expect
      .poll(
        async () => {
          const texts = await this.smsTo(phone)
          code = texts.map((t) => t.match(/\b(\d{6})\b/)?.[1]).filter(Boolean).pop() || ""
          return code
        },
        { message: `no OTP SMS reached the mock server for ${phone} - is the backend started with SMS_BASE_URL pointing at it?`, timeout: 15_000 }
      )
      .toMatch(/^\d{6}$/)
    return code
  }
}
