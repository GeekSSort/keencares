import { Button, Text, toast } from "@medusajs/ui"
import { T, useT } from "../../lib/lang"

/** A new password, shown once and big, with Copy and (for a number) a WhatsApp message ready to send. */
const NewPassword = ({ password, signIn, phone, onDone }: { password: string; signIn: string; phone?: string | null; onDone: () => void }) => {
  const t = useT()
  const copy = () => navigator.clipboard.writeText(password).then(() => toast.success(t("Copied", "কপি হয়েছে")), () => toast.error(t("Could not copy. Write it down.", "কপি হয়নি। লিখে নিন।")))
  const message = `KeenCares: আপনার নতুন পাসওয়ার্ড ${password} (${signIn})। কাউকে বলবেন না।`
  return (
    <div role="status" className="space-y-3 rounded-lg border border-ui-tag-green-border bg-ui-tag-green-bg p-4">
      <Text size="small" weight="plus"><T en="New password" bn="নতুন পাসওয়ার্ড" /></Text>
      <p className="select-all font-mono text-3xl font-semibold tracking-widest text-ui-fg-base">{password}</p>
      <Text size="small" className="text-ui-fg-subtle">{t(`Signs in with: ${signIn}. Shown only now: tell it or send it before you close this.`, `লগইন করবেন: ${signIn} দিয়ে। এটা শুধু এখনই দেখা যাবে: বন্ধ করার আগে বলে দিন বা পাঠিয়ে দিন।`)}</Text>
      <div className="flex flex-wrap gap-2">
        <Button size="small" type="button" onClick={copy}><T en="Copy" bn="কপি" /></Button>
        {phone && <Button size="small" variant="secondary" asChild><a href={`https://wa.me/88${phone}?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer"><T en="Send on WhatsApp" bn="WhatsApp-এ পাঠান" /></a></Button>}
        <Button size="small" variant="secondary" type="button" onClick={onDone}><T en="Done" bn="হয়েছে" /></Button>
      </div>
    </div>
  )
}

export default NewPassword
