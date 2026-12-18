import { defineRouteConfig } from "@medusajs/admin-sdk"
import { BellAlert, CheckCircle, ExclamationCircle, InformationCircleSolid, Key as KeyIcon, TruckFast } from "@medusajs/icons"
import { Button, Container, Heading, Input, Label, Text, toast, usePrompt } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useRef, useState } from "react"
import type { JSX } from "react"
import type { ReactNode } from "react"
import { enterNext, Key, LoadError, RowsSkeleton, usePhone } from "../../components/kc"
import { Callout, Hero, IconChip, Steps, type Tone } from "../../components/visual"
import { Courier, COURIER_NAMES as NAMES, taka } from "../../lib/kc"
import { T, useT } from "../../lib/lang"
import { sdk } from "../../lib/sdk"

type Field = { secret: boolean; source: "saved" | "env" | "none"; value?: string; env_value?: string }
type View = { on: boolean; ready: boolean; saved: boolean; fields: Record<string, Field> }
type Data = { couriers: Partial<Record<Courier, View>> } // the couriers the shop offers, in order
type Check = { ok: boolean; message?: string; balance?: number; no_store_id?: boolean; store_problem?: string; stores?: { id: string; name: string }[] }
type Spec = { key: string; en: string; bn: string; need?: boolean; hint?: [string, string] }

// where the owner finds the keys, said once above the boxes
const KEYS_FROM: Record<Courier, [string, string]> = {
  steadfast: ["From your Steadfast merchant panel (API settings).", "স্টেডফাস্ট মার্চেন্ট প্যানেলের এপিআই সেটিংস থেকে।"],
  pathao: ["From your Pathao merchant panel (Developer API).", "পাঠাও মার্চেন্ট প্যানেলের ডেভেলপার এপিআই থেকে।"],
  carrybee: ["From your CarryBee merchant panel: Developer > API Credentials.", "ক্যারিবি মার্চেন্ট প্যানেলে Developer > API Credentials থেকে।"],
}
// the boxes on each card, in order; keys match FIELDS in lib/courier-settings.ts. `need`: the courier cannot book without it.
const MAIN: Record<Courier, Spec[]> = {
  steadfast: [
    { key: "api_key", en: "API key", bn: "এপিআই কি", need: true },
    { key: "secret_key", en: "Secret key", bn: "সিক্রেট কি", need: true },
  ],
  pathao: [
    { key: "client_id", en: "Client ID", bn: "ক্লায়েন্ট আইডি", need: true },
    { key: "client_secret", en: "Client secret", bn: "ক্লায়েন্ট সিক্রেট", need: true },
    { key: "username", en: "Login e-mail", bn: "লগইন ই-মেইল", need: true },
    { key: "password", en: "Password", bn: "পাসওয়ার্ড", need: true },
    { key: "store_id", en: "Store ID", bn: "স্টোর আইডি", need: true, hint: ["Your pickup store's number in Pathao", "পাঠাওতে আপনার পিকআপ স্টোরের নম্বর"] },
  ],
  carrybee: [
    { key: "client_id", en: "Client ID", bn: "ক্লায়েন্ট আইডি", need: true },
    { key: "client_secret", en: "Client secret", bn: "ক্লায়েন্ট সিক্রেট", need: true },
    { key: "client_context", en: "Client context", bn: "ক্লায়েন্ট কনটেক্সট", need: true },
    { key: "store_id", en: "Store ID", bn: "স্টোর আইডি", need: true, hint: ["Your pickup store in CarryBee. Save the keys first: the list of your stores appears above.", "ক্যারিবিতে আপনার পিকআপ স্টোর। আগে কি সেভ করুন: উপরে স্টোরের তালিকা দেখাবে।"] },
  ],
}
const TOKEN: Spec = { key: "webhook_token", en: "Password for Steadfast's messages", bn: "স্টেডফাস্টের মেসেজের পাসওয়ার্ড" }
const ADDRESS: Spec = { key: "base_url", en: "API address", bn: "এপিআই ঠিকানা", hint: ["Leave empty for the usual one", "সাধারণটির জন্য খালি রাখুন"] }
// CarryBee only: live or sandbox, and the two webhook values
const SANDBOX: Spec = { key: "sandbox", en: "Which CarryBee", bn: "কোন ক্যারিবি" }
const HOOK_PASS: Spec = { key: "webhook_secret", en: "Webhook Secret", bn: "Webhook Secret" }
const HOOK_REPLY: Spec = { key: "webhook_reply", en: "Value CarryBee asks you to send back", bn: "ক্যারিবি যে মানটা ফেরত চায়", hint: ["On CarryBee's Webhook Integration page, after “value should be exactly”", "ক্যারিবির Webhook Integration পেজে “value should be exactly”-এর পরে"] }
const SPECS: Record<Courier, Spec[]> = { steadfast: [...MAIN.steadfast, TOKEN, ADDRESS], pathao: [...MAIN.pathao, ADDRESS], carrybee: [...MAIN.carrybee, SANDBOX, HOOK_PASS, HOOK_REPLY, ADDRESS] }

