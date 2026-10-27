import { defineRouteConfig } from "@medusajs/admin-sdk"
import { TruckFast } from "@medusajs/icons"
import { Badge, Button, Container, Heading, Input, Label, Switch, Text, toast, usePrompt } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Key, LoadError, PageHead, RowsSkeleton } from "../../components/kc"
import { T, useT } from "../../lib/lang"
import { sdk } from "../../lib/sdk"

type Courier = "steadfast" | "pathao"
type Field = { secret: boolean; source: "saved" | "env" | "none"; value?: string; env_value?: string }
type View = { on: boolean; ready: boolean; saved: boolean; fields: Record<string, Field> }
type Data = { couriers: Record<Courier, View> }

const NAMES: Record<Courier, string> = { steadfast: "Steadfast", pathao: "Pathao" }
// the boxes on each card, in order; keys match FIELDS in lib/courier-settings.ts
const LABELS: Record<Courier, { key: string; en: string; bn: string; hint?: [string, string] }[]> = {
  steadfast: [
    { key: "api_key", en: "API key", bn: "এপিআই কি" },
    { key: "secret_key", en: "Secret key", bn: "সিক্রেট কি" },
    { key: "webhook_token", en: "Webhook token", bn: "ওয়েবহুক টোকেন", hint: ["The same token you set for the callback URL in the Steadfast portal", "স্টেডফাস্ট পোর্টালে কলব্যাক ইউআরএল-এর জন্য দেওয়া একই টোকেন"] },
    { key: "base_url", en: "API address", bn: "এপিআই ঠিকানা", hint: ["Leave empty for the usual one", "সাধারণটির জন্য খালি রাখুন"] },
  ],
  pathao: [
    { key: "client_id", en: "Client ID", bn: "ক্লায়েন্ট আইডি" },
    { key: "client_secret", en: "Client secret", bn: "ক্লায়েন্ট সিক্রেট" },
    { key: "username", en: "Login e-mail", bn: "লগইন ই-মেইল" },
    { key: "password", en: "Password", bn: "পাসওয়ার্ড" },
    { key: "store_id", en: "Store ID", bn: "স্টোর আইডি", hint: ["Your pickup store's number in Pathao", "পাঠাওতে আপনার পিকআপ স্টোরের নম্বর"] },
    { key: "base_url", en: "API address", bn: "এপিআই ঠিকানা", hint: ["Leave empty for the usual one", "সাধারণটির জন্য খালি রাখুন"] },
  ],
}

