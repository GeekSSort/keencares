import { listCategories } from "@lib/data/categories"
import { getFreeDeliveryOver } from "@lib/data/kc"
import { getT } from "@lib/i18n/server"
import { SITE } from "@lib/site"
import { themeFor } from "@lib/util/category-theme"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Icon } from "@modules/common/icons/kc-icons"
import StaffLink from "@modules/layout/components/app-shell/staff-link"

export default async function Footer() {
  const tr = await getT()
  const freeOver = await getFreeDeliveryOver()
  const HELP = [
    { href: "/track", label: tr("Track your order", "অর্ডার ট্র্যাক করুন") },
    { href: "/faq", label: tr("FAQ", "সাধারণ প্রশ্ন") },
    { href: "/delivery", label: tr("Delivery information", "ডেলিভারি তথ্য") },
    { href: "/returns", label: tr("Return & refund", "রিটার্ন ও রিফান্ড") },
    { href: "/contact", label: tr("Contact us", "যোগাযোগ") },
  ]
  const COMPANY = [
    { href: "/about", label: tr("About us", "আমাদের সম্পর্কে") },
    { href: "/bundles", label: tr("Bundles & offers", "কম্বো অফার") },
    { href: "/blog", label: tr("Blog", "ব্লগ") },
    { href: "/privacy", label: tr("Privacy policy", "প্রাইভেসি পলিসি") },
    { href: "/terms", label: tr("Terms & conditions", "শর্তাবলি") },
  ]
  const categories = await listCategories({ fields: "id,name,handle,rank,parent_category_id" })
    .then((cats) => cats.filter((c) => !c.parent_category_id).sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0)))
    .catch(() => [])
  const licences = [
    SITE.tradeLicense && `${tr("Trade licence", "ট্রেড লাইসেন্স")}: ${SITE.tradeLicense}`,
    SITE.bin && `BIN: ${SITE.bin}`,
    SITE.dbid && `DBID: ${SITE.dbid}`,
  ].filter(Boolean)

  const contact = [
    { icon: "phone" as const, label: tr("Call us", "কল করুন"), value: SITE.phoneDisplay, sub: tr(SITE.hours, SITE.hoursBn), href: `tel:${SITE.phone}`, bg: "bg-blk-lime" },
    ...(SITE.whatsapp ? [{ icon: "chat" as const, label: "WhatsApp", value: tr("Chat with us", "মেসেজ দিন"), sub: tr("Replies within the day", "দিনের মধ্যেই উত্তর পাবেন"), href: `https://wa.me/${SITE.whatsapp}`, bg: "bg-[#25D366]" }] : []),
    { icon: "mail" as const, email: true, label: tr("Email", "ইমেইল"), value: SITE.email, sub: tr("We reply within 24 hours", "24 ঘণ্টার মধ্যে উত্তর দিই"), href: `mailto:${SITE.email}`, bg: "bg-blk-green text-white" },
    { icon: "pin" as const, label: tr("Visit our shop", "দোকানে আসুন"), value: tr("Azimpur, Dhaka", "আজিমপুর, ঢাকা"), sub: SITE.address, href: SITE.mapUrl, bg: "bg-blk-ink text-white" },
  ]

  const rest = contact.filter((c) => !("email" in c))
  const restCount = rest.length
  const lastOfRest = contact.indexOf(rest[rest.length - 1])

  return (
    // Figma "KeenCares — Home", frame Footer: contact cards, brand / shop / help / company columns, payments and delivery, the wordmark
    <footer className="flex min-h-[calc(100dvh-var(--kc-head))] flex-col overflow-hidden bg-blk-page text-blk-ink">
      {/* a thin rule as wide as the content column (not the whole screen) */}
      <div className="content-container"><div className="border-t border-blk-ink/15" /></div>
      {/* contact cards */}
      <div className="content-container w-full pt-6 small:pt-5">
        <ul className={`grid grid-cols-2 ${contact.length === 4 ? "max-small:grid-cols-4" : "max-small:grid-cols-3"} max-small:gap-2 gap-2.5 small:gap-3 ${contact.length === 4 ? "small:grid-cols-4" : "small:grid-cols-3"}`}>
          {contact.map((c, i) => (
            // phones: the long e-mail address gets its own full-width row; the rest pair up (an odd one out spans both columns)
            <li key={c.label} className={`small:order-none small:col-span-1 max-small:!col-span-1 max-small:!order-none ${"email" in c ? "order-last col-span-2" : i === lastOfRest && restCount % 2 === 1 ? "col-span-2" : ""}`}>
              <a
                href={c.href}
                target={c.href.startsWith("http") ? "_blank" : undefined}
                rel={c.href.startsWith("http") ? "noreferrer" : undefined}
                className="group flex h-full flex-col items-start gap-2 max-small:!flex-col max-small:!items-center max-small:!justify-center max-small:!gap-1 max-small:!p-2 max-small:!rounded-2xl max-small:text-center rounded-[20px] border-2 border-blk-ink bg-white p-3 text-blk-ink shadow-[3px_3px_0_rgb(var(--kc-shadow))] xsmall:flex-row xsmall:gap-3 xsmall:rounded-[24px] xsmall:p-4 small:p-3 xsmall:shadow-[4px_4px_0_rgb(var(--kc-shadow))] transition-transform duration-300 hover:-translate-y-1"
              >
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-blk-ink xsmall:h-11 xsmall:w-11 ${c.bg} transition-transform duration-300 group-hover:-rotate-12`}>
                  <Icon name={c.icon} size={20} />
                </span>
                <span className="min-w-0">
                  <span className="block text-[12px] font-black uppercase tracking-[0.12em] text-blk-leaf max-small:tracking-normal max-small:text-blk-ink max-small:normal-case max-small:font-bold">{c.label}</span>
                  <span className="block break-words text-[16px] font-black leading-tight xsmall:text-[16px] max-small:hidden">{c.value}</span>
                  <span className="mt-0.5 block text-[14px] leading-snug text-blk-ink/70 max-small:hidden small:truncate">{c.sub}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
        {/* phones: the number and hours under the tiles, since the tiles only carry the names */}
        <p className="mt-2.5 text-center text-[14px] text-blk-ink/70 small:hidden">{SITE.phoneDisplay} · {tr(SITE.hours, SITE.hoursBn)}</p>
      </div>

      <div className="content-container grid w-full grid-cols-1 gap-4 pt-5 small:grid-cols-12 small:gap-8 small:pt-4">
        <div className="small:col-span-4">
          <p className="kc-head text-balance text-[28px] max-small:hidden leading-[1] tracking-[-0.2px] text-blk-green small:text-[44px] small:leading-[48px]">{tr("Right product, right care", "সঠিক পণ্য, সঠিক যত্ন")}</p>
          <p className="mt-3 max-w-sm text-[16px] max-small:hidden small:mx-0 small:mt-2 small:max-w-[427px] small:text-[16px] font-medium leading-[26px]">
            {tr(
              "Original supplements, health care, beauty and baby care - imported, checked and delivered across Bangladesh with cash on delivery.",
              "অরিজিনাল সাপ্লিমেন্ট, হেলথকেয়ার, বিউটি ও বেবি কেয়ার পণ্য - ইমপোর্ট করা, যাচাই করা, সারা দেশে ক্যাশ অন ডেলিভারিতে।"
            )}
          </p>
          <div className="flex items-center gap-2 small:mt-3">
            <span className="mr-1 text-[14px] font-bold uppercase tracking-wide small:hidden">{tr("Follow us", "অনুসরণ করুন")}</span>
            <a href={SITE.facebook} target="_blank" rel="noreferrer" aria-label={tr("KeenCares on Facebook", "ফেসবুকে KeenCares")} className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-blk-ink/30 transition-colors hover:border-blk-ink hover:bg-blk-ink hover:text-white">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M14 8h3V4h-3c-2.8 0-4 1.8-4 4.5V11H7v4h3v9h4v-9h3l1-4h-4V8.5c0-.3.2-.5.5-.5z" /></svg>
            </a>
            <a href={SITE.instagram} target="_blank" rel="noreferrer" aria-label={tr("KeenCares on Instagram", "ইনস্টাগ্রামে KeenCares")} className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-blk-ink/30 transition-colors hover:border-blk-ink hover:bg-blk-ink hover:text-white">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" fill="currentColor" /></svg>
            </a>
          </div>
        </div>

        <div className="small:col-span-4">
          <p className="mb-2 text-[14px] font-bold uppercase tracking-wide small:mb-3">{tr("Shop", "কেনাকাটা")}</p>
          <ul className="flex flex-wrap gap-2 max-small:-mx-4 max-small:flex-nowrap max-small:overflow-x-auto max-small:px-4 max-small:no-scrollbar" data-testid="footer-categories">
            {categories.map((c) => {
              const t = themeFor(c.handle)
              return (
                <li key={c.id} className="max-small:shrink-0">
                  <LocalizedClientLink
                    href={`/categories/${c.handle}`}
                    className="inline-flex h-11 items-center gap-2 rounded-full bg-blk-paper px-3.5 small:h-9 text-[14px] font-semibold transition-colors hover:bg-blk-ink hover:text-white"
                    data-testid="category-link"
                  >
                    <span aria-hidden className="h-2.5 w-2.5 rounded-full ring-1 ring-blk-ink/30" style={{ background: t.bg === "#00873F" ? "#BDEB3B" : t.bg }} />
                    {c.name}
                  </LocalizedClientLink>
                </li>
              )
            })}
          </ul>
        </div>

        {/* phones: two fold-outs (one line each until tapped); computers keep the two open columns below */}
        <div className="grid gap-2 small:hidden">
          {[
            { title: tr("Help", "সাহায্য"), links: HELP },
            { title: "KeenCares", links: COMPANY },
          ].map((col) => (
            <details key={col.title} className="group rounded-2xl bg-blk-paper">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-4 text-[14px] font-bold uppercase tracking-wide [&::-webkit-details-marker]:hidden">
                {col.title}
                <span aria-hidden className="text-[20px] leading-none transition-transform duration-300 group-open:rotate-45">+</span>
              </summary>
              <ul className="flex flex-col px-4 pb-2 text-[16px] font-medium">
                {col.links.map((l) => (
                  <li key={l.href}><LocalizedClientLink href={l.href} className="flex min-h-11 items-center">{l.label}</LocalizedClientLink></li>
                ))}
              </ul>
            </details>
          ))}
        </div>

        <div className="hidden grid-cols-2 gap-6 small:col-span-4 small:grid">
          {[
            { title: tr("Help", "সাহায্য"), links: HELP },
            { title: "KeenCares", links: COMPANY },
          ].map((col) => (
            <div key={col.title}>
              <p className="mb-4 text-[14px] font-bold uppercase tracking-wide small:mb-2">{col.title}</p>
              <ul className="flex flex-col text-[16px] font-medium small:gap-1">
                {col.links.map((l) => (
                  <li key={l.href}>
                    <LocalizedClientLink href={l.href} className="flex min-h-11 items-center underline-offset-4 transition-colors hover:text-blk-leaf hover:underline small:min-h-7">{l.label}</LocalizedClientLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      {/* payments + delivery */}
      <div className="mt-4 small:mt-3">
      <div className="content-container"><div className="border-t border-blk-ink/15" /></div>
      <div className="content-container flex w-full flex-col gap-3 pt-4 small:flex-row small:items-center small:justify-between small:pt-3">
        <div className="flex flex-wrap items-center gap-2 max-small:grid max-small:grid-cols-5">
          <span className="mr-1 basis-full max-small:col-span-5 text-[14px] font-bold uppercase tracking-wide small:basis-auto">{tr("We accept", "পেমেন্ট")}</span>
          <span className="inline-flex h-9 items-center gap-1.5 rounded-lg border-2 border-blk-ink bg-blk-lime px-2 max-small:col-span-5 max-small:h-9 max-small:justify-center max-small:text-[14px] small:h-9 small:px-3 text-[12px] font-black text-blk-ink">
            <Icon name="cash" size={16} /> {tr("Cash on delivery", "ক্যাশ অন ডেলিভারি")}
          </span>
          {[
            ["bKash", "bkash"],
            ["Nagad", "nagad"],
            ["Rocket", "rocket"],
            ["Visa", "visa"],
            ["Mastercard", "mastercard"],
          ].map(([label, file]) => (
            // official brand marks (80x80 SVG tiles), served from /public/payments
            // eslint-disable-next-line @next/next/no-img-element
            <img key={file} src={`/payments/${file}.svg`} alt={label} width={44} height={44} loading="lazy" className="h-9 w-9 rounded-lg border-2 border-blk-ink bg-[#fff] object-contain max-small:h-9 max-small:w-full small:h-9 small:w-9" />
          ))}
        </div>
        {/* delivery fees as three pills, same language as the payment tiles */}
        <div className="flex flex-wrap items-center gap-2 max-small:hidden">
          <span className="mr-1 flex basis-full items-center gap-1.5 text-[14px] font-bold uppercase tracking-wide small:basis-auto">
            <Icon name="truck" size={18} className="shrink-0" /> {tr("Delivery", "ডেলিভারি")}
          </span>
          {[
            { where: tr("Inside Dhaka", "ঢাকার ভিতরে"), fee: `৳${SITE.delivery.insideFee}`, cls: "bg-white text-blk-ink" },
            { where: tr("Outside Dhaka", "ঢাকার বাইরে"), fee: `৳${SITE.delivery.outsideFee}`, cls: "bg-white text-blk-ink" },
          ].map((d) => (
            <span key={d.where} className={`inline-flex h-10 items-center gap-2 rounded-lg border-2 border-blk-ink px-3 max-small:h-9 text-[14px] font-semibold small:h-9 ${d.cls}`}>
              {d.where} <b className="text-[16px] font-black tabular-nums">{d.fee}</b>
            </span>
          ))}
          {freeOver > 0 && (
            <span className="inline-flex h-10 items-center gap-1.5 rounded-lg border-2 border-blk-ink bg-blk-lime px-3 max-small:h-9 small:h-9 text-[14px] font-semibold text-blk-ink">
              {tr("Free over", "ফ্রি ডেলিভারি")} <b className="text-[16px] font-black tabular-nums">৳{freeOver.toLocaleString("en-IN")}</b>{tr("", "+ অর্ডারে")}
            </span>
          )}
        </div>
      </div>

      </div>

      {/* giant wordmark */}
      <p aria-hidden lang="en" className="kc-head mt-6 select-none whitespace-nowrap text-center text-[22vw] leading-[0.88] tracking-[-0.8px] text-blk-green small:my-auto small:text-[max(0px,min(13vw,calc(100dvh-var(--kc-head)-560px)))] medium:text-[max(0px,min(13vw,calc(100dvh-var(--kc-head)-450px)))] small:leading-[0.88]">
        keencares
      </p>
      <div className="mt-4 small:mt-0">
        <div className="content-container"><div className="border-t border-blk-ink/15" /></div>
        <div className="content-container flex flex-col items-center gap-2 py-3 text-center text-[14px] small:grid small:grid-cols-[1fr_auto_1fr] small:py-1 small:text-left">
          <span>© {new Date().getFullYear()} KeenCares. {tr("All rights reserved.", "সর্বস্বত্ব সংরক্ষিত।")}{licences.length ? ` · ${licences.join(" · ")}` : ""}</span>
          <a href="https://geekssort.com" target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center hover:text-blk-leaf hover:underline small:min-h-7">
            {tr("Developed by geekssort.com", "ডেভেলপ করেছে geekssort.com")}
          </a>
          <span className="flex flex-wrap justify-center gap-x-4 gap-y-1 small:justify-end">
            <LocalizedClientLink href="/privacy" className="inline-flex min-h-11 items-center hover:text-blk-leaf hover:underline max-small:hidden small:min-h-7">{tr("Privacy", "প্রাইভেসি")}</LocalizedClientLink>
            <LocalizedClientLink href="/terms" className="inline-flex min-h-11 items-center hover:text-blk-leaf hover:underline max-small:hidden small:min-h-7">{tr("Terms", "শর্তাবলি")}</LocalizedClientLink>
            <LocalizedClientLink href="/returns" className="inline-flex min-h-11 items-center hover:text-blk-leaf hover:underline max-small:hidden small:min-h-7">{tr("Returns", "রিটার্ন")}</LocalizedClientLink>
            <LocalizedClientLink href="/contact" className="inline-flex min-h-11 items-center hover:text-blk-leaf hover:underline max-small:hidden small:min-h-7">{tr("Contact", "যোগাযোগ")}</LocalizedClientLink>
            <StaffLink />
          </span>
        </div>
      </div>
    </footer>
  )
}
