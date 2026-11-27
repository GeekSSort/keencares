import crypto from "node:crypto"
import { saveStoreMeta } from "./store-meta"
import { MedusaContainer } from "@medusajs/framework/types"
import { MedusaError, Modules } from "@medusajs/framework/utils"

/**
 * Courier keys and on/off, set by the owner on admin Courier settings and kept in store.metadata.kc_couriers.
 * A value saved there wins; a field left empty falls back to the server's .env, so a server set up with .env
 * keeps working with nothing saved. Secrets are stored encrypted with COOKIE_SECRET (cashiers can read
 * store.metadata through GET /admin/stores) and never go back to the browser.
 *
 *   kc_couriers = { steadfast?: { on?: boolean, api_key?: "enc:…", base_url?: "…" }, pathao?: { … }, carrybee?: { … } }
 *   on missing = on whenever the courier has its key (how it worked before this page)
 */
export type CourierName = "steadfast" | "pathao" | "carrybee"
export const COURIERS: CourierName[] = ["steadfast", "pathao", "carrybee"]
const LABELS: Record<CourierName, string> = { steadfast: "Steadfast", pathao: "Pathao", carrybee: "CarryBee" }
/**
 * The couriers the shop offers: booking buttons, the booking route and Courier settings show these only. The shop books with CarryBee;
 * Steadfast and Pathao are hidden, not removed, so a parcel already with them still reports (status check, webhook, risk record).
 * KC_COURIERS in the server's environment ("carrybee,pathao") brings them back. The first one is the default for a booking.
 */
export function bookableCouriers(raw: string | undefined = process.env.KC_COURIERS): CourierName[] {
  const asked = (raw || "").split(",").map((s) => s.trim().toLowerCase())
  const known = [...new Set(asked.filter((c): c is CourierName => (COURIERS as string[]).includes(c)))]
  return known.length ? known : ["carrybee"]
}
/** The courier's name as people read it. A name typed by hand ("RedX") stays as typed; none, or "manual", is "our courier". */
export const courierLabel = (name?: string | null) => LABELS[name as CourierName] ?? (name && name !== "manual" ? name : "our courier")
export const FIELDS = {
  steadfast: [
    { key: "api_key", env: "STEADFAST_API_KEY", secret: true },
    { key: "secret_key", env: "STEADFAST_SECRET_KEY", secret: true },
    { key: "webhook_token", env: "STEADFAST_WEBHOOK_TOKEN", secret: true },
    { key: "base_url", env: "STEADFAST_BASE_URL", secret: false },
  ],
  pathao: [
    { key: "client_id", env: "PATHAO_CLIENT_ID", secret: true },
    { key: "client_secret", env: "PATHAO_CLIENT_SECRET", secret: true },
    { key: "username", env: "PATHAO_USERNAME", secret: false },
    { key: "password", env: "PATHAO_PASSWORD", secret: true },
    { key: "store_id", env: "PATHAO_STORE_ID", secret: false },
    { key: "base_url", env: "PATHAO_BASE_URL", secret: false },
  ],
  carrybee: [
    { key: "client_id", env: "CARRYBEE_CLIENT_ID", secret: true },
    { key: "client_secret", env: "CARRYBEE_CLIENT_SECRET", secret: true },
    { key: "client_context", env: "CARRYBEE_CLIENT_CONTEXT", secret: true },
    { key: "store_id", env: "CARRYBEE_STORE_ID", secret: false },
    // "true" = CarryBee's sandbox (test parcels, its own keys); empty or "false" = real parcels
    { key: "sandbox", env: "CARRYBEE_SANDBOX", secret: false },
    { key: "webhook_secret", env: "CARRYBEE_WEBHOOK_SECRET", secret: true },
    { key: "webhook_reply", env: "CARRYBEE_WEBHOOK_REPLY", secret: true },
    { key: "base_url", env: "CARRYBEE_BASE_URL", secret: false },
  ],
} as const
// the key without which the courier counts as not set up
const NEEDS: Record<CourierName, string> = { steadfast: "api_key", pathao: "client_id", carrybee: "client_id" }

type Entry = { on?: boolean } & Record<string, unknown>
export type Saved = Partial<Record<CourierName, Entry>>
export type Config = { on: boolean; values: Record<string, string> }
type Env = (key: string) => string | undefined

// ---------------- encryption of saved secrets ----------------
const KEY = () => crypto.createHash("sha256").update(process.env.COOKIE_SECRET || "supersecret").digest()
export function seal(plain: string) {
  const iv = crypto.randomBytes(12)
  const c = crypto.createCipheriv("aes-256-gcm", KEY(), iv)
  const body = Buffer.concat([c.update(plain, "utf8"), c.final()])
  return "enc:" + Buffer.concat([iv, c.getAuthTag(), body]).toString("base64url")
}
/** "" when the value cannot be opened (COOKIE_SECRET changed): the field then falls back to .env. */
export function open(sealed: unknown) {
  if (typeof sealed !== "string" || !sealed.startsWith("enc:")) return ""
  try {
    const raw = Buffer.from(sealed.slice(4), "base64url")
    const d = crypto.createDecipheriv("aes-256-gcm", KEY(), raw.subarray(0, 12))
    d.setAuthTag(raw.subarray(12, 28))
    return Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString("utf8")
  } catch {
    return ""
  }
}