const webhookUrl = (courier: Courier) => `${(import.meta.env.VITE_BACKEND_URL || window.location.origin).replace(/\/$/, "")}/hooks/${courier}`
const randomToken = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("")

/** One box. A saved secret shows as dots with "Change" (it never comes back to the browser); everything else is a plain box. */
function Box({ id, spec, f, value, onChange, made }: { id: string; spec: Spec; f: Field | undefined; value: string; onChange: (v: string) => void; made?: boolean }) {
  const t = useT()
  const [edit, setEdit] = useState(false)
  const secret = !!f?.secret
  const has = f?.source === "saved" || (secret && f?.source === "env")
  const masked = secret && has && !edit && !value
  const tag = f?.source === "saved" ? <span className="text-ui-tag-green-text"><T en="Saved here" bn="এখানে সেভ করা" /></span>
    : f?.source === "env" ? <span className="text-ui-fg-subtle"><T en="From the server's .env file" bn="সার্ভারের .env ফাইল থেকে" /></span>
    : spec.need ? <span className="text-ui-tag-orange-text"><T en="Needed" bn="দরকার" /></span> : <span className="text-ui-fg-muted"><T en="Not set" bn="দেওয়া নেই" /></span>
  return (
    <div className="min-w-0 space-y-1">
      <div className="flex items-baseline justify-between gap-2">
        <Label size="small" htmlFor={id}><T en={spec.en} bn={spec.bn} /></Label>
        <Text size="xsmall">{tag}</Text>
      </div>
      {masked ? (
        <div className="flex h-8 items-center justify-between rounded-md bg-ui-bg-field pl-2 pr-1 shadow-borders-base max-md:h-12">
          <Text size="small" className="tracking-widest text-ui-fg-muted" aria-label={t("Hidden", "লুকানো")}>••••••••••••</Text>
          <Button id={id} size="small" variant="transparent" type="button" onClick={() => setEdit(true)}><T en="Change" bn="বদলান" /></Button>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1"><Input id={id} autoComplete="off" autoFocus={edit} type={secret && !made ? "password" : "text"} value={value} onChange={(e) => onChange(e.target.value)}
            placeholder={secret ? "" : f?.env_value || ""} /></div>
          {secret && has && <Button size="small" variant="transparent" type="button" onClick={() => { setEdit(false); onChange("") }}><T en="Cancel" bn="বাতিল" /></Button>}
        </div>
      )}
      {spec.hint && <Text size="xsmall" className="text-ui-fg-muted">{t(spec.hint[0], spec.hint[1])}</Text>}
    </div>
  )
}

const copy = (text: string, done: string, fail: string) => navigator.clipboard.writeText(text).then(() => toast.success(done), () => toast.error(fail))

