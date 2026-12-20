import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ArrowLeft, ArrowUpRightOnBox, BuildingStorefront, ChartBar, ChevronRight, Clock, CogSixTooth, ComputerDesktop, Key as KeyIcon, DocumentText, GlobeEurope, Phone, Photo, Receipt, ReceiptPercent, Share, ShieldCheck, Tag, TruckFast, Users, Window } from "@medusajs/icons"
import { Button, Container, Heading, Text } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { useEffect, useRef } from "react"
import type { ReactNode } from "react"
import { Link, useLocation, useSearchParams } from "react-router-dom"
import { usePhone } from "../../components/kc"
import { useUnsaved } from "../../lib/drafts"
import CustomerPassword from "../../components/settings/customer-password"
import DeliveryFees, { money, useDelivery } from "../../components/settings/delivery"
import DisplaySettings from "../../components/settings/display"
import ProductPageSettings from "../../components/settings/product-page"
import ReceiptSettings, { useReceipt } from "../../components/settings/receipt"
import TillComputers, { useTillComputers } from "../../components/settings/till-computers"
import ShopDetails, { useShopDetails, type DetailGroup } from "../../components/settings/shop-details"
import ShopLanguage from "../../components/settings/shop-language"
import ShopRules from "../../components/settings/shop-rules"
import StaffSettings, { useStaff } from "../../components/settings/staff"
import TrackingSettings, { useTracking } from "../../components/settings/tracking"
import { Hero, IconChip, type Tone } from "../../components/visual"
import { useLang, useT } from "../../lib/lang"
import { sdk } from "../../lib/sdk"

type Key = "staff" | "customer" | "delivery" | "contact" | "hours" | "social" | "words" | "window" | "product" | "rules" | "language" | "tracking" | "receipt" | "devices"
type Row = { key: Key; icon: ReactNode; tone: Tone; title: string; now: string; see?: string; body: ReactNode }

/**
 * One place for the settings the owner changes: delivery charge, phone, hours, social links and the rest. The first screen lists
 * them with what each says now; a tap opens just that one. The open one is in the address (?s=delivery), so Back works.
 */