// ---------------- pure: what is in force, and what the browser may see ----------------
const savedValue = (e: Entry | undefined, f: { key: string; secret: boolean }) => (f.secret ? open(e?.[f.key]) : typeof e?.[f.key] === "string" ? (e[f.key] as string) : "")

/** The keys each courier actually uses: saved value, else .env. */
export function effective(saved: Saved, env: Env): Record<CourierName, Config> {
  const out = {} as Record<CourierName, Config>
  for (const c of COURIERS) {
    const values: Record<string, string> = {}
    for (const f of FIELDS[c]) values[f.key] = savedValue(saved[c], f) || env(f.env) || ""
    out[c] = { values, on: !!values[NEEDS[c]] && saved[c]?.on !== false }
  }
  return out
}

export type Source = "saved" | "env" | "none"
/** For the settings page: per field whether it is set and where from; values only for the non-secret fields. */
export function describe(saved: Saved, env: Env) {
  const out = {} as Record<CourierName, { on: boolean; ready: boolean; saved: boolean; fields: Record<string, { secret: boolean; source: Source; value?: string; env_value?: string }> }>
  const eff = effective(saved, env)
  for (const c of COURIERS) {
    const fields: (typeof out)[CourierName]["fields"] = {}
    for (const f of FIELDS[c]) {
      const source: Source = savedValue(saved[c], f) ? "saved" : env(f.env) ? "env" : "none"
      fields[f.key] = f.secret ? { secret: true, source } : { secret: false, source, value: savedValue(saved[c], f), env_value: env(f.env) || "" }
    }
    out[c] = { on: eff[c].on, ready: !!eff[c].values[NEEDS[c]], saved: !!saved[c], fields }
  }
  return out
}

export type Change = { courier: CourierName; on: boolean; values?: Record<string, string>; clear?: boolean }
/**
 * One courier's card saved: a blank secret keeps what is there, a blank plain field drops the saved value (back
 * to .env), `clear` forgets everything saved for that courier. Returns the new settings and the names of what changed.
 */
export function apply(saved: Saved, ch: Change, env: Env) {
  const before = effective(saved, env)[ch.courier]
  if (ch.clear) {
    const { [ch.courier]: _, ...rest } = saved
    return { saved: rest as Saved, changed: ["everything saved here (back to the server's .env)"] }
  }
  const entry: Entry = { ...(saved[ch.courier] || {}), on: ch.on }
  const changed: string[] = []
  for (const f of FIELDS[ch.courier]) {
    const v = (ch.values?.[f.key] ?? "").trim()
    if (f.secret) {
      if (v && v !== open(entry[f.key])) { entry[f.key] = seal(v); changed.push(f.key) }
    } else if (v !== savedValue(entry, f)) {
      if (v) entry[f.key] = v
      else delete entry[f.key]
      changed.push(f.key)
    }
  }
  const next = { ...saved, [ch.courier]: entry }
  if (effective(next, env)[ch.courier].on !== before.on) changed.unshift(effective(next, env)[ch.courier].on ? "switched on" : "switched off")
  return { saved: next, changed }
}

// ---------------- the store read, cached ----------------
const fromEnv: Env = (k) => process.env[k]
// ponytail: 30 s per-process cache, replaced on save; with several servers a save on one takes up to 30 s elsewhere
let cache: { at: number; saved: Saved } | null = null
export async function savedCouriers(container: MedusaContainer): Promise<Saved> {
  if (cache && Date.now() - cache.at < 30_000) return cache.saved
  const [store] = await container.resolve(Modules.STORE).listStores({}, { take: 1, select: ["id", "metadata"] })
  cache = { at: Date.now(), saved: (store?.metadata?.kc_couriers as Saved) || {} }
  return cache.saved
}
export const courierConfig = async (container: MedusaContainer) => effective(await savedCouriers(container), fromEnv)
export const courierView = async (container: MedusaContainer) => describe(await savedCouriers(container), fromEnv)

export async function saveCourier(container: MedusaContainer, ch: Change) {
  const stores = container.resolve(Modules.STORE)
  const [store] = await stores.listStores({}, { take: 1, select: ["id", "metadata"] })
  if (!store) throw new MedusaError(MedusaError.Types.NOT_FOUND, "The store is not set up yet")
  const r = apply((store.metadata?.kc_couriers as Saved) || {}, ch, fromEnv)
  await saveStoreMeta(container, { kc_couriers: r.saved })
  cache = { at: Date.now(), saved: r.saved }
  return r.changed
}
