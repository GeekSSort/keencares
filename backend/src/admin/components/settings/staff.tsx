import { Badge, Button, Container, Input, Label, Select, Text, toast, usePrompt } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { useDraft } from "../../lib/drafts"
import { T, useT } from "../../lib/lang"
import { sdk } from "../../lib/sdk"
import NewPassword from "./new-password"
import StaffPin from "./staff-pin"
import { StaffAvatar } from "../color-code"

type Role = "owner" | "cashier"
export type Staff = { id: string; email: string; name: string; role: Role; pin?: boolean }
export const useStaff = () => useQuery({ queryKey: ["kc-staff"], queryFn: () => sdk.client.fetch<{ staff: Staff[]; me: string | null }>("/admin/kc/staff") })

/** Shop settings: who can sign in, what each may do, a new password, remove, and add a new person. */
const StaffSettings = () => {
  const qc = useQueryClient()
  const t = useT()
  const prompt = usePrompt()
  const { data, isError } = useStaff()
  const [add, setAdd] = useState<{ name: string; email: string; role: Role }>({ name: "", email: "", role: "cashier" })
  // kept until "Done": the phone's Back used to throw the only sight of the password away
  const [shown, setShown] = useDraft<{ password: string; email: string }>("password:staff")
  const made = shown.password ? { password: shown.password, email: shown.email || "" } : null
  const setMade = (next: { password: string; email: string } | null) => setShown(next ?? {})
  const refresh = () => qc.invalidateQueries({ queryKey: ["kc-staff"] })
  const roleName = (r: Role) => (r === "owner" ? t("Owner: everything", "মালিক: সবকিছু") : t("Cashier: counter only", "ক্যাশিয়ার: শুধু কাউন্টার"))
  const failed = (title: string) => (e: any) => toast.error(title, { description: e.message })

  const create = useMutation({
    mutationFn: () => sdk.client.fetch<{ staff: Staff; password: string }>("/admin/kc/staff", { method: "POST", body: add }),
    onSuccess: (r) => { setMade({ password: r.password, email: r.staff.email }); setAdd({ name: "", email: "", role: "cashier" }); refresh() },
    onError: (e: any) => toast.error(t("Not added", "যোগ হয়নি"), { description: /already signs in/.test(e.message) ? t(e.message, "এই ই-মেইল দিয়ে আগেই কেউ লগইন করে (কর্মচারী বা ক্রেতা)। অন্য ই-মেইল দিন।") : e.message }),
  })
  const role = useMutation({
    mutationFn: (v: { id: string; role: Role }) => sdk.client.fetch(`/admin/kc/staff/${v.id}`, { method: "POST", body: { role: v.role } }),
    onSuccess: () => { toast.success(t("Saved", "সেভ হয়েছে"), { description: t("It takes effect within a minute.", "এক মিনিটের মধ্যে চালু হবে।") }); refresh() },
    onError: failed(t("Not saved", "সেভ হয়নি")),
  })
  const password = useMutation({
    mutationFn: (id: string) => sdk.client.fetch<{ email: string; password: string }>(`/admin/kc/staff/${id}/password`, { method: "POST" }),
    onSuccess: (r) => setMade(r),
    onError: failed(t("Password not changed", "পাসওয়ার্ড বদলায়নি")),
  })
  const remove = useMutation({
    mutationFn: (id: string) => sdk.client.fetch(`/admin/kc/staff/${id}`, { method: "DELETE" }),
    onSuccess: () => { toast.success(t("Removed", "সরানো হয়েছে")); refresh() },
    onError: failed(t("Not removed", "সরানো যায়নি")),
  })
  const ask = async (title: string, description: string, confirmText: string) => prompt({ title, description, confirmText, cancelText: t("No", "না") })

  if (isError) return <Container className="px-6 py-4"><Text size="small" className="text-ui-fg-subtle"><T en="Could not load the staff. Reload the page." bn="কর্মচারীর তালিকা লোড হয়নি। পেজটা আবার খুলুন।" /></Text></Container>
  if (!data) return <Container className="px-6 py-4"><Text size="small" className="text-ui-fg-subtle"><T en="Loading…" bn="লোড হচ্ছে…" /></Text></Container>
  if (made) return <Container className="px-6 py-4"><div className="max-w-[560px]"><NewPassword password={made.password} signIn={made.email} at={`${window.location.origin}/app`} onDone={() => setMade(null)} /></div></Container>

  return (
    <>
      <Container className="px-6 py-4">
        <ul className="max-w-[720px] space-y-2">
          {data.staff.map((s) => {
            const mine = s.id === data.me
            return (
              <li key={s.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-ui-border-base p-3">
                <StaffAvatar email={s.email} name={s.name || s.email} size={36} />
                <div className="min-w-0 flex-1 basis-48">
                  <Text size="small" weight="plus" className="break-words">{s.name || s.email}{mine && <Badge size="2xsmall" color="green" className="ml-2">{t("You", "আপনি")}</Badge>}</Text>
                  {s.name && <Text size="small" className="break-words text-ui-fg-subtle">{s.email}</Text>}
                </div>
                {mine ? (
                  <Text size="small" className="text-ui-fg-subtle">{roleName(s.role)}</Text>
                ) : (
                  <>
                    <div className="w-52">
                      <Select value={s.role} onValueChange={async (next) => {
                        if (next === s.role) return
                        const yes = await ask(next === "owner" ? t(`Make ${s.name || s.email} an owner?`, `${s.name || s.email}-কে মালিক করবেন?`) : t(`Make ${s.name || s.email} a cashier?`, `${s.name || s.email}-কে ক্যাশিয়ার করবেন?`),
                          next === "owner" ? t("An owner sees all the money and can change or delete anything.", "মালিক সব টাকার হিসাব দেখতে, বদলাতে ও মুছতে পারে।") : t("A cashier only gets the counter.", "ক্যাশিয়ার শুধু কাউন্টার পায়।"), t("Yes", "হ্যাঁ"))
                        if (yes) role.mutate({ id: s.id, role: next as Role })
                      }} disabled={role.isPending}>
                        <Select.Trigger aria-label={t(`What ${s.email} may do`, `${s.email} কী করতে পারবে`)}><Select.Value /></Select.Trigger>
                        <Select.Content>{(["cashier", "owner"] as const).map((r) => <Select.Item key={r} value={r}>{roleName(r)}</Select.Item>)}</Select.Content>
                      </Select>
                    </div>
                    <Button size="small" variant="secondary" disabled={password.isPending} onClick={async () => { if (await ask(t(`New password for ${s.email}?`, `${s.email}-এর নতুন পাসওয়ার্ড?`), t("The old password stops working.", "পুরোনো পাসওয়ার্ড আর চলবে না।"), t("New password", "নতুন পাসওয়ার্ড"))) password.mutate(s.id) }}><T en="New password" bn="নতুন পাসওয়ার্ড" /></Button>
                    <Button size="small" variant="transparent" className="text-ui-fg-error" disabled={remove.isPending} onClick={async () => { if (await ask(t(`Remove ${s.email}?`, `${s.email}-কে সরাবেন?`), t("They can no longer sign in, here or at the counter. Their past sales stay.", "আর লগইন করতে পারবে না, কাউন্টারেও না। আগের বিক্রির হিসাব থেকে যাবে।"), t("Remove", "সরান"))) remove.mutate(s.id) }}><T en="Remove" bn="সরান" /></Button>
                  </>
                )}
                <div className="flex w-full flex-wrap items-center gap-2 border-t border-ui-border-base pt-2">
                  <StaffPin id={s.id} who={s.name || s.email} has={!!s.pin} />
                </div>
              </li>
            )
          })}
        </ul>
      </Container>
      <Container className="px-6 py-4">
        <form className="max-w-[720px] space-y-3" onSubmit={(e) => { e.preventDefault(); if (add.name.trim() && add.email.includes("@") && !create.isPending) create.mutate() }}>
          <Text size="small" weight="plus"><T en="Add a person" bn="নতুন কাউকে যোগ করুন" /></Text>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1"><Label htmlFor="st-name"><T en="Name" bn="নাম" /></Label><Input id="st-name" autoComplete="off" value={add.name} onChange={(e) => setAdd({ ...add, name: e.target.value })} /></div>
            <div className="space-y-1"><Label htmlFor="st-mail"><T en="E-mail (they sign in with it)" bn="ই-মেইল (এটা দিয়ে লগইন করবে)" /></Label><Input id="st-mail" type="email" autoComplete="off" value={add.email} onChange={(e) => setAdd({ ...add, email: e.target.value })} /></div>
            <div className="space-y-1">
              <Label><T en="What they may do" bn="কী করতে পারবে" /></Label>
              <Select value={add.role} onValueChange={(r) => setAdd({ ...add, role: r as Role })}>
                <Select.Trigger aria-label={t("Role", "রোল")}><Select.Value /></Select.Trigger>
                <Select.Content>{(["cashier", "owner"] as const).map((r) => <Select.Item key={r} value={r}>{roleName(r)}</Select.Item>)}</Select.Content>
              </Select>
            </div>
          </div>
          <Text size="xsmall" className="text-ui-fg-muted"><T en="The password is made for you and shown once. No e-mail is sent." bn="পাসওয়ার্ড নিজে থেকে তৈরি হয়ে একবার দেখাবে। কোনো ই-মেইল যায় না।" /></Text>
          <Button type="submit" className="w-full sm:w-auto" disabled={!add.name.trim() || !add.email.includes("@")} isLoading={create.isPending}><T en="Add" bn="যোগ করুন" /></Button>
        </form>
      </Container>
    </>
  )
}

export default StaffSettings
