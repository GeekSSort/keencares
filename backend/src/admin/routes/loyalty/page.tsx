import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Clock, CurrencyDollar, Gift, Sparkles, Users } from "@medusajs/icons"
import { Badge, Button, Container, Heading, Input, Label, Switch, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Fragment, useState } from "react"
import { Empty, LoadError, RowsSkeleton, usePhone } from "../../components/kc"
import { Avatar, Hero, SectionTitle, StatCard } from "../../components/visual"
import { taka } from "../../lib/kc"
import { T, useT } from "../../lib/lang"
import { sdk } from "../../lib/sdk"
import { numberBox } from "../../lib/number-box.js"

/*
 * Loyalty points (Admin > Loyalty): the rules of the programme, every customer's balance, and a
 * way to add or take points by hand. Points are earned automatically when an order is delivered;
 * customers redeem them on the website or at the till for a single-use voucher code.
 */

type Settings = { on: boolean; earn_per_taka: number; point_taka: number; min_redeem: number; since: string }
type Customer = { phone: string; name: string | null; points: number; value: number | null; last_at: string | null }
type Entry = { id: string; kind: string; phone: string; points: number; taka: number | null; code: string | null; name: string | null; note: string | null; actor: string | null; created_at: string }
type Data = { settings: Settings; summary: { customers: number; points: number; taka: number }; customers: Customer[]; recent: Entry[] }

const KIND_LABEL: Record<string, { en: string; bn: string }> = {
  earn: { en: "Earned", bn: "অর্জিত" },
  redeem: { en: "Redeemed", bn: "খরচ" },
  adjust: { en: "Adjusted", bn: "সমন্বয়" },
}
const KIND_COLOR: Record<string, "green" | "purple" | "orange"> = { earn: "green", redeem: "purple", adjust: "orange" }

function SettingsForm({ initial }: { initial: Settings }) {
  const tt = useT()
  const qc = useQueryClient()
  const [s, setS] = useState(initial)
  const save = useMutation({
    mutationFn: () => sdk.client.fetch("/admin/kc/loyalty", { method: "POST", body: s }),
    onSuccess: () => {
      toast.success(tt("Loyalty settings saved", "লয়ালটির নিয়ম সেভ হয়েছে"))
      qc.invalidateQueries({ queryKey: ["kc-loyalty"] })
    },
    onError: (e: any) => toast.error(tt("Settings not saved", "নিয়ম সেভ হয়নি"), { description: e.message }),
  })
  const num = (v: string) => (v === "" ? NaN : Math.floor(Number(v)))
  return (
    <div className="space-y-4">
      <div className={`flex items-center gap-3 rounded-2xl border px-4 py-3 ${s.on ? "border-ui-tag-green-border bg-ui-tag-green-bg" : "border-ui-border-base bg-ui-bg-subtle"}`}>
        <Switch checked={s.on} onCheckedChange={(on) => setS({ ...s, on })} />
        <Label size="small" className="text-ui-fg-subtle"><T en="Give points for delivered orders" bn="ডেলিভারি হওয়া অর্ডারে পয়েন্ট দিন" /></Label>
      </div>
      <div className="grid grid-cols-2 gap-4 small:grid-cols-4 max-md:grid-cols-1">
        <div className="space-y-1">
          <Label size="small"><T en="Buy this much (৳) to get 1 point" bn="কত টাকা কিনলে ১ পয়েন্ট (৳)" /></Label>
          <Input min={1} value={s.earn_per_taka} {...numberBox((e) => setS({ ...s, earn_per_taka: num(e.target.value) }))} />
          <Text size="xsmall" className="text-ui-fg-subtle"><T en="100 means one point for every ৳100 bought" bn="১০০ মানে প্রতি ৳১০০ কেনাকাটায় ১ পয়েন্ট" /></Text>
        </div>
        <div className="space-y-1">
          <Label size="small"><T en="1 point takes off (৳)" bn="১ পয়েন্টে কত টাকা ছাড় (৳)" /></Label>
          <Input min={1} value={s.point_taka} {...numberBox((e) => setS({ ...s, point_taka: num(e.target.value) }))} />
          <Text size="xsmall" className="text-ui-fg-subtle"><T en="1 means 500 points become a ৳500 voucher" bn="১ হলে ৫০০ পয়েন্ট = ৳৫০০ ভাউচার" /></Text>
        </div>
        <div className="space-y-1">
          <Label size="small"><T en="Minimum to redeem" bn="খরচের সর্বনিম্ন পয়েন্ট" /></Label>
          <Input min={0} value={s.min_redeem} {...numberBox((e) => setS({ ...s, min_redeem: num(e.target.value) }))} />
          <Text size="xsmall" className="text-ui-fg-subtle"><T en="The milestone a balance must reach" bn="এই পয়েন্ট হলেই ভাউচার নেওয়া যাবে" /></Text>
        </div>
        <div className="space-y-1">
          <Label size="small"><T en="Points start from" bn="পয়েন্ট শুরু হবে" /></Label>
          <Input type="date" value={s.since} onChange={(e) => setS({ ...s, since: e.target.value })} />
          <Text size="xsmall" className="text-ui-fg-subtle"><T en="Orders delivered before this earn nothing" bn="এর আগে ডেলিভারি হওয়া অর্ডারে পয়েন্ট নয়" /></Text>
        </div>
      </div>
      {s.earn_per_taka > 0 && s.point_taka > 0 && s.min_redeem > 0 && (
        // the three boxes as one sentence, so a wrong number is seen before it is saved
        <Text size="small" weight="plus" className="rounded-xl bg-ui-bg-subtle px-4 py-3">{tt(`So: a customer who buys ${taka(s.earn_per_taka * s.min_redeem)} of products gets a ${taka(s.point_taka * s.min_redeem)} voucher.`, `মানে: একজন ক্রেতা ${taka(s.earn_per_taka * s.min_redeem)}-এর পণ্য কিনলে ${taka(s.point_taka * s.min_redeem)}-এর ভাউচার পাবে।`)}</Text>
      )}
      <Button size="small" className="max-md:h-12 max-md:w-full" disabled={save.isPending || !Number.isFinite(s.earn_per_taka) || !Number.isFinite(s.point_taka) || !Number.isFinite(s.min_redeem)} onClick={() => save.mutate()}>
        {save.isPending ? tt("Saving", "সেভ হচ্ছে") : <T en="Save" bn="সেভ" />}
      </Button>
    </div>
  )
}

