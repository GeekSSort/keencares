import { Badge, Button, Input, Switch, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { T, useT } from "../../lib/lang"
import { sdk } from "../../lib/sdk"

type DesktopRelease = { version: string; published_at: string | null; windows: { url: string; size: number } | null; mac: { url: string; size: number } | null }
const INSTALLER = { windows: "KeenCares-Setup.exe", mac: "KeenCares-Mac.dmg" } as const

const mb = (bytes: number) => (bytes ? ` · ${Math.round(bytes / 1_000_000)} MB` : "")
const onMac = () => typeof navigator !== "undefined" && /Mac/i.test(navigator.platform || navigator.userAgent)

/** The desktop app's downloads (the shop's own downloads address on Cloudflare R2, lib/desktop-release.ts) and how to open an unsigned app. */
const DesktopDownload = () => {
  const t = useT()
  const { data, isLoading } = useQuery({
    queryKey: ["kc-desktop-app"],
    queryFn: () => sdk.client.fetch<{ release: DesktopRelease | null; error?: string; downloads?: string }>("/admin/kc/desktop-app"),
    staleTime: 5 * 60_000,
  })
  const r = data?.release
  const mac = onMac()
  // a file is ready when its feed names it, or (the feeds could not be read just now) by its fixed name
  const ready = (kind: "windows" | "mac") => (r ? !!r[kind] : !!data?.error && !!data.downloads)
  const href = (kind: "windows" | "mac") => r?.[kind]?.url || `${data?.downloads}/${INSTALLER[kind]}`
  const button = (kind: "windows" | "mac") => {
    if (!ready(kind)) return null
    const main = kind === (mac ? "mac" : "windows")
    return (
      <a key={kind} href={href(kind)} download
        className={`inline-flex h-10 items-center gap-2 rounded-full px-4 txt-compact-small-plus ${main ? "bg-ui-button-inverted text-ui-fg-on-inverted" : "border border-ui-border-base bg-ui-bg-base text-ui-fg-base"}`}>
        <span aria-hidden>↓</span>
        {kind === "windows" ? t("Download for Windows", "উইন্ডোজের জন্য ডাউনলোড") : t("Download for Mac", "ম্যাকের জন্য ডাউনলোড")}
        <span className="opacity-70">{mb(r?.[kind]?.size || 0)}</span>
      </a>
    )
  }
  const any = ready("windows") || ready("mac")
  return (
    <div className="rounded-xl border border-ui-border-base bg-ui-bg-subtle p-4">
      <Text weight="plus"><T en="Get the desktop app" bn="ডেস্কটপ অ্যাপ নিন" /></Text>
      <Text size="small" className="mt-1 text-ui-fg-subtle">
        <T en="For the counter PC: the till full screen, receipts straight to the printer, the cash drawer, and it updates itself."
          bn="কাউন্টার কম্পিউটারের জন্য: পুরো স্ক্রিনে টিল, রসিদ সরাসরি প্রিন্টারে, ক্যাশ ড্রয়ার, আর নিজে থেকেই আপডেট হয়।" />
      </Text>
      {isLoading && <Text size="small" className="mt-3">…</Text>}
      {!isLoading && !any && (
        <Text size="small" className="mt-3 text-ui-fg-muted">
          <T en="The first version is not published yet. The buttons appear here as soon as it is."
            bn="প্রথম সংস্করণ এখনো প্রকাশ হয়নি। প্রকাশ হলেই বোতামগুলো এখানে দেখা যাবে।" />
        </Text>
      )}
      {!isLoading && any && (
        <>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {(mac ? ["mac", "windows"] as const : ["windows", "mac"] as const).map(button)}
            {r && (
              <Text size="small" className="text-ui-fg-subtle">
                {t("Version", "সংস্করণ")} {r.version}
                {r.published_at ? ` · ${new Date(r.published_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}` : ""}
              </Text>
            )}
          </div>
          <ol className="mt-3 list-decimal space-y-1 pl-5 txt-compact-small text-ui-fg-subtle">
            <li><T en="Open the file you downloaded. On Windows it installs by itself; on a Mac drag KeenCares into Applications."
              bn="ডাউনলোড করা ফাইলটি খুলুন। উইন্ডোজে নিজে থেকেই ইনস্টল হয়; ম্যাকে KeenCares-কে Applications-এ টেনে আনুন।" /></li>
            <li><T en={'Windows may say "Windows protected your PC": press More info, then Run anyway. A Mac may refuse the first time: open System Settings > Privacy & Security and press Open Anyway.'}
              bn={'উইন্ডোজ "Windows protected your PC" বলতে পারে: More info, তারপর Run anyway চাপুন। ম্যাক প্রথমবার না খুলতে পারে: System Settings > Privacy & Security-তে Open Anyway চাপুন।'} /></li>
            <li><T en="Follow its steps: the shop's address, a staff sign-in, the printer. The computer then appears in the list below."
              bn="এর ধাপগুলো অনুসরণ করুন: দোকানের ঠিকানা, স্টাফ সাইন ইন, প্রিন্টার। তারপর কম্পিউটারটি নিচের তালিকায় দেখা যাবে।" /></li>
          </ol>
        </>
      )}
    </div>
  )
}

export type TillComputer = { id: string; name: string; login: string | null; app_version: string | null; last_seen_at: string | null; created_at: string; on: boolean }

export const useTillComputers = () =>
  useQuery({ queryKey: ["kc-devices"], queryFn: () => sdk.client.fetch<{ devices: TillComputer[] }>("/admin/kc/devices") })

const when = (iso: string | null, t: (en: string, bn: string) => string) => {
  if (!iso) return t("never", "কখনো না")
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60_000)
  if (mins < 2) return t("just now", "এইমাত্র")
  if (mins < 60) return t(`${mins} min ago`, `${mins} মিনিট আগে`)
  const hours = Math.round(mins / 60)
  if (hours < 48) return t(`${hours} h ago`, `${hours} ঘণ্টা আগে`)
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
}

