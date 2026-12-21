import { Badge, Button, Container, Heading, Input, Label, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import { T, useT } from "../../lib/lang"
import { sdk } from "../../lib/sdk"

type Secret = "saved" | "env" | "none"
export type Tracking = {
  gtm: string; ga4: string; pixel: string; ads: string; clarity: string; test_code: string; since: string
  ads_labels: Partial<Record<"purchase" | "add_to_cart" | "begin_checkout" | "contact_click", string>>
  capi_token: Secret; ga4_secret: Secret
}
type Health = Record<"meta" | "ga4", { ok: number; failed: number; last_ok?: string; last_error?: string; last_error_at?: string }>
type Check = { meta: { ok: boolean; message: string }; ga4: { ok: boolean; message: string } }

export const useTracking = () => useQuery({ queryKey: ["kc-tracking"], queryFn: () => sdk.client.fetch<{ tracking: Tracking; health: Health; feeds?: Record<string, string> }>("/admin/kc/tracking") })

const LABELS = [
  ["purchase", "Purchase", "অর্ডার"],
  ["add_to_cart", "Add to bag", "ব্যাগে যোগ"],
  ["begin_checkout", "Checkout started", "চেকআউট শুরু"],
  ["contact_click", "Call / WhatsApp tap", "কল / WhatsApp"],
] as const

/**
 * Shop settings > Ads and analytics tags (backend lib/tracking-settings.ts): the ids of Google Tag Manager, GA4, the Meta Pixel, Google Ads
 * and Clarity, and the two server secrets (Meta's Conversions API token, GA4's Measurement Protocol secret). A secret is never shown again:
 * its box says "Saved" and stays empty; typing a new one replaces it. "Check the connections" sends Meta a test event (only with a test
 * code) and asks GA4 to validate one without recording it. The team's guide is docs/ANALYTICS.md.
 */
export default function TrackingSettings() {
  const t = useT()
  const qc = useQueryClient()
  const { data } = useTracking()
  const [f, setF] = useState<Record<string, string>>({})
  const [secret, setSecret] = useState({ capi_token: "", ga4_secret: "" })
  const [check, setCheck] = useState<Check | null>(null)
  const tr = data?.tracking
  useEffect(() => {
    if (!tr) return
    setF({ gtm: tr.gtm, ga4: tr.ga4, pixel: tr.pixel, ads: tr.ads, clarity: tr.clarity, test_code: tr.test_code, since: tr.since, ...Object.fromEntries(LABELS.map(([k]) => [`l_${k}`, tr.ads_labels[k] || ""])) })
  }, [tr])
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setF((x) => ({ ...x, [k]: e.target.value }))

  const save = useMutation({
    mutationFn: (extra: { clear?: ("capi_token" | "ga4_secret")[] } = {}) =>
      sdk.client.fetch("/admin/kc/tracking", {
        method: "POST",
        body: {
          gtm: f.gtm || "", ga4: f.ga4 || "", pixel: f.pixel || "", ads: f.ads || "", clarity: f.clarity || "", test_code: f.test_code || "", since: f.since || "",
          ads_labels: Object.fromEntries(LABELS.map(([k]) => [k, f[`l_${k}`] || ""])),
          ...(secret.capi_token.trim() ? { capi_token: secret.capi_token.trim() } : {}),
          ...(secret.ga4_secret.trim() ? { ga4_secret: secret.ga4_secret.trim() } : {}),
          ...extra,
        },
      }),
    onSuccess: () => {
      setSecret({ capi_token: "", ga4_secret: "" })
      toast.success(t("Saved", "সেভ হয়েছে"), { description: t("The website picks the ids up within a minute.", "ওয়েবসাইট এক মিনিটের মধ্যে নতুন আইডি নেবে।") })
      qc.invalidateQueries({ queryKey: ["kc-tracking"] })
    },
    onError: (e: any) => toast.error(t("Not saved", "সেভ হয়নি"), { description: e.message }),
  })
  const test = useMutation({
    mutationFn: () => sdk.client.fetch<Check>("/admin/kc/tracking/check", { method: "POST" }),
    onSuccess: (r) => { setCheck(r); qc.invalidateQueries({ queryKey: ["kc-tracking"] }) },
    onError: (e: any) => toast.error(t("Could not check", "চেক করা যায়নি"), { description: e.message }),
  })

  const box = (k: string, label: React.ReactNode, hint: React.ReactNode, placeholder: string) => (
    <div className="space-y-1">
      <Label htmlFor={`tr-${k}`} className="txt-compact-small-plus">{label}</Label>
      <Input id={`tr-${k}`} value={f[k] || ""} onChange={set(k)} placeholder={placeholder} autoComplete="off" spellCheck={false} />
      <Text size="small" className="text-ui-fg-subtle">{hint}</Text>
    </div>
  )
  const secretBox = (k: "capi_token" | "ga4_secret", label: React.ReactNode, hint: React.ReactNode) => {
    const state = tr?.[k] || "none"
    return (
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <Label htmlFor={`tr-${k}`} className="txt-compact-small-plus">{label}</Label>
          {state === "saved" && <Badge size="2xsmall" color="green">{t("Saved", "সেভ করা আছে")}</Badge>}
          {state === "env" && <Badge size="2xsmall" color="blue">{t("From the server's settings", "সার্ভারের সেটিং থেকে")}</Badge>}
        </div>
        <Input id={`tr-${k}`} type="password" value={secret[k]} onChange={(e) => setSecret((x) => ({ ...x, [k]: e.target.value }))} placeholder={state === "none" ? t("Paste it here", "এখানে পেস্ট করুন") : t("Leave empty to keep the saved one", "আগেরটা রাখতে খালি রাখুন")} autoComplete="new-password" spellCheck={false} />
        <div className="flex flex-wrap items-center gap-3">
          <Text size="small" className="text-ui-fg-subtle">{hint}</Text>
          {state === "saved" && <button type="button" className="txt-compact-small text-ui-fg-error underline" onClick={() => save.mutate({ clear: [k] })}>{t("Remove", "মুছুন")}</button>}
        </div>
      </div>
    )
  }
  const h = data?.health
  const feedUrl = `${typeof window === "undefined" ? "" : window.location.origin}/feeds/catalog`
  const line = (name: string, x?: Health["meta"]) =>
    x && (x.ok || x.failed) ? (
      <Text size="small">
        {name}: {t(`${x.ok} sent`, `${x.ok}টি পাঠানো`)}{x.failed ? t(`, ${x.failed} failed`, `, ${x.failed}টি ব্যর্থ`) : ""}
        {x.last_error && <span className="text-ui-fg-error"> · {x.last_error}</span>}
      </Text>
    ) : null

  return (
    <div className="flex flex-col gap-3">
      <Container className="space-y-4 px-6 py-4">
        <div>
          <Heading level="h2"><T en="Google" bn="গুগল" /></Heading>
          <Text size="small" className="text-ui-fg-subtle">
            <T en="With a Tag Manager id the website loads only Tag Manager and sends it every event; the team builds GA4 and Google Ads tags there. Without one, GA4 and Google Ads below are loaded directly." bn="Tag Manager আইডি দিলে ওয়েবসাইট শুধু Tag Manager চালাবে আর সব ইভেন্ট সেখানে পাঠাবে; টিম সেখানে GA4 আর Google Ads ট্যাগ বানাবে। না দিলে নিচের GA4 আর Google Ads সরাসরি চলবে।" />
          </Text>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {box("gtm", "Google Tag Manager", <T en="Optional. Looks like GTM-ABC1234." bn="ঐচ্ছিক। দেখতে GTM-ABC1234 এর মতো।" />, "GTM-")}
          {box("ga4", "GA4 measurement id", <T en="GA4 > Admin > Data streams > the website. Looks like G-ABC123DEF4." bn="GA4 > Admin > Data streams > ওয়েবসাইট। দেখতে G-ABC123DEF4।" />, "G-")}
          {secretBox("ga4_secret", "GA4 Measurement Protocol secret", <T en="Same data stream > Measurement Protocol API secrets. Lets the server send purchases the browser missed, deliveries and refunds." bn="একই data stream > Measurement Protocol API secrets। ব্রাউজার যা মিস করে সেই অর্ডার, ডেলিভারি আর রিফান্ড সার্ভার পাঠাবে।" />)}
          {box("ads", "Google Ads conversion id", <T en="Google Ads > Goals > a conversion > Tag setup. Looks like AW-123456789." bn="Google Ads > Goals > কনভার্শন > Tag setup। দেখতে AW-123456789।" />, "AW-")}
        </div>
        {(f.ads || "").trim() && (
          <div className="grid gap-4 md:grid-cols-4">
            {LABELS.map(([k, en, bn]) => box(`l_${k}`, t(`Label: ${en}`, `লেবেল: ${bn}`), <T en="The part after the slash in send_to." bn="send_to-তে / এর পরের অংশ।" />, "AbC-D_efG"))}
          </div>
        )}
      </Container>

      <Container className="space-y-4 px-6 py-4">
        <div>
          <Heading level="h2"><T en="Meta (Facebook and Instagram ads)" bn="মেটা (ফেসবুক ও ইনস্টাগ্রাম অ্যাড)" /></Heading>
          <Text size="small" className="text-ui-fg-subtle">
            <T en="The Pixel runs in the shopper's browser; the token lets the shop's server send the same events too (Meta keeps one of each), every order, and whether it was confirmed, delivered, cancelled or returned." bn="পিক্সেল ক্রেতার ব্রাউজারে চলে; টোকেন দিলে দোকানের সার্ভারও একই ইভেন্ট পাঠাবে (মেটা একটাই রাখে), প্রতিটি অর্ডার, আর অর্ডারটি নিশ্চিত, ডেলিভারি, বাতিল বা ফেরত হলো কিনা।" />
          </Text>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {box("pixel", "Pixel (dataset) id", <T en="Events Manager > Data sources > the pixel. 15 or 16 digits." bn="Events Manager > Data sources > পিক্সেল। ১৫-১৬ অঙ্কের।" />, "1234567890123456")}
          {secretBox("capi_token", "Conversions API token", <T en="Same pixel > Settings > Conversions API > Generate access token." bn="একই পিক্সেল > Settings > Conversions API > Generate access token।" />)}
          {box("test_code", t("Test code (only while checking)", "টেস্ট কোড (শুধু চেক করার সময়)"), <T en="Events Manager > Test events. While it is set, the server's events show there instead of in the real numbers: empty it when done." bn="Events Manager > Test events। এটা থাকলে সার্ভারের ইভেন্ট আসল হিসাবে না গিয়ে সেখানে দেখাবে: চেক শেষে খালি করুন।" />, "TEST12345")}
          {box("since", t("Send order stages from", "অর্ডারের ধাপ পাঠানো শুরু"), <T en="Orders placed on or after this day get OrderConfirmed / Delivered / Cancelled / Returned. Set by itself the first time a token is saved." bn="এই দিন বা পরের অর্ডারের নিশ্চিত / ডেলিভারি / বাতিল / ফেরত পাঠানো হবে। প্রথমবার টোকেন সেভ করলে নিজে বসে যায়।" />, "2026-12-20")}
        </div>
      </Container>

      <Container className="space-y-4 px-6 py-4">
        <Heading level="h2"><T en="Microsoft Clarity (heatmaps and recordings)" bn="Microsoft Clarity (হিটম্যাপ ও রেকর্ডিং)" /></Heading>
        <div className="grid gap-4 md:grid-cols-2">
          {box("clarity", "Clarity project id", <T en="Clarity > Settings > Setup: the short code in the install script. Checkout boxes are always hidden in recordings." bn="Clarity > Settings > Setup: ইনস্টল স্ক্রিপ্টের ছোট কোড। চেকআউটের ঘর রেকর্ডিংয়ে সবসময় লুকানো থাকে।" />, "abcd1234ef")}
        </div>
      </Container>

      <Container className="space-y-3 px-6 py-4">
        <Heading level="h2"><T en="For the ad team" bn="অ্যাড টিমের জন্য" /></Heading>
        <div className="space-y-1">
          <Label className="txt-compact-small-plus"><T en="Product feed (Meta catalogue, Google Merchant Center)" bn="প্রোডাক্ট ফিড (মেটা ক্যাটালগ, Google Merchant Center)" /></Label>
          <div className="flex flex-wrap items-center gap-2">
            <code className="txt-compact-small rounded bg-ui-bg-subtle px-2 py-1">{feedUrl}</code>
            <Button size="small" variant="secondary" onClick={() => navigator.clipboard?.writeText(feedUrl).then(() => toast.success(t("Copied", "কপি হয়েছে")))}>{t("Copy", "কপি")}</Button>
          </div>
          <Text size="small" className="text-ui-fg-subtle"><T en="Add it as a scheduled feed (every hour). One row per variant; prescription-only and sensitive products are left out." bn="নির্ধারিত ফিড হিসেবে যোগ করুন (প্রতি ঘণ্টায়)। প্রতিটি ভ্যারিয়েন্ট এক সারি; প্রেসক্রিপশন ও সংবেদনশীল প্রোডাক্ট বাদ।" /></Text>
        </div>
        <div className="space-y-1 border-t pt-3">
          <Label className="txt-compact-small-plus"><T en="Customer lists (hashed) for audiences, last 180 days" bn="অডিয়েন্সের জন্য কাস্টমার লিস্ট (হ্যাশ করা), গত ১৮০ দিন" /></Label>
          <div className="flex flex-wrap gap-2">
            {([["delivered", "Received and paid", "ডেলিভারি পেয়েছেন"], ["cancelled", "Cancelled or refused (exclude)", "বাতিল বা ফেরত (বাদ দিন)"], ["all", "Every buyer", "সব ক্রেতা"]] as const).flatMap(([k, en, bn]) =>
              (["meta", "google"] as const).map((fmt) => (
                <a key={`${k}-${fmt}`} className="txt-compact-small rounded-md border px-3 py-1.5 hover:bg-ui-bg-subtle" href={`/admin/kc/tracking/export?file=list&kind=${k}&format=${fmt}&days=180`}>
                  {fmt === "meta" ? "Meta" : "Google"}: {t(en, bn)}
                </a>
              )))}
          </div>
          <Text size="small" className="text-ui-fg-subtle"><T en="Every phone, e-mail and name is hashed before it leaves the shop. Each download is written to History." bn="প্রতিটি ফোন, ই-মেইল ও নাম দোকান থেকে বের হওয়ার আগেই হ্যাশ করা হয়। প্রতিটি ডাউনলোড History-তে লেখা থাকে।" /></Text>
        </div>
        <div className="space-y-1 border-t pt-3">
          <Label className="txt-compact-small-plus"><T en="Google Ads: take back cancelled and returned orders" bn="Google Ads: বাতিল ও ফেরত অর্ডার বাদ দিন" /></Label>
          <a className="txt-compact-small inline-block rounded-md border px-3 py-1.5 hover:bg-ui-bg-subtle" href="/admin/kc/tracking/export?file=retract&days=90&conversion=Purchase">{t("Download adjustments (last 90 days)", "অ্যাডজাস্টমেন্ট ডাউনলোড (গত ৯০ দিন)")}</a>
          <Text size="small" className="text-ui-fg-subtle"><T en='Upload it in Google Ads > Goals > Uploads (conversion adjustments) once a week. "Purchase" must be the name of the conversion action.' bn='সপ্তাহে একবার Google Ads > Goals > Uploads (conversion adjustments)-এ আপলোড করুন। কনভার্শন অ্যাকশনের নাম "Purchase" হতে হবে।' /></Text>
        </div>
      </Container>

      <Container className="flex flex-wrap items-center gap-3 px-6 py-4">
        <Button onClick={() => save.mutate({})} isLoading={save.isPending}>{t("Save", "সেভ করুন")}</Button>
        <Button variant="secondary" onClick={() => test.mutate()} isLoading={test.isPending}>{t("Check the connections", "সংযোগ চেক করুন")}</Button>
        {check && (
          <div className="w-full space-y-1">
            <Text size="small" className={check.meta.ok ? "text-ui-fg-interactive" : "text-ui-fg-error"}>Meta: {check.meta.message}</Text>
            <Text size="small" className={check.ga4.ok ? "text-ui-fg-interactive" : "text-ui-fg-error"}>GA4: {check.ga4.message}</Text>
          </div>
        )}
        {(line("Meta", h?.meta) || line("GA4", h?.ga4)) && (
          <div className="w-full space-y-1 border-t pt-3">
            <Text size="small" className="text-ui-fg-subtle"><T en="Sent by the server since it last started:" bn="সার্ভার শেষবার চালু হওয়ার পর থেকে পাঠিয়েছে:" /></Text>
            {line("Meta", h?.meta)}
            {line("GA4", h?.ga4)}
          </div>
        )}
      </Container>
    </div>
  )
}
