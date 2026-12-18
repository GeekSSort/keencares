import { defineRouteConfig } from "@medusajs/admin-sdk"
import { RocketLaunch, Phone, Trash } from "@medusajs/icons"
import { Badge, Button, Container, Switch, Text, toast, usePrompt } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import AdLeads from "../../components/ad-leads"
import type { AdBlockForm, AdPic, AdQuoteForm } from "../../components/ad-page-extras"
import AdPageForm, { AdForm, AdPack, EMPTY_AD } from "../../components/ad-page-form"
import { useShopProducts } from "../../components/category-products"
import { Empty, LoadError, RowsSkeleton } from "../../components/kc"
import { Hero, StatCard } from "../../components/visual"
import { T, useT } from "../../lib/lang"
import { usePhoneStep } from "../../lib/phone-step"
import { sdk } from "../../lib/sdk"

type AdPage = {
  id: string; title: string; handle: string; subline: string | null; product_id: string; variant_id: string | null; image: string | null
  video_url: string | null; points: string[] | null; packs: AdPack[] | null; sections: string[] | null; lang: "bn" | "en"; active: boolean
  gallery: AdPic[] | null; blocks: AdBlockForm[] | null; testimonials: AdQuoteForm[] | null
  visits: number; orders: number; sales: number; unfinished: number
}

/** the shop's own address (set from STOREFRONT_URL by medusa-config.ts); empty on a laptop without it */
// The shop's address. The server sends it with the list (`shop_url`, read when the server runs); the address baked into the
// admin page (`__KC_SHOP_URL__`) is empty on the live stacks, because the admin is built before STOREFRONT_URL is known,
// so a link made from it alone pointed at the API address and "Copy link" copied only the path.
const shopUrl = (fromServer?: string) => String(fromServer || (window as any).__KC_SHOP_URL__ || "").replace(/\/$/, "")
const money = (n: number) => `৳${Math.round(n).toLocaleString("en-IN")}`

/**
 * Ad pages: one product on a page of its own, for Facebook and other ads, at /lp/<address>. No shop menu and no bag: the shopper reads,
 * chooses a pack and orders on the page (cash on delivery). The order lands on the Order desk like any website order. Numbers typed and
 * not ordered are listed under "Didn't finish" for a call.
 */