/** The two steps a courier needs to tell the shop a parcel moved (Steadfast: two, CarryBee: three). */
function HookSteps({ courier, v, values, set }: { courier: "steadfast" | "carrybee"; v: View; values: Record<string, string>; set: (key: string, x: string) => void }) {
  const t = useT()
  const url = webhookUrl(courier)
  const local = /^(localhost|127\.|\[::1\])/.test(window.location.hostname)
  const [made, setMade] = useState(false)
  const spec = courier === "steadfast" ? TOKEN : HOOK_PASS
  const value = values[spec.key] || ""
  const copied = t("Password copied. Paste it there now.", "পাসওয়ার্ড কপি হয়েছে। এখনই ওখানে বসান।")
  const noCopy = t("Could not copy: select it and press Ctrl+C", "কপি হয়নি: সিলেক্ট করে Ctrl+C চাপুন")
  // one press: a new password, in the box here and on the clipboard for the courier's panel
  const make = () => { const next = randomToken(); setMade(true); set(spec.key, next); copy(next, copied, noCopy) }
  return (
    <Steps items={[
      { title: courier === "steadfast"
        ? <T en="Paste this address as the callback address in your Steadfast panel" bn="এই ঠিকানা স্টেডফাস্ট প্যানেলে কলব্যাক ঠিকানা হিসেবে বসান" />
        : <T en="Paste this address in CarryBee's “Webhook Url” (Developer > Webhook Integration)" bn="এই ঠিকানা ক্যারিবির “Webhook Url”-এ বসান (Developer > Webhook Integration)" />, body: (
        <div className="mt-1 space-y-2">
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1"><Input readOnly aria-label={t(`Address for ${NAMES[courier]}`, `${NAMES[courier]}-এর জন্য ঠিকানা`)} value={url} onFocus={(e) => e.currentTarget.select()} /></div>
            <Button size="small" variant="secondary" type="button" className="max-md:!h-12" onClick={() => copy(url, t("Address copied", "ঠিকানা কপি হয়েছে"), noCopy)}><T en="Copy" bn="কপি" /></Button>
          </div>
          {local && <Callout tone="orange" icon={<ExclamationCircle />} className="!p-3"><T en={`This is a test computer: ${NAMES[courier]} cannot reach it. Open this page on the live shop to get the real address.`} bn={`এটা টেস্ট কম্পিউটার, ${NAMES[courier]} এখানে পৌঁছাতে পারবে না। আসল ঠিকানার জন্য চালু দোকানে এই পেজ খুলুন।`} /></Callout>}
        </div>
      ) },
      { title: courier === "steadfast"
        ? <T en="Make a password and give Steadfast the same one" bn="একটা পাসওয়ার্ড বানিয়ে স্টেডফাস্টকে একই পাসওয়ার্ড দিন" />
        : <T en="Make a password and paste it in CarryBee's “Webhook Secret”" bn="পাসওয়ার্ড বানিয়ে ক্যারিবির “Webhook Secret”-এ বসান" />, body: (
        <div className="mt-2 space-y-2">
          <Box id={`${courier}-${spec.key}`} spec={spec} f={v.fields[spec.key]} value={value} onChange={(x) => { setMade(false); set(spec.key, x) }} made={made} />
          <div className="flex flex-wrap items-center gap-2">
            <Button size="small" variant="secondary" type="button" className="max-md:!h-12" onClick={make}><T en="Make and copy" bn="বানিয়ে কপি করুন" /></Button>
            {value && <Button size="small" variant="transparent" type="button" onClick={() => copy(value, copied, noCopy)}><T en="Copy again" bn="আবার কপি" /></Button>}
            <Text size="xsmall" className="text-ui-fg-muted"><T en="After saving it is hidden." bn="সেভের পর এটা লুকানো থাকে।" /></Text>
          </div>
        </div>
      ) },
      ...(courier === "carrybee" ? [{ title: <T en="Paste the code CarryBee shows after “value should be exactly”" bn="ক্যারিবি “value should be exactly”-এর পরে যে code দেখায় সেটা বসান" />, body: (
        <div className="mt-2 max-w-md"><Box id="carrybee-webhook_reply" spec={HOOK_REPLY} f={v.fields.webhook_reply} value={values.webhook_reply || ""} onChange={(x) => set("webhook_reply", x)} /></div>
      ) }] : []),
    ]} />
  )
}

