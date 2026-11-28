import { Button, Container, Input, Label, Text, toast, usePrompt } from "@medusajs/ui"
import { useMutation, useQuery } from "@tanstack/react-query"
import { useState } from "react"
import { useDraft } from "../../lib/drafts"
import { T, useT } from "../../lib/lang"
import { sdk } from "../../lib/sdk"
import NewPassword from "./new-password"

type Found = { id: string; name: string; email: string | null; phone: string | null; last_order: { display_id: number; created_at: string } | null }
type Made = { password: string; sign_in: string; phone: string | null; name: string }

/** Shop settings: a customer forgot their password. Find the account, check it is them, give it a new one. */
const CustomerPassword = () => {
  const t = useT()
  const prompt = usePrompt()
  const [text, setText] = useState("")
  const [asked, setAsked] = useState("")
  // kept until "Done": the old password is already dead, and the phone's Back used to throw the only sight of the new one away
  const [shown, setShown] = useDraft<Made>("password:customer")
  const made = shown.password ? (shown as Made) : null
  const setMade = (next: Made | null) => setShown(next ?? {})
  const { data, isFetching, isError, refetch } = useQuery({
    queryKey: ["kc-find-customer", asked],
    queryFn: () => sdk.client.fetch<{ customers: Found[] }>("/admin/kc/customers", { query: { q: asked } }),
    enabled: asked.length >= 3,
    // an account opened a moment ago must show: nothing is kept from an earlier search
    staleTime: 0,
    gcTime: 0,
  })
  const reset = useMutation({
    mutationFn: (id: string) => sdk.client.fetch<Made>(`/admin/kc/customers/${id}/password`, { method: "POST" }),
    onSuccess: (r) => setMade(r),
    onError: (e: any) => toast.error(t("Password not changed", "পাসওয়ার্ড বদলায়নি"), { description: /staff login/.test(e.message) ? t(e.message, "এই ই-মেইল দিয়ে কর্মচারীও লগইন করেন। কর্মচারীর পেজ থেকে বদলান।") : /no account|no password/.test(e.message) ? t(e.message, "এই অ্যাকাউন্টে বদলানোর মতো পাসওয়ার্ড নেই।") : e.message }),
  })
  const give = async (c: Found) => {
    const who = [c.name, c.email, c.phone].filter(Boolean).join(" · ")
    const yes = await prompt({
      title: t("Is this really the customer?", "ইনিই কি সেই ক্রেতা?"),
      description: t(`${who}. Call them back on the number of the account or of their last order before you give a new password. Their old password and logins stop working.`, `${who}। নতুন পাসওয়ার্ড দেওয়ার আগে অ্যাকাউন্টের বা শেষ অর্ডারের নম্বরে কল করে নিশ্চিত হোন। পুরোনো পাসওয়ার্ড ও লগইন আর চলবে না।`),
      confirmText: t("Yes, new password", "হ্যাঁ, নতুন পাসওয়ার্ড"),
      cancelText: t("No", "না"),
    })
    if (yes) reset.mutate(c.id)
  }

  if (made) return <Container className="px-6 py-4"><div className="max-w-[560px]"><NewPassword password={made.password} signIn={made.sign_in} phone={made.phone} onDone={() => setMade(null)} /></div></Container>
  const list = data?.customers ?? []
  return (
    <Container className="px-6 py-4">
      <div className="max-w-[720px] space-y-4">
        <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); const q = text.trim(); if (q === asked) refetch(); else setAsked(q) }}>
          <div className="min-w-0 flex-1 space-y-1">
            <Label htmlFor="cp-q"><T en="Customer's phone number, e-mail or name" bn="ক্রেতার ফোন নম্বর, ই-মেইল বা নাম" /></Label>
            <Input id="cp-q" autoComplete="off" placeholder="01XXXXXXXXX" value={text} onChange={(e) => setText(e.target.value)} />
          </div>
          <Button type="submit" disabled={text.trim().length < 3} isLoading={isFetching}><T en="Find" bn="খুঁজুন" /></Button>
        </form>
        {isError && <Text size="small" className="text-ui-fg-error"><T en="Could not search. Try again." bn="খোঁজা যায়নি। আবার চেষ্টা করুন।" /></Text>}
        {!!asked && !isFetching && !isError && !list.length && (
          <Text size="small" className="text-ui-fg-subtle"><T en="No account found. Somebody who ordered without an account has no password: they can make an account with their e-mail." bn="কোনো অ্যাকাউন্ট পাওয়া যায়নি। অ্যাকাউন্ট ছাড়া অর্ডার করলে পাসওয়ার্ড থাকে না: তিনি ই-মেইল দিয়ে অ্যাকাউন্ট খুলতে পারেন।" /></Text>
        )}
        <ul className="space-y-2">
          {list.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-ui-border-base p-3">
              <div className="min-w-0 flex-1">
                <Text size="small" weight="plus" className="break-words">{c.name || t("(no name)", "(নাম নেই)")}</Text>
                <Text size="small" className="break-words text-ui-fg-subtle">{[c.email, c.phone].filter(Boolean).join(" · ")}</Text>
                <Text size="xsmall" className="text-ui-fg-muted">{c.last_order ? t(`Last order KC-${c.last_order.display_id}, ${new Date(c.last_order.created_at).toLocaleDateString("en-GB")}`, `শেষ অর্ডার KC-${c.last_order.display_id}, ${new Date(c.last_order.created_at).toLocaleDateString("en-GB")}`) : t("No orders on this account", "এই অ্যাকাউন্টে কোনো অর্ডার নেই")}</Text>
              </div>
              <Button size="small" variant="secondary" isLoading={reset.isPending && reset.variables === c.id} disabled={reset.isPending} onClick={() => give(c)}><T en="New password" bn="নতুন পাসওয়ার্ড" /></Button>
            </li>
          ))}
        </ul>
      </div>
    </Container>
  )
}

export default CustomerPassword
