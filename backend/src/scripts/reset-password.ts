import { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"

/**
 * Finds the admin login you can get into, and sets a new password for it.
 *
 * Why this exists: `medusa user -e x -p y` can only *create* a login. Run it against an
 * e-mail that already exists and it answers "Identity with email already exists" and
 * changes nothing, which is easy to miss because deploy.sh swallows that error. So a
 * forgotten admin password cannot be recovered from the server: it is stored as a scrypt
 * hash, and the one the owner typed on the very first deploy was never written anywhere.
 * This script is the way back in.
 *
 *   1. yarn reset-password
 *      prints every admin login on this shop, so you can see which e-mail to use
 *   2. ADMIN_EMAIL=you@example.com NEW_PASSWORD='a-long-one' yarn reset-password
 *      sets that password, and says so
 *
 * Run it on your machine with `yarn reset-password`, or on the server with
 *   docker compose exec backend npx medusa exec ./src/scripts/reset-password.js
 * (the container holds the compiled scripts, so the server needs the .js name, like deploy.sh does)
 */
const MIN_LENGTH = 8

function line(email: string, created_at: unknown, metadata: any): string {
  const role = metadata?.kc_role === "cashier" ? "cashier (till only)" : "owner (everything)"
  const when = created_at ? new Date(created_at as string).toISOString().slice(0, 10) : "?"
  return `  ${email.padEnd(38)} ${role.padEnd(20)} added ${when}`
}

export default async function resetAdminPassword({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const email = (process.env.ADMIN_EMAIL || "").trim().toLowerCase()
  const password = process.env.NEW_PASSWORD || ""

  const users = container.resolve(Modules.USER)
  const all = await users.listUsers(
    {},
    { select: ["id", "email", "metadata", "created_at"], order: { created_at: "ASC" } }
  )
  const rows = (all as any[]).map((u) => line(u.email, u.created_at, u.metadata)).join("\n")

  if (!email) {
    logger.info(`These logins can open the admin (${all.length}):\n${rows || "  (none — the shop has no admin user yet)"}`)
    logger.info("Now run it again with the e-mail you want:\n  ADMIN_EMAIL=you@example.com NEW_PASSWORD='a-long-one' yarn reset-password")
    return
  }

  if (!password) return logger.error("Set NEW_PASSWORD as well, e.g. NEW_PASSWORD='a-long-one'")

  const user = all.find((u: any) => (u.email || "").toLowerCase() === email)
  if (!user) {
    logger.error(`No admin login uses ${email}. The logins on this shop are:\n${rows || "  (none)"}`)
    return
  }

  if (password.length < MIN_LENGTH) return logger.error(`Use a password of at least ${MIN_LENGTH} characters.`)

  const auth = container.resolve(Modules.AUTH)
  const { success, error } = await auth.updateProvider("emailpass", { entity_id: user.email, password })

  if (!success) return logger.error(`The password was not changed: ${error}`)

  // never log the password itself
  logger.info(`Password set for ${user.email}. Sign in at the admin with that e-mail and the new password.`)
}