/** CarryBee only: real parcels, or its sandbox (test parcels; it has its own keys). */
function Which({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const t = useT()
  const test = ["true", "1", "yes", "on"].includes(value.trim().toLowerCase())
  return (
    <fieldset className="space-y-1">
      <legend className="txt-compact-small-plus">{t(SANDBOX.en, SANDBOX.bn)}</legend>
      <div className="flex flex-wrap gap-2">
        {[false, true].map((s) => (
          <Button key={String(s)} size="small" type="button" variant={test === s ? "primary" : "secondary"} aria-pressed={test === s} className="max-md:!h-11" onClick={() => onChange(String(s))}>
            {s ? <T en="Sandbox (testing)" bn="স্যান্ডবক্স (পরীক্ষা)" /> : <T en="Real parcels" bn="আসল পার্সেল" />}
          </Button>
        ))}
      </div>
      <Text size="xsmall" className="text-ui-fg-muted"><T en="Real parcels and the sandbox each have their own keys." bn="আসল আর স্যান্ডবক্সের কি আলাদা।" /></Text>
    </fieldset>
  )
}

const unreachable = /fetch failed|ECONN|ENOTFOUND|ETIMEDOUT|timed? ?out|network|Failed to fetch/i
type Stand = { tone: Tone; icon: JSX.Element; title: string; line: string; attention: boolean }

/** How a courier stands, in the words of the card at the top. `attention`: the keys need the owner, so their boxes open by themselves. */
function standOf(name: string, v: View, res: Check | undefined, failed: Error | null, busy: boolean, t: (en: string, bn: string) => string): Stand {
  if (!v.ready) return { tone: "orange", icon: <ExclamationCircle />, attention: true, title: t(`${name} is not set up`, `${name} সেট করা হয়নি`), line: t("Enter the keys below and press “Save and test”.", "নিচে কি লিখে “সেভ ও পরীক্ষা” চাপুন।") }
  if (busy) return { tone: "grey", icon: <InformationCircleSolid />, attention: false, title: t("Checking…", "দেখা হচ্ছে…"), line: t(`Asking ${name} about the keys.`, `${name}-এর সাথে কি মিলিয়ে দেখা হচ্ছে।`) }
  if (!v.on) return { tone: "grey", icon: <InformationCircleSolid />, attention: false, title: t(`${name} is switched off`, `${name} বন্ধ আছে`), line: t("Parcels cannot be booked with it until it is switched on.", "চালু না করা পর্যন্ত এতে পার্সেল বুক হবে না।") }
  const said = res?.message || failed?.message || t("no answer", "উত্তর নেই")
  if (failed || (res && !res.ok)) return { tone: "red", icon: <ExclamationCircle />, attention: true, title: t(`${name} has a problem`, `${name}-এ সমস্যা`), line: unreachable.test(said)
    ? t(`Could not reach ${name}. Check the internet connection, and the API address under “Advanced”.`, `${name}-এর সাথে যোগাযোগ হয়নি। ইন্টারনেট আর “অ্যাডভান্সড”-এর এপিআই ঠিকানা দেখুন।`)
    : t(`${name} did not accept the keys: ${said}. Press Change on the box that is wrong, then save.`, `${name} কি নেয়নি: ${said}। যেটা ভুল সেখানে “বদলান” চেপে ঠিক করে সেভ করুন।`) }
  if (res?.no_store_id || res?.store_problem) {
    const stores = res.stores?.length ? ` ${t("Your stores", "আপনার স্টোর")}: ${res.stores.map((s) => `${s.name} = ${s.id}`).join(", ")}` : ""
    return { tone: "orange", icon: <ExclamationCircle />, attention: true, title: t("Almost ready", "প্রায় তৈরি"), line: `${res.store_problem
      ? t(`The keys work, but booking will not: ${res.store_problem}.`, `কি ঠিক আছে, কিন্তু বুকিং হবে না: ${res.store_problem}।`)
      : t("The keys work, but the Store ID is empty: booking needs it.", "কি ঠিক আছে, কিন্তু স্টোর আইডি খালি: বুকিংয়ে এটা লাগবে।")}${stores}` }
  }
  if (res) return { tone: "green", icon: <CheckCircle />, attention: false, title: t(`${name} is working`, `${name} চালু আছে`), line: res.balance !== undefined
    ? t(`Send parcels from the Order desk. Balance ${taka(res.balance)}.`, `Order desk থেকে পার্সেল পাঠান। ব্যালান্স ${taka(res.balance)}।`)
    : t("Send parcels from the Order desk.", "Order desk থেকে পার্সেল পাঠান।") }
  return { tone: "grey", icon: <InformationCircleSolid />, attention: false, title: t("Keys are saved", "কি সেভ করা আছে"), line: t("Press “Test again” to check them.", "ঠিক কি না দেখতে “আবার পরীক্ষা” চাপুন।") }
}

/** A card that is one line (an icon, a title, a sentence, a button) until it is opened. */
function Fold({ tone, icon, title, line, action, open, children }: { tone: Tone; icon: JSX.Element; title: string; line: string; action: ReactNode; open: boolean; children: ReactNode }) {
  return (
    <Container className="p-0">
      <div className="flex items-center gap-3 px-6 py-4 max-md:px-4">
        <IconChip tone={tone} size={36}>{icon}</IconChip>
        <div className="min-w-0 flex-1">
          <Text size="small" weight="plus">{title}</Text>
          <Text size="small" className="text-pretty text-ui-fg-subtle">{line}</Text>
        </div>
        {action}
      </div>
      {open && <div className="border-t border-ui-border-base px-6 py-4 max-md:px-4">{children}</div>}
    </Container>
  )
}

/** One courier: how it stands (with test and on/off), its keys, and its instant delivery updates. */
function CourierPanel({ courier, v, onSaved }: { courier: Courier; v: View; onSaved: () => void }) {
  const t = useT()
  const phone = usePhone()
  const qc = useQueryClient()
  const prompt = usePrompt()
  const form = useRef<HTMLFormElement>(null)
  const name = NAMES[courier]
  // secrets start empty (blank keeps what is saved); plain fields start with what is saved here
  const saved = () => Object.fromEntries(SPECS[courier].map((s) => [s.key, v.fields[s.key]?.value || ""]))
  const [values, setValues] = useState<Record<string, string>>(saved)
  const set = (key: string, x: string) => setValues((now) => ({ ...now, [key]: x }))
  const changed = (s: Spec) => { const f = v.fields[s.key]; return f?.secret ? !!values[s.key] : values[s.key] !== (f?.value || "") }
  const hookSpecs = courier === "carrybee" ? [HOOK_PASS, HOOK_REPLY] : courier === "steadfast" ? [TOKEN] : []
  const dirtyHook = hookSpecs.some(changed)
  const dirtyKeys = SPECS[courier].some((s) => !hookSpecs.includes(s) && changed(s))
  const dirty = dirtyKeys || dirtyHook

  // what the courier says to the keys in force; checked when the page opens and after every save
  const check = useQuery({
    queryKey: ["kc-courier-test", courier],
    queryFn: () => sdk.client.fetch<Check>("/admin/kc/couriers/check", { method: "POST", body: { courier } }),
    enabled: v.ready, retry: false, staleTime: 5 * 60_000, refetchOnWindowFocus: false,
  })
  const save = useMutation({
    mutationFn: (body: { on: boolean; values?: Record<string, string>; clear?: boolean }) => sdk.client.fetch<Data>("/admin/kc/couriers", { method: "POST", body: { courier, ...body } }),
    onSuccess: (r, b) => {
      qc.setQueryData(["kc-couriers"], r)
      for (const k of ["kc-queue", "kc-order"]) qc.invalidateQueries({ queryKey: [k] })
      qc.invalidateQueries({ queryKey: ["kc-courier-test", courier], refetchType: "all" })
      onSaved()
      toast.success(b.clear ? t(`${name} is back on the server's settings`, `${name} আবার সার্ভারের সেটিংসে`) : t(`${name} saved`, `${name} সেভ হয়েছে`))
    },
    onError: (e: any) => toast.error(t("Not saved", "সেভ হয়নি"), { description: e.message }),
  })
  // a courier not set up yet is switched on by saving its keys
  const submit = () => { if (dirty) save.mutate({ on: v.ready ? v.on : true, values }) }
  // on/off sends what is saved, not half-typed boxes: an empty plain field would drop its saved value
  const flip = async () => {
    if (v.on && !(await prompt({ variant: "confirmation", title: t(`Switch ${name} off?`, `${name} বন্ধ করবেন?`), description: t("No parcel can be booked with it until it is switched on again.", "আবার চালু না করা পর্যন্ত এতে পার্সেল বুক হবে না।"), confirmText: t("Switch off", "বন্ধ করুন"), cancelText: t("Cancel", "বাতিল") }))) return
    save.mutate({ on: !v.on, values: saved() })
  }
  const clear = async () => {
    const ok = await prompt({ variant: "confirmation", title: t(`Remove the ${name} keys saved here?`, `${name}-এর এখানে সেভ করা কি মুছবেন?`),
      description: t("The courier goes back to the keys in the server's .env file, if there are any. Otherwise it is not set up.", "কুরিয়ার আবার সার্ভারের .env ফাইলের কি দিয়ে চলবে, থাকলে। না থাকলে সেট করা থাকবে না।"), confirmText: t("Yes, remove", "হ্যাঁ, মুছুন"), cancelText: t("Cancel", "বাতিল") })
    if (ok) save.mutate({ on: v.on, clear: true })
  }

  const stand = standOf(name, v, check.data, check.error as Error | null, check.isFetching, t)
  const [keysAsked, setKeysAsked] = useState<boolean | null>(null)
  const keysOpen = dirtyKeys || (keysAsked ?? stand.attention)
  const pass = courier === "steadfast" ? TOKEN : HOOK_PASS
  const hookSet = !!hookSpecs.length && v.fields[pass.key]?.source !== "none"
  const [hookAsked, setHookAsked] = useState<boolean | null>(null)
  // open by itself on a computer while CarryBee has none: it is the sure way to learn a parcel was delivered
  const hookOpen = dirtyHook || (hookAsked ?? (courier === "carrybee" && !hookSet && !phone))

  const test = ["true", "1", "yes", "on"].includes((values.sandbox || v.fields.sandbox?.env_value || "").trim().toLowerCase())
  const store = v.fields.store_id?.value || v.fields.store_id?.env_value
  const summary = [courier === "carrybee" ? (test ? t("Sandbox (testing)", "স্যান্ডবক্স (পরীক্ষা)") : t("Real parcels", "আসল পার্সেল")) : "", store ? t(`Store ${store}`, `স্টোর ${store}`) : ""].filter(Boolean).join(" · ") || t(KEYS_FROM[courier][0], KEYS_FROM[courier][1])
  const small = "max-md:!h-12"

  return (
    <form ref={form} className="flex flex-col gap-3" onKeyDown={(e) => enterNext(e, () => form.current?.requestSubmit())} onSubmit={(e) => { e.preventDefault(); submit() }}>
      <Container className="p-0">
        <div className="flex flex-wrap items-center gap-4 px-6 py-5 max-md:px-4">
          <IconChip tone={stand.tone} size={48}>{stand.icon}</IconChip>
          <div className="min-w-[200px] flex-1" role="status" aria-live="polite">
            <Heading level="h2">{stand.title}</Heading>
            <Text size="small" className="max-w-[65ch] text-pretty text-ui-fg-subtle">{stand.line}</Text>
          </div>
          {v.ready && (
            <div className="flex gap-2 max-md:w-full">
              {v.on && <Button size="small" type="button" variant="secondary" className={`${small} max-md:flex-1`} isLoading={check.isFetching} onClick={() => check.refetch()}><T en="Test again" bn="আবার পরীক্ষা" /></Button>}
              <Button size="small" type="button" variant={v.on ? "transparent" : "primary"} className={`${small} max-md:flex-1`} isLoading={save.isPending} disabled={dirty} onClick={flip}>{v.on ? <T en="Switch off" bn="বন্ধ করুন" /> : <T en="Switch on" bn="চালু করুন" />}</Button>
            </div>
          )}
        </div>
      </Container>

      <Fold tone={v.ready ? "green" : "orange"} icon={<KeyIcon />} open={keysOpen}
        title={v.ready ? t("Keys are saved", "কি সেভ করা আছে") : t("Keys", "কি")} line={v.ready ? summary : t(KEYS_FROM[courier][0], KEYS_FROM[courier][1])}
        action={v.ready && <Button size="small" type="button" variant="secondary" className={small} aria-expanded={keysOpen} onClick={() => { if (keysOpen) setValues(saved()); setKeysAsked(!keysOpen) }}>{keysOpen ? <T en="Close" bn="বন্ধ" /> : <T en="Change" bn="বদলান" />}</Button>}>
        <div className="space-y-4">
          {v.ready && <Text size="small" className="text-ui-fg-subtle">{t(KEYS_FROM[courier][0], KEYS_FROM[courier][1])}</Text>}
          {courier === "carrybee" && <Which value={values.sandbox || v.fields.sandbox?.env_value || ""} onChange={(x) => set("sandbox", x)} />}
          <div className="grid gap-4 small:grid-cols-2">
            {MAIN[courier].map((s) => <Box key={s.key} id={`${courier}-${s.key}`} spec={s} f={v.fields[s.key]} value={values[s.key] || ""} onChange={(x) => set(s.key, x)} />)}
          </div>
          <details open={!!v.fields.base_url?.value || undefined}>
            <summary className="cursor-pointer text-ui-fg-subtle txt-compact-small hover:text-ui-fg-base"><T en="Advanced" bn="অ্যাডভান্সড" /></summary>
            <div className="mt-2 max-w-md space-y-2">
              <Box id={`${courier}-base_url`} spec={ADDRESS} f={v.fields.base_url} value={values.base_url || ""} onChange={(x) => set("base_url", x)} />
              {v.saved && <Button size="small" type="button" variant="transparent" className="!text-ui-tag-red-text" onClick={clear}><T en="Remove saved keys" bn="সেভ করা কি মুছুন" /></Button>}
            </div>
          </details>
          <div className="kc-sticky-act flex items-center justify-end gap-2 max-md:-mx-4 max-md:border-t max-md:border-ui-border-base max-md:bg-ui-bg-base max-md:px-4 max-md:py-3">
            <Button size="small" type="submit" className={`${small} max-md:flex-1`} disabled={!dirtyKeys} isLoading={save.isPending}><T en="Save and test" bn="সেভ ও পরীক্ষা" /> <Key>Enter</Key></Button>
          </div>
        </div>
      </Fold>

      {v.ready && courier !== "pathao" && (
        <Fold tone={hookSet ? "green" : "orange"} icon={<BellAlert />} open={hookOpen}
          title={t("Instant delivery updates", "ডেলিভারির খবর সাথে সাথে")}
          line={hookSet ? t("The password is saved here.", "পাসওয়ার্ড এখানে সেভ করা আছে।") : t("Not set up. For now the shop checks every 30 minutes.", "সেট করা হয়নি। আপাতত দোকান প্রতি ৩০ মিনিটে দেখে।")}
          action={<Button size="small" type="button" variant="secondary" className={small} aria-expanded={hookOpen} onClick={() => { if (hookOpen) setValues(saved()); setHookAsked(!hookOpen) }}>{hookOpen ? <T en="Close" bn="বন্ধ" /> : hookSet ? <T en="Change" bn="বদলান" /> : <T en="Set up" bn="সেট করুন" />}</Button>}>
          <HookSteps courier={courier} v={v} values={values} set={set} />
          <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
            {courier === "carrybee" && <Text size="small" className="text-ui-fg-subtle"><T en="Save here first, then press “Add Webhook” in CarryBee (all events)." bn="আগে এখানে সেভ করুন, তারপর ক্যারিবিতে “Add Webhook” চাপুন (সব event)।" /></Text>}
            <Button size="small" type="submit" className={`${small} max-md:w-full`} disabled={!dirtyHook} isLoading={save.isPending}><T en="Save" bn="সেভ" /></Button>
          </div>
        </Fold>
      )}
    </form>
  )
}

/**
 * Courier settings: for each courier the shop offers (CarryBee; see bookableCouriers on the server), how it stands, its keys and its
 * instant delivery updates, entered here instead of in the server's .env. A box left empty uses the .env value; saved keys are never
 * shown again, only whether they are set. Each courier's keys are checked with it when the page opens, so the card at the top says what
 * the courier says now.
 */
const CouriersPage = () => {
  const t = useT()
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ["kc-couriers"], queryFn: () => sdk.client.fetch<Data>("/admin/kc/couriers") })
  // a courier's panel starts afresh (empty secret boxes) after each save
  const [rev, setRev] = useState<Record<string, number>>({})
  if (isError) return <Container className="p-0"><LoadError what={t("the courier settings", "কুরিয়ারের সেটিংস")} onRetry={() => refetch()} /></Container>
  return (
    <div className="flex flex-col gap-3">
      <Container className="p-0">
        <Hero icon={<TruckFast />} title={t("Courier settings", "কুরিয়ার সেটিংস")} hint={t("Is your courier working? Its keys and delivery updates are here.", "কুরিয়ার ঠিকমতো চলছে কি না, তার কি আর ডেলিভারির খবর এখানে।")} />
      </Container>
      {isLoading || !data ? <Container className="p-0"><RowsSkeleton rows={4} /></Container>
        : (Object.keys(data.couriers) as Courier[]).map((c) => <CourierPanel key={`${c}-${rev[c] || 0}`} courier={c} v={data.couriers[c]!} onSaved={() => setRev((r) => ({ ...r, [c]: (r[c] || 0) + 1 }))} />)}
    </div>
  )
}

export const config = defineRouteConfig({ label: "Courier settings", icon: TruckFast })
export default CouriersPage
