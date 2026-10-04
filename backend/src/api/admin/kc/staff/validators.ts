import { z } from "@medusajs/framework/zod"
import { ROLES } from "../../../../lib/roles"

export const StaffRoleBody = z.object({ role: z.enum(ROLES) })
export type StaffRoleBodyType = z.infer<typeof StaffRoleBody>
