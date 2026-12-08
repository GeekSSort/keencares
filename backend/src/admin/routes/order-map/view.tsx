import { ArrowUturnLeft, Buildings, CurrencyDollar, MapPin, ShoppingCart, XCircle } from "@medusajs/icons"
import { Badge, Text } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { useMemo, useState } from "react"
import { GeoJSON, MapContainer, TileLayer } from "react-leaflet"
import "leaflet/dist/leaflet.css"
import { Empty, LoadError, Pick, Pills, RowsSkeleton, usePhone } from "../../components/kc"
import { Callout, HeadStrip, Hero, SectionTitle, StatCard } from "../../components/visual"
import { taka } from "../../lib/kc"
import { useT } from "../../lib/lang"
import { colourOf, EMPTY, isRate, MIN_ORDERS, rampOf, stepsFor, valueOf, type Metric, type PlaceStat } from "../../lib/order-map-scale"
import { sdk } from "../../lib/sdk"
import districtShapes from "./districts.json"
import thanaShapes from "./dhaka-thanas.json"

type Place = PlaceStat & { name: string }
type Report = {
  days: number; categories: { id: string; name: string }[]
  total: PlaceStat; districts: Place[]; unknown: PlaceStat
  dhaka: { inside: PlaceStat; thanas: Place[]; other: PlaceStat }
}
type View = "country" | "dhaka"

// OpenStreetMap's own tiles: free and keyless (CARTO's basemaps, used before, now answer "API key required"). The tiles are
// greyed a little (.kc-map-tiles) so the coloured districts stand out; OSM's policy needs the credit line below to stay.
const TILES = "https://tile.openstreetmap.org/{z}/{x}/{y}.png"
const ATTRIBUTION = '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors · Boundaries © <a href="https://www.geoboundaries.org">geoBoundaries</a> (CC BY 4.0)'
const TABLE = "grid-cols-[minmax(0,1.6fr)_repeat(6,minmax(0,1fr))]"