function AdjustForm({ customer, onDone }: { customer: Customer; onDone: () => void }) {
  const tt = useT()
  const qc = useQueryClient()
  const [points, setPoints] = useState("")
  const [note, setNote] = useState("")
  const adjust = useMutation({
    mutationFn: () => sdk.client.fetch("/admin/kc/loyalty/adjust", { method: "POST", body: { phone: customer.phone, points: Math.floor(Number(points)), note: note.trim() } }),
    onSuccess: () => {
      toast.success(tt("Points adjusted", "পয়েন্ট সমন্বয় হয়েছে"))
      qc.invalidateQueries({ queryKey: ["kc-loyalty"] })
      onDone()
    },
    onError: (e: any) => toast.error(tt("Not adjusted", "সমন্বয় হয়নি"), { description: e.message }),
  })
  const n = Math.floor(Number(points))
  const ok = Number.isFinite(n) && n !== 0 && Number.isInteger(n)
  return (
    <div className="kc-form flex flex-wrap items-end gap-2 rounded-2xl border border-ui-tag-orange-border bg-ui-tag-orange-bg p-3">
      <div className="space-y-1">
        <Label size="small"><T en="Points (+ to give, − to take)" bn="পয়েন্ট (+ দিন, − নিন)" /></Label>
        <Input autoFocus value={points} {...numberBox((e) => setPoints(e.target.value), { signed: true })} placeholder="+50" className="w-28 tabular-nums" />
      </div>
      <div className="min-w-48 flex-1 space-y-1">
        <Label size="small"><T en="Why" bn="কারণ" /></Label>
        <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder={tt("Points for a purchase made offline", "অফলাইন কেনাকাটার পয়েন্ট")} />
      </div>
      <Button size="small" disabled={!ok || adjust.isPending} onClick={() => adjust.mutate()}>{adjust.isPending ? tt("Saving", "সেভ হচ্ছে") : <T en="Adjust" bn="সমন্বয়" />}</Button>
      <Button size="small" variant="secondary" onClick={onDone}><T en="Cancel" bn="বাদ" /></Button>
    </div>
  )
}

