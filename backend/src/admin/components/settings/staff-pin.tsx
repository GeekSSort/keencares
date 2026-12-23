import { Badge, Button, Input, Text, toast, usePrompt } from "@medusajs/ui"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { digitsOnly } from "../../lib/digits"
import { T, useT } from "../../lib/lang"
import { sdk } from "../../lib/sdk"

/**
 * A person's PIN for the till computers' lock screen (the desktop app: tap your name, type your PIN). The owner types
 * one or has one made (shown once, to be read out); the PIN itself is never shown again. Server: lib/staff-pin.ts.
 */
export default function StaffPin({ id, who, has }: { id: string; who: string; has: boolean }) {
  const t = useT()
  const qc = useQueryClient()
  const prompt = usePrompt()
  const [open, setOpen] = useState(false)
  const [pin, setPin] = useState("")
  const [made, setMade] = useState<string | null>(null)
  const refresh = () => qc.invalidateQueries({ queryKey: ["kc-staff"] })

  const save = useMutation({
    mutationFn: (value: string | null) => sdk.client.fetch<{ pin: string | null }>(`/admin/kc/staff/${id}/pin`, { method: "POST", body: value ? { pin: value } : {} }),
    onSuccess: (r) => {
      setPin("")
      setOpen(false)
      if (r.pin) setMade(r.pin)
      else toast.success(t("PIN saved", "পিন সেভ হয়েছে"), { description: t(`${who} can now sign in at the till computer with it.`, `${who} এখন এটা দিয়ে টিল কম্পিউটারে ঢুকতে পারবে।`) })
      refresh()
    },
    onError: (e: any) => toast.error(t("PIN not saved", "পিন সেভ হয়নি"), { description: words(e.message, t) }),
  })
  const remove = useMutation({
    mutationFn: () => sdk.client.fetch(`/admin/kc/staff/${id}/pin`, { method: "DELETE" }),
    onSuccess: () => { toast.success(t("PIN removed", "পিন সরানো হয়েছে")); refresh() },
    onError: (e: any) => toast.error(t("Not removed", "সরানো যায়নি"), { description: e.message }),
  })

  if (made) {
    return (
      <div role="status" className="flex w-full flex-wrap items-center gap-3 rounded-lg bg-ui-tag-green-bg px-3 py-2 text-ui-tag-green-text">
        <Text size="small"><T en={`${who}'s PIN:`} bn={`${who}-এর পিন:`} /></Text>
        <span className="font-mono text-2xl font-bold tracking-[0.3em]" data-testid="made-pin">{made}</span>
        <Text size="xsmall" className="flex-1 basis-48"><T en="Tell them now: it is not shown again. They can change it at the till computer." bn="এখনই জানিয়ে দিন: এটা আর দেখাবে না। টিল কম্পিউটারে তারা নিজে বদলাতে পারবে।" /></Text>
        <Button size="small" variant="secondary" onClick={() => setMade(null)}><T en="Done" bn="ঠিক আছে" /></Button>
      </div>
    )
  }
  if (!open) {
    return (
      <span className="flex items-center gap-2">
        {has ? <Badge size="2xsmall" color="green">{t("Till PIN set", "টিল পিন আছে")}</Badge> : <Badge size="2xsmall" color="grey">{t("No till PIN", "টিল পিন নেই")}</Badge>}
        <Button size="small" variant="secondary" onClick={() => setOpen(true)}>{has ? t("Change PIN", "পিন বদলান") : t("Set PIN", "পিন দিন")}</Button>
        {has && (
          <Button size="small" variant="transparent" className="text-ui-fg-error" disabled={remove.isPending}
            onClick={async () => { if (await prompt({ title: t(`Remove ${who}'s PIN?`, `${who}-এর পিন সরাবেন?`), description: t("They can no longer sign in at the till computer with a PIN.", "টিল কম্পিউটারে আর পিন দিয়ে ঢুকতে পারবে না।"), confirmText: t("Remove", "সরান"), cancelText: t("No", "না") })) remove.mutate() }}>
            <T en="Remove PIN" bn="পিন সরান" />
          </Button>
        )}
      </span>
    )
  }
  return (
    <form className="flex w-full flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (pin.length >= 4) save.mutate(pin) }}>
      <Input
        aria-label={t(`New till PIN for ${who}`, `${who}-এর নতুন টিল পিন`)} placeholder={t("4 to 6 digits", "৪ থেকে ৬ অঙ্ক")}
        inputMode="numeric" autoComplete="off" maxLength={6} className="w-36 font-mono tracking-widest" value={pin}
        onChange={(e) => setPin(digitsOnly(e.target.value).slice(0, 6))} autoFocus
      />
      <Button size="small" type="submit" disabled={pin.length < 4} isLoading={save.isPending && !!pin}><T en="Save PIN" bn="পিন সেভ" /></Button>
      <Button size="small" variant="secondary" type="button" disabled={save.isPending} onClick={() => save.mutate(null)}><T en="Make one for me" bn="নিজে বানিয়ে দিন" /></Button>
      <Button size="small" variant="transparent" type="button" onClick={() => { setOpen(false); setPin("") }}><T en="Cancel" bn="বাতিল" /></Button>
      <Text size="xsmall" className="w-full text-ui-fg-muted"><T en="Not 1111 or 1234: easy PINs are refused." bn="১১১১ বা ১২৩৪ নয়: সহজ পিন নেওয়া হয় না।" /></Text>
    </form>
  )
}

const words = (m: string, t: (en: string, bn: string) => string) =>
  /repeated/.test(m) ? t(m, "একই অঙ্ক বারবার দিলে সহজে আন্দাজ করা যায়।")
  : /in a row/.test(m) ? t(m, "পরপর অঙ্ক (যেমন ১২৩৪) সহজে আন্দাজ করা যায়।")
  : /4 to 6/.test(m) ? t(m, "পিন ৪ থেকে ৬ অঙ্কের হয়।")
  : m
