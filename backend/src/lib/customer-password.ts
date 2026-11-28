import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import { phoneIdentity, setPassword } from "./otp"
import { readOrders } from "./order-feed"
import { newPassword } from "./passwords"
import { normalizeBdPhone } from "./phone"
import { readRows } from "./read-all"
import { hasRealEmail } from "./emails"

/**
 * A customer who forgot their password (there is no automatic reset: the shop sends no SMS and, today, no e-mail). The owner finds the
 * account and gives it a new password to read out. Only accounts that can sign in are listed (`has_account`).
 */
export type FoundCustomer = { id: string; name: string; email: string | null; phone: string | null; last_order: { display_id: number; created_at: string } | null }

type Row = { id: string; email: string; first_name?: string | null; last_name?: string | null; phone?: string | null; metadata?: Record<string, unknown> | null }

const nameOf = (c: Row) => [c.first_name, c.last_name].filter(Boolean).join(" ")
/** The number on the account: the verified one, else the one typed at sign-up (never proof of who somebody is). */
const accountPhone = (c: Row) => normalizeBdPhone(c.phone) || normalizeBdPhone(c.metadata?.kc_phone_unverified as string | undefined)

/** What was typed is a phone number only when it is nothing but one: an e-mail with digits in it is not. */
export const asPhone = (q: string) => (/^[0-9০-৯+() -]+$/.test(q.trim()) ? normalizeBdPhone(q) : null)

/** Pure: does this account match what the owner typed (part of a name or e-mail, or a phone number)? */
export function customerMatches(c: Row, q: string): boolean {
  const text = q.trim().toLowerCase()
  if (!text) return false
  const phone = asPhone(text)
  if (phone) return accountPhone(c) === phone
  return nameOf(c).toLowerCase().includes(text) || (c.email || "").toLowerCase().includes(text)
}

const MAX_FOUND = 8

export async function findCustomers(container: MedusaContainer, q: string): Promise<FoundCustomer[]> {
  if (q.trim().length < 3) return []
  const service = container.resolve(Modules.CUSTOMER)
  const all = (await readRows((skip, take) => service.listCustomers({ has_account: true } as any, { skip, take, order: { created_at: "DESC" } }))) as unknown as Row[]
  const found = all.filter((c) => customerMatches(c, q))
  // a number the account does not carry may still be the one on its orders
  const phone = asPhone(q)
  if (phone) {
    const orders = await readOrders(container, { fields: ["customer_id", "shipping_address.phone"], filters: { created_at: { $gte: new Date(Date.now() - 365 * 86_400_000) } } })
    const ids = new Set(orders.filter((o) => normalizeBdPhone(o.shipping_address?.phone) === phone).map((o) => o.customer_id))
    found.push(...all.filter((c) => ids.has(c.id) && !found.includes(c)))
  }
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  return Promise.all(
    found.slice(0, MAX_FOUND).map(async (c) => {
      const { data } = await query.graph({ entity: "order", fields: ["display_id", "created_at"], filters: { customer_id: c.id } as any, pagination: { take: 1, order: { created_at: "DESC" } } })
      const last = data[0] as any
      return {
        id: c.id,
        name: nameOf(c),
        email: hasRealEmail(c.email) ? c.email : null,
        phone: accountPhone(c),
        last_order: last ? { display_id: last.display_id, created_at: new Date(last.created_at).toISOString() } : null,
      }
    })
  )
}

/**
 * Gives the account a new password and signs its old sessions out. Returns the password once: it is stored only as a hash, and nothing
 * writes it down (not the History, not the log).
 */
export async function resetCustomerPassword(container: MedusaContainer, customerId: string): Promise<{ password: string; sign_in: string; name: string; phone: string | null }> {
  const customers = container.resolve(Modules.CUSTOMER)
  const customer = (await customers.retrieveCustomer(customerId)) as unknown as Row & { has_account?: boolean }
  if (!customer.has_account) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This customer has no account to sign in to")

  const auth = container.resolve(Modules.AUTH)
  const password = newPassword()
  const about = { password, name: nameOf(customer), phone: accountPhone(customer) }
  const [email] = await auth.listProviderIdentities({ provider: "emailpass", entity_id: customer.email } as any, { take: 1 })
  const identity = email ? await auth.retrieveAuthIdentity((email as any).auth_identity_id) : null

  if (identity && identity.app_metadata?.customer_id === customerId) {
    // one sign-in may be both a customer's and a staff login: changing it here would change who can open the admin
    if (identity.app_metadata?.user_id) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This e-mail is also a staff login. Change it on the Staff page.")
    // marked first, so a login made before this stops working (lib/session-guard.ts) even if the next step fails
    await customers.updateCustomers(customerId, { metadata: { ...(customer.metadata || {}), kc_pw_changed_at: Math.floor(Date.now() / 1000) } })
    const { success, error } = await auth.updateProvider("emailpass", { entity_id: (email as any).entity_id, password })
    if (!success) throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, `The password was not changed: ${error}`)
    return { ...about, sign_in: customer.email }
  }

  // an account that signs in by mobile number (SMS sign-up)
  const phone = normalizeBdPhone(customer.phone)
  const byPhone = phone ? await phoneIdentity(container, phone) : null
  if (phone && byPhone) {
    await setPassword(container, phone, password)
    return { ...about, sign_in: phone }
  }
  throw new MedusaError(MedusaError.Types.NOT_FOUND, "This account has no password to change")
}