export default function LoyaltyPage() {
  const tt = useT()
  const phone = usePhone() // on a phone: balances first as cards, the rules folded away at the end
  const [q, setQ] = useState("")
  const [adjusting, setAdjusting] = useState<string | null>(null)
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ["kc-loyalty"], queryFn: () => sdk.client.fetch<Data>("/admin/kc/loyalty") })
  const word = q.trim().toLowerCase()
  const shown = (data?.customers || []).filter((c) => !word || c.phone.includes(word) || (c.name || "").toLowerCase().includes(word))
  return (
    <div className="space-y-4 max-md:flex max-md:flex-col">
      {!phone && <Hero
        icon={<Gift />}
        title={tt("Loyalty points", "লয়ালটি পয়েন্ট")}
        hint={<T en="Customers earn points when an order is delivered, and redeem them for a voucher code worth taka off — on the website, or at the till." bn="অর্ডার ডেলিভারি হলে ক্রেতা পয়েন্ট পান, আর ওয়েবসাইট বা কাউন্টারে ভাউচার কোডে খরচ করতে পারেন।" />}
      />}
      {isLoading ? <RowsSkeleton rows={6} /> : isError ? <LoadError what={tt("the loyalty points", "লয়ালটি পয়েন্ট")} onRetry={refetch} /> : !data ? null : (
        <>
          <div className="grid grid-cols-3 gap-3 px-6 max-md:order-first max-md:px-0">
            <StatCard tone="blue" icon={<Users />} label={tt("Customers", "ক্রেতা")} valueClass="max-md:text-xl" value={data.summary.customers} hint={<T en="hold points" bn="জনের কাছে পয়েন্ট আছে" />} />
            <StatCard tone="purple" icon={<Sparkles />} label={tt("Points held", "পয়েন্ট")} valueClass="max-md:text-xl" value={data.summary.points.toLocaleString("en-IN")} hint={<T en="not yet redeemed" bn="এখনও খরচ হয়নি" />} />
            <StatCard tone="green" icon={<CurrencyDollar />} label={tt("Worth", "মূল্য")} valueClass="max-md:text-xl" value={taka(data.summary.taka)} hint={<T en="as vouchers, at today's rules" bn="আজকের নিয়মে ভাউচারে" />} />
          </div>
          {phone ? (
            <Container className="order-last p-0">
              <details>
                <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3">
                  <Heading level="h2"><T en="Rules" bn="নিয়ম" /></Heading>
                  <Text size="small" className="text-right tabular-nums text-ui-fg-subtle">{data.settings.on ? tt("On", "চালু") : tt("Off", "বন্ধ")} · {tt(`৳${data.settings.earn_per_taka} = 1 point`, `৳${data.settings.earn_per_taka} = ১ পয়েন্ট`)}</Text>
                </summary>
                <div className="border-t border-ui-border-base px-4 py-4"><SettingsForm initial={data.settings} /></div>
              </details>
            </Container>
          ) : (
            <Container className="p-0 pb-6">
              <SectionTitle tone="orange" icon={<Sparkles />} title={<T en="Rules" bn="নিয়ম" />} hint={<T en="How points are earned and when they can be redeemed." bn="পয়েন্ট কীভাবে জমে আর কখন খরচ করা যায়।" />} />
              <div className="px-6"><SettingsForm initial={data.settings} /></div>
            </Container>
          )}
          <Container className="p-6 max-md:p-4">
            <div className="-mx-6 -mt-6 max-md:-mx-4 max-md:-mt-4">
              <SectionTitle tone="blue" icon={<Users />} title={<T en="Balances" bn="ব্যালেন্স" />}
                hint={<span className="tabular-nums max-md:hidden">{data.summary.customers} <T en="customers hold" bn="জন ক্রেতার কাছে" /> {data.summary.points.toLocaleString("en-IN")} <T en="points worth" bn="পয়েন্ট, মূল্য" /> {taka(data.summary.taka)}</span>}>
                <div className="max-md:w-full"><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tt("Search phone or name", "নম্বর বা নাম খুঁজুন")} className="w-56 max-md:w-full" /></div>
              </SectionTitle>
            </div>
            <div className="mt-4">
              {!shown.length ? (
                <Empty title={tt("No balances yet", "এখনো কোনো ব্যালেন্স নেই")} hint={tt("Points appear here when the first delivered order earns them.", "প্রথম ডেলিভারি হওয়া অর্ডারের পয়েন্ট এখানে আসবে।")} />
              ) : (
                <>
                <div className="divide-y divide-ui-border-base md:hidden">
                  {shown.slice(0, 200).map((c) => (
                    <div key={c.phone} className="py-3">
                      <div className="flex items-center gap-3">
                        <Avatar name={c.name || c.phone} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[16px] font-medium">{c.name || c.phone}</p>
                          {c.name && <Text size="xsmall" className="tabular-nums text-ui-fg-subtle">{c.phone}</Text>}
                        </div>
                        <div className="text-right">
                          <p className="text-[22px] font-semibold leading-none tabular-nums">{c.points.toLocaleString("en-IN")}</p>
                          <Text size="xsmall" className="mt-1 text-ui-fg-subtle">{c.value !== null ? taka(c.value) : tt("under the milestone", "মাইলফলকের নিচে")}</Text>
                        </div>
                      </div>
                      <Button size="small" variant="secondary" className="mt-2 h-11 w-full" onClick={() => setAdjusting(adjusting === c.phone ? null : c.phone)}>
                        {adjusting === c.phone ? <T en="Close" bn="বন্ধ" /> : <T en="Adjust points" bn="পয়েন্ট সমন্বয়" />}
                      </Button>
                      {adjusting === c.phone && <div className="mt-2"><AdjustForm customer={c} onDone={() => setAdjusting(null)} /></div>}
                    </div>
                  ))}
                </div>
                <table className="w-full text-sm max-md:hidden">
                  <thead>
                    <tr className="border-b bg-ui-bg-subtle text-left text-xs uppercase tracking-wide text-ui-fg-muted">
                      <th className="py-3 pl-3 pr-3 font-medium"><T en="Customer" bn="ক্রেতা" /></th>
                      <th className="py-3 pr-3 font-medium"><T en="Phone" bn="নম্বর" /></th>
                      <th className="py-3 pr-3 text-right font-medium"><T en="Points" bn="পয়েন্ট" /></th>
                      <th className="py-3 pr-3 text-right font-medium"><T en="Worth" bn="মূল্য" /></th>
                      <th className="py-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {shown.slice(0, 200).map((c) => (
                      <Fragment key={c.phone}>
                        <tr className="border-b border-ui-border-base/60">
                          <td className="py-2 pl-3 pr-3"><span className="flex items-center gap-3"><Avatar name={c.name || c.phone} />{c.name || "—"}</span></td>
                          <td className="py-2 pr-3 tabular-nums">{c.phone}</td>
                          <td className="py-2 pr-3 text-right tabular-nums"><Badge size="xsmall" color={c.value !== null ? "green" : "grey"}>{c.points.toLocaleString("en-IN")}</Badge></td>
                          <td className="py-2 pr-3 text-right tabular-nums text-ui-fg-subtle">{c.value !== null ? taka(c.value) : <T en="under the milestone" bn="মাইলফলকের নিচে" />}</td>
                          <td className="py-2 text-right">
                            <Button size="small" variant="secondary" onClick={() => setAdjusting(adjusting === c.phone ? null : c.phone)}>
                              {adjusting === c.phone ? <T en="Close" bn="বন্ধ" /> : <T en="Adjust" bn="সমন্বয়" />}
                            </Button>
                          </td>
                        </tr>
                        {adjusting === c.phone && (
                          <tr>
                            <td colSpan={5} className="py-2"><AdjustForm customer={c} onDone={() => setAdjusting(null)} /></td>
                          </tr>
                        )}
                      </Fragment>
                    ))}
                  </tbody>
                </table>
                </>
              )}
            </div>
          </Container>
          <Container className="p-6 max-md:p-4">
            <div className="-mx-6 -mt-6 max-md:-mx-4 max-md:-mt-4"><SectionTitle tone="purple" icon={<Clock />} title={<T en="Latest movements" bn="সাম্প্রতিক" />} /></div>
            <div className="space-y-2">
              {!data.recent.length ? <Text size="small" className="text-ui-fg-subtle"><T en="Nothing yet." bn="এখনো কিছু নেই।" /></Text> : data.recent.map((e) => (
                <div key={e.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 border-b border-ui-border-base/40 pb-2 text-sm last:border-0">
                  <span className={`txt-compact-small-plus w-20 shrink-0 ${e.points >= 0 ? "text-ui-fg-interactive" : "text-ui-fg-error"}`}>
                    {e.points >= 0 ? "+" : "−"}{Math.abs(e.points)}
                  </span>
                  <Badge size="2xsmall" color={KIND_COLOR[e.kind] || "grey"}>{tt(KIND_LABEL[e.kind]?.en || e.kind, KIND_LABEL[e.kind]?.bn || e.kind)}</Badge>
                  <span className="tabular-nums">{e.phone}</span>
                  {e.name && <span className="text-ui-fg-subtle">{e.name}</span>}
                  {e.code && <span className="font-mono text-ui-fg-interactive">{e.code}</span>}
                  {e.note && <span className="text-ui-fg-subtle">— {e.note}</span>}
                  <span className="ml-auto text-xs tabular-nums text-ui-fg-subtle">{new Date(e.created_at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
                </div>
              ))}
            </div>
          </Container>
        </>
      )}
    </div>
  )
}

export const config = defineRouteConfig({ label: "Loyalty", icon: Gift })
