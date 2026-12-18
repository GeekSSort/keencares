import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminUser, DetailWidgetProps } from "@medusajs/framework/types"
import { Container, Heading, Select, Text, toast, usePrompt } from "@medusajs/ui"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { T, useT } from "../lib/lang"
import { sdk } from "../lib/sdk"

const ROLES = [
  { key: "owner", label: "Owner", bn: "মালিক", hint: "Sees and changes everything: sales, profit, expenses, products, settings.", hintBn: "সব দেখতে ও বদলাতে পারে: বিক্রি, লাভ, খরচ, পণ্য, সেটিংস।" },
  { key: "cashier", label: "Cashier", bn: "ক্যাশিয়ার", hint: "Only the Counter sale screen: sell, take returns, print receipts, close the day. No profit, costs, orders or settings.", hintBn: "শুধু কাউন্টার বিক্রির স্ক্রিন: বিক্রি, ফেরত, রসিদ প্রিন্ট, দিন শেষ। লাভ, কেনা দাম, অর্ডার বা সেটিংস নয়।" },
] as const

/** Settings > Users > a user: what this login may do. The server enforces it (lib/roles.ts). */
const StaffRole = ({ data: user }: DetailWidgetProps<AdminUser>) => {
  const qc = useQueryClient()
  const t = useT()
  const role = user.metadata?.kc_role === "cashier" ? "cashier" : "owner"
  const save = useMutation({
    mutationFn: (next: string) => sdk.client.fetch(`/admin/kc/staff/${user.id}`, { method: "POST", body: { role: next } }),
    onSuccess: (_r, next) => { toast.success(t(`${user.email} is now ${next === "cashier" ? "a cashier" : "an owner"}`, `${user.email} এখন ${next === "cashier" ? "ক্যাশিয়ার" : "মালিক"}`), { description: t("It takes effect within a minute.", "এক মিনিটের মধ্যে চালু হবে।") }); qc.invalidateQueries() },
    onError: (e: any) => toast.error(t("Role not changed", "রোল বদলানো যায়নি"), { description: e.message }),
  })
  const prompt = usePrompt()
  const change = async (next: string) => {
    if (next === role) return
    const yes = await prompt({ title: next === "owner" ? t(`Make ${user.email} an owner?`, `${user.email}-কে মালিক করবেন?`) : t(`Make ${user.email} a cashier?`, `${user.email}-কে ক্যাশিয়ার করবেন?`), description: ROLES.find((r) => r.key === next)!.label === "Owner" ? t("An owner sees all the money and can change or delete anything.", "মালিক সব টাকার হিসাব দেখতে, বদলাতে ও মুছতে পারে।") : t("A cashier only gets the counter.", "ক্যাশিয়ার শুধু কাউন্টার পায়।"), confirmText: t("Yes", "হ্যাঁ"), cancelText: t("No", "না") })
    if (yes) save.mutate(next)
  }
  return (
    <Container className="divide-y p-0">
      <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
        <div className="min-w-0">
          <Heading level="h2"><T en="What this login can do" bn="এই লগইন কী কী করতে পারে" /></Heading>
          <Text size="small" className="mt-0.5 max-w-[65ch] text-ui-fg-subtle">{t(ROLES.find((r) => r.key === role)!.hint, ROLES.find((r) => r.key === role)!.hintBn)}</Text>
        </div>
        <div className="w-44">
          <Select value={role} onValueChange={change} disabled={save.isPending}>
            <Select.Trigger aria-label={t("Role", "রোল")}><Select.Value /></Select.Trigger>
            <Select.Content>{ROLES.map((r) => <Select.Item key={r.key} value={r.key}>{t(r.label, r.bn)}</Select.Item>)}</Select.Content>
          </Select>
        </div>
      </div>
    </Container>
  )
}

export const config = defineWidgetConfig({ zone: "user.details.after" })
export default StaffRole
