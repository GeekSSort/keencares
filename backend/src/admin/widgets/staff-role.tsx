import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminUser, DetailWidgetProps } from "@medusajs/framework/types"
import { Container, Heading, Select, Text, toast } from "@medusajs/ui"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { sdk } from "../lib/sdk"

const ROLES = [
  { key: "owner", label: "Owner", hint: "Sees and changes everything: sales, profit, expenses, products, settings." },
  { key: "cashier", label: "Cashier", hint: "Only the Counter sale screen: sell, take returns, print receipts, close the day. No profit, costs, orders or settings." },
] as const

/** Settings > Users > a user: what this login may do. The server enforces it (lib/roles.ts). */
const StaffRole = ({ data: user }: DetailWidgetProps<AdminUser>) => {
  const qc = useQueryClient()
  const role = user.metadata?.kc_role === "cashier" ? "cashier" : "owner"
  const save = useMutation({
    mutationFn: (next: string) => sdk.client.fetch(`/admin/kc/staff/${user.id}`, { method: "POST", body: { role: next } }),
    onSuccess: (_r, next) => { toast.success(`${user.email} is now ${next === "cashier" ? "a cashier" : "an owner"}`, { description: "It takes effect within a minute." }); qc.invalidateQueries() },
    onError: (e: any) => toast.error("Role not changed", { description: e.message }),
  })
  return (
    <Container className="divide-y p-0">
      <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
        <div className="min-w-0">
          <Heading level="h2">What this login can do</Heading>
          <Text size="small" className="mt-0.5 max-w-[65ch] text-ui-fg-subtle">{ROLES.find((r) => r.key === role)!.hint}</Text>
        </div>
        <div className="w-44">
          <Select value={role} onValueChange={(next) => next !== role && save.mutate(next)} disabled={save.isPending}>
            <Select.Trigger aria-label="Role"><Select.Value /></Select.Trigger>
            <Select.Content>{ROLES.map((r) => <Select.Item key={r.key} value={r.key}>{r.label}</Select.Item>)}</Select.Content>
          </Select>
        </div>
      </div>
    </Container>
  )
}

export const config = defineWidgetConfig({ zone: "user.details.after" })
export default StaffRole