export default function OrderMapView() {
  const t = useT()
  const phone = usePhone()
  const [days, setDays] = useState<"7" | "30" | "90" | "365">("30")
  const [category, setCategory] = useState("")
  const [metric, setMetric] = useState<Metric>("orders")
  const [view, setView] = useState<View>("country")
  const [picked, setPicked] = useState<string | null>(null)

  const q = useQuery({
    queryKey: ["kc-order-map", days, category],
    queryFn: () => sdk.client.fetch<Report>("/admin/kc/order-map", { query: { days, ...(category ? { category } : {}) } }),
  })
  const data = q.data
  const places = view === "dhaka" ? data?.dhaka.thanas || [] : data?.districts || []
  const byName = useMemo(() => new Map(places.map((p) => [p.name, p])), [places])
  const steps = useMemo(() => stepsFor(metric, places.map((p) => valueOf(p, metric)).filter((v): v is number => v !== null)), [places, metric])
  const chosen = picked ? byName.get(picked) : undefined

  const METRICS: { key: Metric; label: string }[] = [
    { key: "orders", label: t("Orders", "অর্ডার") },
    { key: "sales", label: t("Sales", "বিক্রি") },
    { key: "cancel_rate", label: t("Cancelled %", "বাতিল %") },
    { key: "return_rate", label: t("Returned %", "ফেরত %") },
    { key: "average", label: t("Average order", "গড় অর্ডার") },
  ]
  const show = (m: Metric, v: number) => (m === "sales" || m === "average" ? taka(v) : isRate(m) ? `${v}%` : String(v))

  const onFeature = (feature: any, layer: any) => {
    const name = feature.properties.name as string
    const s = byName.get(name)
    const v = valueOf(s, metric)
    const line = v === null ? (s?.orders ? t("Too few orders to judge", "বিচার করার মতো অর্ডার নেই") : t("No orders", "কোনো অর্ডার নেই")) : `${METRICS.find((x) => x.key === metric)!.label}: ${show(metric, v)}`
    layer.bindTooltip(`<strong>${name}</strong><br/>${line}${s?.orders && metric !== "orders" ? `<br/>${t(`${s.orders} orders`, `${s.orders}টি অর্ডার`)}` : ""}`, { sticky: true })
    layer.on({
      click: () => setPicked(name),
      mouseover: () => layer.setStyle({ weight: 2.5, color: "#0E281A" }),
      mouseout: () => layer.setStyle({ weight: name === picked ? 2.5 : 0.8, color: name === picked ? "#0E281A" : "#ffffff" }),
    })
  }
  const styleOf = (feature: any) => {
    const name = feature.properties.name as string
    const on = name === picked
    return { fillColor: colourOf(valueOf(byName.get(name), metric), metric, steps), fillOpacity: 0.85, color: on ? "#0E281A" : "#ffffff", weight: on ? 2.5 : 0.8 }
  }

  const ranked = [...places].sort((a, b) => (valueOf(b, metric) ?? -1) - (valueOf(a, metric) ?? -1))
  const total = view === "dhaka" ? data?.dhaka.inside : data?.total

  return (
    <>
      <Hero icon={<MapPin />} title={t("Order map", "অর্ডার ম্যাপ")} hint={t("Where website orders come from, and where they are cancelled or come back. Counter sales have no address and are not on the map.", "ওয়েবসাইটের অর্ডার কোথা থেকে আসে, আর কোথায় বাতিল বা ফেরত হয়। কাউন্টার বিক্রির ঠিকানা নেই, তাই ম্যাপে নেই।")} />

      <div className="flex flex-wrap items-center gap-2 px-6 pb-4">
        <Pills label={t("Period", "সময়")} value={days} onChange={(d) => setDays(d)} tabs={[
          { key: "7", label: t("7 days", "৭ দিন") }, { key: "30", label: t("30 days", "৩০ দিন") }, { key: "90", label: t("90 days", "৯০ দিন") }, { key: "365", label: t("1 year", "১ বছর") },
        ]} />
        <Pick label={t("All categories", "সব ক্যাটাগরি")} value={category} onChange={setCategory} options={(data?.categories || []).map((c) => ({ value: c.id, label: c.name }))} />
        <div className="ml-auto">
          <Pills label={t("Map", "ম্যাপ")} value={view} onChange={(v) => { setView(v); setPicked(null) }} tabs={[
            { key: "country", label: t("Bangladesh", "বাংলাদেশ") }, { key: "dhaka", label: t("Dhaka city", "ঢাকা সিটি") },
          ]} />
        </div>
      </div>

      {q.isLoading ? <div className="p-6"><RowsSkeleton /></div> : q.isError || !data ? <LoadError what={t("the order map", "অর্ডার ম্যাপ")} onRetry={() => q.refetch()} /> : (<>
        <div className="grid grid-cols-2 gap-3 px-6 md:grid-cols-4">
          <StatCard tone="blue" icon={<ShoppingCart />} label={view === "dhaka" ? t("Orders in Dhaka city", "ঢাকা সিটিতে অর্ডার") : t("Orders", "অর্ডার")} value={total?.orders ?? 0} hint={t(`${total?.kept ?? 0} stayed`, `${total?.kept ?? 0}টি টিকেছে`)} />
          <StatCard tone="green" icon={<CurrencyDollar />} valueClass="max-md:!text-2xl" label={t("Sales", "বিক্রি")} value={taka(total?.sales ?? 0)} hint={total?.average ? t(`about ${taka(total.average)} an order`, `অর্ডারপ্রতি প্রায় ${taka(total.average)}`) : undefined} />
          <StatCard tone="orange" icon={<XCircle />} label={t("Cancelled before shipping", "পাঠানোর আগে বাতিল")} value={`${total?.cancel_rate ?? 0}%`} hint={t(`${total?.cancelled ?? 0} orders`, `${total?.cancelled ?? 0}টি অর্ডার`)} />
          <StatCard tone="red" icon={<ArrowUturnLeft />} label={t("Returned by the courier", "কুরিয়ার থেকে ফেরত")} value={`${total?.return_rate ?? 0}%`} hint={t(`${total?.returned ?? 0} of ${(total?.delivered ?? 0) + (total?.returned ?? 0)} parcels that ended`, `শেষ হওয়া ${(total?.delivered ?? 0) + (total?.returned ?? 0)}টির ${total?.returned ?? 0}টি`)} />
        </div>

        <div className="flex flex-wrap items-center gap-2 px-6 pb-3 pt-6">
          <Text size="small" weight="plus" className="mr-1">{t("Colour the map by", "ম্যাপের রং")}</Text>
          <Pills label={t("Colour the map by", "ম্যাপের রং")} value={metric} onChange={setMetric} tabs={METRICS} scroll />
        </div>

        <div className="grid gap-4 px-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="relative overflow-hidden rounded-2xl border border-ui-border-base">
            <style>{".kc-map-tiles{filter:grayscale(.75) brightness(1.06) contrast(.9)}"}</style>
            <div className="h-[420px] md:h-[560px]">
              <MapContainer key={`${view}-${phone}`} center={view === "dhaka" ? [23.78, 90.41] : [23.75, 90.3]} zoom={(view === "dhaka" ? 11 : 7) - (phone ? 1 : 0)} minZoom={6} scrollWheelZoom={false} style={{ height: "100%", width: "100%" }}>
                <TileLayer url={TILES} attribution={ATTRIBUTION} maxZoom={18} className="kc-map-tiles" />
                <GeoJSON key={`${view}-${metric}-${days}-${category}-${picked}`} data={(view === "dhaka" ? thanaShapes : districtShapes) as any} style={styleOf} onEachFeature={onFeature} />
              </MapContainer>
            </div>
            <Legend metric={metric} steps={steps} show={show} />
          </div>

          {/* a div, not <aside>: keencares.css paints any block holding an <aside> as the sidebar */}
          <div className="rounded-2xl border border-ui-border-base p-4">
            {chosen ? <PlacePanel place={chosen} onClose={() => setPicked(null)} /> : picked ? (
              <div><Text weight="plus">{picked}</Text><Text size="small" className="mt-1 text-ui-fg-muted">{t("No orders from here in this period.", "এই সময়ে এখান থেকে কোনো অর্ডার নেই।")}</Text></div>
            ) : (
              <div className="flex flex-col gap-2">
                <Text weight="plus">{t("Tap a place on the map", "ম্যাপে একটি জায়গায় চাপুন")}</Text>
                <Text size="small" className="text-ui-fg-subtle">{t("Its orders, cancellations, returns and best sellers show here. The table under the map lists every place.", "এর অর্ডার, বাতিল, ফেরত আর সবচেয়ে বেশি বিক্রি হওয়া পণ্য এখানে দেখাবে। ম্যাপের নিচের তালিকায় সব জায়গা আছে।")}</Text>
                {view === "country" && data.unknown.orders > 0 && <Text size="xsmall" className="text-ui-fg-muted">{t(`${data.unknown.orders} orders have no district on their address and are not on the map.`, `${data.unknown.orders}টি অর্ডারের ঠিকানায় জেলা নেই, তাই ম্যাপে নেই।`)}</Text>}
                {view === "dhaka" && data.dhaka.other.orders > 0 && <Text size="xsmall" className="text-ui-fg-muted">{t(`${data.dhaka.other.orders} Dhaka city orders name an area the map does not know (or none) and are not on it.`, `ঢাকা সিটির ${data.dhaka.other.orders}টি অর্ডারের এলাকা ম্যাপে চেনা যায়নি, তাই ম্যাপে নেই।`)}</Text>}
              </div>
            )}
          </div>
        </div>

        <SectionTitle tone="blue" icon={<Buildings />} title={view === "dhaka" ? t("Dhaka city areas", "ঢাকা সিটির এলাকা") : t("Districts", "জেলা")} hint={t(`Sorted by ${METRICS.find((m) => m.key === metric)!.label.toLowerCase()}. Rates need at least ${MIN_ORDERS} orders.`, `${METRICS.find((m) => m.key === metric)!.label} অনুযায়ী সাজানো। হার দেখাতে অন্তত ${MIN_ORDERS}টি অর্ডার লাগে।`)} />
        {!ranked.length ? <Empty title={t("No orders in this period", "এই সময়ে কোনো অর্ডার নেই")} /> : (<>
          <HeadStrip cols={TABLE}><div>{t("Place", "জায়গা")}</div><div>{t("Orders", "অর্ডার")}</div><div>{t("Sales", "বিক্রি")}</div><div>{t("Cancelled", "বাতিল")}</div><div>{t("Returned", "ফেরত")}</div><div>{t("Delivered", "ডেলিভারি")}</div><div>{t("Average", "গড়")}</div></HeadStrip>
          <ul className="divide-y pb-4">{ranked.map((p) => (
            <li key={p.name}>
              <button type="button" onClick={() => setPicked(p.name)} className={`w-full px-6 py-3 text-left transition-colors hover:bg-ui-bg-base-hover md:py-2 ${p.name === picked ? "bg-ui-bg-highlight" : ""}`}>
                <div className="flex items-center justify-between gap-3 md:hidden">
                  <div className="min-w-0"><Text size="small" weight="plus" className="truncate">{p.name}</Text><Text size="xsmall" className="tabular-nums text-ui-fg-muted">{t(`${p.orders} orders · cancelled ${p.cancel_rate}% · returned ${p.return_rate}%`, `${p.orders}টি অর্ডার · বাতিল ${p.cancel_rate}% · ফেরত ${p.return_rate}%`)}</Text></div>
                  <Text weight="plus" className="shrink-0 tabular-nums">{taka(p.sales)}</Text>
                </div>
                <div className={`hidden items-center gap-4 md:grid ${TABLE}`}>
                  <span className="flex min-w-0 items-center gap-2"><span aria-hidden className="h-3 w-3 shrink-0 rounded-sm" style={{ background: colourOf(valueOf(p, metric), metric, steps) }} /><Text size="small" weight="plus" className="truncate">{p.name}</Text></span>
                  <Text size="small" className="tabular-nums">{p.orders}</Text>
                  <Text size="small" className="tabular-nums">{taka(p.sales)}</Text>
                  <Rate n={p.cancelled} pct={p.cancel_rate} ok={p.orders >= MIN_ORDERS} />
                  <Rate n={p.returned} pct={p.return_rate} ok={p.delivered + p.returned >= MIN_ORDERS} />
                  <Text size="small" className="tabular-nums">{p.delivered}</Text>
                  <Text size="small" className="tabular-nums text-ui-fg-subtle">{p.kept ? taka(p.average) : "—"}</Text>
                </div>
              </button>
            </li>
          ))}</ul>
        </>)}

        <div className="px-6 pb-6">
          <Callout tone="blue" icon={<MapPin />} title={t("How the places are found", "জায়গা কীভাবে চেনা হয়")}>
            <p>{t("The district is the one the customer picked at checkout. Inside Dhaka city the area they typed (for example \"Mirpur 10\" or \"ধানমন্ডি\") is matched to its thana by a list of common neighbourhood names; an area on a thana border can land in the one next door. \"Cancelled\" is cancelled before the parcel left; \"returned\" is a parcel the courier brought back, out of the parcels that were delivered or returned.", "জেলা হলো চেকআউটে ক্রেতা যেটি বেছে নিয়েছেন। ঢাকা সিটির ভেতরে ক্রেতার লেখা এলাকা (যেমন \"Mirpur 10\" বা \"ধানমন্ডি\") পরিচিত এলাকার নামের তালিকা দিয়ে থানার সঙ্গে মেলানো হয়; থানার সীমানার এলাকা পাশের থানায় পড়তে পারে। \"বাতিল\" মানে পার্সেল যাওয়ার আগেই বাতিল; \"ফেরত\" মানে কুরিয়ার যে পার্সেল ফেরত এনেছে, ডেলিভারি বা ফেরত হওয়া পার্সেলের মধ্যে।")}</p>
          </Callout>
        </div>
      </>)}
    </>
  )
}