const ShopSettings = () => {
  const t = useT()
  const lang = useLang()
  const phone = usePhone()
  const location = useLocation()
  const [params, setParams] = useSearchParams()
  const delivery = useDelivery()
  const details = useShopDetails()
  const staff = useStaff()
  const display = useQuery({ queryKey: ["kc-display"], queryFn: () => sdk.client.fetch<{ display: { discount_pill: boolean; photo_mark?: boolean } }>("/admin/kc/display") })
  const rules = useQuery({ queryKey: ["kc-rules"], queryFn: () => sdk.client.fetch<{ rules: { cashier_discount_max: number | null; owner_phone: string } }>("/admin/kc/rules") })
  const tracking = useTracking()
  const receipt = useReceipt()
  const devices = useTillComputers()
  const devicesOn = devices.data?.devices.filter((d) => d.on).length ?? 0
  const top = useRef<HTMLDivElement>(null)
  const unsaved = useUnsaved()

  // what a row says now: the owner's own words, else that the shop's built-in ones are still showing
  const typed = (...keys: string[]) => {
    if (!details.data) return "…"
    const found = keys.map((k) => details.data!.shop_details[k]).filter(Boolean)
    return found.length ? found.join(" · ") : t("The shop's own is showing", "আগের তথ্যই চলছে")
  }
  const d = delivery.data?.delivery
  const r = rules.data?.rules
  const socials = details.data ? [["facebook", "Facebook"], ["instagram", "Instagram"], ["youtube", "YouTube"], ["tiktok", "TikTok"]].filter(([k]) => details.data!.shop_details[k]).map(([, n]) => n).join(", ") : ""
  const group = (g: DetailGroup) => <ShopDetails key={g} group={g} />

  const main: Row[] = [
    { key: "delivery", icon: <TruckFast />, tone: "green", title: t("Delivery charge", "ডেলিভারি চার্জ"), see: "/delivery", body: <DeliveryFees />,
      now: d ? `${t("Dhaka", "ঢাকা")} ${money(d.inside_fee)} · ${t("outside", "বাইরে")} ${money(d.outside_fee)} · ${d.free_over ? t(`free from ${money(d.free_over)}`, `${money(d.free_over)} থেকে ফ্রি`) : t("no free delivery", "ফ্রি ডেলিভারি নেই")}` : "…" },
    { key: "contact", icon: <Phone />, tone: "blue", title: t("Phone, WhatsApp, e-mail", "ফোন, WhatsApp, ই-মেইল"), see: "/contact", body: group("contact"), now: typed("phone", "whatsapp", "email") },
    { key: "social", icon: <Share />, tone: "purple", title: t("Social media", "সোশ্যাল মিডিয়া"), see: "/", body: group("social"), now: details.data ? socials || t("The shop's own is showing", "আগের তথ্যই চলছে") : "…" },
    { key: "hours", icon: <Clock />, tone: "orange", title: t("Opening hours", "খোলার সময়"), see: "/contact", body: group("hours"), now: typed(lang === "bn" ? "hours_bn" : "hours_en") },
    { key: "words", icon: <DocumentText />, tone: "grey", title: t("Words at the bottom of the shop", "দোকানের নিচের লেখা"), see: "/", body: group("words"), now: typed(lang === "bn" ? "tagline_bn" : "tagline_en") },
  ]
  const more: Row[] = [
    { key: "window", icon: <Photo />, tone: "blue", title: t("Banner picture, logo on photos, % sticker", "ব্যানারের ছবি, ছবিতে লোগো, % স্টিকার"), see: "/", body: <DisplaySettings />,
      now: display.data
        ? `${display.data.display.photo_mark !== false ? t("Logo on photos", "ছবিতে লোগো") : t("No logo on photos", "ছবিতে লোগো নেই")} · ${display.data.display.discount_pill ? t('"% off" sticker on', '"% ছাড়" স্টিকার চালু') : t('"% off" sticker off', '"% ছাড়" স্টিকার বন্ধ')}`
        : "…" },
    { key: "product", icon: <Window />, tone: "green", title: t("Words on every product page", "প্রতিটি প্রোডাক্ট পেজের লেখা"), see: "/store", body: <ProductPageSettings />, now: t("Promise line, comparison, help block, packs", "প্রতিশ্রুতি, তুলনা, সাহায্য, প্যাক") },
    { key: "receipt", icon: <Receipt />, tone: "grey", title: t("Till receipt", "কাউন্টারের রসিদ"), body: <ReceiptSettings />,
      now: receipt.data ? `${receipt.data.receipt.paper} mm · ${receipt.data.receipt.thanks_en || receipt.data.receipt.thanks_bn || t("standard thank-you line", "আগের ধন্যবাদের লাইন")}` : "…" },
    { key: "devices", icon: <ComputerDesktop />, tone: "blue", title: t("Till computers", "কাউন্টারের কম্পিউটার"), body: <TillComputers />,
      now: devices.data ? (devices.data.devices.length ? t(`${devicesOn} on, ${devices.data.devices.length - devicesOn} off`, `${devicesOn}টি চালু, ${devices.data.devices.length - devicesOn}টি বন্ধ`) : t("None yet: open the desktop app on the counter PC", "এখনো নেই: কাউন্টারের কম্পিউটারে ডেস্কটপ অ্যাপ খুলুন")) : "…" },
    { key: "rules", icon: <ShieldCheck />, tone: "orange", title: t("Cashier discount and daily SMS", "ক্যাশিয়ারের ছাড় ও রোজকার SMS"), body: <ShopRules />,
      now: r ? `${r.cashier_discount_max === null ? t("No discount limit", "ছাড়ের সীমা নেই") : t(`Cashier up to ${r.cashier_discount_max}%`, `ক্যাশিয়ার সর্বোচ্চ ${r.cashier_discount_max}%`)} · ${r.owner_phone || t("no SMS number", "SMS নম্বর নেই")}` : "…" },
    { key: "tracking", icon: <ChartBar />, tone: "green", title: t("Ads and analytics tags", "অ্যাড ও অ্যানালিটিক্স ট্যাগ"), body: <TrackingSettings />,
      now: tracking.data
        ? [tracking.data.tracking.gtm && "Tag Manager", tracking.data.tracking.ga4 && "GA4", tracking.data.tracking.pixel && (tracking.data.tracking.capi_token !== "none" ? "Meta + server" : "Meta Pixel"), tracking.data.tracking.ads && "Google Ads", tracking.data.tracking.clarity && "Clarity"].filter(Boolean).join(" · ") || t("Nothing connected yet", "এখনও কিছু যুক্ত নেই")
        : "…" },
    { key: "language", icon: <GlobeEurope />, tone: "purple", title: t("Language of these screens", "অ্যাডমিনের ভাষা"), body: <ShopLanguage />, now: lang === "bn" ? "বাংলা" : "English" },
  ]
  const people: Row[] = [
    { key: "staff", icon: <Users />, tone: "blue", title: t("Staff and cashiers", "কর্মচারী ও ক্যাশিয়ার"), body: <StaffSettings />,
      now: staff.data ? t(`${staff.data.staff.length} can sign in, ${staff.data.staff.filter((x) => x.role === "cashier").length} cashier`, `${staff.data.staff.length} জন লগইন করতে পারে, ক্যাশিয়ার ${staff.data.staff.filter((x) => x.role === "cashier").length} জন`) : "…" },
    { key: "customer", icon: <KeyIcon />, tone: "red", title: t("A customer forgot their password", "ক্রেতা পাসওয়ার্ড ভুলে গেছেন"), body: <CustomerPassword />, now: t("Find the account, give a new password", "অ্যাকাউন্ট খুঁজে নতুন পাসওয়ার্ড দিন") },
  ]
  const pages: [string, ReactNode, string][] = [
    ["/couriers", <TruckFast key="i" />, t("Courier settings", "কুরিয়ার সেটিংস")],
    ["/tax", <ReceiptPercent key="i" />, t("Tax", "ট্যাক্স")],
    ["/shop-categories", <Tag key="i" />, t("Categories", "ক্যাটাগরি")],
    ["/banners", <Photo key="i" />, t("Banners", "ব্যানার")],
    ["/popups", <Window key="i" />, t("Popups", "পপআপ")],
    ["/discounts", <BuildingStorefront key="i" />, t("Discount codes", "ডিসকাউন্ট কোড")],
  ]

  const open = [...main, ...people, ...more].find((x) => x.key === params.get("s"))
  const openKey = open?.key
  const fromList = !!(location.state as { fromList?: boolean } | null)?.fromList
  // back to the list: the browser's Back when the list is behind us, so history does not pile up
  const back = () => (fromList ? history.back() : setParams({}, { replace: true }))

  // an opened setting starts at its top (the list may have been scrolled); the phone's app bar needs its height left free
  useEffect(() => { if (openKey) top.current?.scrollIntoView({ block: "start" }) }, [openKey])
  // on a phone an open setting is a step: the top bar's arrow closes it and the tab bar steps aside
  const title = open?.title
  useEffect(() => {
    if (!phone || !title) return
    const w = window as any
    w.__KC_BACK__ = back
    w.__KC_TITLE__ = title
    return () => { w.__KC_BACK__ = null; w.__KC_TITLE__ = null }
  }, [phone, title, fromList])

  const shopUrl = delivery.data?.shop_url
  if (open) {
    return (
      <div ref={top} className="flex scroll-mt-20 flex-col gap-3">
        {/* on a phone the app bar has the title and the back arrow, so this holds only the link to the shop */}
        <Container className={`flex flex-wrap items-center gap-3 px-6 py-4 max-md:py-2 ${open.see && shopUrl ? "" : "max-md:hidden"}`}>
          <Button type="button" size="small" variant="secondary" className="max-md:hidden" onClick={back}><ArrowLeft />{t("All settings", "সব সেটিং")}</Button>
          <Heading level="h1" className="min-w-0 flex-1 max-md:hidden">{open.title}</Heading>
          {open.see && shopUrl && (
            <a href={`${shopUrl}${open.see}`} target="_blank" rel="noreferrer" className="txt-compact-small-plus flex min-h-11 items-center gap-1.5 text-ui-fg-interactive">
              {t("See it on the shop", "দোকানে দেখুন")}<ArrowUpRightOnBox />
            </a>
          )}
        </Container>
        {open.body}
      </div>
    )
  }

  const list = (rows: Row[]) => (
    <div className="grid gap-2 px-4 pb-2 md:grid-cols-2 md:px-6">
      {rows.map((x) => (
        <button key={x.key} type="button" onClick={() => setParams({ s: x.key }, { state: { fromList: true } })}
          className="flex min-h-16 min-w-0 items-center gap-3 rounded-xl border border-ui-border-base bg-ui-bg-base p-3 text-left outline-hidden transition-colors hover:bg-ui-bg-base-hover focus-visible:shadow-borders-focus">
          <IconChip tone={x.tone}>{x.icon}</IconChip>
          <span className="min-w-0 flex-1">
            <span className="txt-compact-medium-plus block text-ui-fg-base">{x.title}</span>
            {unsaved(`password:${x.key}`)
              ? <span className="txt-compact-small-plus block truncate text-ui-tag-orange-text">{t("A new password is still open: tap to see it", "নতুন পাসওয়ার্ড খোলা আছে: চাপলে দেখবেন")}</span>
              : unsaved(x.key)
              ? <span className="txt-compact-small-plus block truncate text-ui-tag-orange-text">{t("Typed but not saved yet", "লেখা হয়েছে, সেভ হয়নি")}</span>
              : <span className="txt-small block truncate text-ui-fg-subtle">{x.now}</span>}
          </span>
          <ChevronRight className="shrink-0 text-ui-fg-muted" />
        </button>
      ))}
    </div>
  )

  return (
    <div>
      <Container className="p-0 pb-4">
        <Hero title={t("Shop settings", "দোকানের সেটিং")} icon={<CogSixTooth />} hint={t("Everything about the shop you may want to change. Tap one, change it, press Save.", "দোকানের যা যা বদলাতে হতে পারে, সব এখানে। একটায় চাপুন, বদলান, সেভ চাপুন।")} />
        {list(main)}
        <Text size="small" weight="plus" className="px-4 pb-2 pt-4 text-ui-fg-subtle md:px-6">{t("Customers and staff", "ক্রেতা ও কর্মচারী")}</Text>
        {list(people)}
        <Text size="small" weight="plus" className="px-4 pb-2 pt-4 text-ui-fg-subtle md:px-6">{t("Shop window and rules", "দোকান সাজানো ও নিয়ম")}</Text>
        {list(more)}
        <Text size="small" weight="plus" className="px-4 pb-2 pt-4 text-ui-fg-subtle md:px-6">{t("Settings on their own pages", "আলাদা পেজের সেটিং")}</Text>
        <div className="flex flex-wrap gap-2 px-4 md:px-6">
          {pages.map(([to, icon, label]) => (
            <Link key={to} to={to} className="txt-compact-small-plus flex min-h-11 items-center gap-2 rounded-full border border-ui-border-base bg-ui-bg-base px-4 text-ui-fg-base outline-hidden hover:bg-ui-bg-base-hover focus-visible:shadow-borders-focus">{icon}{label}</Link>
          ))}
        </div>
      </Container>
    </div>
  )
}

export const config = defineRouteConfig({ label: "Shop settings", icon: CogSixTooth })
export default ShopSettings