/** One courier: on/off, its keys, Save (Enter), Test connection and "Use the server's settings". */
function Card({ courier, v }: { courier: Courier; v: View }) {
  const t = useT()
  const qc = useQueryClient()
  const prompt = usePrompt()
  const [on, setOn] = useState(v.on || !v.ready) // a courier not set up yet starts switched on, ready for its keys
  // secrets start empty (blank keeps what is saved); plain fields start with what is saved here
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(LABELS[courier].map((l) => [l.key, v.fields[l.key]?.value || ""])))
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null)
  // the page remounts the card from the new answer (see its key), which empties the secret boxes
  const done = (r: Data) => { qc.setQueryData(["kc-couriers"], r); for (const k of ["kc-queue", "kc-order"]) qc.invalidateQueries({ queryKey: [k] }) }
  const save = useMutation({
    mutationFn: (body: { on: boolean; values?: Record<string, string>; clear?: boolean }) => sdk.client.fetch<Data>("/admin/kc/couriers", { method: "POST", body: { courier, ...body } }),
    onSuccess: (r, b) => { done(r); toast.success(b.clear ? t(`${NAMES[courier]} is back on the server's settings`, `${NAMES[courier]} আবার সার্ভারের সেটিংসে`) : t(`${NAMES[courier]} saved`, `${NAMES[courier]} সেভ হয়েছে`)) },
    onError: (e: any) => toast.error(t("Not saved", "সেভ হয়নি"), { description: e.message }),
  })
  const test = useMutation({
    mutationFn: () => sdk.client.fetch<{ ok: boolean; message?: string; balance?: number; no_store_id?: boolean }>("/admin/kc/couriers/test", { method: "POST", body: { courier } }),
    onSuccess: (r) => setResult(!r.ok ? { ok: false, text: r.message || t("Could not connect", "যুক্ত হওয়া যায়নি") }
      : r.no_store_id ? { ok: false, text: t("The keys work, but the Store ID is empty: booking needs it", "কি ঠিক আছে, কিন্তু স্টোর আইডি খালি: বুকিংয়ে এটা লাগবে") }
      : { ok: true, text: r.balance !== undefined ? t(`Connected. Balance ৳${r.balance}`, `যুক্ত হয়েছে। ব্যালান্স ৳${r.balance}`) : t("Connected", "যুক্ত হয়েছে") }),
    onError: (e: any) => setResult({ ok: false, text: e.message }),
  })
  const clear = async () => {
    const ok = await prompt({ variant: "confirmation", title: t(`Forget what is saved here for ${NAMES[courier]}?`, `${NAMES[courier]}-এর এখানে সেভ করা সব মুছবেন?`),
      description: t("The courier goes back to the keys in the server's .env file, if there are any.", "কুরিয়ার আবার সার্ভারের .env ফাইলের কি দিয়ে চলবে, যদি থাকে।"), confirmText: t("Yes, forget", "হ্যাঁ, মুছুন"), cancelText: t("Cancel", "বাতিল") })
    if (ok) save.mutate({ on, clear: true })
  }
  const where = (f: Field | undefined) => f?.source === "saved" ? t("Saved here", "এখানে সেভ করা") : f?.source === "env" ? t("From the server's .env", "সার্ভারের .env থেকে") : t("Not set", "দেওয়া নেই")

  return (
    <Container className="divide-y p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
        <div className="flex items-center gap-3">
          <Heading level="h2">{NAMES[courier]}</Heading>
          {v.on ? <Badge size="2xsmall" color="green"><T en="On" bn="চালু" /></Badge> : v.ready ? <Badge size="2xsmall" color="grey"><T en="Off" bn="বন্ধ" /></Badge> : <Badge size="2xsmall" color="orange"><T en="Not set up" bn="সেট করা হয়নি" /></Badge>}
        </div>
        <div className="flex items-center gap-2">
          <Switch id={`${courier}-on`} checked={on} onCheckedChange={setOn} />
          <Label htmlFor={`${courier}-on`} size="small" className="text-ui-fg-subtle">{on ? t("Offer it on the Order desk", "অর্ডার ডেস্কে দেখান") : t("Switched off", "বন্ধ")}</Label>
        </div>
      </div>
      <form className="space-y-4 px-6 py-4" onSubmit={(e) => { e.preventDefault(); save.mutate({ on, values }) }}>
        <div className="grid gap-4 small:grid-cols-2">
          {LABELS[courier].map((l) => {
            const f = v.fields[l.key]
            return (
              <div key={l.key} className="min-w-0 space-y-1">
                <div className="flex items-baseline justify-between gap-2">
                  <Label size="small" htmlFor={`${courier}-${l.key}`}><T en={l.en} bn={l.bn} /></Label>
                  <Text size="xsmall" className={f?.source === "none" ? "text-ui-fg-muted" : "text-ui-fg-subtle"}>{where(f)}</Text>
                </div>
                <Input id={`${courier}-${l.key}`} autoComplete="off" type={f?.secret ? "password" : "text"} value={values[l.key] || ""}
                  onChange={(e) => setValues({ ...values, [l.key]: e.target.value })}
                  placeholder={f?.secret ? (f.source === "none" ? "" : t("Leave empty to keep it", "আগেরটা রাখতে খালি রাখুন")) : f?.env_value || ""} />
                {l.hint && <Text size="xsmall" className="text-ui-fg-muted">{t(l.hint[0], l.hint[1])}</Text>}
              </div>
            )
          })}
        </div>
        {result && <Text size="small" role="status" className={result.ok ? "text-ui-fg-interactive" : "text-ui-fg-error"}>{result.text}</Text>}
        <div className="flex flex-wrap items-center gap-2">
          <Button size="small" type="submit" isLoading={save.isPending}><T en="Save" bn="সেভ" /> <Key>Enter</Key></Button>
          <Button size="small" type="button" variant="secondary" isLoading={test.isPending} onClick={() => { setResult(null); test.mutate() }}><T en="Test connection" bn="সংযোগ পরীক্ষা" /></Button>
          {v.saved && <Button size="small" type="button" variant="transparent" onClick={clear}><T en="Use the server's settings" bn="সার্ভারের সেটিংস ব্যবহার করুন" /></Button>}
        </div>
        <Text size="xsmall" className="text-ui-fg-muted"><T en="Test connection uses what is saved: save first." bn="সংযোগ পরীক্ষা সেভ করা তথ্য দিয়ে হয়: আগে সেভ করুন।" /></Text>
      </form>
    </Container>
  )
}

/**
 * Courier settings: switch Steadfast and Pathao on or off and enter their keys here instead of in the server's
 * .env. A box left empty uses the .env value; saved keys are never shown again, only whether they are set.
 */
const CouriersPage = () => {
  const t = useT()
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ["kc-couriers"], queryFn: () => sdk.client.fetch<Data>("/admin/kc/couriers") })
  if (isError) return <Container className="p-0"><LoadError what={t("the courier settings", "কুরিয়ারের সেটিংস")} onRetry={() => refetch()} /></Container>
  return (
    <div className="flex flex-col gap-3">
      <Container className="p-0">
        <PageHead title={t("Courier settings", "কুরিয়ার সেটিংস")} hint={t("Delivery partners for the Order desk. Switch one on, enter the keys from its merchant panel, save and test.", "অর্ডার ডেস্কের ডেলিভারি পার্টনার। চালু করুন, মার্চেন্ট প্যানেল থেকে কি লিখুন, সেভ করে পরীক্ষা করুন।")} />
      </Container>
      {isLoading || !data ? <Container className="p-0"><RowsSkeleton rows={4} /></Container>
        : (["steadfast", "pathao"] as const).map((c) => <Card key={JSON.stringify(data.couriers[c])} courier={c} v={data.couriers[c]} />)}
    </div>
  )
}

export const config = defineRouteConfig({ label: "Courier settings", icon: TruckFast })
export default CouriersPage