function Rate({ n, pct, ok }: { n: number; pct: number; ok: boolean }) {
  if (!n) return <Text size="small" className="tabular-nums text-ui-fg-muted">0</Text>
  if (!ok) return <Text size="small" className="tabular-nums">{n}</Text>
  return <span className="flex items-center gap-1"><Text size="small" className="tabular-nums">{n}</Text><Badge size="xsmall" color={pct >= 30 ? "red" : pct >= 15 ? "orange" : "grey"}>{pct}%</Badge></span>
}

/** The colour key under the map: the five steps with their ranges, and grey for no data. */
function Legend({ metric, steps, show }: { metric: Metric; steps: number[]; show: (m: Metric, v: number) => string }) {
  const t = useT()
  const ramp = rampOf(metric)
  const label = (i: number) => (i === 0 ? `< ${show(metric, steps[0])}` : i === 4 ? `${show(metric, steps[3])}+` : `${show(metric, steps[i - 1])}–${show(metric, steps[i])}`)
  const flat = !isRate(metric) && !steps[3]
  return (
    <div className="pointer-events-none absolute bottom-6 left-3 z-[500] rounded-xl bg-white/95 px-3 py-2 text-[11px] leading-4 text-[#0E281A] shadow-elevation-card-rest">
      {!flat && ramp.map((c, i) => <div key={c} className="flex items-center gap-2"><span className="h-3 w-4 rounded-sm" style={{ background: c }} />{label(i)}</div>)}
      <div className="flex items-center gap-2"><span className="h-3 w-4 rounded-sm" style={{ background: EMPTY }} />{isRate(metric) || metric === "average" ? t("No orders / too few", "অর্ডার নেই / খুব কম") : t("No orders", "অর্ডার নেই")}</div>
    </div>
  )
}