const AdPagesPage = () => {
  const t = useT()
  const qc = useQueryClient()
  const prompt = usePrompt()
  const [form, setForm] = useState<AdForm | null>(null)
  const [busy, setBusy] = useState(false)
  const [tab, setTab] = useState<"pages" | "leads">("pages")
  const close = () => setForm(null)
  usePhoneStep(!!form, form?.id ? t("Change the ad page", "অ্যাড পেজ বদলান") : t("New ad page", "নতুন অ্যাড পেজ"), close)

  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ["kc-ad-pages"], queryFn: () => sdk.client.fetch<{ ad_pages: AdPage[]; shop_url?: string }>("/admin/kc/ad-pages") })
  const pages = data?.ad_pages ?? []
  const unfinished = pages.reduce((s, p) => s + p.unfinished, 0)
  const { data: products } = useShopProducts()
  const thumb = (id: string) => products?.find((p) => p.id === id)?.thumbnail

  const done = (msg: string) => { toast.success(msg); qc.invalidateQueries({ queryKey: ["kc-ad-pages"] }) }
  const save = useMutation({
    mutationFn: (f: AdForm) => sdk.client.fetch<{ ad_page: AdPage }>(f.id ? `/admin/kc/ad-pages/${f.id}` : "/admin/kc/ad-pages", {
      method: "POST",
      body: {
        title: f.title.trim(), subline: f.subline, product_id: f.product_id, variant_id: f.variant_id || null, image: f.image || null, video_url: f.video_url || null,
        points: f.points.split("\n"), packs: f.packs.map((p) => ({ qty: p.qty, price: p.price ? Number(p.price) : null, label: p.label || null })),
        sections: f.sections, lang: f.lang, active: f.active, gallery: f.gallery,
        // an emptied block or testimonial is dropped by the server (lib/ad-pages.ts)
        blocks: f.blocks.map((b) => ({ ...b, title: b.title.trim(), text: b.text.trim() })),
        testimonials: f.testimonials.map((x) => ({ ...x, name: x.name.trim(), place: x.place.trim(), text: x.text.trim() })),
      },
    }),
    onSuccess: (r) => { done(t(`“${r.ad_page.title}” saved: /lp/${r.ad_page.handle}`, `“${r.ad_page.title}” সেভ হয়েছে: /lp/${r.ad_page.handle}`)); close() },
    onError: (e: any) => toast.error(t("Not saved", "সেভ হয়নি"), { description: String(e?.message || "") }),
  })
  const toggle = useMutation({
    mutationFn: (p: AdPage) => sdk.client.fetch(`/admin/kc/ad-pages/${p.id}`, { method: "POST", body: { active: !p.active } }),
    onSuccess: (_r, p) => done(p.active ? t(`“${p.title}” switched off`, `“${p.title}” বন্ধ করা হয়েছে`) : t(`“${p.title}” switched on`, `“${p.title}” চালু করা হয়েছে`)),
    onError: (e: any) => toast.error(e.message),
  })
  const remove = useMutation({
    mutationFn: (id: string) => sdk.client.fetch(`/admin/kc/ad-pages/${id}`, { method: "DELETE" }),
    onSuccess: () => done(t("Ad page deleted", "অ্যাড পেজ মুছে ফেলা হয়েছে")),
    onError: (e: any) => toast.error(e.message),
  })

  const open = (p?: AdPage) => {
    setForm(p ? {
      id: p.id, handle: p.handle, title: p.title, subline: p.subline ?? "", product_id: p.product_id, variant_id: p.variant_id ?? "", image: p.image ?? "",
      video_url: p.video_url ?? "", points: (p.points ?? []).join("\n"), lang: p.lang === "en" ? "en" : "bn", active: p.active,
      packs: (p.packs?.length ? p.packs : [{ qty: 1, price: null, label: null }]).map((x) => ({ qty: x.qty, price: x.price ? String(x.price) : "", label: x.label ?? "" })),
      sections: p.sections ?? ["how_to_use", "reviews", "faq"],
      gallery: p.gallery ?? [], blocks: p.blocks ?? [], testimonials: p.testimonials ?? [],
    } : { ...EMPTY_AD })
    window.scrollTo({ top: 0 })
  }
  const copy = async (link: string) => {
    try { await navigator.clipboard.writeText(link); toast.success(t("Link copied: paste it in the ad", "লিংক কপি হয়েছে: বিজ্ঞাপনে পেস্ট করুন")) } catch { toast.error(link) }
  }
  const missing = !form ? "" : !form.product_id ? t("Choose the product", "পণ্য বাছুন") : !form.title.trim() ? t("Write the headline", "শিরোনাম লিখুন") : ""

  return (
    <Container className="divide-y p-0">
      <Hero icon={<RocketLaunch />} title={t("Ad pages", "অ্যাড পেজ")} hint={t("A page of its own for one product, to put in a Facebook ad. No shop menu, no bag: the shopper reads, picks a pack and orders right there, cash on delivery. Orders come to the Order desk as usual.", "বিজ্ঞাপনের জন্য একটি পণ্যের আলাদা পেজ। দোকানের মেনু নেই, ব্যাগ নেই: ক্রেতা পড়ে, প্যাক বাছে আর সেখানেই অর্ডার করে, ক্যাশ অন ডেলিভারি। অর্ডার যথারীতি অর্ডার ডেস্কে আসে।")}>
        {!form && <Button onClick={() => open()}><T en="New ad page" bn="নতুন অ্যাড পেজ" /></Button>}
      </Hero>

      {form && (
        <div className="space-y-7 px-6 py-6 max-md:px-4">
          <AdPageForm form={form} setForm={(f) => setForm((x) => (x ? f(x) : x))} busy={busy} setBusy={setBusy} />
          <div className="flex flex-wrap items-center justify-end gap-3 border-t pt-4">
            {missing && <Text size="small" className="mr-auto text-ui-fg-muted">{missing}</Text>}
            <Button variant="secondary" onClick={close}><T en="Cancel" bn="বাতিল" /></Button>
            <Button disabled={!!missing || busy} isLoading={save.isPending} onClick={() => save.mutate(form)}>{form.id ? t("Save changes", "পরিবর্তন সেভ করুন") : t("Make the page", "পেজ তৈরি করুন")}</Button>
          </div>
        </div>
      )}

      {!form && (
        <>
          <div className="grid grid-cols-2 gap-3 px-6 pt-5 max-md:px-4" role="tablist">
            <StatCard tone="green" icon={<RocketLaunch />} label={t("Pages", "পেজ")} value={pages.length} active={tab === "pages"} onClick={() => setTab("pages")} />
            <StatCard tone={unfinished ? "orange" : "grey"} icon={<Phone />} label={t("Didn't finish", "অর্ডার শেষ করেননি")} value={unfinished} hint={unfinished ? t("Call them", "কল করুন") : undefined} active={tab === "leads"} onClick={() => setTab("leads")} />
          </div>
          {tab === "leads" ? <AdLeads /> : (
            <div className="space-y-2 px-6 py-5 max-md:px-4">
              {isError && <LoadError what={t("the ad pages", "অ্যাড পেজ")} onRetry={() => refetch()} />}
              {isLoading && <RowsSkeleton rows={3} />}
              {!isLoading && !isError && !pages.length && (
                <Empty title={t("No ad pages yet", "এখনো কোনো অ্যাড পেজ নেই")} hint={t("Choose a product, write the ad's headline, done. Copy the link into the ad.", "একটি পণ্য বাছুন, বিজ্ঞাপনের শিরোনাম লিখুন, ব্যাস। লিংকটি বিজ্ঞাপনে দিন।")}>
                  <Button onClick={() => open()}><T en="New ad page" bn="নতুন অ্যাড পেজ" /></Button>
                </Empty>
              )}
              {pages.map((p) => {
                const link = `${shopUrl(data?.shop_url)}/lp/${p.handle}`
                const pic = p.image || thumb(p.product_id)
                const rate = p.visits ? Math.round((p.orders / p.visits) * 1000) / 10 : 0
                return (
                  <div key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border border-ui-border-base p-3">
                    <button type="button" onClick={() => open(p)} className="shrink-0 rounded-md outline-hidden focus-visible:shadow-borders-focus" aria-label={`${t("Change", "বদলান")} ${p.title}`}>
                      {pic ? <img src={pic} alt="" className="h-16 w-16 rounded-md border border-ui-border-base bg-ui-bg-subtle object-contain" /> : <span className="block h-16 w-16 rounded-md bg-ui-bg-subtle" />}
                    </button>
                    <div className="min-w-0 flex-1 space-y-1">
                      <Text size="small" weight="plus" className="line-clamp-2">{p.title}</Text>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge size="2xsmall" color={p.active ? "green" : "grey"}>{p.active ? t("Live", "চালু") : t("Switched off", "বন্ধ")}</Badge>
                        <a href={link} target="_blank" rel="noreferrer" className="text-[12px] font-medium text-ui-fg-interactive hover:underline">/lp/{p.handle} ↗</a>
                        <button type="button" onClick={() => copy(link)} className="text-[12px] font-medium text-ui-fg-subtle hover:text-ui-fg-base">{t("Copy link", "লিংক কপি")}</button>
                      </div>
                      <Text size="xsmall" className="text-ui-fg-subtle">
                        {[t(`${p.visits} ${p.visits === 1 ? "visit" : "visits"}`, `${p.visits} ভিজিট`), t(`${p.orders} ${p.orders === 1 ? "order" : "orders"}`, `${p.orders} অর্ডার`), p.visits ? t(`${rate}% ordered`, `${rate}% অর্ডার করেছে`) : "", p.sales ? money(p.sales) : "", p.unfinished ? t(`${p.unfinished} didn't finish`, `${p.unfinished} জন শেষ করেননি`) : ""].filter(Boolean).join(" · ")}
                      </Text>
                    </div>
                    <div className="flex shrink-0 items-center gap-2 max-md:w-full max-md:justify-between">
                      <div className="flex items-center gap-2">
                        <Switch checked={p.active} onCheckedChange={() => toggle.mutate(p)} aria-label={`${p.title}: ${t("switched on", "চালু")}`} />
                        <Text size="small" className="text-ui-fg-subtle">{p.active ? t("On", "চালু") : t("Off", "বন্ধ")}</Text>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button size="small" variant="secondary" onClick={() => open(p)}>{t("Change", "বদলান")}</Button>
                        <Button size="small" variant="transparent" className="h-8 w-8 p-0" aria-label={`${t("Delete", "মুছুন")} ${p.title}`} onClick={async () => {
                          if (await prompt({ title: t("Delete this ad page?", "এই অ্যাড পেজ মুছবেন?"), description: t("An ad still pointing at it will show “Page not found”. Switch it off instead to keep the figures. Its orders are not touched.", "যে বিজ্ঞাপন এখনো এটিতে যায় সেখানে “পেজ পাওয়া যায়নি” দেখাবে। হিসাব রাখতে চাইলে মুছে না দিয়ে বন্ধ করুন। অর্ডারগুলো থাকবে।"), confirmText: t("Delete", "মুছুন") })) remove.mutate(p.id)
                        }}><Trash /></Button>
                      </div>
                    </div>
                  </div>
                )
              })}
              {pages.length > 0 && <Text size="xsmall" className="block pt-1 text-ui-fg-muted">{t("Orders and sales: the last 90 days, cancelled orders left out.", "অর্ডার ও বিক্রি: গত ৯০ দিন, বাতিল অর্ডার বাদে।")}</Text>}
            </div>
          )}
        </>
      )}
    </Container>
  )
}

export const config = defineRouteConfig({ label: "Ad pages", icon: RocketLaunch })
export default AdPagesPage
