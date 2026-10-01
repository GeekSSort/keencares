import { listCategories } from "@lib/data/categories"
import { SITE } from "@lib/site"
import { themeFor } from "@lib/util/category-theme"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

const HELP = [
  { href: "/track", label: "Track your order" },
  { href: "/faq", label: "FAQ" },
  { href: "/delivery", label: "Delivery information" },
  { href: "/returns", label: "Return & refund" },
  { href: "/contact", label: "Contact us" },
]
const COMPANY = [
  { href: "/about", label: "About us" },
  { href: "/bundles", label: "Bundles & offers" },
  { href: "/blog", label: "Blog" },
  { href: "/privacy", label: "Privacy policy" },
  { href: "/terms", label: "Terms & conditions" },
]

const Icon = ({ d, size = 20 }: { d: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={d} />
  </svg>
)
const I = {
  phone: "M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z",
  mail: "M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zm18 2-10 7L2 6",
  pin: "M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12zm0-9a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  clock: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zm0-14v4l3 2",
  chat: "M21 11.5a8.4 8.4 0 0 1-9 8.4 8.6 8.6 0 0 1-3.9-.9L3 21l1.9-5.1A8.4 8.4 0 0 1 12 3a8.4 8.4 0 0 1 9 8.5z",
}

export default async function Footer() {
  const categories = await listCategories({ fields: "id,name,handle,rank,parent_category_id" })
    .then((cats) => cats.filter((c) => !c.parent_category_id).sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0)))
    .catch(() => [])
  const licences = [
    SITE.tradeLicense && `Trade licence: ${SITE.tradeLicense}`,
    SITE.bin && `BIN: ${SITE.bin}`,
    SITE.dbid && `DBID: ${SITE.dbid}`,
  ].filter(Boolean)

  const contact = [
    { icon: I.phone, label: "Call us", value: SITE.phoneDisplay, sub: SITE.hours, href: `tel:${SITE.phone}`, bg: "bg-blk-lime" },
    ...(SITE.whatsapp ? [{ icon: I.chat, label: "WhatsApp", value: "Chat with us", sub: "Replies within the day", href: `https://wa.me/${SITE.whatsapp}`, bg: "bg-[#25D366]" }] : []),
    { icon: I.mail, label: "Email", value: SITE.email, sub: "We reply within 24 hours", href: `mailto:${SITE.email}`, bg: "bg-blk-sky" },
    { icon: I.pin, label: "Visit our shop", value: "Azimpur, Dhaka", sub: SITE.address, href: SITE.mapUrl, bg: "bg-blk-rose" },
  ]

  return (
    <footer className="overflow-hidden border-t-2 border-blk-ink bg-blk-green text-white">
      {/* contact cards */}
      <div className="content-container pt-12 small:pt-16">
        <ul className={`grid grid-cols-1 gap-3 xsmall:grid-cols-2 ${contact.length === 4 ? "medium:grid-cols-4" : "medium:grid-cols-3"}`}>
          {contact.map((c) => (
            <li key={c.label}>
              <a
                href={c.href}
                target={c.href.startsWith("http") ? "_blank" : undefined}
                rel={c.href.startsWith("http") ? "noreferrer" : undefined}
                className="group flex h-full items-start gap-3 rounded-[24px] border-2 border-blk-ink bg-white p-4 text-blk-ink shadow-[4px_4px_0_#10201A] transition-transform duration-300 hover:-translate-y-1"
              >
                <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-blk-ink ${c.bg} transition-transform duration-300 group-hover:-rotate-12`}>
                  <Icon d={c.icon} />
                </span>
                <span className="min-w-0">
                  <span className="block text-[12px] font-black uppercase tracking-[0.12em] text-blk-green">{c.label}</span>
                  <span className="block break-words text-[17px] font-black leading-tight">{c.value}</span>
                  <span className="mt-0.5 block text-[13px] leading-snug text-blk-ink/65">{c.sub}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </div>

      <div className="content-container grid grid-cols-1 gap-10 pt-12 small:grid-cols-12 small:pt-16">
        <div className="small:col-span-4">
          <p className="kc-shout kc-bn text-[48px] small:text-[60px]">সঠিক পণ্য, সঠিক যত্ন</p>
          <p className="mt-4 max-w-sm text-[16px] leading-relaxed text-white/85">
            Original supplements, health care, beauty and baby care — imported, checked and delivered across Bangladesh with cash on delivery.
          </p>
          <div className="mt-6 flex gap-2">
            <a href={SITE.facebook} target="_blank" rel="noreferrer" aria-label="KeenCares on Facebook" className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-white/30 transition-colors hover:border-white hover:bg-white hover:text-blk-ink">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M14 8h3V4h-3c-2.8 0-4 1.8-4 4.5V11H7v4h3v9h4v-9h3l1-4h-4V8.5c0-.3.2-.5.5-.5z" /></svg>
            </a>
            <a href={SITE.instagram} target="_blank" rel="noreferrer" aria-label="KeenCares on Instagram" className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-white/30 transition-colors hover:border-white hover:bg-white hover:text-blk-ink">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" fill="currentColor" /></svg>
            </a>
          </div>
        </div>

        <div className="small:col-span-4">
          <p className="mb-4 text-[14px] font-bold uppercase tracking-wide text-blk-lime">Shop</p>
          <ul className="flex flex-wrap gap-2" data-testid="footer-categories">
            {categories.map((c) => {
              const t = themeFor(c.handle)
              return (
                <li key={c.id}>
                  <LocalizedClientLink
                    href={`/categories/${c.handle}`}
                    className="inline-flex h-9 items-center gap-2 rounded-full bg-white/10 px-3.5 text-[14px] font-semibold transition-colors hover:bg-white hover:text-blk-ink"
                    data-testid="category-link"
                  >
                    <span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: t.bg === "#009245" ? "#D4F53C" : t.bg }} />
                    {c.name}
                  </LocalizedClientLink>
                </li>
              )
            })}
          </ul>
        </div>

        <div className="grid grid-cols-2 gap-6 small:col-span-4">
          {[
            { title: "Help", links: HELP },
            { title: "KeenCares", links: COMPANY },
          ].map((col) => (
            <div key={col.title}>
              <p className="mb-4 text-[14px] font-bold uppercase tracking-wide text-blk-lime">{col.title}</p>
              <ul className="flex flex-col gap-2.5 text-[15px] font-medium">
                {col.links.map((l) => (
                  <li key={l.href}>
                    <LocalizedClientLink href={l.href} className="underline-offset-4 transition-colors hover:text-blk-lime hover:underline">{l.label}</LocalizedClientLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      {/* payments + delivery */}
      <div className="content-container mt-12 flex flex-col gap-4 border-t border-white/15 pt-6 medium:flex-row medium:items-center medium:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-[13px] font-bold uppercase tracking-wide text-white/70">We accept</span>
          {[
            ["💵 Cash on delivery", "bg-blk-lime text-blk-ink"],
            ["bKash", "bg-[#E2136E] text-white"],
            ["Nagad", "bg-[#F6921E] text-white"],
            ["Rocket", "bg-[#8C3494] text-white"],
            ["Visa", "bg-white text-[#1A1F71]"],
            ["Mastercard", "bg-white text-[#EB001B]"],
          ].map(([label, cls]) => (
            <span key={label} className={`rounded-lg border-2 border-blk-ink px-2.5 py-1 text-[12px] font-black ${cls}`}>{label}</span>
          ))}
        </div>
        <p className="text-[13px] font-semibold text-white/80">
          🚚 Inside Dhaka ৳{SITE.delivery.insideFee} · Outside Dhaka ৳{SITE.delivery.outsideFee}
          {SITE.delivery.freeOver ? ` · Free over ৳${SITE.delivery.freeOver.toLocaleString("en-IN")}` : ""}
        </p>
      </div>

      {/* giant wordmark */}
      <p aria-hidden className="kc-shout mt-10 select-none whitespace-nowrap text-center text-[22vw] leading-[0.78] text-blk-lime">
        keencares
      </p>
      <div className="bg-blk-ink">
        <div className="content-container flex flex-col gap-2 py-5 text-[13px] text-white/70 medium:flex-row medium:items-center medium:justify-between">
          <span>© {new Date().getFullYear()} KeenCares. All rights reserved.{licences.length ? ` · ${licences.join(" · ")}` : ""}</span>
          <span className="flex flex-wrap gap-x-4 gap-y-1">
            <LocalizedClientLink href="/privacy" className="hover:text-white">Privacy</LocalizedClientLink>
            <LocalizedClientLink href="/terms" className="hover:text-white">Terms</LocalizedClientLink>
            <LocalizedClientLink href="/returns" className="hover:text-white">Returns</LocalizedClientLink>
            <LocalizedClientLink href="/contact" className="hover:text-white">Contact</LocalizedClientLink>
          </span>
        </div>
      </div>
    </footer>
  )
}