function PlacePanel({ place: p, onClose }: { place: Place; onClose: () => void }) {
  const t = useT()
  const row = (label: string, value: string, note?: string) => (
    <div className="flex items-baseline justify-between gap-3 py-1"><Text size="small" className="text-ui-fg-subtle">{label}</Text><Text size="small" weight="plus" className="tabular-nums">{value}{note && <span className="ml-1 font-normal text-ui-fg-muted">{note}</span>}</Text></div>
  )
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <Text weight="plus" className="text-lg">{p.name}</Text>
        <button type="button" onClick={onClose} className="rounded-md px-2 py-1 text-ui-fg-muted hover:bg-ui-bg-base-hover" aria-label={t("Close", "বন্ধ")}>✕</button>
      </div>
      <div className="divide-y">
        {row(t("Orders", "অর্ডার"), String(p.orders), t(`${p.open} on the way`, `${p.open}টি পথে`))}
        {row(t("Sales", "বিক্রি"), taka(p.sales))}
        {row(t("Average order", "গড় অর্ডার"), p.kept ? taka(p.average) : "—")}
        {row(t("Delivered", "ডেলিভারি হয়েছে"), String(p.delivered), `${p.delivered_rate}%`)}
        {row(t("Cancelled before shipping", "পাঠানোর আগে বাতিল"), String(p.cancelled), p.orders >= MIN_ORDERS ? `${p.cancel_rate}%` : undefined)}
        {row(t("Returned by the courier", "কুরিয়ার থেকে ফেরত"), String(p.returned), p.delivered + p.returned >= MIN_ORDERS ? `${p.return_rate}%` : undefined)}
        {row(t("Cash on delivery / prepaid", "ক্যাশ অন ডেলিভারি / আগে পেমেন্ট"), `${p.cod} / ${p.prepaid}`)}
      </div>
      {p.top_categories.length > 0 && (
        <div><Text size="xsmall" weight="plus" className="uppercase text-ui-fg-muted">{t("What they order", "কী অর্ডার করেন")}</Text>
          <ul className="mt-1">{p.top_categories.map((c) => <li key={c.name} className="flex justify-between py-0.5"><Text size="small">{c.name}</Text><Text size="small" className="tabular-nums text-ui-fg-muted">{t(`${c.count} orders`, `${c.count}টি`)}</Text></li>)}</ul>
        </div>
      )}
      {p.top_products.length > 0 && (
        <div><Text size="xsmall" weight="plus" className="uppercase text-ui-fg-muted">{t("Best sellers here", "এখানে বেশি বিক্রি")}</Text>
          <ul className="mt-1">{p.top_products.map((x) => <li key={x.title} className="flex justify-between gap-2 py-0.5"><Text size="small" className="truncate">{x.title}</Text><Text size="small" className="shrink-0 tabular-nums text-ui-fg-muted">× {x.quantity}</Text></li>)}</ul>
        </div>
      )}
    </div>
  )
}
