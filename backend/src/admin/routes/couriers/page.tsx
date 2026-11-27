import { defineRouteConfig } from "@medusajs/admin-sdk"
import { CheckCircle, ChevronDownMini, ExclamationCircle, InformationCircleSolid, TruckFast } from "@medusajs/icons"
import { Badge, Button, Container, Heading, IconButton, Input, Label, Switch, Text, toast, usePrompt } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useRef, useState } from "react"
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

const ABOUT: Record<Courier, [string, string]> = {
  steadfast: ["Books parcels from the Order desk and brings back the delivery status. Get the keys from your Steadfast merchant panel (API settings).", "অর্ডার ডেস্ক থেকে পার্সেল বুক করে, ডেলিভারির অবস্থা ফেরত আনে। কি পাবেন স্টেডফাস্ট মার্চেন্ট প্যানেলের এপিআই সেটিংসে।"],
  pathao: ["Books parcels from the Order desk and brings back the delivery status. Get the keys from your Pathao merchant panel (Developer API).", "অর্ডার ডেস্ক থেকে পার্সেল বুক করে, ডেলিভারির অবস্থা ফেরত আনে। কি পাবেন পাঠাও মার্চেন্ট প্যানেলের ডেভেলপার এপিআই-তে।"],
  carrybee: ["Books parcels from the Order desk and brings back the delivery status. Get the keys from your CarryBee merchant panel (Developer > API Credentials).", "অর্ডার ডেস্ক থেকে পার্সেল বুক করে, ডেলিভারির অবস্থা ফেরত আনে। কি পাবেন ক্যারিবি মার্চেন্ট প্যানেলে Developer > API Credentials-এ।"],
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

/** The address and password a courier needs to tell the shop a parcel moved (Steadfast and CarryBee). */
function Webhook({ courier, v, values, set }: { courier: "steadfast" | "carrybee"; v: View; values: Record<string, string>; set: (key: string, x: string) => void }) {
  const t = useT()
  const name = NAMES[courier]
  const url = webhookUrl(courier)
  const local = /^(localhost|127\.|\[::1\])/.test(window.location.hostname)
  const [made, setMade] = useState(false)
  const phone = usePhone()
  const spec = courier === "steadfast" ? TOKEN : HOOK_PASS
  const value = values[spec.key] || ""
  return (
    <details className="rounded-2xl border border-ui-tag-blue-border bg-ui-tag-blue-bg p-4" open={(!phone && v.fields[spec.key]?.source === "none") || undefined}>
      <summary className="cursor-pointer">
        <Text as="span" size="small" weight="plus"><T en="Automatic delivery updates" bn="ডেলিভারির আপডেট নিজে নিজে" /> <Text as="span" size="xsmall" className="font-normal text-ui-fg-muted">{courier === "steadfast" ? <T en="(optional)" bn="(ঐচ্ছিক)" /> : <T en="(set this up)" bn="(এটা সেট করুন)" />}</Text></Text>
        <Text size="xsmall" className="mt-0.5 text-ui-fg-subtle">{courier === "steadfast"
          ? <T en="Steadfast can tell the shop the moment a parcel is delivered. Without this the shop still checks every 30 minutes." bn="পার্সেল ডেলিভারি হলেই স্টেডফাস্ট দোকানকে জানাতে পারে। এটা না দিলেও দোকান প্রতি ৩০ মিনিটে নিজে দেখে নেয়।" />
          : <T en="CarryBee tells the shop each time a parcel moves. The shop also checks every 30 minutes, but this is the sure way to learn a parcel was delivered." bn="পার্সেল এগোলেই ক্যারিবি দোকানকে জানায়। দোকান প্রতি ৩০ মিনিটেও দেখে, তবে ডেলিভারি নিশ্চিতভাবে জানার উপায় এটাই।" />}</Text>
      </summary>
      <div className="mt-4">
        <Steps items={[
          { title: <T en="Copy this address" bn="এই ঠিকানা কপি করুন" />, body: (
            <div className="mt-1 space-y-2">
              <div className="flex items-center gap-2">
                <div className="min-w-0 flex-1"><Input readOnly aria-label={t(`Address for ${name}`, `${name}-এর জন্য ঠিকানা`)} value={url} onFocus={(e) => e.currentTarget.select()} /></div>
                <Button size="small" variant="secondary" type="button" onClick={() => copy(url, t("Address copied", "ঠিকানা কপি হয়েছে"), t("Could not copy: select it and press Ctrl+C", "কপি হয়নি: সিলেক্ট করে Ctrl+C চাপুন"))}><T en="Copy" bn="কপি" /></Button>
              </div>
              {local && <Callout tone="orange" icon={<ExclamationCircle />} className="!p-3"><T en={`This is a test computer: ${name} cannot reach it. Open this page on the live shop to get the real address.`} bn={`এটা টেস্ট কম্পিউটার, ${name} এখানে পৌঁছাতে পারবে না। আসল ঠিকানার জন্য চালু দোকানে এই পেজ খুলুন।`} /></Callout>}
            </div>
          ) },
          { title: courier === "steadfast"
            ? <T en="In your Steadfast merchant panel, paste it as the callback / webhook address." bn="স্টেডফাস্ট মার্চেন্ট প্যানেলে এটা কলব্যাক / ওয়েবহুক ঠিকানা হিসেবে বসান।" />
            : <T en="In your CarryBee panel open Developer > Webhook Integration and paste it as “Webhook Url”." bn="ক্যারিবি প্যানেলে Developer > Webhook Integration খুলে “Webhook Url”-এ বসান।" /> },
          { title: courier === "steadfast"
            ? <T en="Choose a password here, and give Steadfast the same one." bn="এখানে একটা পাসওয়ার্ড ঠিক করুন, স্টেডফাস্টকেও একই পাসওয়ার্ড দিন।" />
            : <T en="Choose a password here, and type the same one in CarryBee's “Webhook Secret”." bn="এখানে একটা পাসওয়ার্ড ঠিক করুন, ক্যারিবির “Webhook Secret”-এ একই পাসওয়ার্ড লিখুন।" />, body: (
            <div className="mt-2 space-y-2">
              <Box id={`${courier}-${spec.key}`} spec={spec} f={v.fields[spec.key]} value={value} onChange={(x) => { setMade(false); set(spec.key, x) }} made={made} />
              <div className="flex flex-wrap items-center gap-2">
                <Button size="small" variant="secondary" type="button" onClick={() => { setMade(true); set(spec.key, randomToken()) }}><T en="Make one for me" bn="আমার জন্য বানিয়ে দিন" /></Button>
                {value && <Button size="small" variant="secondary" type="button" onClick={() => copy(value, t("Password copied", "পাসওয়ার্ড কপি হয়েছে"), t("Could not copy", "কপি হয়নি"))}><T en="Copy" bn="কপি" /></Button>}
                <Text size="xsmall" className="text-ui-fg-muted"><T en="Copy it before saving: after that it is hidden." bn="সেভের আগেই কপি করুন: এরপর এটা লুকানো থাকবে।" /></Text>
              </div>
            </div>
          ) },
          ...(courier === "carrybee" ? [{ title: <T en="Copy CarryBee's value into the box below, press Save here, then Add Webhook there (choose All events)." bn="ক্যারিবির মানটা নিচের ঘরে বসান, এখানে সেভ চাপুন, তারপর ওখানে Add Webhook (All events বেছে)।" />, body: (
            <div className="mt-2 max-w-md"><Box id="carrybee-webhook_reply" spec={HOOK_REPLY} f={v.fields.webhook_reply} value={values.webhook_reply || ""} onChange={(x) => set("webhook_reply", x)} /></div>
          ) }] : []),
        ]} />
      </div>
    </details>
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
// status colour -> the Callout tone and icon that dress it
const CALL: Record<"green" | "red" | "orange" | "grey", { tone: Tone; icon: JSX.Element }> = {
  green: { tone: "green", icon: <CheckCircle /> }, red: { tone: "red", icon: <ExclamationCircle /> }, orange: { tone: "orange", icon: <ExclamationCircle /> }, grey: { tone: "grey", icon: <InformationCircleSolid /> },
}

/** One courier: what it does, its status, on/off, its keys, Save (Enter), Test connection. */
function Card({ courier, v, onSaved, openId, setOpenId }: { courier: Courier; v: View; onSaved: () => void; openId: Courier | null; setOpenId: (c: Courier | null) => void }) {
  const t = useT()
  const phone = usePhone() // on a phone every courier starts as one row and one opens at a time
  const qc = useQueryClient()
  const prompt = usePrompt()
  const form = useRef<HTMLFormElement>(null)
  const name = NAMES[courier]
  const startOn = v.on || !v.ready // a courier not set up yet starts switched on, ready for its keys
  const [on, setOn] = useState(startOn)
  // secrets start empty (blank keeps what is saved); plain fields start with what is saved here
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(SPECS[courier].map((s) => [s.key, v.fields[s.key]?.value || ""])))
  const dirty = on !== startOn || SPECS[courier].some((s) => { const f = v.fields[s.key]; return f?.secret ? !!values[s.key] : values[s.key] !== (f?.value || "") })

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
  const submit = () => save.mutate({ on, values })
  // Test connection uses what is saved, so unsaved changes are saved first
  const test = () => (dirty ? submit() : check.refetch())
  const clear = async () => {
    const ok = await prompt({ variant: "confirmation", title: t(`Remove the ${name} keys saved here?`, `${name}-এর এখানে সেভ করা কি মুছবেন?`),
      description: t("The courier goes back to the keys in the server's .env file, if there are any. Otherwise it is not set up.", "কুরিয়ার আবার সার্ভারের .env ফাইলের কি দিয়ে চলবে, থাকলে। না থাকলে সেট করা থাকবে না।"), confirmText: t("Yes, remove", "হ্যাঁ, মুছুন"), cancelText: t("Cancel", "বাতিল") })
    if (ok) save.mutate({ on, clear: true })
  }

  // the one sentence under the title, and the colour that goes with it
  const res = check.data
  const said = res?.message || (check.error as Error | null)?.message || t("no answer", "উত্তর নেই")
  const status: { tone: keyof typeof CALL; badge: string; badgeBn: string; line: string } = !v.ready
    ? { tone: "orange", badge: "Not set up", badgeBn: "সেট করা হয়নি", line: t("Not working yet. Enter the keys below and press “Save and test”.", "এখনো কাজ করছে না। নিচে কি লিখে “সেভ ও পরীক্ষা” চাপুন।") }
    : check.isFetching ? { tone: "grey", badge: "Checking…", badgeBn: "দেখা হচ্ছে…", line: t(`Checking the keys with ${name}…`, `${name}-এর সাথে কি মিলিয়ে দেখা হচ্ছে…`) }
    : check.isError || (res && !res.ok) ? { tone: "red", badge: "Problem", badgeBn: "সমস্যা", line: unreachable.test(said) ? t(`Could not reach ${name}. Check the internet connection, and the API address under “Advanced”.`, `${name}-এর সাথে যোগাযোগ হয়নি। ইন্টারনেট আর “অ্যাডভান্সড”-এর এপিআই ঠিকানা দেখুন।`)
        : t(`${name} did not accept the keys: ${said}. Press Change on the box that is wrong, then save.`, `${name} কি নেয়নি: ${said}। যেটা ভুল সেখানে “বদলান” চেপে ঠিক করে সেভ করুন।`) }
    : res?.no_store_id || res?.store_problem ? { tone: "orange", badge: "Almost ready", badgeBn: "প্রায় তৈরি", line: `${res.store_problem
        ? t(`The keys work, but booking will not: ${res.store_problem}.`, `কি ঠিক আছে, কিন্তু বুকিং হবে না: ${res.store_problem}।`)
        : t("The keys work, but the Store ID is empty: booking needs it.", "কি ঠিক আছে, কিন্তু স্টোর আইডি খালি: বুকিংয়ে এটা লাগবে।")}${res.stores?.length ? ` ${t("Your stores", "আপনার স্টোর")}: ${res.stores.map((s) => `${s.name} = ${s.id}`).join(", ")}` : ""}` }
    : res ? { tone: "green", badge: "Connected", badgeBn: "যুক্ত আছে", line: res.balance !== undefined ? t(`Working. ${name} accepted the keys. Balance ${taka(res.balance)}.`, `ঠিক আছে। ${name} কি নিয়েছে। ব্যালান্স ${taka(res.balance)}।`) : t(`Working. ${name} accepted the keys.`, `ঠিক আছে। ${name} কি নিয়েছে।`) }
    : { tone: "grey", badge: "Not checked", badgeBn: "দেখা হয়নি", line: t("Keys are saved. Press “Test connection” to check them.", "কি সেভ করা আছে। ঠিক কি না দেখতে “সংযোগ পরীক্ষা” চাপুন।") }
  const off = v.ready && !v.on
  const badgeColor = off ? "grey" : status.tone
  // a working or switched-off courier starts folded to one row; one that needs you (or has unsaved edits) is open
  const [manual, setManual] = useState<boolean | null>(null)
  const open = dirty || (phone ? openId === courier : (manual ?? (!v.ready || status.tone === "red" || status.tone === "orange")))
  const toggle = () => (phone ? setOpenId(open ? null : courier) : setManual(!open))

  return (
    <Container className="divide-y p-0">
      <div className="flex flex-wrap items-start justify-between gap-3 px-6 py-4 max-md:min-h-16 max-md:flex-nowrap max-md:items-center max-md:px-4 max-md:py-3" onClick={phone && !dirty ? toggle : undefined}>
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2">
            <IconButton size="small" variant="transparent" type="button" disabled={dirty} aria-expanded={open} aria-controls={`${courier}-body`}
              aria-label={open ? t(`Fold ${name}`, `${name} বন্ধ করুন`) : t(`Open ${name}`, `${name} খুলুন`)} onClick={(e) => { e.stopPropagation(); toggle() }}>
              <ChevronDownMini className={`transition-transform duration-150 ${open ? "" : "-rotate-90"}`} />
            </IconButton>
            <IconChip tone={courier === "steadfast" ? "green" : courier === "pathao" ? "purple" : "blue"} size={32}><TruckFast /></IconChip>
            <Heading level="h2">{name}</Heading>
            <Badge size="2xsmall" color={badgeColor}>{off ? <T en="Switched off" bn="বন্ধ" /> : <T en={status.badge} bn={status.badgeBn} />}</Badge>
          </div>
          {open ? <Text size="small" className="max-w-[60ch] text-pretty text-ui-fg-subtle max-md:hidden"><T en={ABOUT[courier][0]} bn={ABOUT[courier][1]} /></Text>
            : <Text size="small" role="status" className="text-pretty text-ui-fg-subtle">{status.line}</Text>}
        </div>
        <div className="flex items-center gap-2 max-md:shrink-0" onClick={(e) => e.stopPropagation()}>
          <Switch id={`${courier}-on`} checked={on} onCheckedChange={setOn} />
          <Label htmlFor={`${courier}-on`} size="small" className="text-ui-fg-subtle max-md:sr-only">{on ? t("Use it to book parcels", "পার্সেল বুকে ব্যবহার করুন") : t("Switched off", "বন্ধ")}</Label>
        </div>
      </div>
      <form ref={form} id={`${courier}-body`} hidden={!open} className="space-y-4 px-6 py-4 max-md:px-4" onKeyDown={(e) => enterNext(e, () => form.current?.requestSubmit())} onSubmit={(e) => { e.preventDefault(); if (dirty) submit() }}>
        <div role="status" aria-live="polite"><Callout tone={CALL[status.tone].tone} icon={CALL[status.tone].icon}>{status.line}</Callout></div>
        {courier === "carrybee" && <Which value={values.sandbox || v.fields.sandbox?.env_value || ""} onChange={(x) => setValues({ ...values, sandbox: x })} />}
        <div className="grid gap-4 small:grid-cols-2">
          {MAIN[courier].map((s) => <Box key={s.key} id={`${courier}-${s.key}`} spec={s} f={v.fields[s.key]} value={values[s.key] || ""} onChange={(x) => setValues({ ...values, [s.key]: x })} />)}
        </div>
        {courier !== "pathao" && <Webhook courier={courier} v={v} values={values} set={(k, x) => setValues((now) => ({ ...now, [k]: x }))} />}
        <details open={!!v.fields.base_url?.value || undefined}>
          <summary className="cursor-pointer text-ui-fg-subtle txt-compact-small hover:text-ui-fg-base"><T en="Advanced: API address" bn="অ্যাডভান্সড: এপিআই ঠিকানা" /></summary>
          <div className="mt-2 max-w-md"><Box id={`${courier}-base_url`} spec={ADDRESS} f={v.fields.base_url} value={values.base_url || ""} onChange={(x) => setValues({ ...values, base_url: x })} /></div>
        </details>
        <div className="kc-sticky-act flex flex-wrap items-center gap-2 max-md:-mx-4 max-md:flex-nowrap max-md:border-t max-md:border-ui-border-base max-md:bg-ui-bg-base max-md:px-4 max-md:py-3">
          <Button size="small" type="submit" className="max-md:!h-12 max-md:flex-1" disabled={!dirty} isLoading={save.isPending}><T en="Save" bn="সেভ" /> <Key>Enter</Key></Button>
          <Button size="small" type="button" variant="secondary" className="max-md:!h-12 max-md:flex-1" disabled={!v.ready && !dirty} isLoading={check.isFetching || save.isPending} onClick={test}>
            {dirty ? <T en="Save and test" bn="সেভ ও পরীক্ষা" /> : <T en="Test connection" bn="সংযোগ পরীক্ষা" />}
          </Button>
          {dirty && <Text size="xsmall" className="text-ui-tag-orange-text max-md:hidden"><T en="You have changes that are not saved yet." bn="কিছু বদল এখনো সেভ হয়নি।" /></Text>}
          {v.saved && <Button size="small" type="button" variant="transparent" className="ml-auto max-md:hidden" onClick={clear}><T en="Remove saved keys" bn="সেভ করা কি মুছুন" /></Button>}
        </div>
        {v.saved && <Button size="small" type="button" variant="transparent" className="md:hidden" onClick={clear}><T en="Remove saved keys" bn="সেভ করা কি মুছুন" /></Button>}
      </form>
    </Container>
  )
}

/**
 * Courier settings: switch each courier the shop offers (CarryBee; see bookableCouriers on the server) on or off and enter their keys here instead of in the server's
 * .env. A box left empty uses the .env value; saved keys are never shown again, only whether they are set.
 * Each card checks its keys with the courier when the page opens, so its status is what the courier says now.
 */
const CouriersPage = () => {
  const t = useT()
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ["kc-couriers"], queryFn: () => sdk.client.fetch<Data>("/admin/kc/couriers") })
  // a card starts afresh (empty secret boxes) after each save
  const [rev, setRev] = useState<Record<string, number>>({})
  const [openId, setOpenId] = useState<Courier | null>(null)
  const phone = usePhone()
  if (isError) return <Container className="p-0"><LoadError what={t("the courier settings", "কুরিয়ারের সেটিংস")} onRetry={() => refetch()} /></Container>
  return (
    <div className="flex flex-col gap-3">
      <Container className="p-0">
        <Hero icon={<TruckFast />} title={t("Courier settings", "কুরিয়ার সেটিংস")} hint={phone ? t("Tap a courier to open its keys.", "কুরিয়ার চেপে কি দিন।") : t("The delivery partners you book parcels with from the Order desk. For each one: enter its keys, press Save and test, and the status tells you if it works.", "অর্ডার ডেস্ক থেকে যাদের দিয়ে পার্সেল পাঠান। প্রতিটির কি লিখে “সেভ ও পরীক্ষা” চাপুন, ঠিক থাকলে স্ট্যাটাসেই দেখা যাবে।")} />
      </Container>
      {isLoading || !data ? <Container className="p-0"><RowsSkeleton rows={4} /></Container>
        : (Object.keys(data.couriers) as Courier[]).map((c) => <Card key={`${c}-${rev[c] || 0}`} courier={c} v={data.couriers[c]!} openId={openId} setOpenId={setOpenId} onSaved={() => setRev((r) => ({ ...r, [c]: (r[c] || 0) + 1 }))} />)}
    </div>
  )
}

export const config = defineRouteConfig({ label: "Courier settings", icon: TruckFast })
export default CouriersPage
