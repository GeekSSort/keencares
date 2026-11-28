import { z } from "@medusajs/framework/zod"
import { ROLES } from "../../../../lib/roles"

export const StaffRoleBody = z.object({ role: z.enum(ROLES) })
export type StaffRoleBodyType = z.infer<typeof StaffRoleBody>

export const StaffAddBody = z.object({ name: z.string().trim().min(1).max(60), email: z.string().trim().email().max(120), role: z.enum(ROLES).default("cashier") })
export type StaffAddBodyType = z.infer<typeof StaffAddBody>