/**
 * Shop settings > Till computers: every computer the desktop app was set up on, which login set it up, its app
 * version and when it last checked in. Switching one off stops it at once (lib/devices.ts), whatever happens to the
 * login; a rename is for the owner's own list. A computer is added from the desktop app itself, never here.
 */
const TillComputers = () => {
  const t = useT()
  const qc = useQueryClient()
  const { data, isLoading } = useTillComputers()
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null)
  const change = useMutation({
    mutationFn: (a: { id: string; name?: string; on?: boolean }) => sdk.client.fetch(`/admin/kc/devices/${a.id}`, { method: "POST", body: { name: a.name, on: a.on } }),
    onSuccess: (_d, a) => {
      qc.invalidateQueries({ queryKey: ["kc-devices"] })
      setRenaming(null)
      if (a.on === false) toast.success(t("Switched off. It cannot sell until you switch it on again.", "বন্ধ করা হলো। আবার চালু না করা পর্যন্ত এটি বিক্রি করতে পারবে না।"))
      if (a.on === true) toast.success(t("Switched on.", "চালু করা হলো।"))
    },
    onError: (e: any) => toast.error(e?.message || t("Could not save.", "সেভ হয়নি।")),
  })
  const rows = data?.devices ?? []

  return (
    <div className="flex flex-col gap-3">
      <DesktopDownload />
      <Text size="small" className="text-ui-fg-subtle">
        <T en="A computer is added by opening the KeenCares desktop app on it and signing in. Switch one off here if it is lost, sold or no longer used: it stops at once."
          bn="কম্পিউটারে KeenCares ডেস্কটপ অ্যাপ খুলে সাইন ইন করলেই সেটি যোগ হয়। হারিয়ে গেলে, বিক্রি করলে বা আর ব্যবহার না করলে এখানে বন্ধ করুন: সঙ্গে সঙ্গে থেমে যাবে।" />
      </Text>
      {isLoading && <Text size="small">…</Text>}
      {!isLoading && rows.length === 0 && (
        <Text size="small" className="rounded-lg border border-dashed border-ui-border-base p-4 text-ui-fg-muted">
          <T en="No till computer yet." bn="এখনো কোনো কাউন্টার কম্পিউটার নেই।" />
        </Text>
      )}
      {rows.map((d) => (
        <div key={d.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-ui-border-base p-3">
          <div className="min-w-0 flex-1">
            {renaming?.id === d.id ? (
              <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); change.mutate({ id: d.id, name: renaming.name }) }}>
                <Input size="small" autoFocus value={renaming.name} maxLength={60} onChange={(e) => setRenaming({ id: d.id, name: e.target.value })} />
                <Button size="small" type="submit" isLoading={change.isPending}><T en="Save" bn="সেভ" /></Button>
                <Button size="small" variant="transparent" type="button" onClick={() => setRenaming(null)}><T en="Cancel" bn="বাতিল" /></Button>
              </form>
            ) : (
              <button type="button" className="text-left" onClick={() => setRenaming({ id: d.id, name: d.name })} title={t("Rename", "নাম বদলান")}>
                <Text weight="plus" className="flex items-center gap-2">
                  {d.name}
                  {!d.on && <Badge size="2xsmall" color="red"><T en="Switched off" bn="বন্ধ" /></Badge>}
                </Text>
              </button>
            )}
            <Text size="small" className="text-ui-fg-subtle">
              {d.login || t("a removed login", "মুছে ফেলা লগইন")} · {t("app", "অ্যাপ")} {d.app_version || "?"} · {t("last seen", "শেষ দেখা")} {when(d.last_seen_at, t)}
            </Text>
          </div>
          <label className="flex items-center gap-2">
            <Text size="small">{d.on ? t("On", "চালু") : t("Off", "বন্ধ")}</Text>
            <Switch checked={d.on} disabled={change.isPending}
              onCheckedChange={(on) => {
                if (!on && !confirm(t(`Switch off "${d.name}"? It stops selling at once.`, `"${d.name}" বন্ধ করবেন? এটি সঙ্গে সঙ্গে বিক্রি বন্ধ করবে।`))) return
                change.mutate({ id: d.id, on })
              }} />
          </label>
        </div>
      ))}
    </div>
  )
}

export default TillComputers
