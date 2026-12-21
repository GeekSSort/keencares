import { MedusaContainer } from "@medusajs/framework/types"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { createUserAccountWorkflow, removeUserAccountWorkflow } from "@medusajs/medusa/core-flows"
import { newPassword } from "./passwords"
import { forgetRole, type Role } from "./roles"

/**
 * The people who can sign in to the admin, for the owner's Shop settings. Medusa's own way is an e-mail invite, which needs a mail
 * server the shop may not have: here the owner makes the login and reads the password out. Only an owner can reach any of this
 * (cashierGuard), and nobody can remove or demote their own login, so there is always an owner left.
 */
/** `pin`: whether the person can sign in at a till computer with a PIN (lib/staff-pin.ts); never the PIN itself */
export type Staff = { id: string; email: string; name: string; role: Role; pin: boolean }
type UserRow = { id: string; email: string; first_name?: string | null; last_name?: string | null; metadata?: Record<string, unknown> | null }

const view = (u: UserRow): Staff => ({ id: u.id, email: u.email, name: [u.first_name, u.last_name].filter(Boolean).join(" "), role: u.metadata?.kc_role === "cashier" ? "cashier" : "owner", pin: typeof u.metadata?.kc_pin === "string" && !!u.metadata.kc_pin })

export async function listStaff(container: MedusaContainer): Promise<Staff[]> {
  const users = await container.resolve(Modules.USER).listUsers({}, { select: ["id", "email", "first_name", "last_name", "metadata", "created_at"], order: { created_at: "ASC" }, take: 200 })
  return (users as unknown as UserRow[]).map(view)
}

const taken = () => new MedusaError(MedusaError.Types.DUPLICATE_ERROR, "This e-mail already signs in here (staff or a customer). Use another e-mail.")

/** Makes a login and returns its password once. A new person is a cashier unless the owner says otherwise (Medusa's own default is owner). */
export async function addStaff(container: MedusaContainer, input: { email: string; name: string; role: Role }): Promise<{ staff: Staff; password: string }> {
  const email = input.email.trim().toLowerCase()
  const users = container.resolve(Modules.USER)
  const [existing] = await users.listUsers({ email } as any, { take: 1 })
  if (existing) throw taken()
  const password = newPassword(10)
  const auth = container.resolve(Modules.AUTH)
  // refuses an e-mail that already signs in: a customer's password must never be overwritten by making them staff
  const made = await auth.register("emailpass", { body: { email, password } } as any)
  if (!made.success || !made.authIdentity) throw taken()
  if (made.authIdentity.app_metadata?.customer_id || made.authIdentity.app_metadata?.user_id) throw taken()
  const [first, ...rest] = input.name.trim().split(/\s+/)
  try {
    const { result } = await createUserAccountWorkflow(container).run({
      // the role goes in with the user: there is no moment where a new cashier is an owner
      input: { authIdentityId: made.authIdentity.id, userData: { email, first_name: first, last_name: rest.join(" ") || null, metadata: { kc_role: input.role } } as any },
    })
    return { staff: view(result as unknown as UserRow), password }
  } catch (e) {
    await auth.deleteAuthIdentities([made.authIdentity.id]).catch(() => undefined)
    throw e
  }
}

/** A new password for somebody else's login. Their open admin sessions are not ended by this: remove the login to do that. */
export async function setStaffPassword(container: MedusaContainer, userId: string, actorId: string): Promise<{ email: string; password: string }> {
  // a made-up password on your own login, shown once on a screen you might close, can lock the owner out
  if (userId === actorId) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "You cannot set your own password here. Another owner can give you a new one.")
  const user = await container.resolve(Modules.USER).retrieveUser(userId, { select: ["id", "email"] })
  const password = newPassword(10)
  const auth = container.resolve(Modules.AUTH)
  const [pi] = await auth.listProviderIdentities({ provider: "emailpass", entity_id: user.email } as any, { take: 1 })
  const identity = pi ? await auth.retrieveAuthIdentity((pi as any).auth_identity_id) : null
  if (identity?.app_metadata?.user_id !== userId) throw new MedusaError(MedusaError.Types.NOT_FOUND, "This login has no e-mail password to change")
  const { success, error } = await auth.updateProvider("emailpass", { entity_id: user.email, password })
  if (!success) throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, `The password was not changed: ${error}`)
  return { email: user.email, password }
}

export async function removeStaff(container: MedusaContainer, userId: string, actorId: string): Promise<{ email: string }> {
  if (userId === actorId) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "You cannot remove your own login")
  const user = await container.resolve(Modules.USER).retrieveUser(userId, { select: ["id", "email"] })
  await removeUserAccountWorkflow(container).run({ input: { userId } })
  forgetRole(userId)
  return { email: user.email }
}
