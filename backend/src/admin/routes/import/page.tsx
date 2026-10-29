import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ArrowDownTray, CheckCircleSolid, ExclamationCircleSolid } from "@medusajs/icons"
import { Badge, Button, Container, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { PageHead } from "../../components/kc"
import { taka } from "../../lib/kc"
import { T, useT } from "../../lib/lang"
import { sdk } from "../../lib/sdk"

type Row = { handle: string; title: string; category: string | null; price: number; image: string | null; skip: boolean; notes: string[] }
type Check = { key: string; level: "warn" | "info"; title: string; items: string[] }
type Preview = { id: string; file: string; total: number; to_create: number; existing: number; categories: { name: string; count: number }[]; checks: Check[]; rows: Row[] }
type Job = {
  id: string; file: string; status: "running" | "done"; total: number; done: number; started_at: number; finished_at: number | null
  failed: { title: string; error: string }[]; recent: { title: string; image: string | null; category: string | null }[]
}

const seconds = (ms: number) => (ms < 60_000 ? `${Math.max(0, Math.round(ms / 1000))}s` : `${Math.floor(ms / 60_000)}m ${Math.round((ms % 60_000) / 1000)}s`)
const tap = "outline-none transition-[background-color,transform,box-shadow] duration-150 focus-visible:shadow-borders-focus active:scale-[0.98]"
// the moving stripes on a running bar and the slide-in of each product as it is added; both off for reduced motion
const CSS = `
@media (prefers-reduced-motion: no-preference) {
  .kc-run { background-image: repeating-linear-gradient(45deg, rgba(255,255,255,.28) 0 10px, transparent 10px 20px); background-size: 28px 28px; animation: kc-stripes 0.9s linear infinite; }
  .kc-in { animation: kc-in .35s ease-out; }
}
@keyframes kc-stripes { to { background-position: 28px 0; } }
@keyframes kc-in { from { opacity: .4; transform: translateY(-6px); } to { opacity: 1; transform: none; } }
`

const STEPS = [
  { en: "Choose file", bn: "ফাইল বাছুন" },
  { en: "Check", bn: "দেখে নিন" },
  { en: "Adding", bn: "যোগ হচ্ছে" },
  { en: "Done", bn: "শেষ" },
] as const

/** Where the owner is: 1 file, 2 preview, 3 adding, 4 finished. Finished steps get a tick, the current one is green. */
function Steps({ stage }: { stage: 1 | 2 | 3 | 4 }) {
  return (
    <ol className="flex items-center gap-2 px-5 py-4" aria-label="Steps">
      {STEPS.map((s, i) => {
        const n = i + 1, past = n < stage || stage === 4, now = n === stage && stage !== 4
        return (
          <li key={s.en} className="flex items-center gap-2" aria-current={now ? "step" : undefined}>
            <span className={`flex h-6 w-6 items-center justify-center rounded-full text-[12px] font-medium transition-colors duration-300 ${past ? "bg-ui-tag-green-icon text-white" : now ? "bg-[#10201A] text-white" : "bg-ui-bg-subtle text-ui-fg-muted"}`}>
              {past ? "✓" : n}
            </span>
            <Text size="small" weight={now ? "plus" : "regular"} className={past || now ? "" : "text-ui-fg-muted"}><T en={s.en} bn={s.bn} /></Text>
            {n < 4 && <span aria-hidden className={`mx-1 h-px w-6 transition-colors duration-300 sm:w-12 ${past ? "bg-ui-tag-green-icon" : "bg-ui-border-base"}`} />}
          </li>
        )
      })}
    </ol>
  )
}

/** The running or just-finished import: the bar, how fast it is going, the products as they arrive, and every failure with its reason. */
function Progress({ job }: { job: Job }) {
  const tt = useT()
  const [now, setNow] = useState(Date.now())
  useEffect(() => { if (job.status === "running") { const t = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(t) } }, [job.status])
  const handled = job.done + job.failed.length
  const pct = job.total ? Math.round((handled / job.total) * 100) : 100
  const running = job.status === "running"
  const took = (job.finished_at ?? now) - job.started_at
  const perSecond = took > 0 ? job.done / (took / 1000) : 0
  const left = perSecond > 0 ? ((job.total - handled) / perSecond) * 1000 : null
  return (
    <Container className="divide-y p-0" aria-live="polite">
      <style>{CSS}</style>
      <div className="space-y-4 p-5">
        <div className="flex items-center gap-2">
          {running ? <span className="h-3 w-3 animate-pulse rounded-full bg-ui-tag-green-icon" /> : job.failed.length ? <ExclamationCircleSolid className="text-ui-tag-orange-icon" /> : <CheckCircleSolid className="text-ui-tag-green-icon" />}
          <Text weight="plus">{running ? tt("Adding products to the shop…", "দোকানে পণ্য যোগ হচ্ছে…") : job.failed.length ? tt("Finished, with some problems", "শেষ, কিছু সমস্যা সহ") : tt("All products are in the shop", "সব পণ্য দোকানে যোগ হয়েছে")}</Text>
          <Text size="small" className="ml-auto truncate text-ui-fg-muted">{job.file}</Text>
        </div>
        <div>
          <div className="mb-2 flex items-end justify-between">
            <p className="text-[36px] font-semibold leading-none tabular-nums">{job.done} <span className="text-[20px] text-ui-fg-muted">/ {job.total}</span></p>
            <p className="text-[28px] font-semibold leading-none tabular-nums text-ui-fg-subtle">{pct}%</p>
          </div>
          <div className="h-4 overflow-hidden rounded-full bg-ui-bg-subtle" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={tt("Import progress", "ইমপোর্টের অগ্রগতি")}>
            <div className={`h-full rounded-full transition-[width] duration-500 ease-out ${running ? "kc-run" : ""} ${job.failed.length ? "bg-ui-tag-orange-icon" : "bg-ui-tag-green-icon"}`} style={{ width: `${pct}%` }} />
          </div>
        </div>
        <dl className="flex flex-wrap gap-x-8 gap-y-2">
          {[
            [tt("Time", "সময়"), seconds(took)],
            [tt("Speed", "গতি"), perSecond ? tt(`${perSecond.toFixed(1)} products/s`, `সেকেন্ডে ${perSecond.toFixed(1)}টি`) : "–"],
            ...(running ? [[tt("Left", "বাকি"), left === null ? "–" : seconds(left)]] : []),
            ...(job.failed.length ? [[tt("Failed", "হয়নি"), String(job.failed.length)]] : []),
          ].map(([k, v]) => (
            <div key={k}><dt><Text size="xsmall" className="text-ui-fg-muted">{k}</Text></dt><dd className={`txt-compact-medium tabular-nums ${k === tt("Failed", "হয়নি") ? "text-ui-fg-error" : ""}`}>{v}</dd></div>
          ))}
        </dl>
      </div>

      {job.recent.length > 0 && (
        <div className="px-5 py-3">
          <Text size="xsmall" weight="plus" className="mb-1 text-ui-fg-muted"><T en={running ? "Just added" : "Last added"} bn={running ? "এইমাত্র যোগ হলো" : "শেষে যোগ হয়েছে"} /></Text>
          <ul>
            {job.recent.map((p) => (
              <li key={p.title} className="kc-in flex items-center gap-3 py-1.5">
                {p.image ? <img src={p.image} alt="" loading="lazy" className="h-9 w-9 shrink-0 rounded-md border border-ui-border-base bg-white object-contain" /> : <div className="h-9 w-9 shrink-0 rounded-md bg-ui-bg-subtle" />}
                <Text size="small" className="line-clamp-1 min-w-0 flex-1">{p.title}</Text>
                {p.category && <Badge size="2xsmall" color="grey">{p.category}</Badge>}
                <CheckCircleSolid className="shrink-0 text-ui-tag-green-icon" />
              </li>
            ))}
          </ul>
        </div>
      )}

      {job.failed.length > 0 && (
        <div className="space-y-1 bg-ui-bg-subtle px-5 py-3">
          <Text size="small" weight="plus" className="text-ui-fg-error"><T en="Did not import" bn="যেগুলো যোগ হয়নি" /></Text>
          {job.failed.map((f) => <Text key={f.title} size="xsmall" className="text-ui-fg-subtle"><b>{f.title}</b>: {f.error}</Text>)}
        </div>
      )}
      {!running && (
        <div className="px-5 py-3"><Button size="small" asChild><Link to="/products"><T en="See the products" bn="পণ্য দেখুন" /></Link></Button></div>
      )}
    </Container>
  )
}

const ImportPage = () => {
  const tt = useT()
  const qc = useQueryClient()
  const [preview, setPreview] = useState<Preview | null>(null)
  const [all, setAll] = useState(false)
  const [open, setOpen] = useState<string | null>(null)

  const { data } = useQuery({
    queryKey: ["kc-import"],
    queryFn: () => sdk.client.fetch<{ job: Job | null }>("/admin/kc/import"),
    refetchInterval: (q) => (q.state.data?.job?.status === "running" ? 700 : false),
  })
  const job = data?.job ?? null
  const running = job?.status === "running"

  const read = useMutation({
    mutationFn: (file: File) => { const form = new FormData(); form.append("file", file); return sdk.client.fetch<Preview>("/admin/kc/import/preview", { method: "POST", body: form, headers: { "content-type": null } }) }, // null: let the browser set the multipart boundary
    onSuccess: (p) => { setPreview(p); setAll(false); setOpen(null) },
    onError: (e: Error) => toast.error(e.message),
  })
  const start = useMutation({
    mutationFn: (id: string) => sdk.client.fetch("/admin/kc/import/start", { method: "POST", body: { id } }),
    onSuccess: () => { setPreview(null); qc.invalidateQueries({ queryKey: ["kc-import"] }) },
    onError: (e: Error) => toast.error(e.message),
  })

  const stage: 1 | 2 | 3 | 4 = running ? 3 : preview ? 2 : job ? 4 : 1
  const rows = preview ? (all ? preview.rows : preview.rows.slice(0, 20)) : []
  return (
    <div className="flex flex-col gap-3">
      <Container className="divide-y p-0">
        <PageHead title={tt("Import products", "পণ্য ইমপোর্ট")} hint={tt("Choose the Shopify products export (the .csv file). You see what will happen first; nothing is added until you press Import.", "Shopify-র পণ্যের .csv ফাইলটি বাছুন। আগে কী হবে দেখতে পাবেন; “ইমপোর্ট” চাপার আগে কিছু যোগ হবে না।")} />
        <Steps stage={stage} />
        {!running && (
          <div className="px-5 py-4">
            <label className={`flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-ui-border-strong bg-ui-bg-subtle px-4 py-5 hover:bg-ui-bg-subtle-hover ${tap} focus-within:shadow-borders-focus`}>
              <ArrowDownTray className="text-ui-fg-subtle" />
              <span className="flex-1">
                <Text weight="plus">{read.isPending ? tt("Reading the file…", "ফাইল পড়া হচ্ছে…") : preview ? preview.file : tt("Choose the products .csv file", "পণ্যের .csv ফাইল বাছুন")}</Text>
                <Text size="xsmall" className="text-ui-fg-muted">{tt("Shopify > Products > Export > the CSV for Excel", "Shopify > Products > Export > CSV")}</Text>
              </span>
              <input type="file" accept=".csv,text/csv" className="sr-only" disabled={read.isPending}
                onChange={(e) => { const f = e.target.files?.[0]; if (f) read.mutate(f); e.target.value = "" }} />
            </label>
          </div>
        )}
      </Container>

      {job && !(preview && !running) && <Progress job={job} />}

      {preview && !running && (
        <Container className="divide-y p-0">
          <div className="space-y-3 px-5 py-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <Text weight="plus"><T en={`${preview.to_create} products will be added`} bn={`${preview.to_create}টি পণ্য যোগ হবে`} /></Text>
                <Text size="xsmall" className="text-ui-fg-muted">
                  {tt(`${preview.total} in the file`, `ফাইলে ${preview.total}টি`)}{preview.existing ? tt(` · ${preview.existing} already in the shop and skipped`, ` · ${preview.existing}টি আগে থেকেই আছে, বাদ`) : ""}
                </Text>
              </div>
              <Button onClick={() => start.mutate(preview.id)} isLoading={start.isPending} disabled={!preview.to_create}>
                <T en={`Import ${preview.to_create} products`} bn={`${preview.to_create}টি পণ্য ইমপোর্ট করুন`} />
              </Button>
            </div>
            <div className="space-y-1.5">
              {preview.categories.map((c) => (
                <div key={c.name} className="flex items-center gap-3">
                  <Text size="small" className="w-40 shrink-0 truncate text-ui-fg-subtle">{c.name}</Text>
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-ui-bg-subtle"><div className="h-full rounded-full bg-ui-tag-green-icon" style={{ width: `${(c.count / preview.categories[0].count) * 100}%` }} /></div>
                  <Text size="small" className="w-8 text-right tabular-nums">{c.count}</Text>
                </div>
              ))}
            </div>
          </div>

          {preview.checks.length > 0 && (
            <div className="space-y-1 px-5 py-4">
              <Text weight="plus"><T en="Worth a look" bn="একবার দেখে নিন" /></Text>
              {preview.checks.map((c) => (
                <div key={c.key}>
                  <button type="button" aria-expanded={open === c.key} onClick={() => setOpen(open === c.key ? null : c.key)}
                    className={`flex w-full items-center gap-2 rounded-md px-2 py-2 text-left hover:bg-ui-bg-base-hover ${tap}`}>
                    <Badge size="2xsmall" color={c.level === "warn" ? "orange" : "grey"} className="tabular-nums">{c.items.length}</Badge>
                    <Text size="small" className="flex-1">{c.title}</Text>
                    <span aria-hidden className={`text-ui-fg-muted transition-transform duration-200 ${open === c.key ? "rotate-180" : ""}`}>▾</span>
                  </button>
                  {open === c.key && <ul className="space-y-0.5 pb-2 pl-12 pr-2">{c.items.slice(0, 30).map((t) => <li key={t}><Text size="xsmall" className="text-ui-fg-subtle">{t}</Text></li>)}{c.items.length > 30 && <li><Text size="xsmall" className="text-ui-fg-muted">+ {c.items.length - 30} more</Text></li>}</ul>}
                </div>
              ))}
            </div>
          )}

          <table className="w-full">
            <thead><tr className="txt-compact-xsmall-plus text-ui-fg-muted">{[tt("Product", "পণ্য"), tt("Category", "ক্যাটাগরি"), tt("Price", "দাম")].map((h, i) => <th key={h} scope="col" className={`px-5 py-2 font-medium ${i === 2 ? "text-right" : "text-left"}`}>{h}</th>)}</tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.handle} className={`txt-compact-small border-t border-ui-border-base ${r.skip ? "text-ui-fg-muted" : ""}`}>
                  <td className="px-5 py-2">
                    <div className="flex items-center gap-3">
                      {r.image ? <img src={r.image} alt="" loading="lazy" className="h-9 w-9 shrink-0 rounded-md border border-ui-border-base bg-white object-contain" /> : <div className="h-9 w-9 shrink-0 rounded-md bg-ui-bg-subtle" />}
                      <span className="line-clamp-2 min-w-0">{r.title}{r.skip && <Badge size="2xsmall" color="grey" className="ml-2">{tt("already in shop", "আছে")}</Badge>}</span>
                    </div>
                  </td>
                  <td className="px-5 py-2">{r.category ?? <span className="text-ui-fg-muted">–</span>}</td>
                  <td className="px-5 py-2 text-right tabular-nums">{r.price ? taka(r.price) : <span className="text-ui-fg-error">–</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {preview.rows.length > 20 && (
            <div className="px-5 py-3"><Button size="small" variant="secondary" onClick={() => setAll((a) => !a)}>{all ? tt("Show fewer", "কম দেখান") : tt(`Show all ${preview.rows.length}`, `সব ${preview.rows.length}টি দেখান`)}</Button></div>
          )}
        </Container>
      )}
    </div>
  )
}

export const config = defineRouteConfig({ label: "Import products", icon: ArrowDownTray })
export default ImportPage
