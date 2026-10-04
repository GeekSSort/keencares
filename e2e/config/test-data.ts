import crypto from "node:crypto"

/**
 * Test customers. Phone numbers must pass the app's 01[3-9]XXXXXXXX check, so they are real-looking:
 * only use them against a backend wired to the mock SMS server (E2E_MOCKS=1).
 */
/** A phone number that is unique per call, per worker and per run (OTP requests are throttled per number). */
export function uniquePhone(): string {
  return "017" + String(crypto.randomInt(0, 100_000_000)).padStart(8, "0")
}

export function customer(overrides: Partial<Customer> = {}): Customer {
  return {
    name: "E2E Tester",
    phone: uniquePhone(),
    district: "Dhaka City",
    area: "Dhanmondi",
    address: "House 12, Road 5, E2E test order - do not ship",
    ...overrides,
  }
}

export type Customer = { name: string; phone: string; email?: string; district: string; area: string; address: string }

export const OUTSIDE_DHAKA_DISTRICT = "Chattogram"
export const TEST_PASSWORD = "e2e-" + Math.random().toString(36).slice(2, 10)

/** "৳2,190" -> 2190 ; "Free" -> 0 */
export function taka(text: string): number {
  if (/free/i.test(text)) return 0
  const n = text.replace(/[^\d.]/g, "")
  if (!n) throw new Error(`no amount in "${text}"`)
  return Number(n)
}
